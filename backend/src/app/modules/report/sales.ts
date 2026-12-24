/**
 * ONE definition of the money words, used by every number staff see: Analytics, Payments,
 * Compare, the dashboard home page, Accounts, customers' and users' money.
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
 *   part return     — some of the goods came back (order.returnedAmount = what they were sold
 *                     for): the order stands, its sale is less by that amount, and so is what
 *                     was received, as far as money had come in.
 *
 *   came in / given back — the cash book's two words for one order (cameInOf, givenBackOf):
 *                     every taka that came in, whether or not some went back later, and every
 *                     taka that went back to the customer with the day it did. A whole return
 *                     gives back the goods, not the delivery charge; that charge stays as money
 *                     Karmo holds on an order that is no longer a sale. came in − given back =
 *                     what Karmo holds from the order (heldOf), and the cash book must show it.
 *
 *   a product's sales — what its pieces that stayed with the customer were really sold for
 *                     (pieces that came back leave the sale when their money is given back):
 *                     the line's money less its part of the order's discount (coupon, hand
 *                     discount), no delivery charge. For any dates, every product's sales
 *                     + the delivery charge in those sales = revenue (to the taka, but for rounding).
 *
 * Two ways to date a number, and each page says which one it shows:
 *   "these orders"    — by the day the order was placed. Sales, and Received / Still to collect
 *                       beside them (so sales = received + due), on Analytics, Compare, the
 *                       dashboard and Accounts' sales pages.
 *   "on these dates"  — by the day it happened: a parcel delivered (its last "delivered" step,
 *                       while it still stands delivered), money that came in (Payments, the
 *                       cash book). Analytics shows these too, under those words, so its
 *                       numbers can be put next to the dashboard's "Delivered today" and to Payments.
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
/** The order's total less what was given back for part of its goods. */
export const keptTotal = (p = '$') => ({ $max: [0, { $subtract: [num(`${p}total`), num(`${p}returnedAmount`)] }] });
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
        { $eq: [`${p}paymentStatus`, 'paid'] }, keptTotal(p),
        { $cond: [{ $eq: [`${p}paymentStatus`, 'refunded'] }, 0, { $max: [0, { $subtract: [{ $min: [num(`${p}total`), partPaid(p)] }, num(`${p}returnedAmount`)] }] }] },
    ],
});
/** Still to come for one order, if it stands; 0 once paid, refunded or delivered in part. */
export const dueExpr = (p = '$') => ({
    $cond: [
        { $or: [{ $in: [`${p}paymentStatus`, ['paid', 'refunded']] }, { $in: [`${p}status`, NOT_PLACED] }, partialExpr(p)] }, 0,
        { $max: [0, { $subtract: [keptTotal(p), receivedExpr(p)] }] },
    ],
});
/** What the order is worth as a sale (when it is sold): its total, or for a partial delivery what came in. */
export const saleExpr = (p = '$') => ({ $cond: [partialExpr(p), receivedExpr(p), keptTotal(p)] });

/** The same rules for one order in code (list, print, challans, vendor pages): see the expressions above. */
export type Money = { total?: number; paymentStatus?: string; status?: string; advancePaid?: number; courierCollected?: number; courierOutcome?: string; returnedAmount?: number };
const n0 = (v: unknown) => Number(v) || 0;
export const isPartialOf = (o: Money) => o.courierOutcome === 'partial' && o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded';
export const isSoldOf = (o: Money) => !NOT_SOLD.includes(String(o.status)) && o.paymentStatus !== 'refunded';
/** The order's total less the goods that came back. */
const keptOf = (o: Money) => Math.max(0, n0(o.total) - n0(o.returnedAmount));
export const receivedOf = (o: Money) => {
    if (o.paymentStatus === 'refunded') return 0;
    const came = o.paymentStatus === 'paid' ? n0(o.total) : Math.min(n0(o.total), n0(o.advancePaid) + n0(o.courierCollected));
    return Math.max(0, came - n0(o.returnedAmount));
};
export const dueOf = (o: Money) => {
    if (o.paymentStatus === 'paid' || o.paymentStatus === 'refunded' || NOT_PLACED.includes(String(o.status)) || isPartialOf(o)) return 0;
    return Math.max(0, keptOf(o) - receivedOf(o));
};
/**
 * The part of the order's total that will never come in although the order stands: the unpaid
 * rest of a partial delivery, or the goods that came back. 0 for every other order. The Orders
 * page shows it under the total, so a ৳3,500 order that brought ৳2,000 never reads "Settled".
 */
export const shortOf = (o: Money) => (NOT_PLACED.includes(String(o.status)) || o.paymentStatus === 'refunded'
    ? 0 : Math.max(0, n0(o.total) - (isPartialOf(o) ? receivedOf(o) : keptOf(o))));
/** Cash the courier asks for when the parcel goes out: the goods still in the order, less the advance. 0 once paid. */
export const toCollectOf = (o: Money) => {
    if (o.paymentStatus === 'paid' || o.paymentStatus === 'refunded') return 0;
    // Field by field, never a copy of `o`: it may be a database document, and a spread of one loses its fields.
    const advance = Math.max(0, Math.min(n0(o.total), n0(o.advancePaid)) - n0(o.returnedAmount));
    return Math.round(Math.max(0, keptOf(o) - advance));
};
/* ─── Came in and given back: one order as the cash book sees it ─────────── */

type Step = { status?: string; amount?: unknown; note?: unknown; createdAt?: unknown };
export type MoneyTrail = Money & { paidAt?: unknown; timeline?: Step[] | null };

/** Money that came in on the order, whether or not some of it was given back later. */
export const cameInOf = (o: MoneyTrail) => {
    const total = n0(o.total);
    const inParts = Math.min(total, n0(o.advancePaid) + n0(o.courierCollected));
    if (o.paymentStatus === 'paid') return total;
    // Refunded: all of it when it had been paid in full (paidAt is set only then), else the parts.
    if (o.paymentStatus === 'refunded') return o.paidAt ? total : inParts;
    return inParts;
};
/** What a step says was given back: its own figure, or (older steps) the "৳N given back" of its note. */
const backOnStep = (t: Step): number | null => {
    if (typeof t.amount === 'number' && Number.isFinite(t.amount)) return Math.max(0, t.amount);
    const m = String(t.note || '').match(/৳\s?([\d,]+)\s+given back/);
    return m ? Number(m[1].replace(/,/g, '')) : null;
};
const stepAt = (t?: Step) => (t?.createdAt ? new Date(t.createdAt as any) : null);
/**
 * Every time money went back to the customer, oldest first. Needs the order's timeline.
 *   part  (whole: false) — for some of the goods (Returns: each "part_refunded" step); the order stands.
 *   whole (whole: true)  — the payment was refunded ("refunded" / "payment_refunded"): the figure
 *                          written on that step (a whole return gives back the goods, not the
 *                          delivery charge), else everything still held.
 * Together never more than came in.
 */
export const givenBackOf = (o: MoneyTrail): { amount: number; at: Date | null; whole: boolean }[] => {
    const steps = o.timeline || [];
    const out: { amount: number; at: Date | null; whole: boolean }[] = [];
    let left = cameInOf(o);
    const give = (amount: number, at: Date | null, whole: boolean) => {
        const a = Math.min(left, Math.max(0, Math.round(amount)));
        if (a > 0) { out.push({ amount: a, at, whole }); left -= a; }
    };
    const parts = steps.filter((t) => t.status === 'part_refunded');
    if (parts.length) for (const t of parts) give(backOnStep(t) ?? 0, stepAt(t), false);
    // Older orders: no step of its own, only the amount on the order.
    else if (n0(o.returnedAmount) > 0) give(n0(o.returnedAmount), null, false);
    if (o.paymentStatus === 'refunded') {
        // The step that names the money: a later step can say ৳0 (the order's status set to
        // Refunded after its payment was already refunded), and that one gave nothing back.
        const all = steps.filter((t) => t.status === 'refunded' || t.status === 'payment_refunded');
        const last = [...all].reverse().find((t) => (backOnStep(t) || 0) > 0) || all[all.length - 1];
        const said = last ? backOnStep(last) : null;
        give(said && said > 0 ? said : left, stepAt(last), true);
    }
    return out;
};
/** Money Karmo holds from the order: what came in less what was given back. */
export const heldOf = (o: MoneyTrail) => cameInOf(o) - givenBackOf(o).reduce((a, g) => a + g.amount, 0);

/** What goods priced at `goods` were really sold for: their share of the order's discount taken off. */
export const goodsValue = (o: { subtotal?: number; discount?: number }, goods: number) =>
    Math.round(goods * (n0(o.subtotal) > 0 ? Math.max(0, n0(o.subtotal) - n0(o.discount)) / n0(o.subtotal) : 1));
/** The order's sale value: 0 when it is not sold; else its total, or for a partial delivery what came in. */
export const saleOf = (o: Money) => (!isSoldOf(o) ? 0 : isPartialOf(o) ? receivedOf(o) : Math.max(0, n0(o.total) - n0(o.returnedAmount)));

/*
 * A vendor's (marketplace's) order. The order itself counts like every other order: its sale,
 * what came in and what is due are saleOf / receivedOf / dueOf. On top of that the vendor
 * keeps a commission, saved line by line on the order when it was sold (order.vendorSnapshot,
 * from the price row or the campaign of that day; vendor.service figuresOf reads it). The two
 * functions below are the only places that turn those saved figures into money, so the vendor
 * pages, Accounts, Analytics and the dashboard always agree.
 */
type VendorLine = { quantity?: number; saleTotal?: number; commission?: number };
type VendorOrder = Money & { items?: { quantity?: number; returnedQty?: number }[] | null };
/**
 * What a vendor order's lines stand for now: the saved figures, for the part of each line that
 * is still sold. Pieces that came back and were paid back leave THEIR line, and a partial
 * delivery counts for the same part of every line: the rule Analytics uses for a product's
 * sales. Commission follows the sale: none on what was not sold in the end.
 */
export const vendorMoneyOf = (o: VendorOrder, fig: { lines?: VendorLine[] | null }) => {
    const backPaid = n0(o.returnedAmount) > 0;
    const kept = Math.max(0, n0(o.total) - n0(o.returnedAmount));
    const scale = isPartialOf(o) && kept > 0 ? Math.min(1, receivedOf(o) / kept) : 1;
    const lines = (fig.lines || []).map((l, i) => {
        const q = n0(l.quantity);
        const back = backPaid ? Math.min(q, n0(o.items?.[i]?.returnedQty)) : 0;
        const part = (q > 0 ? (q - back) / q : 1) * scale;
        const sale = Math.round(n0(l.saleTotal) * part);
        const commission = Math.min(sale, Math.round(n0(l.commission) * part));
        return { quantity: q - back, sale, commission, karmoGets: sale - commission, part };
    });
    const sum = (k: 'sale' | 'commission') => lines.reduce((a, l) => a + l[k], 0);
    const sale = sum('sale');
    const commission = sum('commission');
    return { lines, sale, commission, karmoGets: sale - commission, changed: lines.some((l) => l.part !== 1) };
};
/**
 * Who owes whom on one vendor order. `m` = the order's vendor money for the part still sold
 * (vendorMoneyOf; vendor.service figuresOf has already applied it to its totals).
 * `vendorCollected` = the marketplace took the customer's money (accounts.rules vendorCollectsOf).
 *   Vendor collected: the vendor owes Karmo everything the order was sold for (saleOf: the
 *     goods, the delivery charge, less any discount) less its commission.
 *   Karmo collected: Karmo owes the vendor its commission, on the money that really came in;
 *     the rest is pendingCommission, owed neither way until the customer pays.
 */
export const vendorLedgerOf = (o: VendorOrder, m: { sale: number; commission: number; karmoGets: number }, vendorCollected: boolean) => {
    const sale = saleOf(o);
    if (vendorCollected) {
        return { saleTotal: m.sale, commission: m.commission, payable: m.karmoGets, collectedBy: 'vendor' as const, karmoCollected: 0, owedToVendor: 0, owedByVendor: Math.max(0, sale - m.commission), pendingCommission: 0 };
    }
    const received = receivedOf(o);
    const owed = received <= 0 ? 0 : sale > 0 && received < sale ? Math.round((m.commission * received) / sale) : m.commission;
    return { saleTotal: m.sale, commission: m.commission, payable: m.karmoGets, collectedBy: 'karmo' as const, karmoCollected: received, owedToVendor: owed, owedByVendor: 0, pendingCommission: m.commission - owed };
};

/** The start of today in Dhaka, or of the Dhaka day `t` falls in. */
export const dhakaDay = (t = Date.now()) => new Date(Math.floor((t + OFFSET) / DAY) * DAY - OFFSET);
/** The start of this Dhaka month. */
export const dhakaMonth = (t = Date.now()) => {
    const d = new Date(t + OFFSET);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - OFFSET);
};
/** "2026-12-22" for the Dhaka day of `d`. */
export const ymd = (d: Date | number) => new Date(new Date(d).getTime() + OFFSET).toISOString().slice(0, 10);
