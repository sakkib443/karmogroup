/**
 * ONE definition of the money words, used by every number staff see: Analytics, Payments,
 * the dashboard home page, the Reports PDF, customers' order counts.
 *
 *   placed (stands) — an order that is not cancelled, returned, refunded or on hold.
 *                     Incomplete ones (left at the payment page) are never orders: the
 *                     Order model's hooks leave them out of every query.
 *   sold            — placed AND confirmed: everything that stands except 'pending'
 *                     (not confirmed by phone yet), and whose money was not given back
 *                     (paymentStatus 'refunded' is never a sale, whatever its status).
 *   revenue         — the order total of sold orders: products − discount + delivery
 *                     (delivery charge INCLUDED; `shipping` gives it on its own). Returned /
 *                     refunded orders are not sold, so they never add to it. A partial
 *                     delivery (courierOutcome 'partial', not paid in full) counts for what
 *                     came in — advance + courier collected — not its whole total.
 *   received        — money that has come in for an order: the whole total once it is
 *                     paid (online, or the courier's cash on delivery), else the advance
 *                     plus any cash the courier reports collecting (a partial delivery
 *                     stays unpaid with order.courierCollected below the cash to collect).
 *   due             — what is still to come for an order that stands and is not paid:
 *                     total − advance − courier collected; 0 for a partial delivery (the
 *                     rest never comes).  For sold orders, revenue = received + due exactly.
 *
 * Days and months are Dhaka calendar days (Asia/Dhaka, +06:00).
 */

export const TZ = 'Asia/Dhaka';
export const DAY = 864e5;
const OFFSET = 6 * 3600e3;

/** Closed without a sale. */
export const CLOSED_UNSOLD = ['cancelled', 'returned', 'refunded'];
/** Does not stand: closed, or put aside. */
export const NOT_PLACED = [...CLOSED_UNSOLD, 'hold'];
/** Not a sale by its status: does not stand, or not confirmed yet. (Money given back — paymentStatus 'refunded' — is not a sale either: see soldExpr / SOLD_MATCH.) */
export const NOT_SOLD = ['pending', ...NOT_PLACED];

/**
 * Aggregation expressions for one order. `p` is the field prefix: '$' for the order itself,
 * '$$this.' inside a $map / $filter over orders.
 */
const num = (f: string) => ({ $ifNull: [f, 0] });
/** Paid in part before it is paid in full: the advance and what the courier collected. */
const partPaid = (p: string) => ({ $add: [num(`${p}advancePaid`), num(`${p}courierCollected`)] });
/** The courier delivered part of it and the order is not paid in full: the rest never comes. */
export const partialExpr = (p = '$') => ({
    $and: [{ $eq: [`${p}courierOutcome`, 'partial'] }, { $not: [{ $in: [`${p}paymentStatus`, ['paid', 'refunded']] }] }],
});
/** A sale: confirmed onwards, not cancelled / returned / refunded / on hold, and the money not given back. */
export const soldExpr = (p = '$') => ({
    $and: [{ $not: [{ $in: [`${p}status`, NOT_SOLD] }] }, { $ne: [`${p}paymentStatus`, 'refunded'] }],
});
export const placedExpr = (status = '$status') => ({ $not: [{ $in: [status, NOT_PLACED] }] });
/** For a find / $match. */
export const SOLD_MATCH = { status: { $nin: NOT_SOLD }, paymentStatus: { $ne: 'refunded' } };
export const PLACED_MATCH = { status: { $nin: NOT_PLACED } };

/** Money in for one order (see above). Refunded: the money went back, so 0. */
export const receivedExpr = (p = '$') => ({
    $cond: [
        { $eq: [`${p}paymentStatus`, 'paid'] }, num(`${p}total`),
        { $cond: [{ $eq: [`${p}paymentStatus`, 'refunded'] }, 0, { $min: [num(`${p}total`), partPaid(p)] }] },
    ],
});
/** Still to come for one order, if it stands; 0 once paid, refunded or delivered in part. */
export const dueExpr = (p = '$') => ({
    $cond: [
        { $or: [{ $in: [`${p}paymentStatus`, ['paid', 'refunded']] }, { $in: [`${p}status`, NOT_PLACED] }, partialExpr(p)] }, 0,
        { $max: [0, { $subtract: [num(`${p}total`), partPaid(p)] }] },
    ],
});
/** What the order is worth as a sale (when it is sold): its total, or for a partial delivery what came in. */
export const saleExpr = (p = '$') => ({ $cond: [partialExpr(p), receivedExpr(p), num(`${p}total`)] });

/** The same rules for one order in code (list, print, challans, vendor pages): see the expressions above. */
export type Money = { total?: number; paymentStatus?: string; status?: string; advancePaid?: number; courierCollected?: number; courierOutcome?: string };
const n0 = (v: unknown) => Number(v) || 0;
export const isPartialOf = (o: Money) => o.courierOutcome === 'partial' && o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded';
export const isSoldOf = (o: Money) => !NOT_SOLD.includes(String(o.status)) && o.paymentStatus !== 'refunded';
export const receivedOf = (o: Money) => {
    if (o.paymentStatus === 'paid') return n0(o.total);
    if (o.paymentStatus === 'refunded') return 0;
    return Math.min(n0(o.total), n0(o.advancePaid) + n0(o.courierCollected));
};
export const dueOf = (o: Money) => {
    if (o.paymentStatus === 'paid' || o.paymentStatus === 'refunded' || NOT_PLACED.includes(String(o.status)) || isPartialOf(o)) return 0;
    return Math.max(0, n0(o.total) - n0(o.advancePaid) - n0(o.courierCollected));
};
/** The order's sale value: 0 when it is not sold; else its total, or for a partial delivery what came in. */
export const saleOf = (o: Money) => (!isSoldOf(o) ? 0 : isPartialOf(o) ? receivedOf(o) : n0(o.total));

/** The start of today in Dhaka, or of the Dhaka day `t` falls in. */
export const dhakaDay = (t = Date.now()) => new Date(Math.floor((t + OFFSET) / DAY) * DAY - OFFSET);
/** The start of this Dhaka month. */
export const dhakaMonth = (t = Date.now()) => {
    const d = new Date(t + OFFSET);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - OFFSET);
};
/** "2026-12-22" for the Dhaka day of `d`. */
export const ymd = (d: Date | number) => new Date(new Date(d).getTime() + OFFSET).toISOString().slice(0, 10);
