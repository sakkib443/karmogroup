import { paging } from '../../utils/paging';
import { Types } from 'mongoose';
import { AT_COURIER_ENTRY, Order, shownStatus } from '../order/order.model';
import { User } from '../user/user.model';
import { Inquiry } from '../inquiry/inquiry.model';
import { divisionOf, STAFF_ROLES } from '../../constants/roles';
import { PHONE_KEY, placeMatch, thanaMatch, vendorMatch } from '../order/order.service';
import { soldThroughVendors } from '../vendor/vendor.service';
import { Vendor } from '../vendor/vendor.model';
import { DAY, TZ, NOT_PLACED, CLOSED_UNSOLD, soldExpr, partialExpr, receivedExpr, dueExpr, saleExpr, keptTotal, dhakaDay, ymd } from './sales';

/**
 * Sales reports and staff activity, worked out from the orders for a date range (Dhaka
 * days). The numbers behind Analytics, Compare, Payments and Staff activity.
 * Super admin, admin, manager.
 */

// What a sale, revenue, money received and money due mean: see ./sales.ts (one definition for every page).

/** "2026-10-24" (Dhaka) → that day's start; a range of at most `cap` days (two years). */
export function rangeOf(q: Record<string, unknown>, cap = 730) {
    // A real calendar day only: "2026-13-01" is no date (and would read as 1970 in the database).
    const day = (s: unknown) => {
        const d = /^\d{4}-\d{2}-\d{2}$/.test(String(s)) ? new Date(`${s}T00:00:00+06:00`) : null;
        return d && !Number.isNaN(d.getTime()) ? d : null;
    };
    const todayStart = dhakaDay();
    const to = day(q.to) || todayStart;
    let from = day(q.from) || new Date(to.getTime() - 29 * DAY);
    if (from > to) from = to;
    if (to.getTime() - from.getTime() > cap * DAY) from = new Date(to.getTime() - cap * DAY);
    return { from, end: new Date(to.getTime() + DAY), days: Math.round((to.getTime() - from.getTime()) / DAY) + 1 };
}


/**
 * The parts of each product division (Foam: furniture, bed & automotive, footwear), sent by
 * Analytics from the website's menu. A line belongs to the part that sells its slug; a line
 * without one (typed in by phone) goes by the words in its name, first part that fits.
 */
type Part = { key: string; slugs: string[]; words: string[] };
type Line = { division?: string; slug?: string; name?: string };

function partsOf(q: Record<string, unknown>): Record<string, Part[]> {
    const raw = String(q.parts || '');
    if (!raw || raw.length > 12000) return {};
    const strings = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).toLowerCase()) : []);
    try {
        const all = JSON.parse(raw) as Record<string, any[]>;
        return Object.fromEntries(Object.entries(all).map(([division, list]) => [division, (Array.isArray(list) ? list : []).map((p) => ({ key: String(p?.key || ''), slugs: strings(p?.slugs), words: strings(p?.words) }))]));
    } catch {
        return {};
    }
}

function partOf(line: Line, parts: Part[] = []): string {
    const slug = String(line.slug || '').toLowerCase();
    const bySlug = slug && parts.find((p) => p.slugs.includes(slug));
    if (bySlug) return bySlug.key;
    const name = ` ${String(line.name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
    return parts.find((p) => p.words.some((w) => name.includes(` ${w} `)))?.key || '';
}

/** One order line as a key the database can compare: division, slug and name. */
const LINE_KEY = (item: string) => ({ $concat: [{ $ifNull: [`${item}.division`, ''] }, '|', { $ifNull: [`${item}.slug`, ''] }, '|', { $ifNull: [`${item}.name`, ''] }] });
/** Pieces of a line that stayed with the customer (part returns taken off). */
const KEPT_QTY = (item: string) => ({ $max: [0, { $subtract: [{ $ifNull: [`${item}.quantity`, 0] }, { $ifNull: [`${item}.returnedQty`, 0] }] }] });
const LINE_VALUE = (item: string) => ({ $ifNull: [`${item}.total`, { $multiply: [`${item}.price`, `${item}.quantity`] }] });
/**
 * A product's sales for one line (report/sales.ts): the pieces that stayed (once the money for the
 * ones that came back is given back), less the line's part
 * of the order's discount (`_discountShare`, set by SHARE_STAGES); for a partial delivery, the
 * same part of it as of the whole order (`_goodsScale`). Needs SHARE_STAGES before it.
 */
const NET_VALUE = (item: string) => ({
    $round: [{
        $multiply: [
            // Pieces that came back leave the sale when their money is given back (order.returnedAmount),
            // not before: until then the order's sale stands in full, and so do its lines.
            {
                $cond: [
                    { $gt: [{ $ifNull: ['$returnedAmount', 0] }, 0] },
                    { $divide: [{ $multiply: [{ $subtract: [LINE_VALUE(item), { $ifNull: [`${item}._discountShare`, 0] }] }, KEPT_QTY(item)] }, { $max: [1, { $ifNull: [`${item}.quantity`, 1] }] }] },
                    { $subtract: [LINE_VALUE(item), { $ifNull: [`${item}._discountShare`, 0] }] },
                ],
            },
            { $ifNull: ['$_goodsScale', 1] },
        ],
    }, 0],
});
const NET_LINES = { $sum: { $map: { input: { $ifNull: ['$items', []] }, as: 'i', in: NET_VALUE('$$i') } } };

/**
 * Sets `amount`, the money an order counts for. With a product picked, only that product's
 * lines are kept, so `amount` is their money and not the whole order's.
 */
async function productStages(q: Record<string, unknown>, from: Date, end: Date, parts: Record<string, Part[]>): Promise<any[]> {
    return lineStages(q, from, end, parts);
}

/**
 * The whole order: `_part` = 1, and `amount` its total, or what it is worth as a sale when it
 * was delivered in part or part of its goods came back (report/sales.ts saleExpr). With a
 * product picked (lineStages) `amount` is that product's sales and `_part` their share of the
 * order's sale; received and due are shared out by `_part` (see `share`).
 */
const SALE_STAGES = [
    { $addFields: { _part: { $cond: [{ $gt: ['$total', 0] }, { $divide: ['$amount', '$total'] }, 0] } } },
    { $addFields: { amount: { $cond: [{ $or: [partialExpr(), { $gt: [{ $ifNull: ['$returnedAmount', 0] }, 0] }] }, { $multiply: [saleExpr(), '$_part'] }, '$amount'] } } },
];

/**
 * The order discount shared out over ALL its lines in proportion to their money (each line gets
 * `_discountShare`), so a product's sales are after its part of the discount. Shares are rounded
 * on the running sum, so the parts add up to the discount exactly.
 */
const SHARE_STAGES = (() => {
    const disc = { $ifNull: ['$discount', 0] };
    return [
        {
            $addFields: {
                _lines: { $sum: { $map: { input: { $ifNull: ['$items', []] }, as: 'i', in: LINE_VALUE('$$i') } } },
                _goodsScale: { $cond: [{ $and: [partialExpr(), { $gt: [keptTotal(), 0] }] }, { $divide: [saleExpr(), keptTotal()] }, 1] },
            },
        },
        {
            $addFields: {
                items: {
                    $let: {
                        vars: {
                            shared: {
                                $reduce: {
                                    input: { $ifNull: ['$items', []] },
                                    initialValue: { cum: 0, prev: 0, out: [] },
                                    in: {
                                        $let: {
                                            vars: { cum: { $add: ['$$value.cum', LINE_VALUE('$$this')] } },
                                            in: {
                                                $let: {
                                                    vars: { upTo: { $cond: [{ $gt: ['$_lines', 0] }, { $round: [{ $divide: [{ $multiply: [disc, '$$cum'] }, '$_lines'] }, 0] }, 0] } },
                                                    in: {
                                                        cum: '$$cum', prev: '$$upTo',
                                                        out: { $concatArrays: ['$$value.out', [{ $mergeObjects: ['$$this', { _discountShare: { $subtract: ['$$upTo', '$$value.prev'] } }] }]] },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                        in: '$$shared.out',
                    },
                },
            },
        },
        { $project: { _lines: 0 } },
    ];
})();

async function lineStages(q: Record<string, unknown>, from: Date, end: Date, parts: Record<string, Part[]>): Promise<any[]> {
    if (!q.division || q.division === 'all') return [...SHARE_STAGES, { $addFields: { amount: '$total' } }, ...SALE_STAGES];
    const division = divisionOf(q.division);
    const part = String(q.part || '');
    const lines = await Order.aggregate([
        { $match: { createdAt: { $gte: from, $lt: end } } }, { $unwind: '$items' },
        { $group: { _id: { division: '$items.division', slug: '$items.slug', name: '$items.name' } } },
    ]);
    const keys = lines.map((x: any) => x._id as Line)
        .filter((l) => divisionOf(l.division) === division && (!part || partOf(l, parts[division]) === part))
        .map((l) => `${l.division || ''}|${l.slug || ''}|${l.name || ''}`);
    return [
        ...SHARE_STAGES,
        // Only that product's lines are kept (after the discount was shared out over all of them).
        { $addFields: { items: { $filter: { input: '$items', as: 'i', cond: { $in: [LINE_KEY('$$i'), keys] } } } } },
        { $match: { 'items.0': { $exists: true } } },
        // Its sales, and the part of the whole order's sale they are (for received and due).
        { $addFields: { amount: NET_LINES } },
        { $addFields: { _part: { $cond: [{ $gt: [saleExpr(), 0] }, { $divide: ['$amount', saleExpr()] }, 0] } } },
    ];
}

/** Analytics filters besides the product: channel, vendor, payment method, place (division / district terms), thana, delivery zone. */
function salesFilter(q: Record<string, unknown>) {
    const and: Record<string, any>[] = [];
    if (q.source && q.source !== 'all') and.push(q.source === 'website' ? { source: { $in: ['website', null] } } : { source: String(q.source) });
    if (q.paymentMethod && q.paymentMethod !== 'all') and.push({ paymentMethod: String(q.paymentMethod) });
    for (const m of [vendorMatch(q.vendor), placeMatch(q.places, true), thanaMatch(q.thana), placeMatch(q.zonePlaces, true)]) if (m) and.push(m);
    return and;
}

/** Rows grouped by `$vendor` → who sold it: Karmo itself ('website'), or a vendor by name and colour. */
async function sellersOf(rows: any[]) {
    const found: any[] = await Vendor.find({ _id: { $in: rows.map((x) => x._id).filter(Boolean) } }).select('name color').lean();
    return rows.map(({ _id, name, ...x }: any) => {
        const v = _id ? found.find((y) => String(y._id) === String(_id)) : null;
        return { key: _id ? String(_id) : 'website', name: _id ? v?.name || name || 'Vendor' : 'Karmo', color: _id ? v?.color || '#4F46E5' : '#d44348', ...x };
    });
}

/** `from=all` starts at the first order ever placed. */
async function analyticsRange(q: Record<string, unknown>) {
    if (q.from !== 'all') return rangeOf(q);
    const first = await Order.findOne().sort({ createdAt: 1 }).select('createdAt').lean<{ createdAt: Date }>();
    return rangeOf({ ...q, from: first ? ymd(first.createdAt) : undefined }, 7300);
}

const SOLD = soldExpr();
/**
 * An order-level amount (received, due) for the part of the order that counts: the whole of
 * it, or with a product picked the share of that product's lines in the order's total.
 */
const share = (orderAmount: unknown) => ({ $multiply: [orderAmount, '$_part'] });
/** Came back, or the money was given back (a refunded payment on an order that was sold is no sale). */
const BACK = { $or: [{ $in: ['$status', ['returned', 'refunded']] }, { $and: [{ $eq: ['$paymentStatus', 'refunded'] }, { $not: [{ $in: ['$status', ['cancelled', 'pending', 'hold']] }] }] }] };
const moneyIf = (cond: unknown, field: unknown = '$amount') => ({ $sum: { $cond: [cond, field, 0] } });
const countIf = (cond: unknown) => ({ $sum: { $cond: [cond, 1, 0] } });

/**
 * Money by the day it came in or went back ("on these dates", report/sales.ts): one row per
 * payment of an order, as `events` = { kind: advance | paid | collected | refunded, amount, at }.
 * An advance is dated by when it was entered; the rest when the order is paid (the delivery day
 * for cash the courier collects, the payment day for bKash / Nagad / card); cash from a partial
 * delivery on the delivery day; a refund on the day it was recorded. `and` narrows the orders.
 * Payments lists these rows; Analytics adds them up as "came in on these dates".
 */
function paymentEvents(from: Date, end: Date, and: Record<string, any>[] = []): any[] {
    const total = { $max: [0, { $subtract: [{ $ifNull: ['$total', 0] }, { $ifNull: ['$returnedAmount', 0] }] }] };
    // Each part capped so they add up to receivedExpr: advance ≤ total, the rest ≤ what is left.
    const advance = { $min: [{ $ifNull: ['$advancePaid', 0] }, total] };
    const rest = { $max: [0, { $subtract: [total, advance] }] };
    const lastAt = (kinds: string[]) => ({ $last: { $map: { input: { $filter: { input: { $ifNull: ['$timeline', []] }, cond: { $in: ['$$this.status', kinds] } } }, in: '$$this.createdAt' } } });
    // A refunded order: what had come in before, and what its refund step says went back.
    const cameIn = { $cond: ['$wasPaid', total, { $min: [total, { $add: [{ $ifNull: ['$advancePaid', 0] }, { $ifNull: ['$courierCollected', 0] }] }] }] };
    const saidBack = { $last: { $map: { input: { $filter: { input: { $ifNull: ['$timeline', []] }, cond: { $and: [{ $in: ['$$this.status', ['refunded', 'payment_refunded']] }, { $gt: ['$$this.amount', 0] }] } } }, in: '$$this.amount' } } };

    return [
        { $match: { $and: [{ $or: [{ paymentStatus: { $in: ['paid', 'refunded'] } }, { advancePaid: { $gt: 0 } }, { courierCollected: { $gt: 0 } }] }, ...and] } },
        {
            $addFields: {
                paidAt: {
                    $cond: [
                        { $eq: ['$paymentMethod', 'cod'] },
                        { $ifNull: [lastAt(['delivered']), { $ifNull: ['$paidAt', '$updatedAt'] }] },
                        { $ifNull: ['$paidAt', '$createdAt'] },
                    ],
                },
                advanceAt: { $ifNull: [lastAt(['payment_advance']), '$createdAt'] },
                // Cash from a partial delivery: the day the courier delivered.
                collectedAt: { $ifNull: [lastAt(['delivered']), '$updatedAt'] },
                // Was it paid in full before the refund? (paidAt is set only when it was.)
                wasPaid: { $gt: ['$paidAt', null] },
                // A refund: the day it was recorded.
                refundedAt: { $ifNull: [lastAt(['refunded', 'payment_refunded']), '$updatedAt'] },
                // Which part of Received the money belongs to (see above).
                part: { $cond: [SOLD, 'sold', { $cond: [{ $in: ['$status', CLOSED_UNSOLD] }, 'unrefunded', 'unconfirmed'] }] },
            },
        },
        {
            $addFields: {
                events: {
                    $concatArrays: [
                        { $cond: [{ $and: [{ $gt: [advance, 0] }, { $ne: ['$paymentStatus', 'refunded'] }] }, [{ kind: 'advance', amount: advance, at: '$advanceAt' }], []] },
                        { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, [{ kind: 'paid', amount: rest, at: '$paidAt' }], []] },
                        // Delivered in part: the cash the courier reports, on the delivery day; the order stays unpaid.
                        { $cond: [{ $and: [{ $not: [{ $in: ['$paymentStatus', ['paid', 'refunded']] }] }, { $gt: [{ $ifNull: ['$courierCollected', 0] }, 0] }] }, [{ kind: 'collected', amount: { $min: ['$courierCollected', rest] }, at: '$collectedAt' }], []] },
                        // Given back: the figure written on the refund step (a whole return gives back the
                        // goods, not the delivery charge — report/sales.ts givenBackOf, the cash book's own
                        // rule); older steps without one: what had come in — the whole total if it was paid,
                        // else the advance and courier cash. Never more than had come in.
                        {
                            $cond: [{ $eq: ['$paymentStatus', 'refunded'] }, [{
                                kind: 'refunded', at: '$refundedAt',
                                amount: { $min: [cameIn, { $max: [0, { $ifNull: [saidBack, cameIn] }] }] },
                            }], []],
                        },
                    ],
                },
            },
        },
        { $unwind: '$events' },
        { $match: { 'events.at': { $gte: from, $lt: end }, 'events.amount': { $gt: 0 } } },
    ];
}
const RECEIVED_KINDS = ['advance', 'paid', 'collected'];

/**
 * Parcels delivered "on these dates" (report/sales.ts): the last "delivered" step falls in the
 * dates and the order still stands delivered, whatever day it was ordered. One rule for the
 * dashboard's "Delivered today" and Analytics' "delivered on these dates".
 */
async function deliveredOn(from: Date, end: Date, and: Record<string, any>[] = []) {
    const [d] = await Order.aggregate([
        { $match: { $and: [{ status: 'delivered', timeline: { $elemMatch: { status: 'delivered', createdAt: { $gte: from, $lt: end } } } }, ...and] } },
        { $addFields: { _at: { $last: { $map: { input: { $filter: { input: '$timeline', cond: { $eq: ['$$this.status', 'delivered'] } } }, in: '$$this.createdAt' } } } } },
        { $match: { _at: { $gte: from, $lt: end } } },
        { $group: { _id: null, n: { $sum: 1 }, value: { $sum: saleExpr() } } },
    ]);
    return { n: d?.n || 0, value: d?.value || 0 };
}

const ReportService = {
    async sales(q: Record<string, unknown>, opts: { onDates?: boolean } = {}) {
        const { from, end, days } = await analyticsRange(q);
        const filters = salesFilter(q);
        const [sold, money, count] = [SOLD, moneyIf, countIf];
        const parts = partsOf(q);
        // The dates to compare with: the ones the page asks for (Analytics sends periodBefore, the
        // rule Compare's "the time before" uses: the same days of last month for "This month"…),
        // else the same number of days just before. Never dates that are not before the ones
        // shown, nor further back than two years and a bit.
        const dayRx = /^\d{4}-\d{2}-\d{2}$/;
        const asked = dayRx.test(String(q.beforeFrom)) && dayRx.test(String(q.beforeTo)) ? rangeOf({ from: q.beforeFrom, to: q.beforeTo }) : null;
        const before = asked && asked.end <= from && from.getTime() - asked.from.getTime() <= 800 * DAY && String(q.beforeFrom) === ymd(asked.from)
            ? asked : { from: new Date(from.getTime() - days * DAY), end: from };
        const prevFrom = before.from;
        const [product, sellable] = await Promise.all([productStages(q, prevFrom, end, parts), Order.distinct('items.division')]);

        const [r] = await Order.aggregate([
            { $match: { createdAt: { $gte: from, $lt: end }, ...(filters.length ? { $and: filters } : {}) } },
            ...product,
            {
                $facet: {
                    totals: [{
                        $group: {
                            _id: null,
                            orders: { $sum: 1 },
                            sold: count(sold), soldValue: money(sold),
                            delivered: count({ $eq: ['$status', 'delivered'] }), deliveredValue: money({ $eq: ['$status', 'delivered'] }),
                            cancelled: count({ $eq: ['$status', 'cancelled'] }), cancelledValue: money({ $eq: ['$status', 'cancelled'] }),
                            returned: count(BACK), returnedValue: money(BACK),
                            pending: count({ $eq: ['$status', 'pending'] }), pendingValue: money({ $eq: ['$status', 'pending'] }),
                            hold: count({ $eq: ['$status', 'hold'] }), holdValue: money({ $eq: ['$status', 'hold'] }),
                            // Money that has come in for the sales: paid in full (online, or cash the
                            // courier collected) or the advance so far. due = what is still to come.
                            earned: money(sold, share(receivedExpr())),
                            due: money(sold, share(dueExpr())),
                            pieces: money(sold, { $subtract: [{ $sum: '$items.quantity' }, { $sum: '$items.returnedQty' }] }),
                            discount: money(sold, { $ifNull: ['$discount', 0] }),
                            // The delivery charge in these sales (for a partial delivery, the same part of it as of the order): goods + shipping = soldValue.
                            shipping: money(sold, { $round: [{ $multiply: [{ $ifNull: ['$shippingCost', 0] }, { $ifNull: ['$_goodsScale', 1] }] }, 0] }),
                            // The products in these sales (after discount, no delivery): what "By product type" adds up to.
                            goods: money(sold, NET_LINES),
                        },
                    }],
                    daily: [{
                        $group: {
                            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } },
                            orders: { $sum: 1 }, sold: count(sold), revenue: money(sold),
                            delivered: count({ $eq: ['$status', 'delivered'] }), cancelled: count({ $eq: ['$status', 'cancelled'] }),
                        },
                    }],
                    // The chart of one or two days: the same orders by the hour.
                    ...(days <= 2 ? {
                        hourly: [{ $group: { _id: { $dateToString: { format: '%Y-%m-%dT%H', date: '$createdAt', timezone: TZ } }, orders: { $sum: 1 }, revenue: money(sold) } }],
                    } : {}),
                    divisions: [
                        { $match: { $expr: sold } },
                        { $unwind: '$items' },
                        { $group: { _id: { division: '$items.division', slug: '$items.slug', name: '$items.name' }, pieces: { $sum: KEPT_QTY('$items') }, value: { $sum: NET_VALUE('$items') } } },
                    ],
                    products: [
                        { $match: { $expr: sold } },
                        { $unwind: '$items' },
                        { $group: { _id: '$items.name', pieces: { $sum: KEPT_QTY('$items') }, value: { $sum: NET_VALUE('$items') } } },
                        { $sort: { value: -1 } }, { $limit: 10 },
                    ],
                    sources: [{ $group: { _id: { $ifNull: ['$source', 'website'] }, orders: { $sum: 1 }, value: money(sold) } }],
                    sellers: [{ $group: { _id: { $ifNull: ['$vendor', null] }, name: { $last: '$vendorName' }, orders: { $sum: 1 }, value: money(sold) } }],
                    payments: [{ $group: { _id: '$paymentMethod', orders: { $sum: 1 }, value: money(sold) } }],
                    // Who brought the sale in: orders taken by phone (createdBy) and orders confirmed (confirmedBy).
                    taken: [
                        { $match: { source: 'manual', 'createdBy.id': { $exists: true } } },
                        { $group: { _id: '$createdBy.id', name: { $last: '$createdBy.name' }, role: { $last: '$createdBy.role' }, orders: { $sum: 1 }, value: money(sold), delivered: count({ $eq: ['$status', 'delivered'] }) } },
                    ],
                    confirmed: [
                        { $match: { 'confirmedBy.id': { $exists: true } } },
                        { $group: { _id: '$confirmedBy.id', name: { $last: '$confirmedBy.name' }, role: { $last: '$confirmedBy.role' }, orders: { $sum: 1 }, value: money(sold), delivered: count({ $eq: ['$status', 'delivered'] }) } },
                    ],
                    // Each order ONCE for each staff member who had a hand in it: a phone order taken
                    // and confirmed by the same person is one sale of theirs, not two.
                    hands: [
                        {
                            $project: {
                                amount: 1, status: 1, paymentStatus: 1,
                                who: {
                                    $setUnion: [
                                        { $cond: [{ $and: [{ $eq: ['$source', 'manual'] }, { $gt: ['$createdBy.id', null] }] }, [{ $toString: '$createdBy.id' }], []] },
                                        { $cond: [{ $gt: ['$confirmedBy.id', null] }, [{ $toString: '$confirmedBy.id' }], []] },
                                    ],
                                },
                            },
                        },
                        { $unwind: '$who' },
                        { $group: { _id: '$who', orders: { $sum: 1 }, value: money(sold), delivered: count({ $eq: ['$status', 'delivered'] }) } },
                    ],
                },
            },
        ]);

        const t = r.totals[0] || { orders: 0, sold: 0, soldValue: 0, delivered: 0, deliveredValue: 0, cancelled: 0, cancelledValue: 0, returned: 0, returnedValue: 0, pending: 0, pendingValue: 0, hold: 0, holdValue: 0, earned: 0, due: 0, pieces: 0, discount: 0, shipping: 0, goods: 0 };
        // Shares of an order's money can leave paisa; whole taka, with received + due = sales.
        t.earned = Math.round(t.earned); t.due = t.soldValue - t.earned;

        // The same length of time just before, with the same filters — for the ▲ / ▼ on each number.
        const [p] = await Order.aggregate([
            { $match: { createdAt: { $gte: before.from, $lt: before.end }, ...(filters.length ? { $and: filters } : {}) } },
            ...product,
            {
                $group: {
                    _id: null, orders: { $sum: 1 }, sold: count(sold), soldValue: money(sold),
                    delivered: count({ $eq: ['$status', 'delivered'] }), deliveredValue: money({ $eq: ['$status', 'delivered'] }),
                    cancelled: count({ $eq: ['$status', 'cancelled'] }), returned: count(BACK),
                },
            },
        ]);
        // "On these dates" (report/sales.ts): by the day it happened, whatever day it was ordered,
        // with the same filters. Not with a product picked: a delivery or a payment is the whole order's.
        const whole = opts.onDates !== false && (!q.division || q.division === 'all');
        const [deliveredNow, cash] = whole ? await Promise.all([
            deliveredOn(from, end, filters),
            Order.aggregate([...paymentEvents(from, end, filters), { $group: { _id: { $in: ['$events.kind', RECEIVED_KINDS] }, n: { $sum: 1 }, value: { $sum: '$events.amount' } } }]),
        ]) : [null, null];
        // Sold through marketplaces: part of the totals above (a vendor's order is an order like any
        // other), shown apart with the vendors' commission. null with a product picked.
        const vendors = whole ? await soldThroughVendors({ createdAt: { $gte: from, $lt: end }, ...(filters.length ? { $and: filters } : {}) }) : null;
        const cashOf = (isReceived: boolean) => Math.round((cash as any[] | null)?.find((x) => x._id === isReceived)?.value || 0);
        const previous = p ? { ...p, _id: undefined, average: p.sold ? Math.round(p.soldValue / p.sold) : 0 } : { orders: 0, sold: 0, soldValue: 0, delivered: 0, deliveredValue: 0, cancelled: 0, returned: 0, average: 0 };
        delete t._id;
        const byDay = new Map(r.daily.map((d: any) => [d._id, d]));
        const daily = Array.from({ length: days }, (_, i) => {
            const date = ymd(new Date(from.getTime() + i * DAY));
            const d: any = byDay.get(date) || {};
            return { date, orders: d.orders || 0, sold: d.sold || 0, revenue: d.revenue || 0, delivered: d.delivered || 0, cancelled: d.cancelled || 0 };
        });

        // One or two days: every hour from the first midnight, also the empty ones, up to now (two at
        // least, to draw a line).
        const byHour = new Map<string, any>((r.hourly || []).map((h: any) => [h._id, h]));
        const passed = Math.floor((Math.min(Date.now(), end.getTime() - 1) - from.getTime()) / 3600e3) + 1;
        const hourly: { date: string; orders: number; revenue: number }[] = days > 2 ? [] : Array.from({ length: Math.max(2, passed) }, (_, i) => {
            const date = `${ymd(new Date(from.getTime() + i * 3600e3))}T${String(i % 24).padStart(2, '0')}`;
            const h = byHour.get(date);
            return { date, orders: h?.orders || 0, revenue: h?.revenue || 0 };
        });

        // One row per staff member: what they took by phone and what they confirmed.
        const staff = new Map<string, any>();
        const row = (x: any) => {
            const id = String(x._id);
            if (!staff.has(id)) staff.set(id, { id, name: x.name || '', role: x.role || '', taken: 0, takenValue: 0, confirmed: 0, confirmedValue: 0, delivered: 0, orders: 0, value: 0 });
            return staff.get(id);
        };
        for (const x of r.taken) { const s = row(x); s.taken = x.orders; s.takenValue = x.value; }
        for (const x of r.confirmed) { const s = row(x); s.confirmed = x.orders; s.confirmedValue = x.value; }
        // `orders`, `value`, `delivered`: each order once (taken + confirmed by the same person is one order).
        for (const x of r.hands) { const s = staff.get(String(x._id)); if (s) { s.orders = x.orders; s.value = x.value; s.delivered = x.delivered; } }

        // Sales by division, and by part inside it.
        type Sum = { pieces: number; value: number };
        const divMap = new Map<string, Sum & { parts: Map<string, Sum> }>();
        for (const d of r.divisions) {
            const k = divisionOf(d._id.division);
            const v = divMap.get(k) || { pieces: 0, value: 0, parts: new Map<string, Sum>() };
            const key = partOf(d._id, parts[k]);
            const p2 = v.parts.get(key) || { pieces: 0, value: 0 };
            v.pieces += d.pieces; v.value += d.value; p2.pieces += d.pieces; p2.value += d.value;
            v.parts.set(key, p2); divMap.set(k, v);
        }
        const byValue = (a: Sum, b: Sum) => b.value - a.value;

        return {
            from: ymd(from), to: ymd(new Date(end.getTime() - DAY)), days,
            totals: { ...t, average: t.sold ? Math.round(t.soldValue / t.sold) : 0 },
            // null with a product picked.
            onDates: whole ? { delivered: deliveredNow!.n, deliveredValue: deliveredNow!.value, received: cashOf(true), refunded: cashOf(false) } : null,
            // Empty over more than two days.
            hourly,
            previous: { from: ymd(before.from), to: ymd(new Date(before.end.getTime() - DAY)), ...previous },
            daily,
            divisions: [...divMap.entries()].map(([division, v]) => ({ division, pieces: v.pieces, value: v.value, parts: [...v.parts.entries()].map(([part, x]) => ({ part, ...x })).sort(byValue) })).sort(byValue),
            // Every division that was ever ordered, for the product filter.
            sellable: [...new Set(sellable.map((d: unknown) => divisionOf(d)))],
            products: r.products.map((p: any) => ({ name: p._id, pieces: p.pieces, value: p.value })),
            sources: r.sources.map((s: any) => ({ source: s._id, orders: s.orders, value: s.value })),
            // Karmo's own orders and each vendor's, by the page's filters (a product picked: its sales only).
            sellers: (await sellersOf(r.sellers)).sort(byValue as any) as { key: string; name: string; color: string; orders: number; value: number }[],
            vendors,
            payments: r.payments.map((s: any) => ({ method: s._id || 'cod', orders: s.orders, value: s.value })),
            staff: [...staff.values()].sort((a, b) => b.value - a.value || b.orders - a.orders),
        };
    },

    /**
     * Every order behind Analytics' numbers, newest first: all of them for its Excel download, or
     * one page (`page`, `limit`) of one step (`status`, several with commas) for the list on screen. `amount` is the money it counts for:
     * with a product picked, that product's lines only.
     */
    async orders(q: Record<string, unknown>) {
        const { from, end } = await analyticsRange(q);
        const filters = salesFilter(q);
        const product = await productStages(q, from, end, partsOf(q));
        if (q.status) filters.push({ status: { $in: String(q.status).split(',').flatMap((s) => (s === 'courier_entry' ? AT_COURIER_ENTRY : [s])) } });
        const limit = Math.min(100, Math.floor(Number(q.limit)) || 0);
        const skip = limit > 0 ? (Math.max(1, Math.floor(Number(q.page)) || 1) - 1) * limit : 0;
        const rows = await Order.aggregate([
            { $match: { createdAt: { $gte: from, $lt: end }, ...(filters.length ? { $and: filters } : {}) } },
            ...product,
            { $sort: { createdAt: -1, _id: -1 } }, ...(skip ? [{ $skip: skip }] : []), { $limit: limit > 0 ? limit : 20000 },
            {
                $project: {
                    _id: 1, orderId: 1, createdAt: 1, status: 1, paymentMethod: 1, paymentStatus: 1, amount: 1, total: 1,
                    delivery: { $ifNull: ['$shippingCost', 0] }, discount: { $ifNull: ['$discount', 0] }, source: { $ifNull: ['$source', 'website'] },
                    vendor: { $ifNull: ['$vendorName', ''] }, vendorOrderId: { $ifNull: ['$vendorOrderId', ''] },
                    name: '$shippingAddress.fullName', phone: '$shippingAddress.phone', city: '$shippingAddress.city', area: '$shippingAddress.area', address: '$shippingAddress.address',
                    items: { $map: { input: '$items', as: 'i', in: { name: '$$i.name', quantity: '$$i.quantity' } } },
                },
            },
        ]);
        return { from: ymd(from), to: ymd(new Date(end.getTime() - DAY)), rows: rows.map((o: any) => ({ ...o, status: shownStatus(o.status) })) };
    },

    /**
     * The rest of Analytics, same dates and filters as `sales`: who buys (by phone), every
     * product sold, where orders go, when they come in, where they stand and why they are
     * cancelled. `order=asc` lists the customers who bought least first, `rank=value` by money.
     */
    async breakdown(q: Record<string, unknown>) {
        const { from, end } = await analyticsRange(q);
        const filters = salesFilter(q);
        const parts = partsOf(q);
        const product = await productStages(q, from, end, parts);
        const dir = q.order === 'asc' ? 1 : -1;
        const value = moneyIf(SOLD);
        // What the Compare page shows for a place, a customer, a channel or a payment method.
        const counts = { n: { $sum: 1 }, value, sold: countIf(SOLD), delivered: countIf({ $eq: ['$status', 'delivered'] }), cancelled: countIf({ $eq: ['$status', 'cancelled'] }) };
        const limit = Math.min(5000, Math.max(1, Number(q.limit) || 200));
        const [r] = await Order.aggregate([
            { $match: { createdAt: { $gte: from, $lt: end }, ...(filters.length ? { $and: filters } : {}) } },
            ...product,
            {
                $facet: {
                    customers: [
                        { $sort: { createdAt: 1 } },
                        { $group: { _id: PHONE_KEY, ...counts, name: { $last: '$shippingAddress.fullName' }, first: { $first: '$createdAt' }, last: { $last: '$createdAt' } } },
                        { $match: { _id: { $ne: '' } } },
                        { $sort: q.rank === 'value' ? { value: dir, n: dir, _id: 1 } : { n: dir, value: dir, _id: 1 } },
                        { $limit: limit },
                    ],
                    customerCounts: [
                        { $group: { _id: PHONE_KEY, n: { $sum: 1 }, value } },
                        { $match: { _id: { $ne: '' } } },
                        { $group: { _id: null, unique: { $sum: 1 }, repeat: countIf({ $gte: ['$n', 2] }), orders: { $sum: '$n' }, value: { $sum: '$value' }, repeatValue: { $sum: { $cond: [{ $gte: ['$n', 2] }, '$value', 0] } } } },
                    ],
                    places: [
                        { $group: { _id: { city: { $trim: { input: { $ifNull: ['$shippingAddress.city', ''] } } }, area: { $trim: { input: { $ifNull: ['$shippingAddress.area', ''] } } } }, ...counts } },
                        { $sort: { n: -1 } }, { $limit: 3000 },
                    ],
                    products: [
                        { $match: { $expr: SOLD } }, { $unwind: '$items' },
                        { $group: { _id: { division: '$items.division', slug: '$items.slug', name: '$items.name' }, orders: { $addToSet: '$_id' }, pieces: { $sum: KEPT_QTY('$items') }, value: { $sum: NET_VALUE('$items') } } },
                        { $project: { orders: 1, pieces: 1, value: 1 } },
                    ],
                    sources: [{ $group: { _id: { $ifNull: ['$source', 'website'] }, ...counts } }],
                    sellers: [{ $group: { _id: { $ifNull: ['$vendor', null] }, name: { $last: '$vendorName' }, ...counts } }],
                    payments: [{ $group: { _id: { $ifNull: ['$paymentMethod', 'cod'] }, ...counts } }],
                    byStatus: [{ $group: { _id: { $cond: [{ $in: ['$status', AT_COURIER_ENTRY] }, 'courier_entry', '$status'] }, n: { $sum: 1 } } }, { $sort: { n: -1 } }],
                    byHour: [{ $group: { _id: { $hour: { date: '$createdAt', timezone: TZ } }, n: { $sum: 1 } } }],
                    byWeekday: [{ $group: { _id: { $dayOfWeek: { date: '$createdAt', timezone: TZ } }, n: { $sum: 1 } } }],
                    cancelReasons: [
                        { $match: { status: 'cancelled' } },
                        { $group: { _id: { $trim: { input: { $ifNull: ['$cancelReason', ''] } } }, n: { $sum: 1 } } },
                        { $sort: { n: -1 } }, { $limit: 10 },
                    ],
                    coupons: [
                        { $unwind: '$couponCodes' },
                        { $group: { _id: { $toUpper: '$couponCodes' }, n: { $sum: 1 } } },
                        { $sort: { n: -1 } }, { $limit: 10 },
                    ],
                },
            },
        ]);

        // One row per product name; the same name may have been saved with and without its slug.
        const products = new Map<string, { name: string; division: string; part: string; pieces: number; value: number; ids: Set<string> }>();
        for (const x of r.products) {
            const division = divisionOf(x._id.division);
            const key = `${division}|${x._id.name}`;
            const row = products.get(key) || { name: x._id.name, division, part: '', pieces: 0, value: 0, ids: new Set<string>() };
            row.part = row.part || partOf(x._id, parts[division]);
            row.pieces += x.pieces; row.value += x.value;
            for (const id of x.orders) row.ids.add(String(id));
            products.set(key, row);
        }
        // The same by division; an order with two products of one division counts once.
        const types = new Map<string, { pieces: number; value: number; ids: Set<string> }>();
        for (const p of products.values()) {
            const row = types.get(p.division) || { pieces: 0, value: 0, ids: new Set<string>() };
            row.pieces += p.pieces; row.value += p.value;
            p.ids.forEach((id) => row.ids.add(id));
            types.set(p.division, row);
        }
        const kinds = (rows: any[]) => rows.map(({ _id, ...x }: any) => ({ key: _id, ...x }));
        const at = (rows: any[], k: number) => rows.find((x) => x._id === k)?.n || 0;
        const c = r.customerCounts[0] || { unique: 0, repeat: 0, orders: 0, value: 0, repeatValue: 0 };
        return {
            customerTotals: { customers: c.unique, repeat: c.repeat, orders: c.orders, value: c.value, repeatValue: c.repeatValue },
            customers: r.customers.map((x: any) => ({ phone: x._id, name: x.name || '', orders: x.n, sold: x.sold, delivered: x.delivered, cancelled: x.cancelled, value: x.value, first: x.first, last: x.last })),
            places: r.places.map(({ _id, ...x }: any) => ({ city: _id.city, area: _id.area, ...x })),
            products: [...products.values()].map(({ ids, ...x }) => ({ ...x, orders: ids.size })),
            types: [...types.entries()].map(([division, { ids, ...x }]) => ({ division, ...x, orders: ids.size })),
            sources: kinds(r.sources), payments: kinds(r.payments), sellers: await sellersOf(r.sellers),
            byStatus: r.byStatus.map((x: any) => ({ status: x._id, n: x.n })),
            hours: Array.from({ length: 24 }, (_, h) => at(r.byHour, h)),
            // Mongo's weekday: 1 = Sunday … 7 = Saturday. Saturday first, as the week runs in Bangladesh.
            weekdays: [7, 1, 2, 3, 4, 5, 6].map((d) => at(r.byWeekday, d)),
            cancelReasons: r.cancelReasons.map((x: any) => ({ reason: x._id || 'No reason given', n: x.n })),
            coupons: r.coupons.map((x: any) => ({ code: x._id, n: x.n })),
        };
    },

    /**
     * Money received from customers in the range, one row per payment: an advance (dated by
     * when it was entered), and the rest when the order is paid — the delivery day for cash
     * the courier collects, the payment day for bKash / Nagad / card. An order paid in full
     * with no advance is one row for its whole total. Refunds are listed apart, never received.
     *
     * Received is cash-basis (money that came in and was not given back), split so the parts
     * add up to it: on sold orders (the same orders and the same receivedExpr rule as
     * Analytics, so for all time it equals Analytics' Received), on orders returned or
     * cancelled whose refund is not recorded yet (listed, so staff can record it), and on
     * orders not confirmed yet (pending / on hold). `from=all` = since the first order.
     */
    async payments(q: Record<string, unknown>) {
        const { from, end } = await analyticsRange(q);
        const { page, limit } = paging(q, 30, 100);
        const method = q.method && q.method !== 'all' ? String(q.method) : '';
        const search = String(q.search || '').trim();
        const rx = search ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
        const and: Record<string, any>[] = [
            ...(method ? [{ paymentMethod: method }] : []),
            ...(rx ? [{ $or: [{ orderId: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.phone': rx }] }] : []),
        ];
        const base = paymentEvents(from, end, and);
        const received = { 'events.kind': { $in: RECEIVED_KINDS } };
        const [r] = await Order.aggregate([
            ...base,
            {
                $facet: {
                    rows: [
                        { $sort: { 'events.at': -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
                        { $project: { _id: 1, orderId: 1, total: '$events.amount', orderTotal: '$total', kind: '$events.kind', paymentMethod: 1, paymentStatus: 1, status: 1, paidAt: '$events.at', demoPayment: 1, transactionId: 1, customer: '$shippingAddress.fullName', phone: '$shippingAddress.phone' } },
                    ],
                    total: [{ $count: 'n' }],
                    // An advance is its own line: how it was paid is not recorded on the order.
                    methods: [{ $match: received }, { $group: { _id: { $cond: [{ $eq: ['$events.kind', 'advance'] }, 'advance', '$paymentMethod'] }, orders: { $addToSet: '$_id' }, value: { $sum: '$events.amount' } } }],
                    orders: [{ $match: received }, { $group: { _id: '$_id' } }, { $count: 'n' }],
                    refunded: [{ $match: { 'events.kind': 'refunded' } }, { $group: { _id: null, n: { $sum: 1 }, value: { $sum: '$events.amount' } } }],
                    parts: [{ $match: received }, { $group: { _id: '$part', orders: { $addToSet: '$_id' }, value: { $sum: '$events.amount' } } }],
                    // Money kept on orders that were returned or cancelled: record the refund (or the return was wrong).
                    unrefunded: [
                        { $match: { ...received, part: 'unrefunded' } },
                        { $group: { _id: '$_id', orderId: { $first: '$orderId' }, status: { $first: '$status' }, paymentStatus: { $first: '$paymentStatus' }, customer: { $first: '$shippingAddress.fullName' }, phone: { $first: '$shippingAddress.phone' }, value: { $sum: '$events.amount' }, last: { $max: '$events.at' } } },
                        { $sort: { value: -1, _id: -1 } }, { $limit: 200 },
                    ],
                    customers: [
                        { $match: received },
                        { $group: { _id: '$shippingAddress.phone', name: { $last: '$shippingAddress.fullName' }, ids: { $addToSet: '$_id' }, value: { $sum: '$events.amount' }, last: { $max: '$events.at' } } },
                        { $sort: { value: -1 } }, { $limit: 10 },
                    ],
                },
            },
        ]);
        // Still to be paid, any date: every order that stands (not cancelled, returned,
        // refunded or on hold) and is not paid yet — its total less advance and courier cash.
        // Split: sold orders (= Analytics' "Still to collect" for all time) and not confirmed yet.
        const dueRows = await Order.aggregate([
            { $match: { paymentStatus: { $nin: ['paid', 'refunded'] }, status: { $nin: NOT_PLACED }, $expr: { $not: [partialExpr()] } } },
            { $group: { _id: { $cond: [SOLD, 'sold', 'unconfirmed'] }, n: { $sum: 1 }, value: { $sum: dueExpr() } } },
        ]);
        const dueOfPart = (k: string) => { const d = dueRows.find((x: any) => x._id === k); return { n: d?.n || 0, value: d?.value || 0 }; };
        const dueSold = dueOfPart('sold'), dueUnconfirmed = dueOfPart('unconfirmed');
        const part = (k: string) => { const p = (r.parts || []).find((x: any) => x._id === k); return { n: p?.orders.length || 0, value: p?.value || 0 }; };
        const methods = (r.methods || []).map((m: any) => ({ method: m._id || 'cod', orders: m.orders.length, value: m.value })).sort((a: any, b: any) => b.value - a.value);
        const refunded = r.refunded?.[0] || { n: 0, value: 0 };
        const sumOf = (keep: (m: string) => boolean) => methods.filter((m: any) => keep(m.method)).reduce((a: number, m: any) => a + m.value, 0);
        const count = r.total?.[0]?.n || 0;
        return {
            from: ymd(from), to: ymd(new Date(end.getTime() - DAY)),
            summary: {
                received: sumOf(() => true), orders: r.orders?.[0]?.n || 0,
                cod: sumOf((m) => m === 'cod'),
                online: sumOf((m) => m !== 'cod' && m !== 'advance'),
                advance: sumOf((m) => m === 'advance'),
                refunded: { n: refunded.n, value: refunded.value },
                parts: { sold: part('sold'), unrefunded: part('unrefunded'), unconfirmed: part('unconfirmed') },
                due: { n: dueSold.n + dueUnconfirmed.n, value: dueSold.value + dueUnconfirmed.value, sold: dueSold, unconfirmed: dueUnconfirmed },
            },
            unrefunded: (r.unrefunded || []).map((o: any) => ({ _id: o._id, orderId: o.orderId, status: o.status, paymentStatus: o.paymentStatus, customer: o.customer, phone: o.phone, value: o.value, last: o.last })),
            methods,
            customers: (r.customers || []).map((c: any) => ({ phone: c._id, name: c.name, orders: c.ids.length, value: c.value, last: c.last })),
            rows: r.rows || [],
            meta: { total: count, page, limit, totalPages: Math.max(1, Math.ceil(count / limit)) },
        };
    },

    /**
     * The dashboard home page (super admin, admin, manager): today at a glance, and the
     * running 1, 2, 7 or 30 Dhaka days (1 and 2: `daily` is hour by hour, up to now). The period IS the Analytics sales report for the same days
     * (this.sales), so the two pages always show the same numbers.
     */
    async overview(q: Record<string, unknown>) {
        const days = [1, 2, 7].includes(Number(q.days)) ? Number(q.days) : 30;
        const today = dhakaDay();
        const periodFrom = new Date(today.getTime() - (days - 1) * DAY);
        const r = await this.sales({ from: ymd(periodFrom), to: ymd(today) }, { onDates: false });
        const t = r.totals;
        const vendorsSold = await soldThroughVendors({ createdAt: { $gte: periodFrom, $lt: new Date(today.getTime() + DAY) } });
        const IN_PROCESS = ['confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'];
        const ON_THE_WAY = ['shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];
        const [placedToday, statusCounts, deliveredToday, cancelledToday] = await Promise.all([
            Order.aggregate([
                { $match: { createdAt: { $gte: today } } },
                { $group: { _id: null, n: { $sum: 1 }, value: { $sum: { $cond: [{ $in: ['$status', NOT_PLACED] }, 0, '$total'] } } } },
            ]),
            Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
            // Delivered today: the last "delivered" step is today and it still stands delivered.
            deliveredOn(today, new Date(today.getTime() + DAY)),
            Order.countDocuments({ status: 'cancelled', cancelledAt: { $gte: today } }),
        ]);
        const count: Record<string, number> = {};
        for (const c of statusCounts as any[]) count[c._id] = c.n;
        const sum = (keys: string[]) => keys.reduce((n, k) => n + (count[k] || 0), 0);
        const pt = (placedToday as any[])[0] || { n: 0, value: 0 };
        const dl = deliveredToday;
        return {
            days,
            today: {
                placed: pt.n, placedValue: pt.value, cancelled: cancelledToday,
                pending: count.pending || 0, hold: count.hold || 0,
                inProcess: sum(IN_PROCESS), onTheWay: sum(ON_THE_WAY),
                delivered: dl.n, deliveredValue: dl.value,
            },
            daily: r.hourly.length ? r.hourly : r.daily.map((d) => ({ date: d.date, orders: d.orders, revenue: d.revenue })),
            period: {
                from: r.from, to: r.to,
                orders: t.orders, soldOrders: t.sold, pending: t.pending, pendingValue: t.pendingValue,
                hold: t.hold, holdValue: t.holdValue,
                cancelled: t.cancelled, returned: t.returned,
                pieces: t.pieces, sold: t.soldValue, earned: t.earned, toCollect: t.due,
                delivery: t.shipping, discount: t.discount, average: t.average,
                collectedPct: t.soldValue ? Math.round((t.earned / t.soldValue) * 100) : 0,
            },
            // Sold through vendors in the same days (inside the figures above), and their commission.
            vendors: vendorsSold ? { orders: vendorsSold.orders, value: vendorsSold.value, commission: vendorsSold.commission, karmoGets: vendorsSold.karmoGets, collectedByVendors: vendorsSold.collectedByVendors } : null,
        };
    },

    /** What each staff member did in the range. */
    async staff(q: Record<string, unknown>) {
        const { from, end } = rangeOf(q);
        const inRange = { $gte: from, $lt: end };
        const per = (rows: any[]) => new Map(rows.map((x: any) => [String(x._id), x.n]));

        const [taken, confirmed, cancelled, shipped, sms, scans, challans, inquiries, users] = await Promise.all([
            Order.aggregate([{ $match: { source: 'manual', createdAt: inRange, 'createdBy.id': { $exists: true } } }, { $group: { _id: '$createdBy.id', n: { $sum: 1 } } }]),
            Order.aggregate([{ $match: { confirmedAt: inRange, 'confirmedBy.id': { $exists: true } } }, { $group: { _id: '$confirmedBy.id', n: { $sum: 1 } } }]),
            Order.aggregate([{ $match: { cancelledAt: inRange, 'cancelledBy.id': { $exists: true } } }, { $group: { _id: '$cancelledBy.id', n: { $sum: 1 } } }]),
            Order.aggregate([{ $match: { 'timeline.status': 'shipped', updatedAt: { $gte: from } } }, { $unwind: '$timeline' }, { $match: { 'timeline.status': 'shipped', 'timeline.createdAt': inRange, 'timeline.by.id': { $exists: true } } }, { $group: { _id: '$timeline.by.id', n: { $sum: 1 } } }]),
            Order.aggregate([{ $match: { 'sms.at': inRange } }, { $unwind: '$sms' }, { $match: { 'sms.at': inRange, 'sms.by.id': { $exists: true } } }, { $group: { _id: '$sms.by.id', n: { $sum: 1 } } }]),
            Order.aggregate([{ $match: { 'jobs.units.scannedAt': inRange } }, { $unwind: '$jobs' }, { $unwind: '$jobs.units' }, { $match: { 'jobs.units.scannedAt': inRange } }, { $group: { _id: '$jobs.units.scannedBy.id', n: { $sum: 1 } } }]),
            Order.aggregate([{ $match: { 'jobs.issuedAt': inRange } }, { $unwind: '$jobs' }, { $match: { 'jobs.issuedAt': inRange } }, { $group: { _id: '$jobs.issuedBy.id', n: { $sum: 1 } } }]),
            Inquiry.aggregate([{ $match: { handledAt: inRange, 'handledBy.id': { $exists: true } } }, { $group: { _id: '$handledBy.id', n: { $sum: 1 } } }]),
            User.find({ role: { $in: STAFF_ROLES } }).select('firstName lastName role status').lean(),
        ]);
        const m = { taken: per(taken), confirmed: per(confirmed), cancelled: per(cancelled), shipped: per(shipped), sms: per(sms), scans: per(scans), challans: per(challans), inquiries: per(inquiries) };
        const rows = users.map((u: any) => {
            const id = String(u._id);
            const counts = Object.fromEntries(Object.entries(m).map(([k, map]) => [k, map.get(id) || 0])) as Record<keyof typeof m, number>;
            const total = Object.values(counts).reduce((a, b) => a + b, 0);
            return { id, name: [u.firstName, u.lastName].filter((x: string) => x && x !== '.').join(' '), role: u.role, status: u.status, ...counts, total };
        }).sort((a: any, b: any) => b.total - a.total || a.name.localeCompare(b.name));
        const totals = Object.fromEntries(Object.keys(m).map((k) => [k, rows.reduce((a: number, r: any) => a + r[k], 0)]));
        return { from: ymd(from), to: ymd(new Date(end.getTime() - DAY)), rows, totals };
    },

    /** One staff member's own numbers and latest actions (My profile). */
    async mine(userId: string, q: Record<string, unknown>) {
        const all = await this.staff(q);
        const row = all.rows.find((r: any) => r.id === String(userId)) || null;
        const log = await this.log({ ...q, actor: userId, limit: 8 });
        return { from: all.from, to: all.to, counts: row, recent: log.data };
    },

    /** Everything staff did to orders in the range, newest first (optionally one person). */
    async log(q: Record<string, unknown>) {
        const { from, end } = rangeOf(q);
        const { page, limit } = paging(q, 30, 100);
        const actor = q.actor && Types.ObjectId.isValid(String(q.actor)) ? new Types.ObjectId(String(q.actor)) : null;
        const [r] = await Order.aggregate([
            { $match: { updatedAt: { $gte: from } } },
            { $unwind: '$timeline' },
            { $match: { 'timeline.createdAt': { $gte: from, $lt: end }, 'timeline.by.id': actor || { $exists: true } } },
            { $sort: { 'timeline.createdAt': -1 } },
            {
                $facet: {
                    rows: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { _id: 0, orderObjectId: '$_id', orderId: 1, status: '$timeline.status', note: '$timeline.note', by: '$timeline.by', at: '$timeline.createdAt' } }],
                    total: [{ $count: 'n' }],
                },
            },
        ]);
        const total = r?.total?.[0]?.n || 0;
        return { data: r?.rows || [], meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    },
};

export default ReportService;
