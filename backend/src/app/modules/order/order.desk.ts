/**
 * The order desk's role rules — who sees which orders, who may move them where, and
 * the challans and the once-only memo. docs/USER-ROLES.md is the plain-language version.
 *
 *   agency        pending orders (+ the ones they handled today); confirm / cancel / SMS
 *   factory       confirmed orders of their divisions, no money; download their challans
 *   online_sales  the whole flow and payments that came in; no refunds, and nobody deletes an order
 *   manager       the whole flow except refunds and payments
 *   admin / superadmin  everything
 */
import { paging } from '../../utils/paging';
import { Order, nextInSeries, shownStatus, ORDER_STATUS_LABEL } from './order.model';
import AppError from '../../utils/AppError';
import config from '../../config';
import { ROLE_LABEL, divisionOf, divisionMeta, DIVISIONS, type Role } from '../../constants/roles';
import { sendSms, intlPhone, isSmsConfigured } from '../../utils/sms';
import { shortOf, receivedOf, dueOf, saleOf } from '../report/sales';
import { collectedByOf } from '../accounts/accounts.rules';

export type Viewer = { userId: string; role: Role; name?: string; divisions?: string[] };

export const actorOf = (v?: Viewer) =>
    v ? { id: v.userId, name: v.name || '', role: v.role } : undefined;

const isTop = (v: Viewer) => v.role === 'superadmin' || v.role === 'admin';

/** Midnight in Dhaka (UTC+6), as a Date — "today" for the desk's counters. */
export const dhakaDayStart = () => {
    const d = new Date(Date.now() + 6 * 3600e3);
    d.setUTCHours(0, 0, 0, 0);
    return new Date(d.getTime() - 6 * 3600e3);
};

/** A factory member's divisions as stored on order lines (older pillow lines say "pillow"). */
const lineDivisions = (divs: string[]) =>
    divs.flatMap((d) => (d === 'fiber_pillow' ? ['fiber_pillow', 'pillow'] : [d]));

const mayFactorySee = (v: Viewer, division: string) =>
    !v.divisions?.length || v.divisions.map(divisionOf).includes(divisionOf(division));

/* ─── What a viewer may see ───────────────────────────────── */

/** Query conditions limiting the orders a viewer may see (empty = all). */
export function scopeFor(v: Viewer): Record<string, any> {
    if (v.role === 'agency') {
        const today = dhakaDayStart();
        return {
            $or: [
                { status: { $in: ['pending', 'hold'] } },
                { 'confirmedBy.id': v.userId, confirmedAt: { $gte: today } },
                { 'cancelledBy.id': v.userId, cancelledAt: { $gte: today } },
            ],
        };
    }
    if (v.role === 'factory') {
        const c: Record<string, any> = { status: { $in: ['confirmed', 'factory'] } };
        if (v.divisions?.length) c['items.division'] = { $in: lineDivisions(v.divisions) };
        return c;
    }
    return {};
}

/** 404 unless the viewer may see this order — never reveals that it exists. */
export async function assertVisible(orderId: string, v: Viewer) {
    const scope = scopeFor(v);
    if (!Object.keys(scope).length) return;
    const ok = await Order.exists({ $and: [{ _id: orderId }, scope] });
    if (!ok) throw new AppError(404, 'Order not found');
}

/** A challan as the desk shows it: its number and its lines. */
function presentJob(job: any, items: any[]) {
    const byItem = new Map<number, number>();
    for (const u of job.units || []) byItem.set(u.itemIndex, (byItem.get(u.itemIndex) || 0) + 1);
    const lines = [...byItem.entries()].map(([itemIndex, quantity]) => {
        const it = items[itemIndex] || {};
        return { itemIndex, name: it.name || '', size: it.size || '', color: it.color || '', quantity };
    });
    return {
        _id: job._id,
        division: job.division,
        label: divisionMeta(job.division).label,
        challanNo: job.challanNo,
        lines,
        unitsTotal: (job.units || []).length,
    };
}

/** The order as this viewer may see it: no buying prices below admin, no money at all for the factory. */
export function present(order: any, v: Viewer) {
    const o: any = typeof order?.toObject === 'function' ? order.toObject({ virtuals: true }) : { ...order };
    const items: any[] = o.items || [];
    o.jobs = (o.jobs || []).map((j: any) => presentJob(j, items));
    o.status = shownStatus(o.status);

    // The order's money as every page shows it (report/sales.ts): what came in and what is still to come.
    o.received = receivedOf(o);
    o.due = dueOf(o);
    o.short = shortOf(o);
    // What it counts for as a sale (0 until it is confirmed, and once it is cancelled, returned or refunded).
    o.sale = saleOf(o);
    // Marketplace orders: who took the customer's money (Accounts rule, or staff's choice).
    o.collectedBy = collectedByOf(o);

    if (!isTop(v)) o.items = items.map(({ cost, ...it }: any) => it);
    if (!isTop(v) && v.role !== 'manager') delete o.client;
    delete o.checkoutKey;

    if (v.role === 'factory') {
        o.items = o.items
            .map((it: any, i: number) => ({ ...it, _index: i }))
            .filter((it: any) => mayFactorySee(v, it.division));
        o.items.forEach((it: any) => { delete it.price; delete it.total; });
        o.jobs = o.jobs.filter((j: any) => mayFactorySee(v, j.division));
        for (const k of ['subtotal', 'shippingCost', 'discount', 'total', 'couponCode', 'couponCodes', 'paymentDetails',
            'transactionId', 'paymentStatus', 'paymentMethod', 'shippingFreeReason', 'courierFee', 'sms', 'memo', 'risk', 'demoPayment', 'paidAt',
            'received', 'due', 'short', 'sale', 'collectedBy', 'advanceMethod', 'vendorCollects']) delete o[k];
        const a = o.shippingAddress || {};
        o.shippingAddress = { fullName: a.fullName, phone: a.phone };
        if (o.user && typeof o.user === 'object') o.user = { _id: o.user._id, firstName: o.user.firstName, lastName: o.user.lastName };
    }
    return o;
}

/** Timeline lines only staff read. */
const STAFF_LINES = ['admin_note', 'fraud_check', 'incomplete'];
export const publicTimeline = (timeline: any[], fake = false) => (timeline || [])
    .filter((t: any) => !STAFF_LINES.includes(t.status))
    .map((t: any) => ({ status: t.status, note: fake && t.status === 'cancelled' ? '' : t.note, createdAt: t.createdAt }));

/** The order as its customer may see it: no buying prices, staff notes, names or fake-order check. */
export function customerView(order: any) {
    const o: any = typeof order?.toObject === 'function' ? order.toObject({ virtuals: true }) : { ...order };
    const fake = o.risk?.verdict === 'fake';
    o.items = (o.items || []).map(({ cost, ...it }: any) => it);
    o.timeline = publicTimeline(o.timeline, fake);
    if (fake) o.cancelReason = '';
    for (const k of ['risk', 'client', 'checkoutKey', 'adminNote', 'jobs', 'memo', 'sms', 'confirmedBy', 'cancelledBy', 'createdBy',
        'courierFee', 'courierReturnFee', 'courierCod', 'courierPayout', 'courierPaidAt']) delete o[k];
    return o;
}

/* ─── Who may move an order where ─────────────────────────── */

const STEPS: Record<string, Record<string, string[]>> = {
    agency: {
        pending: ['confirmed', 'cancelled', 'hold'],
        hold: ['pending', 'confirmed', 'cancelled'],
    },
};

const label = (s: string) => ORDER_STATUS_LABEL[s] || s;

export function assertTransition(v: Viewer, order: any, to: string) {
    const from = shownStatus(order.status);
    if (to === 'challan_ready') throw new AppError(400, 'Challan Ready is no longer a step. Move the order to Courier Entry.');
    if (from === to) throw new AppError(400, `The order is already ${label(to)}`);
    if (isTop(v)) return;

    // Older orders: a piece scanned out had left the factory while the order was still there.
    const left = !['pending', 'hold', 'confirmed', 'factory'].includes(from)
        || (order.jobs || []).some((j: any) => (j.units || []).some((u: any) => u.scannedAt));
    if (to === 'cancelled' && left) {
        throw new AppError(403, 'Products have already left the factory for this order — only an admin can cancel it now');
    }
    if (v.role === 'manager' || v.role === 'online_sales') {
        if (to === 'refunded') throw new AppError(403, 'Refunds are for an admin');
        return;
    }
    if (!STEPS[v.role]?.[from]?.includes(to)) {
        throw new AppError(403, `${ROLE_LABEL[v.role] || v.role} cannot move an order from ${label(from)} to ${label(to)}`);
    }
}

/* ─── Factory challans ────────────────────────────────────── */

/**
 * Reserve one challan per division and one code per piece (M1000-1, M1000-2…).
 * Runs when the order is confirmed; harmless to call again. On a saved order the challans are
 * written at once and only if it still has none, so two people opening the same order at the
 * same moment never print two sets of numbers for it.
 */
export async function ensureJobs(order: any): Promise<boolean> {
    if (order.jobs?.length) return false;
    const groups = new Map<string, number[]>();
    (order.items || []).forEach((it: any, i: number) => {
        const d = divisionOf(it.division);
        groups.set(d, [...(groups.get(d) || []), i]);
    });
    const jobs: any[] = [];
    const ordered = [...DIVISIONS.map((d) => d.key), ...[...groups.keys()].filter((k) => !DIVISIONS.some((d) => d.key === k))];
    for (const key of ordered) {
        const idx = groups.get(key);
        if (!idx) continue;
        const prefix = divisionMeta(key).prefix;
        const challanNo = `${prefix}${await nextInSeries(`challan-${prefix}`, 1000)}`;
        const units: any[] = [];
        for (const i of idx) {
            const qty = Math.max(1, Number(order.items[i].quantity) || 1);
            for (let q = 0; q < qty; q++) units.push({ code: `${challanNo}-${units.length + 1}`, itemIndex: i });
        }
        jobs.push({ division: key, challanNo, units });
    }
    if (!jobs.length) return false;
    if (order.isNew) {
        order.jobs.push(...jobs);
        return true;
    }
    const won = await Order.updateOne({ _id: order._id, 'jobs.0': { $exists: false } }, { $set: { jobs } });
    const saved: any = await Order.findById(order._id).select('jobs').lean();
    order.jobs = saved?.jobs || [];
    order.unmarkModified?.('jobs');   // written above; the caller's save must not write it again
    return won.modifiedCount > 0;
}

/**
 * The goods of a confirmed order were corrected: its challans are written again, each division
 * keeping the number it already has. Refused once a piece was scanned or a challan printed.
 */
export async function rebuildJobs(order: any): Promise<void> {
    if (!order.jobs?.length) return;
    assertJobsOpen(order);
    const had = new Map<string, string>((order.jobs as any[]).map((j): [string, string] => [j.division, j.challanNo]));
    const groups = new Map<string, number[]>();
    (order.items || []).forEach((it: any, i: number) => {
        const d = divisionOf(it.division);
        groups.set(d, [...(groups.get(d) || []), i]);
    });
    const jobs: any[] = [];
    for (const [key, idx] of groups) {
        const prefix = divisionMeta(key).prefix;
        const challanNo = had.get(key) || `${prefix}${await nextInSeries(`challan-${prefix}`, 1000)}`;
        const units: any[] = [];
        for (const i of idx) for (let q = 0; q < Math.max(1, Number(order.items[i].quantity) || 1); q++) units.push({ code: `${challanNo}-${units.length + 1}`, itemIndex: i });
        jobs.push({ division: key, challanNo, units });
    }
    order.jobs = jobs;
}
export function assertJobsOpen(order: any): void {
    if ((order.jobs || []).some((j: any) => j.issuedAt || (j.units || []).some((u: any) => u.scannedAt))) {
        throw new AppError(400, 'The factory has already started on this order, so its products cannot be changed. The address and the payment still can.');
    }
}

const when = (d?: Date) => (d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export const OrderDesk = {
    /** Factory queue: every challan the viewer may see until it goes to the courier, oldest confirmed first. */
    async factoryQueue(v: Viewer) {
        const where: Record<string, any> = { status: { $in: ['confirmed', 'factory'] } };
        if (v.role === 'factory' && v.divisions?.length) where['items.division'] = { $in: lineDivisions(v.divisions) };

        const orders = await Order.find(where).sort({ confirmedAt: 1, createdAt: 1 }).limit(300);
        const out: any[] = [];
        for (const order of orders as any[]) {
            if (!order.jobs?.length && await ensureJobs(order)) await order.save();
            const items = order.items || [];
            for (const job of order.jobs || []) {
                if (v.role === 'factory' && !mayFactorySee(v, job.division)) continue;
                out.push({
                    order: {
                        _id: order._id, orderId: order.orderId, status: order.status,
                        createdAt: order.createdAt, confirmedAt: order.confirmedAt,
                        customer: { name: order.shippingAddress?.fullName || '', phone: order.shippingAddress?.phone || '' },
                        note: order.note || '',
                    },
                    job: presentJob(job, items),
                });
            }
        }
        return out;
    },

    /** Issue the customer's memo — once. */
    async issueMemo(v: Viewer, orderId: string) {
        const order: any = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');
        if (['pending', 'cancelled'].includes(order.status)) throw new AppError(400, `Order is ${label(order.status)} — confirm it first`);
        if (order.memo?.issuedAt) {
            throw new AppError(409, `The memo was already issued on ${when(order.memo.issuedAt)} by ${order.memo.issuedBy?.name || 'someone'}. Ask an admin for a duplicate.`);
        }
        order.memo = { ...(order.memo?.toObject?.() || {}), issuedAt: new Date(), issuedBy: actorOf(v), reprints: order.memo?.reprints || [] };
        order.timeline.push({ status: 'memo_issued', note: 'Memo issued', by: actorOf(v), createdAt: new Date() });
        await order.save();
        return order;
    },

    async reprintMemo(v: Viewer, orderId: string, reason: string) {
        const order: any = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');
        if (!order.memo?.issuedAt) throw new AppError(400, 'The memo has not been issued yet');
        order.memo.reprints.push({ at: new Date(), by: actorOf(v), reason });
        order.timeline.push({ status: 'memo_reprint', note: `Duplicate memo: ${reason}`, by: actorOf(v), createdAt: new Date() });
        await order.save();
        return order;
    },

    /** One-click SMS to the customer. Recorded on the order whatever the gateway says. */
    async sendSms(v: Viewer, orderId: string, kind?: string) {
        await assertVisible(orderId, v);
        const order: any = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');
        const k = kind === 'cancelled' || order.status === 'cancelled' ? 'cancelled' : 'confirmed';
        if (k === 'confirmed' && order.status === 'pending') throw new AppError(400, 'Confirm the order before sending the SMS');

        const a = order.shippingAddress || {};
        const name = String(a.fullName || '').split(/\s+/)[0] || 'গ্রাহক';
        const { name: brand, phone } = config.business;
        const message = k === 'cancelled'
            ? `প্রিয় ${name}, আপনার ${brand} অর্ডার #${order.orderId} বাতিল করা হয়েছে। কোনো প্রশ্ন থাকলে কল করুন: ${phone}`
            : `প্রিয় ${name}, আপনার ${brand} অর্ডার #${order.orderId} কনফার্ম হয়েছে। মোট ৳${Math.round(order.total || 0)}। শীঘ্রই ডেলিভারি দেওয়া হবে। প্রয়োজনে কল করুন: ${phone}`;

        const res = await sendSms(a.phone, message);
        const entry = {
            kind: k, to: intlPhone(a.phone), message, status: res.status,
            providerRef: res.ref || '', error: res.error || '', by: actorOf(v), at: new Date(),
        };
        order.sms.push(entry);
        order.timeline.push({
            status: 'sms',
            note: res.status === 'sent' ? `SMS sent (${k})` : res.status === 'not_configured' ? `SMS not sent — gateway not set up` : `SMS failed: ${res.error || ''}`,
            by: actorOf(v), createdAt: new Date(),
        });
        await order.save();
        return { order, sms: entry };
    },

    /** Every SMS the desk has sent, newest first, with how many went. Agency staff see their own. */
    async smsLog(v: Viewer, query: Record<string, unknown>) {
        const { page, limit } = paging(query, 25, 100);
        const and: Record<string, any>[] = [{ 'sms.0': { $exists: true } }];
        const term = String(query.search || '').trim();
        if (term) {
            const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            and.push({ $or: [{ orderId: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.phone': rx }, { 'sms.to': rx }] });
        }
        const after: Record<string, any> = {};
        if (v.role === 'agency') after['sms.by.id'] = new (require('mongoose').Types.ObjectId)(v.userId);
        if (query.kind) after['sms.kind'] = String(query.kind);
        const days = Math.min(366, Math.max(0, Number(query.days) || 0));
        if (days) {
            // "Today" is 1: from midnight in Dhaka.
            const SIX = 6 * 3600e3, DAY = 24 * 3600e3;
            const today = Math.floor((Date.now() + SIX) / DAY) * DAY - SIX;
            after['sms.at'] = { $gte: new Date(today - (days - 1) * DAY) };
        }
        const status = query.status ? String(query.status) : '';

        const base: any[] = [{ $match: { $and: and } }, { $addFields: { every: '$sms' } }, { $unwind: '$sms' }, { $match: after }];
        const [found, groups] = await Promise.all([
            Order.aggregate([
                ...base,
                ...(status ? [{ $match: { 'sms.status': status } }] : []),
                { $sort: { 'sms.at': -1 } },
                { $skip: (page - 1) * limit },
                { $limit: limit },
                { $project: { orderObjectId: '$_id', orderId: 1, status: 1, customer: '$shippingAddress.fullName', sms: 1, every: 1, _id: 0 } },
            ]),
            Order.aggregate([...base, { $group: { _id: '$sms.status', n: { $sum: 1 } } }]),
        ]);
        const rows = found.map(({ every, ...r }: any) => {
            const missed = r.sms.status !== 'sent';
            const later = every.filter((x: any) => x.kind === r.sms.kind && +new Date(x.at) > +new Date(r.sms.at));
            // Only while the message is still true for the order.
            const stillTrue = r.sms.kind === 'cancelled' ? r.status === 'cancelled' : ['confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'].includes(r.status);
            return { ...r, sentLater: missed && later.some((x: any) => x.status === 'sent'), canResend: missed && !later.length && stillTrue };
        });
        const n = (s: string): number => groups.find((g: any) => g._id === s)?.n || 0;
        const counts = { all: groups.reduce((t: number, g: any) => t + g.n, 0), sent: n('sent'), failed: n('failed'), not_configured: n('not_configured') };
        const total = status ? n(status) : counts.all;
        return { rows, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), counts, configured: isSmsConfigured() } };
    },
};
