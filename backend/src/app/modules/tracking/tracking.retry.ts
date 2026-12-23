import { Types } from 'mongoose';
import { Order } from '../order/order.model';
import { TrackingLog, type OrderEventKind } from './tracking.log';
import { COUNTING, MAX_AGE_S, deskOn, SENT_FIELD, SOLD, UNDONE, deliverOrderEvent, onOrderStatus, orderEvent, platformsFor, sendOrderPurchase } from './tracking.events';
import { configured, trackingConfig } from './tracking.send';

/**
 * Failed order events are tried again by themselves: after 5, 15, 60 and 240 minutes
 * (deliverOrderEvent books each next try). Same event ID and time every try, so a platform
 * that did get an earlier copy keeps only one. An event older than the platform takes
 * (Meta and TikTok 7 days, GA4 72 hours) is given up as "expired".
 */

const EVERY_MS = 5 * 60_000;
/** Cancelled, returned, or its money sent back: no sale or delivery for it any more. */
const undone = (o: any) => UNDONE.includes(o?.status) || o?.paymentStatus === 'refunded';
let running = false;

async function retryLog(log: any, by: string): Promise<void> {
    const cfg = await trackingConfig();
    const giveUp = (error: string) => TrackingLog.updateOne({ _id: log._id }, { $set: { status: 'expired', error }, $unset: { nextTryAt: 1 } });
    if (!configured(cfg, log.platform as 'meta' | 'ga4' | 'tiktok')) return void (await giveUp('switched off'));
    const age = Math.floor(Date.now() / 1000) - Number(log.eventTime || 0);
    if (!log.eventTime || age > MAX_AGE_S[log.platform as 'meta' | 'ga4' | 'tiktok']) return void (await giveUp('too old for the platform now'));
    const order: any = await Order.findById(log.order).lean();
    if (!order) return void (await giveUp('order not found'));
    if (order.risk?.verdict === 'fake' && log.kind !== 'refund') return void (await giveUp('marked fake'));
    if (order.source === 'manual' && !deskOn(cfg)) return void (await giveUp('desk orders switched off'));
    // Cancelled or returned while it waited: no late sale or delivery for it.
    if (log.kind !== 'refund' && undone(order)) return void (await giveUp('order cancelled, returned or refunded'));
    const ev = await orderEvent(order, log.kind, log.eventTime);
    const r = await deliverOrderEvent(order, log.kind, log.platform, ev, cfg, by, log._id);
    if (r.status === 'skipped') await giveUp(r.error || 'not set up');
    // Google got the sale only now: if the order was undone meanwhile, its refund follows.
    if (r.status === 'sent' && log.platform === 'ga4' && log.kind === 'purchase') {
        const now: any = await Order.findById(order._id).select('status paymentStatus').lean();
        if (now && undone(now)) await onOrderStatus(order._id, UNDONE.includes(now.status) ? now.status : 'refunded');
    }
}

/** One round: every failed event whose next try is due. */
export async function retryDue(): Promise<number> {
    if (running) return 0;
    running = true;
    try {
        const due = await TrackingLog.find({ status: 'failed', nextTryAt: { $lte: new Date() } }).sort({ nextTryAt: 1 }).limit(50).lean();
        for (const log of due) {
            // Take it off the list first, so a slow round is never picked up twice.
            const took = await TrackingLog.updateOne({ _id: log._id, nextTryAt: log.nextTryAt }, { $unset: { nextTryAt: 1 } });
            if (!took.modifiedCount) continue;
            await retryLog(log, 'retry').catch(async (e) => {
                console.error('[tracking] retry:', e?.message || e);
                // Put it back on the list, so a passing error does not leave it stuck.
                await TrackingLog.updateOne({ _id: log._id }, { $set: { nextTryAt: new Date(Date.now() + 15 * 60_000) } }).catch(() => undefined);
            });
        }
        return due.length;
    } finally {
        running = false;
    }
}

export function startTrackingRetry(): void {
    // Only the live server retries: a developer's computer can point at the live database.
    if (process.env.NODE_ENV === 'test' || !COUNTING) return;
    const t = setInterval(() => { retryDue().catch((e) => console.error('[tracking] retry:', e?.message || e)); }, EVERY_MS);
    t.unref?.();
    // The safety net: once an hour (first a few minutes after a start), every sale of the last
    // week that should have been sent and was not.
    const first = setTimeout(() => sweep('start'), 3 * 60_000);
    first.unref?.();
    const s = setInterval(() => sweep('hourly'), SWEEP_MS);
    s.unref?.();
}

/* ─── The safety net ─── */

const SWEEP_MS = 60 * 60_000;
/** An order changed this recently is left to the normal flow, so the two never meet. */
const SETTLE_MS = 10 * 60_000;
const WEEK_MS = 7 * 86400_000;
let sweeping = false;

/**
 * Finds the website's orders of the last 7 days whose news never went out (the server was
 * restarting at that moment, the platform was switched on later, a key was fixed…) and sends
 * it, with the time it happened. Each event is claimed once, so nothing is counted twice.
 * Returns how many orders it sent something for.
 */
export async function sweepMissed(by = 'sweep'): Promise<number> {
    if (sweeping) return 0;
    sweeping = true;
    try {
        const cfg = await trackingConfig();
        const on = (['meta', 'ga4', 'tiktok'] as const).filter((p) => configured(cfg, p));
        if (!on.length) return 0;
        const now = Date.now();
        const orders: any[] = await Order.find({
            createdAt: { $gte: new Date(now - WEEK_MS) },
            updatedAt: { $lte: new Date(now - SETTLE_MS) },
            source: { $ne: 'manual' },
            vendor: null,
            $or: [{ status: { $in: [...SOLD, ...UNDONE] } }, { paymentStatus: { $in: ['paid', 'refunded'] } }],
        }).select('status paymentStatus tracking risk orderId demoPayment').limit(500).lean();
        let fixed = 0;
        for (const o of orders) {
            // Never sales: sample and test orders, demo payments, orders marked fake.
            if (/^(TEST-|KRM-[BD]\d)/i.test(o.orderId || '') || o.demoPayment || o.risk?.verdict === 'fake') continue;
            const t = o.tracking || {};
            const sent = t.sent || {};
            const sold = SOLD.includes(o.status) || o.paymentStatus === 'paid';
            // Cancelled, returned or refunded before it was reported: no late sale or delivery (as retryLog).
            const needSale = sold && !undone(o) && !t.claimedAt;
            const needDelivered = o.status === 'delivered' && !undone(o) && t.claimedAt && !t.deliveredClaimedAt;
            const needRefund = undone(o) && sent.ga4?.status === 'sent' && !t.refundClaimedAt;
            // Claimed, but a platform switched on since has no answer at all (a failed one has its own retries).
            // Only a platform that still takes a sale that old (GA4 3 days, Meta and TikTok 7).
            const saleAge = t.claimedAt ? Math.floor((now - new Date(t.claimedAt).getTime()) / 1000) : 0;
            const needFill = t.claimedAt && !undone(o) && on.some((p) => !sent[SENT_FIELD.purchase[p] as string] && saleAge <= MAX_AGE_S[p]);
            if (!needSale && !needDelivered && !needRefund && !needFill) continue;
            try {
                if (needSale) {
                    if (SOLD.includes(o.status)) await onOrderStatus(o._id, o.status);
                    else await sendOrderPurchase(o._id);
                }
                if (needDelivered) await onOrderStatus(o._id, 'delivered');
                if (needRefund) await onOrderStatus(o._id, UNDONE.includes(o.status) ? o.status : 'refunded');
                if (needFill) await fillMissing(String(o._id), by);
                fixed += 1;
            } catch (e: any) {
                console.error('[tracking] sweep:', o.orderId, e?.message || e);
            }
        }
        if (fixed) console.log(`[tracking] sweep (${by}): ${fixed} order(s) sent late`);
        return fixed;
    } finally {
        sweeping = false;
    }
}
const sweep = (by: string) => { sweepMissed(by).catch((e) => console.error('[tracking] sweep:', e?.message || e)); };

/**
 * An event already sent to some platforms, when another was switched on later: sends it
 * to the missing ones, with the time it happened (if the platform still takes it that old).
 */
const CLAIM_FIELD: Record<OrderEventKind, string> = { purchase: 'claimedAt', delivered: 'deliveredClaimedAt', refund: 'refundClaimedAt' };
async function fillMissing(orderId: string, by: string): Promise<void> {
    const cfg = await trackingConfig();
    const order: any = await Order.findById(orderId).lean();
    if (!order?.tracking || order.source === 'manual' || order.vendor || order.demoPayment) return;
    const sent = order.tracking.sent || {};
    for (const kind of Object.keys(CLAIM_FIELD) as OrderEventKind[]) {
        const claimed = order.tracking[CLAIM_FIELD[kind]];
        if (!claimed) continue;
        if (order.risk?.verdict === 'fake' && kind !== 'refund') continue;
        if (kind !== 'refund' && undone(order)) continue;
        if (kind === 'refund' && sent.ga4?.status !== 'sent') continue;
        const time = Math.floor(new Date(claimed).getTime() / 1000);
        const missing = platformsFor(kind, cfg).filter((p) => !sent[SENT_FIELD[kind][p] as string]
            && Math.floor(Date.now() / 1000) - time <= MAX_AGE_S[p]);
        if (!missing.length) continue;
        const ev = await orderEvent(order, kind, time);
        for (const p of missing) await deliverOrderEvent(order, kind, p, ev, cfg, by);
    }
}

/**
 * The admin's "Send again" on one order: tries every failed event of it now, and sends
 * what was never sent (tracking was off, say) if the order is still eligible. Each event
 * keeps its ID, so nothing is counted twice.
 */
export async function resendOrder(orderId: string, by: string): Promise<any> {
    if (!Types.ObjectId.isValid(orderId)) return null;
    const failed = await TrackingLog.find({ order: orderId, status: { $in: ['failed', 'expired'] } }).lean();
    // Only the latest line per platform and event.
    const latest = new Map<string, any>();
    for (const l of failed) {
        const k = `${l.platform}|${l.kind}`;
        if (!latest.has(k) || latest.get(k).at < l.at) latest.set(k, l);
    }
    const sentLater = await TrackingLog.find({ order: orderId, status: 'sent' }).select('platform kind at').lean();
    for (const l of latest.values()) {
        if (sentLater.some((s: any) => s.platform === l.platform && s.kind === l.kind && s.at > l.at)) continue;
        // Taken the same way as the automatic retry, so the two never send it at once.
        const took = await TrackingLog.updateOne({ _id: l._id, nextTryAt: l.nextTryAt ?? { $exists: false } }, { $unset: { nextTryAt: 1 } });
        if (!took.matchedCount) continue;
        await retryLog(l, by);
    }
    const order: any = await Order.findById(orderId).select('status paymentStatus').lean();
    if (!order) return null;
    await sendOrderPurchase(orderId);
    await onOrderStatus(orderId, order.status);
    await fillMissing(orderId, by);
    const now: any = await Order.findById(orderId).select('tracking').lean();
    return now?.tracking?.sent || {};
}
