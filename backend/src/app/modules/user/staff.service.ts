import { Types } from 'mongoose';
import { User } from './user.model';
import { Order } from '../order/order.model';
import { Inquiry } from '../inquiry/inquiry.model';
import { ReturnRequest } from '../return/return.model';
import { CourierPayout } from '../courier/payout.model';
import { MoneyEntry, VendorPayment } from '../accounts/accounts.model';
import { ActivityLog } from '../activityLog/activityLog.model';
import { STAFF_ROLES, type Role } from '../../constants/roles';
import { DAY, dhakaDay, ymd } from '../report/sales';
import { rangeOf } from '../report/report.service';
import AppError from '../../utils/AppError';

/**
 * The Staff section (admin → Staff): who works here, what each person did and when.
 * Every number is worked out from the records the work leaves behind — the order's
 * createdBy / confirmedBy / cancelledBy, each timeline step's `by`, the SMS, factory scans
 * and challans, inquiries called back, return requests, courier payouts, Accounts entries
 * and the hiring steps in the activity log — never from a separate counter. Dates are Dhaka days (report/sales.ts).
 * Read-only: nothing here writes.
 */

const STAFF_FIELDS = 'firstName lastName email phone role divisions status avatar createdAt updatedAt lastLoginAt';
const nameOf = (u: any) => [u?.firstName, u?.lastName].filter((x: string) => x && x !== '.').join(' ').trim();
const oid = (v: unknown) => (v && Types.ObjectId.isValid(String(v)) ? new Types.ObjectId(String(v)) : null);
/** "Advance ৳1,500 received…" → 1500. */
const takaIn = (note: string) => Number(String(note || '').match(/৳\s?([\d,]+)/)?.[1]?.replace(/,/g, '') || 0);

/* ─── What a person can be counted for ───────────────────────── */

export const METRICS = [
    'taken', 'confirmed', 'cancelled', 'edited', 'hold', 'shipped', 'delivered', 'returns',
    'scans', 'challans', 'memos', 'sms', 'inquiries', 'reviews', 'discounts', 'payments', 'refunds', 'notes', 'money', 'hiring',
] as const;
export type Metric = (typeof METRICS)[number];
type Counts = Record<Metric, number> & {
    takenValue: number; confirmedValue: number; discountValue: number; paymentValue: number; moneyValue: number; total: number;
};
const blank = (): Counts => ({
    ...(Object.fromEntries(METRICS.map((m) => [m, 0])) as Record<Metric, number>),
    takenValue: 0, confirmedValue: 0, discountValue: 0, paymentValue: 0, moneyValue: 0, total: 0,
});

/** The order-timeline steps that count as a piece of work, and what each counts as. */
const STEP_METRIC: Record<string, Metric> = {
    order_edited: 'edited', hold: 'hold', shipped: 'shipped', delivered: 'delivered', returned: 'returns',
    payment_advance: 'payments', payment_paid: 'payments', payment_refunded: 'refunds', admin_note: 'notes',
};

/** Activity-log actions of the Career pages: job.create, application.status… (hiring work). */
const HIRING = /^(job|application)\./;

/**
 * Each staff member's counts for [from, end). `actor` narrows it to one person.
 * confirmed / cancelled come from the order's confirmedBy / cancelledBy (one per order, the
 * last person who did it), the same rule as Analytics → Staff activity.
 */
async function countsFor(from: Date, end: Date, actor: Types.ObjectId | null) {
    const inRange = { $gte: from, $lt: end };
    const who = (path: string) => (actor ? { [path]: actor } : { [path]: { $exists: true } });
    const [taken, confirmed, cancelled, steps, sms, scans, challans, memos, inquiries, reviews, returnsResolved, payouts, entries, vendorPays, hiring] = await Promise.all([
        Order.aggregate([{ $match: { source: 'manual', createdAt: inRange, ...who('createdBy.id') } },
            { $group: { _id: '$createdBy.id', n: { $sum: 1 }, v: { $sum: '$total' }, dn: { $sum: { $cond: [{ $gt: ['$discount', 0] }, 1, 0] } }, dv: { $sum: { $ifNull: ['$discount', 0] } } } }]),
        Order.aggregate([{ $match: { confirmedAt: inRange, ...who('confirmedBy.id') } }, { $group: { _id: '$confirmedBy.id', n: { $sum: 1 }, v: { $sum: '$total' } } }]),
        Order.aggregate([{ $match: { cancelledAt: inRange, ...who('cancelledBy.id') } }, { $group: { _id: '$cancelledBy.id', n: { $sum: 1 } } }]),
        Order.aggregate([
            { $match: { updatedAt: { $gte: from }, timeline: { $elemMatch: { createdAt: inRange, status: { $in: Object.keys(STEP_METRIC) }, ...who('by.id') } } } },
            { $unwind: '$timeline' },
            { $match: { 'timeline.createdAt': inRange, 'timeline.status': { $in: Object.keys(STEP_METRIC) }, ...who('timeline.by.id') } },
            { $project: { _id: 0, by: '$timeline.by.id', status: '$timeline.status', note: '$timeline.note', total: '$total' } },
        ]),
        Order.aggregate([{ $match: { 'sms.at': inRange } }, { $unwind: '$sms' }, { $match: { 'sms.at': inRange, 'sms.status': 'sent', ...who('sms.by.id') } }, { $group: { _id: '$sms.by.id', n: { $sum: 1 } } }]),
        Order.aggregate([{ $match: { 'jobs.units.scannedAt': inRange } }, { $unwind: '$jobs' }, { $unwind: '$jobs.units' }, { $match: { 'jobs.units.scannedAt': inRange, ...who('jobs.units.scannedBy.id') } }, { $group: { _id: '$jobs.units.scannedBy.id', n: { $sum: 1 } } }]),
        Order.aggregate([{ $match: { 'jobs.issuedAt': inRange } }, { $unwind: '$jobs' }, { $match: { 'jobs.issuedAt': inRange, ...who('jobs.issuedBy.id') } }, { $group: { _id: '$jobs.issuedBy.id', n: { $sum: 1 } } }]),
        Order.aggregate([{ $match: { 'memo.issuedAt': inRange, ...who('memo.issuedBy.id') } }, { $group: { _id: '$memo.issuedBy.id', n: { $sum: 1 } } }]),
        // Inquiries: each one a person worked on (a step in its log by them, or — older
        // inquiries without a log — the last person who handled it), counted once per person.
        Inquiry.aggregate([
            { $match: { $or: [{ handledAt: inRange, ...who('handledBy.id') }, { log: { $elemMatch: { at: inRange, ...who('by.id') } } }] } },
            { $project: { pairs: { $setUnion: [
                { $map: { input: { $filter: { input: { $ifNull: ['$log', []] }, as: 'l', cond: { $and: [{ $gte: ['$$l.at', from] }, { $lt: ['$$l.at', end] }, actor ? { $eq: ['$$l.by.id', actor] } : { $gt: ['$$l.by.id', null] }] } } }, as: 'l', in: '$$l.by.id' } },
                { $cond: [{ $and: [{ $gte: ['$handledAt', from] }, { $lt: ['$handledAt', end] }, actor ? { $eq: ['$handledBy.id', actor] } : { $gt: ['$handledBy.id', null] }] }, ['$handledBy.id'], []] },
            ] } } },
            { $unwind: '$pairs' }, { $group: { _id: '$pairs', n: { $sum: 1 } } },
        ]),
        // Reviews: every approve / hide / reply / add / delete written to the activity log.
        ActivityLog.aggregate([{ $match: { createdAt: inRange, action: /^review_/, actor: actor || { $ne: null } } }, { $group: { _id: '$actor', n: { $sum: 1 } } }]),
        ReturnRequest.aggregate([{ $match: { resolvedAt: inRange, resolvedBy: actor || { $ne: null } } }, { $group: { _id: '$resolvedBy', n: { $sum: 1 } } }]),
        CourierPayout.aggregate([{ $match: { createdAt: inRange, ...who('createdBy.id') } }, { $group: { _id: '$createdBy.id', n: { $sum: 1 }, v: { $sum: '$amount' } } }]),
        MoneyEntry.aggregate([{ $match: { createdAt: inRange, deletedAt: { $exists: false }, ...who('by.id') } }, { $group: { _id: '$by.id', n: { $sum: 1 }, v: { $sum: '$amount' } } }]),
        VendorPayment.aggregate([{ $match: { createdAt: inRange, deletedAt: { $exists: false }, ...who('by.id') } }, { $group: { _id: '$by.id', n: { $sum: 1 }, v: { $sum: '$amount' } } }]),
        // Hiring: job posts written and applications handled. A bulk move is one log row with
        // the number of people in meta.count, and counts as that many.
        ActivityLog.aggregate([{ $match: { createdAt: inRange, action: HIRING, actor: actor || { $ne: null } } }, { $group: { _id: '$actor', n: { $sum: { $cond: [{ $gt: ['$meta.count', 0] }, '$meta.count', 1] } } } }]),
    ]);

    const map = new Map<string, Counts>();
    const row = (id: unknown) => {
        const k = String(id || '');
        if (!map.has(k)) map.set(k, blank());
        return map.get(k)!;
    };
    for (const x of taken as any[]) { const r = row(x._id); r.taken += x.n; r.takenValue += x.v || 0; r.discounts += x.dn; r.discountValue += x.dv || 0; }
    for (const x of confirmed as any[]) { const r = row(x._id); r.confirmed += x.n; r.confirmedValue += x.v || 0; }
    for (const x of cancelled as any[]) row(x._id).cancelled += x.n;
    for (const s of steps as any[]) {
        const r = row(s.by);
        const m = STEP_METRIC[s.status];
        r[m] += 1;
        if (s.status === 'payment_paid') r.paymentValue += s.total || 0;
        if (s.status === 'payment_advance') r.paymentValue += takaIn(s.note);
    }
    const add = (rows: any[], m: Metric, value?: 'moneyValue') => {
        for (const x of rows) { const r = row(x._id); r[m] += x.n; if (value) r[value] += x.v || 0; }
    };
    add(sms as any[], 'sms'); add(scans as any[], 'scans'); add(challans as any[], 'challans'); add(memos as any[], 'memos');
    add(inquiries as any[], 'inquiries'); add(reviews as any[], 'reviews'); add(returnsResolved as any[], 'returns');
    add(payouts as any[], 'money', 'moneyValue'); add(entries as any[], 'money', 'moneyValue'); add(vendorPays as any[], 'money', 'moneyValue');
    add(hiring as any[], 'hiring');
    // "Discounts" and "payments" ride along with other work, so they are not added to the total twice.
    for (const r of map.values()) r.total = METRICS.filter((m) => m !== 'discounts').reduce((a, m) => a + r[m], 0);
    map.delete('');
    return map;
}

/* ─── The activity feed: one row per thing a person did ────── */

export type FeedRow = {
    at: Date; kind: string; group: string; label: string; note: string;
    by: { id: string; name: string; role: string } | null;
    orderId?: string; orderObjectId?: string; amount?: number;
};

/** Order timeline step → the group it is filtered by on the Activity log page. */
const STEP_GROUP = (s: string): string => {
    if (s === 'confirmed') return 'confirm';
    if (s === 'order_edited') return 'edit';
    if (s === 'cancelled') return 'cancel';
    if (s === 'hold' || s === 'pending') return 'status';
    if (['factory', 'challan_ready', 'challan_reprint', 'scan_alert'].includes(s)) return 'factory';
    if (['courier_entry', 'shipped', 'on_the_way', 'out_for_delivery', 'delivered'].includes(s)) return 'courier';
    if (s === 'returned' || s === 'refunded') return 'returns';
    if (s.startsWith('payment_')) return 'payment';
    if (s === 'memo_issued' || s === 'memo_reprint') return 'papers';
    if (s === 'admin_note' || s === 'sms') return 'notes';
    return 'status';
};
const STEP_LABEL: Record<string, string> = {
    order_edited: 'Edited the order', pending: 'Back to pending', confirmed: 'Confirmed', cancelled: 'Cancelled', hold: 'Put on hold', factory: 'Sent to factory',
    challan_ready: 'Challans ready', challan_reprint: 'Duplicate challan', scan_alert: 'Scan alert', courier_entry: 'Courier entry',
    shipped: 'Sent to courier', on_the_way: 'On the way', out_for_delivery: 'Out for delivery', delivered: 'Delivered',
    returned: 'Returned', refunded: 'Refunded', payment_advance: 'Advance recorded', payment_paid: 'Marked paid',
    payment_pending: 'Payment back to pending', payment_failed: 'Payment failed', payment_refunded: 'Payment refunded',
    memo_issued: 'Memo issued', memo_reprint: 'Duplicate memo', admin_note: 'Note', sms: 'SMS',
};
const LOG_LABEL: Record<string, string> = { review_add: 'Added a review', review_update: 'Changed a review', review_delete: 'Deleted a review', review_approve: 'Approved a review', review_hide: 'Hid a review', review_reply: 'Replied to a review', login_as: 'Logged in as',
    coupon_create: 'Created a coupon', coupon_edit: 'Changed a coupon', coupon_delete: 'Deleted a coupon', coupon_on: 'Turned a coupon on', coupon_off: 'Turned a coupon off',
    staff_add: 'Added a staff member', staff_edit: 'Changed a staff member', staff_password: 'Set a staff password', staff_block: 'Blocked a staff member',
    staff_unblock: 'Unblocked a staff member', staff_delete: 'Deleted a staff member',
    'job.create': 'Wrote a job post', 'job.update': 'Changed a job post', 'job.publish': 'Published a job post', 'job.close': 'Closed a job post',
    'job.draft': 'Moved a job post to draft', 'job.duplicate': 'Copied a job post', 'job.delete': 'Deleted a job post',
    'application.status': 'Moved an applicant', 'application.note': 'Wrote a note on an applicant', 'application.rating': 'Rated an applicant',
    'application.star': 'Starred an applicant', 'application.interview': 'Set an interview', 'application.outcome': 'Recorded an interview result',
    'application.delete': 'Deleted an application' };
export const FEED_GROUPS = ['taken', 'confirm', 'cancel', 'edit', 'status', 'factory', 'courier', 'returns', 'payment', 'papers', 'notes', 'sms', 'scan', 'inquiry', 'review', 'coupon', 'staff', 'money', 'hiring', 'account'] as const;
/** Activity-log action → its group on the Activity log page (review_*, coupon_*, staff_*, job.* / application.* = hiring, else account). */
const LOG_GROUPS = ['review', 'coupon', 'staff'];
const logGroup = (action: string) => (HIRING.test(action) ? 'hiring' : LOG_GROUPS.find((x) => action.startsWith(`${x}_`)) || 'account');

/**
 * Everything staff did in [from, end), newest first. `actor` = one person; `group` = one
 * kind of work; `order` = part of an order number; `team` = only these people. Returns at most `cap` rows (the newest).
 */
async function feed(from: Date, end: Date, opt: { actor?: Types.ObjectId | null; team?: Types.ObjectId[] | null; group?: string; order?: string; cap?: number; noMoney?: boolean }) {
    const inRange = { $gte: from, $lt: end };
    const actor = opt.actor || null;
    const g = opt.group && (FEED_GROUPS as readonly string[]).includes(opt.group) ? opt.group : '';
    const want = (x: string) => !g || g === x;
    const cap = Math.min(5000, opt.cap || 1000);
    const orderRe = opt.order ? new RegExp(String(opt.order).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
    const orderMatch = orderRe ? { orderId: orderRe } : {};
    const anyone = actor || (opt.team ? { $in: opt.team } : null);
    const who = (path: string) => (anyone ? { [path]: anyone } : { [path]: { $exists: true } });
    const names = actor ? [String(actor)] : opt.team?.map(String);
    const isOne = (id: unknown) => !names || names.includes(String(id));
    const by = (b: any) => (b?.id ? { id: String(b.id), name: b.name || '', role: b.role || '' } : null);
    const out: FeedRow[] = [];
    const jobs: Promise<void>[] = [];

    const stepGroups = ['confirm', 'cancel', 'edit', 'status', 'factory', 'courier', 'returns', 'payment', 'papers', 'notes'];
    if (!g || stepGroups.includes(g)) {
        jobs.push(Order.aggregate([
            { $match: { updatedAt: { $gte: from }, ...orderMatch, timeline: { $elemMatch: { createdAt: inRange, ...who('by.id') } } } },
            { $project: { orderId: 1, total: 1, source: 1, createdBy: 1, timeline: 1 } },
            { $unwind: { path: '$timeline', includeArrayIndex: 'i' } },
            { $match: { 'timeline.createdAt': inRange, ...who('timeline.by.id') } },
            { $sort: { 'timeline.createdAt': -1 } },
            { $limit: cap * 2 },
        ]).then((rows: any[]) => {
            for (const r of rows) {
                const s = String(r.timeline.status || '');
                // The first "pending" step is the order being placed: counted below as "taken" for desk orders.
                if (s === 'pending' && r.i === 0) continue;
                // An issued challan is listed from the challan itself, below.
                if (s === 'challan_issued') continue;
                const grp = STEP_GROUP(s);
                if (!want(grp)) continue;
                out.push({
                    at: r.timeline.createdAt, kind: s, group: grp, label: STEP_LABEL[s] || s.replace(/_/g, ' '), note: r.timeline.note || '',
                    by: by(r.timeline.by), orderId: r.orderId, orderObjectId: String(r._id),
                    amount: s === 'payment_paid' ? r.total : s === 'payment_advance' ? takaIn(r.timeline.note) : undefined,
                });
            }
        }));
    }
    if (want('taken')) {
        jobs.push(Order.find({ source: 'manual', createdAt: inRange, ...who('createdBy.id'), ...orderMatch })
            .select('orderId total discount couponCode createdBy createdAt').sort({ createdAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => { for (const o of rows) out.push({ at: o.createdAt, kind: 'taken', group: 'taken', label: 'Took an order', note: [o.discount ? `Discount ৳${o.discount}` : '', o.couponCode ? `Coupon ${o.couponCode}` : ''].filter(Boolean).join(' · '), by: by(o.createdBy), orderId: o.orderId, orderObjectId: String(o._id), amount: o.total }); }));
    }
    if (want('sms')) {
        jobs.push(Order.aggregate([{ $match: { 'sms.at': inRange, ...orderMatch } }, { $unwind: '$sms' }, { $match: { 'sms.at': inRange, ...who('sms.by.id') } }, { $sort: { 'sms.at': -1 } }, { $limit: cap }, { $project: { orderId: 1, sms: 1 } }])
            .then((rows: any[]) => { for (const r of rows) out.push({ at: r.sms.at, kind: `sms_${r.sms.status}`, group: 'sms', label: r.sms.status === 'sent' ? 'SMS sent' : 'SMS not sent', note: `${r.sms.kind || ''} → ${r.sms.to || ''}${r.sms.error ? ` · ${r.sms.error}` : ''}`, by: by(r.sms.by), orderId: r.orderId, orderObjectId: String(r._id) }); }));
    }
    if (want('scan')) {
        jobs.push(Order.aggregate([{ $match: { 'jobs.units.scannedAt': inRange, ...orderMatch } }, { $unwind: '$jobs' }, { $unwind: '$jobs.units' }, { $match: { 'jobs.units.scannedAt': inRange, ...who('jobs.units.scannedBy.id') } }, { $sort: { 'jobs.units.scannedAt': -1 } }, { $limit: cap }, { $project: { orderId: 1, u: '$jobs.units', c: '$jobs.challanNo' } }])
            .then((rows: any[]) => { for (const r of rows) out.push({ at: r.u.scannedAt, kind: 'scan', group: 'scan', label: 'Scanned a piece', note: `${r.u.code}${r.u.method === 'manual' ? ' (typed in)' : ''} · challan ${r.c}`, by: by(r.u.scannedBy), orderId: r.orderId, orderObjectId: String(r._id) }); }));
    }
    if (want('factory') || want('papers')) {
        jobs.push(Order.aggregate([{ $match: { 'jobs.issuedAt': inRange, ...orderMatch } }, { $unwind: '$jobs' }, { $match: { 'jobs.issuedAt': inRange, ...who('jobs.issuedBy.id') } }, { $sort: { 'jobs.issuedAt': -1 } }, { $limit: cap }, { $project: { orderId: 1, j: { challanNo: '$jobs.challanNo', division: '$jobs.division', issuedAt: '$jobs.issuedAt', issuedBy: '$jobs.issuedBy' } } }])
            .then((rows: any[]) => { for (const r of rows) out.push({ at: r.j.issuedAt, kind: 'challan_issued', group: 'factory', label: 'Issued a challan', note: `${r.j.challanNo} · ${r.j.division}`, by: by(r.j.issuedBy), orderId: r.orderId, orderObjectId: String(r._id) }); }));
    }
    if (want('inquiry') && !orderRe) {
        // Each step in an inquiry's log (note, status, assign, SMS, email); older inquiries
        // without a log show once, as handled by the last person.
        const INQ: Record<string, string> = { note: 'Inquiry note', status: 'Inquiry status', assign: 'Inquiry assigned', sms: 'Inquiry SMS', email: 'Inquiry email' };
        jobs.push(Inquiry.find({ $or: [{ handledAt: inRange, ...who('handledBy.id') }, { log: { $elemMatch: { at: inRange, ...who('by.id') } } }] })
            .select('name phone status handledBy handledAt adminReply log').sort({ updatedAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => {
                for (const q of rows) {
                    const who0 = `${q.name || ''} ${q.phone || ''}`.trim();
                    const mine = (q.log || []).filter((l: any) => l.at >= from && l.at < end && l.by?.id && isOne(l.by.id));
                    for (const l of mine) out.push({ at: l.at, kind: `inquiry_${l.kind}`, group: 'inquiry', label: INQ[l.kind] || 'Inquiry', note: [who0, l.status, l.to, l.result && l.result !== 'sent' ? l.result : '', l.text].filter(Boolean).join(' · '), by: by(l.by) });
                    const h = q.handledBy?.id && q.handledAt >= from && q.handledAt < end && isOne(q.handledBy.id);
                    if (h && !mine.some((l: any) => String(l.by.id) === String(q.handledBy.id))) {
                        out.push({ at: q.handledAt, kind: 'inquiry', group: 'inquiry', label: 'Handled an inquiry', note: `${who0}${q.adminReply ? ` · ${q.adminReply}` : ''}`, by: by(q.handledBy) });
                    }
                }
            }));
    }
    if (want('returns')) {
        jobs.push(ReturnRequest.find({ resolvedAt: inRange, resolvedBy: anyone || { $ne: null } }).select('returnId order orderId status resolvedBy resolvedAt refundAmount').populate('resolvedBy', 'firstName lastName role').populate('order', 'orderId').sort({ resolvedAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => {
                for (const x of rows) {
                    const no = x.order?.orderId || x.orderId || '';
                    if (orderRe && !orderRe.test(no)) continue;
                    out.push({ at: x.resolvedAt, kind: `return_${x.status}`, group: 'returns', label: `Return request ${x.status}`, note: x.returnId || '', by: x.resolvedBy?._id ? { id: String(x.resolvedBy._id), name: nameOf(x.resolvedBy), role: x.resolvedBy.role } : null, orderId: no || undefined, orderObjectId: x.order?._id ? String(x.order._id) : undefined, amount: x.refundAmount || undefined });
                }
            }));
    }
    if (want('money') && !opt.noMoney && !orderRe) {
        jobs.push(CourierPayout.find({ createdAt: inRange, ...who('createdBy.id') }).select('carrier reference amount createdBy createdAt').sort({ createdAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => { for (const p of rows) out.push({ at: p.createdAt, kind: 'courier_payout', group: 'money', label: 'Recorded a courier payout', note: `${p.carrier || ''} ${p.reference || ''}`.trim(), by: by(p.createdBy), amount: p.amount }); }));
        jobs.push(MoneyEntry.find({ createdAt: inRange, deletedAt: { $exists: false }, ...who('by.id') }).select('kind amount category note by createdAt').sort({ createdAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => { for (const e of rows) out.push({ at: e.createdAt, kind: `money_${e.kind}`, group: 'money', label: `Cashbook: ${e.kind}`, note: [e.category, e.note].filter(Boolean).join(' · '), by: by(e.by), amount: e.amount }); }));
        jobs.push(VendorPayment.find({ createdAt: inRange, deletedAt: { $exists: false }, ...who('by.id') }).select('direction amount note by createdAt').sort({ createdAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => { for (const e of rows) out.push({ at: e.createdAt, kind: 'vendor_payment', group: 'money', label: e.direction === 'in' ? 'Vendor paid Karmo' : 'Paid a vendor', note: e.note || '', by: by(e.by), amount: e.amount }); }));
    }
    if ((want('account') || want('hiring') || LOG_GROUPS.some(want)) && !orderRe) {
        // The activity log keeps reviews, coupons, staff changes, hiring and account-level actions
        // (login as…). Its order_* rows repeat the order timeline (old sample data), so they are left out.
        const action = LOG_GROUPS.includes(g) ? new RegExp(`^${g}_`) : g === 'hiring' ? HIRING : g === 'account' ? { $not: /^((order|review|coupon|staff)_|(job|application)\.)/ } : { $not: /^order_/ };
        jobs.push(ActivityLog.find({ createdAt: inRange, action, ...(anyone ? { actor: anyone } : {}) }).populate('actor', 'firstName lastName role').sort({ createdAt: -1 }).limit(cap).lean()
            .then((rows: any[]) => {
                for (const l of rows) {
                    const a = String(l.action);
                    const m = (l.meta || {}) as any;
                    const note = a.startsWith('review_') ? [m.userName, m.rating ? `${m.rating}★` : '', m.product].filter(Boolean).join(' · ')
                        : m.summary ? String(m.summary)
                            : [HIRING.test(a) ? String(l.target || '').replace(/^\w+:[a-f0-9]{24}$/i, '') : l.target, m.targetEmail].filter(Boolean).join(' · ');
                    const many = HIRING.test(a) && Number(m.count) > 1 ? `${Number(m.count)} ${a.startsWith('job.') ? 'posts' : 'people'}` : '';
                    out.push({ at: l.createdAt, kind: a, group: logGroup(a), label: LOG_LABEL[a] || a.replace(/[_.]/g, ' '), note: [many, note].filter(Boolean).join(' · '), by: l.actor?._id ? { id: String(l.actor._id), name: nameOf(l.actor), role: l.actor.role } : (l.actorName ? { id: '', name: l.actorName, role: '' } : null) });
                }
            }));
    }
    await Promise.all(jobs);
    out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    return out.slice(0, cap);
}

/* ─── Last time each person did anything ───────────────────── */

async function lastActive(ids: Types.ObjectId[], since: Date) {
    const m = new Map<string, Date>();
    const keep = (rows: any[]) => { for (const r of rows) { const k = String(r._id); if (r.at && (!m.has(k) || r.at > m.get(k)!)) m.set(k, r.at); } };
    const [steps, sms, scans, inq, logs, payouts, money, vendorPaid] = await Promise.all([
        Order.aggregate([{ $match: { updatedAt: { $gte: since }, 'timeline.by.id': { $in: ids } } }, { $unwind: '$timeline' }, { $match: { 'timeline.by.id': { $in: ids } } }, { $group: { _id: '$timeline.by.id', at: { $max: '$timeline.createdAt' } } }]),
        Order.aggregate([{ $match: { 'sms.at': { $gte: since } } }, { $unwind: '$sms' }, { $match: { 'sms.by.id': { $in: ids } } }, { $group: { _id: '$sms.by.id', at: { $max: '$sms.at' } } }]),
        Order.aggregate([{ $match: { 'jobs.units.scannedAt': { $gte: since } } }, { $unwind: '$jobs' }, { $unwind: '$jobs.units' }, { $match: { 'jobs.units.scannedBy.id': { $in: ids } } }, { $group: { _id: '$jobs.units.scannedBy.id', at: { $max: '$jobs.units.scannedAt' } } }]),
        Inquiry.aggregate([{ $match: { $or: [{ handledAt: { $gte: since }, 'handledBy.id': { $in: ids } }, { 'log.by.id': { $in: ids } }] } },
            { $project: { a: { $concatArrays: [[{ id: '$handledBy.id', at: '$handledAt' }], { $map: { input: { $ifNull: ['$log', []] }, as: 'l', in: { id: '$$l.by.id', at: '$$l.at' } } }] } } },
            { $unwind: '$a' }, { $match: { 'a.id': { $in: ids } } }, { $group: { _id: '$a.id', at: { $max: '$a.at' } } }]),
        ActivityLog.aggregate([{ $match: { createdAt: { $gte: since }, actor: { $in: ids } } }, { $group: { _id: '$actor', at: { $max: '$createdAt' } } }]),
        // An accounts officer's work is money entries, so those count as being active too.
        CourierPayout.aggregate([{ $match: { createdAt: { $gte: since }, 'createdBy.id': { $in: ids } } }, { $group: { _id: '$createdBy.id', at: { $max: '$createdAt' } } }]),
        MoneyEntry.aggregate([{ $match: { createdAt: { $gte: since }, 'by.id': { $in: ids } } }, { $group: { _id: '$by.id', at: { $max: '$createdAt' } } }]),
        VendorPayment.aggregate([{ $match: { createdAt: { $gte: since }, 'by.id': { $in: ids } } }, { $group: { _id: '$by.id', at: { $max: '$createdAt' } } }]),
    ]);
    [steps, sms, scans, inq, logs, payouts, money, vendorPaid].forEach((x) => keep(x as any[]));
    return m;
}

const person = (u: any) => ({
    id: String(u._id), _id: String(u._id), firstName: u.firstName || '', lastName: u.lastName || '', name: nameOf(u) || u.email, email: u.email, phone: u.phone || '', role: u.role, status: u.status,
    avatar: u.avatar || '', divisions: u.divisions || [], joined: u.createdAt, lastLoginAt: u.lastLoginAt || null,
});
/** "Last active": the later of the last sign-in and the last recorded action. */
const latest = (...dates: (Date | string | null | undefined)[]) =>
    dates.filter(Boolean).map((d) => new Date(d as Date)).sort((a, b) => b.getTime() - a.getTime())[0] || null;

/**
 * Whose work a viewer may read. Online sales see their own team; the rest see everyone.
 * `as` narrows it the same way for an admin looking at the panel as online sales.
 */
export const teamRoles = (viewerRole: string, as?: unknown): Role[] =>
    (viewerRole === 'online_sales' || as === 'online_sales' ? ['online_sales'] : STAFF_ROLES);

/** Accounts entries (cashbook, courier payouts, vendor payments) are hidden from the roles without the money pages. */
const NO_MONEY = ['manager', 'hr', 'online_sales'];
export const hidesMoney = (viewerRole: string, as?: unknown): boolean => NO_MONEY.includes(viewerRole) || NO_MONEY.includes(String(as));
const withoutMoney = (map: Map<string, Counts>) => {
    for (const r of map.values()) { r.total -= r.money; r.money = 0; r.moneyValue = 0; }
    return map;
};

const StaffService = {
    /** Staff list: every staff account, when they last did anything (last 90 days) and today's work. */
    async team(roles: Role[] = STAFF_ROLES, noMoney = false) {
        const users = await User.find({ role: { $in: roles }, isDeleted: { $ne: true } }).select(STAFF_FIELDS).sort({ createdAt: 1 }).lean();
        const today = dhakaDay();
        const ids = users.map((u: any) => u._id);
        const [all, seen] = await Promise.all([
            countsFor(today, new Date(today.getTime() + DAY), null),
            lastActive(ids, new Date(Date.now() - 90 * DAY)),
        ]);
        const counts = noMoney ? withoutMoney(all) : all;
        return {
            today: ymd(today),
            rows: users.map((u: any) => {
                const c = counts.get(String(u._id)) || blank();
                return { ...person(u), lastAction: seen.get(String(u._id)) || null, lastActive: latest(seen.get(String(u._id)), u.lastLoginAt), today: c.total, todayConfirmed: c.confirmed, todayCancelled: c.cancelled, todayCounts: c };
            }),
        };
    },

    /** Every staff member side by side for a period (Performance page). */
    async performance(q: Record<string, unknown>, roles: Role[] = STAFF_ROLES, noMoney = false) {
        const { from, end } = rangeOf(q, 366);
        const [users, all] = await Promise.all([
            User.find({ role: { $in: roles }, isDeleted: { $ne: true } }).select(STAFF_FIELDS).lean(),
            countsFor(from, end, null),
        ]);
        const counts = noMoney ? withoutMoney(all) : all;
        const rows = users.map((u: any) => ({ ...person(u), ...(counts.get(String(u._id)) || blank()) }))
            .sort((a: any, b: any) => b.total - a.total || a.name.localeCompare(b.name));
        const totals = blank();
        for (const r of rows as any[]) for (const k of Object.keys(totals) as (keyof Counts)[]) totals[k] += r[k] || 0;
        return { from: ymd(from), to: ymd(new Date(end.getTime() - DAY)), rows, totals };
    },

    /** One staff member: details, numbers for the period, day by day, cancel reasons, latest actions. */
    async profile(id: string, q: Record<string, unknown>, roles: Role[] = STAFF_ROLES, noMoney = false) {
        const _id = oid(id);
        if (!_id) throw new AppError(400, 'Not a staff id');
        const u: any = await User.findById(_id).select(STAFF_FIELDS).lean();
        if (!u || !roles.includes(u.role)) throw new AppError(404, 'Staff member not found');
        const { from, end } = rangeOf(q, 366);
        const [all, rows, reasons, seen] = await Promise.all([
            countsFor(from, end, _id),
            feed(from, end, { actor: _id, cap: 3000, noMoney }),
            Order.aggregate([
                { $match: { cancelledAt: { $gte: from, $lt: end }, 'cancelledBy.id': _id } },
                { $group: { _id: { $ifNull: ['$cancelReason', ''] }, n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 20 },
            ]),
            lastActive([_id], new Date(0)),
        ]);
        const counts = noMoney ? withoutMoney(all) : all;
        // Day by day (Dhaka days): how many actions. The two steps an order takes by itself after a
        // scan or a challan are not work of their own; the totals leave them out too.
        const AUTO = ['factory', 'challan_ready'];
        const days: Record<string, number> = {};
        for (let t = from.getTime(); t < end.getTime(); t += DAY) days[ymd(t)] = 0;
        for (const r of rows) { const d = ymd(new Date(r.at)); if (d in days && !AUTO.includes(r.kind)) days[d] += 1; }
        return {
            from: ymd(from), to: ymd(new Date(end.getTime() - DAY)),
            staff: { ...person(u), lastAction: seen.get(String(_id)) || null, lastActive: latest(seen.get(String(_id)), u.lastLoginAt) },
            counts: counts.get(String(_id)) || blank(),
            daily: Object.entries(days).map(([date, n]) => ({ date, n })),
            cancelReasons: (reasons as any[]).map((r) => ({ reason: r._id || 'No reason given', n: r.n })),
            recent: rows.slice(0, 50),
            feedTotal: rows.length,
        };
    },

    /** The activity log: every action, newest first, filtered and paged. */
    async activity(q: Record<string, unknown>, roles: Role[] = STAFF_ROLES, noMoney = false) {
        const { from, end } = rangeOf(q, 366);
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 30));
        const actor = q.actor && q.actor !== 'all' ? oid(q.actor) : null;
        if (q.actor && q.actor !== 'all' && !actor) throw new AppError(400, 'Not a staff id');
        const cap = Math.max(1000, page * limit);
        // Limited to a team: its members only, and a picked person must be one of them.
        const team = roles.length === STAFF_ROLES.length ? null
            : (await User.find({ role: { $in: roles }, isDeleted: { $ne: true } }).select('_id').lean()).map((u: any) => u._id as Types.ObjectId);
        if (team && actor && !team.some((t) => String(t) === String(actor))) throw new AppError(404, 'Staff member not found');
        const rows = await feed(from, end, { actor, team, noMoney, group: String(q.group || ''), order: String(q.order || '').slice(0, 40), cap });
        const byGroup: Record<string, number> = {};
        for (const r of rows) byGroup[r.group] = (byGroup[r.group] || 0) + 1;
        return {
            data: rows.slice((page - 1) * limit, page * limit),
            meta: { page, limit, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)), capped: rows.length >= cap },
            from: ymd(from), to: ymd(new Date(end.getTime() - DAY)), byGroup,
        };
    },
};

export { countsFor, feed };
export default StaffService;
