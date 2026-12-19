import { Types } from 'mongoose';
import { Order } from '../order/order.model';
import { User } from '../user/user.model';
import { Inquiry } from '../inquiry/inquiry.model';
import { divisionOf, STAFF_ROLES } from '../../constants/roles';
import { PHONE_KEY, placeMatch, thanaMatch } from '../order/order.service';

/**
 * Sales reports and staff activity, worked out from the orders for a date range (Dhaka
 * days). The numbers behind Analytics, Compare, Payments and Staff activity.
 * Super admin, admin, manager.
 */

const DAY = 864e5;
const TZ = 'Asia/Dhaka';
/** Not a sale: an order not confirmed yet, or one that was cancelled or came back. */
const NOT_SOLD = ['pending', 'cancelled', 'returned', 'refunded'];

/** "2026-10-24" (Dhaka) → that day's start; a range of at most `cap` days (two years). */
export function rangeOf(q: Record<string, unknown>, cap = 730) {
    const day = (s: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s)) ? new Date(`${s}T00:00:00+06:00`) : null);
    const todayStart = new Date(Math.floor((Date.now() + 6 * 3600e3) / DAY) * DAY - 6 * 3600e3);
    const to = day(q.to) || todayStart;
    let from = day(q.from) || new Date(to.getTime() - 29 * DAY);
    if (from > to) from = to;
    if (to.getTime() - from.getTime() > cap * DAY) from = new Date(to.getTime() - cap * DAY);
    return { from, end: new Date(to.getTime() + DAY), days: Math.round((to.getTime() - from.getTime()) / DAY) + 1 };
}

const ymd = (d: Date) => new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10);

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
const LINE_VALUE = (item: string) => ({ $ifNull: [`${item}.total`, { $multiply: [`${item}.price`, `${item}.quantity`] }] });

/**
 * Sets `amount`, the money an order counts for. With a product picked, only that product's
 * lines are kept, so `amount` is their money and not the whole order's.
 */
async function productStages(q: Record<string, unknown>, from: Date, end: Date, parts: Record<string, Part[]>): Promise<any[]> {
    if (!q.division || q.division === 'all') return [{ $addFields: { amount: '$total' } }];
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
        { $addFields: { items: { $filter: { input: '$items', as: 'i', cond: { $in: [LINE_KEY('$$i'), keys] } } } } },
        { $match: { 'items.0': { $exists: true } } },
        { $addFields: { amount: { $sum: { $map: { input: '$items', as: 'i', in: LINE_VALUE('$$i') } } } } },
    ];
}

/** Analytics filters besides the product: channel, payment method, place (division / district terms), thana, delivery zone. */
function salesFilter(q: Record<string, unknown>) {
    const and: Record<string, any>[] = [];
    if (q.source && q.source !== 'all') and.push(q.source === 'website' ? { source: { $in: ['website', null] } } : { source: String(q.source) });
    if (q.paymentMethod && q.paymentMethod !== 'all') and.push({ paymentMethod: String(q.paymentMethod) });
    for (const m of [placeMatch(q.places, true), thanaMatch(q.thana), placeMatch(q.zonePlaces, true)]) if (m) and.push(m);
    return and;
}

/** `from=all` starts at the first order ever placed. */
async function analyticsRange(q: Record<string, unknown>) {
    if (q.from !== 'all') return rangeOf(q);
    const first = await Order.findOne().sort({ createdAt: 1 }).select('createdAt').lean<{ createdAt: Date }>();
    return rangeOf({ ...q, from: first ? ymd(first.createdAt) : undefined }, 7300);
}

const SOLD = { $not: [{ $in: ['$status', NOT_SOLD] }] };
const moneyIf = (cond: unknown, field: unknown = '$amount') => ({ $sum: { $cond: [cond, field, 0] } });
const countIf = (cond: unknown) => ({ $sum: { $cond: [cond, 1, 0] } });

const ReportService = {
    async sales(q: Record<string, unknown>) {
        const { from, end, days } = await analyticsRange(q);
        const filters = salesFilter(q);
        const [sold, money, count] = [SOLD, moneyIf, countIf];
        const parts = partsOf(q);
        const prevFrom = new Date(from.getTime() - days * DAY);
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
                            returned: count({ $in: ['$status', ['returned', 'refunded']] }), returnedValue: money({ $in: ['$status', ['returned', 'refunded']] }),
                            pending: count({ $eq: ['$status', 'pending'] }), pendingValue: money({ $eq: ['$status', 'pending'] }),
                            // Delivered, or paid online: the money that has come in.
                            earned: money({ $and: [sold, { $or: [{ $eq: ['$status', 'delivered'] }, { $eq: ['$paymentStatus', 'paid'] }] }] }),
                            pieces: { $sum: { $sum: '$items.quantity' } },
                            discount: money(sold, { $ifNull: ['$discount', 0] }),
                            shipping: money(sold, { $ifNull: ['$shippingCost', 0] }),
                        },
                    }],
                    daily: [{
                        $group: {
                            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } },
                            orders: { $sum: 1 }, sold: count(sold), revenue: money(sold),
                            delivered: count({ $eq: ['$status', 'delivered'] }), cancelled: count({ $eq: ['$status', 'cancelled'] }),
                        },
                    }],
                    divisions: [
                        { $match: { $expr: sold } },
                        { $unwind: '$items' },
                        { $group: { _id: { division: '$items.division', slug: '$items.slug', name: '$items.name' }, pieces: { $sum: '$items.quantity' }, value: { $sum: LINE_VALUE('$items') } } },
                    ],
                    products: [
                        { $match: { $expr: sold } },
                        { $unwind: '$items' },
                        { $group: { _id: '$items.name', pieces: { $sum: '$items.quantity' }, value: { $sum: LINE_VALUE('$items') } } },
                        { $sort: { value: -1 } }, { $limit: 10 },
                    ],
                    sources: [{ $group: { _id: { $ifNull: ['$source', 'website'] }, orders: { $sum: 1 }, value: money(sold) } }],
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
                },
            },
        ]);

        const t = r.totals[0] || { orders: 0, sold: 0, soldValue: 0, delivered: 0, deliveredValue: 0, cancelled: 0, cancelledValue: 0, returned: 0, returnedValue: 0, pending: 0, pendingValue: 0, earned: 0, pieces: 0, discount: 0, shipping: 0 };

        // The same length of time just before, with the same filters — for the ▲ / ▼ on each number.
        const [p] = await Order.aggregate([
            { $match: { createdAt: { $gte: prevFrom, $lt: from }, ...(filters.length ? { $and: filters } : {}) } },
            ...product,
            {
                $group: {
                    _id: null, orders: { $sum: 1 }, sold: count(sold), soldValue: money(sold),
                    delivered: count({ $eq: ['$status', 'delivered'] }), deliveredValue: money({ $eq: ['$status', 'delivered'] }),
                    cancelled: count({ $eq: ['$status', 'cancelled'] }), returned: count({ $in: ['$status', ['returned', 'refunded']] }),
                },
            },
        ]);
        const previous = p ? { ...p, _id: undefined, average: p.sold ? Math.round(p.soldValue / p.sold) : 0 } : { orders: 0, sold: 0, soldValue: 0, delivered: 0, deliveredValue: 0, cancelled: 0, returned: 0, average: 0 };
        delete t._id;
        const byDay = new Map(r.daily.map((d: any) => [d._id, d]));
        const daily = Array.from({ length: days }, (_, i) => {
            const date = ymd(new Date(from.getTime() + i * DAY));
            const d: any = byDay.get(date) || {};
            return { date, orders: d.orders || 0, sold: d.sold || 0, revenue: d.revenue || 0, delivered: d.delivered || 0, cancelled: d.cancelled || 0 };
        });

        // One row per staff member: what they took by phone and what they confirmed.
        const staff = new Map<string, any>();
        const row = (x: any) => {
            const id = String(x._id);
            if (!staff.has(id)) staff.set(id, { id, name: x.name || '', role: x.role || '', taken: 0, takenValue: 0, confirmed: 0, confirmedValue: 0, delivered: 0 });
            return staff.get(id);
        };
        for (const x of r.taken) { const s = row(x); s.taken = x.orders; s.takenValue = x.value; s.delivered += x.delivered; }
        for (const x of r.confirmed) { const s = row(x); s.confirmed = x.orders; s.confirmedValue = x.value; s.delivered = Math.max(s.delivered, x.delivered); }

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
            previous: { from: ymd(prevFrom), to: ymd(new Date(from.getTime() - DAY)), ...previous },
            daily,
            divisions: [...divMap.entries()].map(([division, v]) => ({ division, pieces: v.pieces, value: v.value, parts: [...v.parts.entries()].map(([part, x]) => ({ part, ...x })).sort(byValue) })).sort(byValue),
            // Every division that was ever ordered, for the product filter.
            sellable: [...new Set(sellable.map((d: unknown) => divisionOf(d)))],
            products: r.products.map((p: any) => ({ name: p._id, pieces: p.pieces, value: p.value })),
            sources: r.sources.map((s: any) => ({ source: s._id, orders: s.orders, value: s.value })),
            payments: r.payments.map((s: any) => ({ method: s._id || 'cod', orders: s.orders, value: s.value })),
            staff: [...staff.values()].sort((a, b) => (b.takenValue + b.confirmedValue) - (a.takenValue + a.confirmedValue)),
        };
    },

    /**
     * Every order behind Analytics' numbers, newest first, for its Excel download. `amount` is
     * the money it counts for: with a product picked, that product's lines only.
     */
    async orders(q: Record<string, unknown>) {
        const { from, end } = await analyticsRange(q);
        const filters = salesFilter(q);
        const product = await productStages(q, from, end, partsOf(q));
        const rows = await Order.aggregate([
            { $match: { createdAt: { $gte: from, $lt: end }, ...(filters.length ? { $and: filters } : {}) } },
            ...product,
            { $sort: { createdAt: -1 } }, { $limit: 20000 },
            {
                $project: {
                    _id: 0, orderId: 1, createdAt: 1, status: 1, paymentMethod: 1, paymentStatus: 1, amount: 1, total: 1,
                    delivery: { $ifNull: ['$shippingCost', 0] }, discount: { $ifNull: ['$discount', 0] }, source: { $ifNull: ['$source', 'website'] },
                    name: '$shippingAddress.fullName', phone: '$shippingAddress.phone', city: '$shippingAddress.city', area: '$shippingAddress.area', address: '$shippingAddress.address',
                    items: { $map: { input: '$items', as: 'i', in: { name: '$$i.name', quantity: '$$i.quantity' } } },
                },
            },
        ]);
        return { from: ymd(from), to: ymd(new Date(end.getTime() - DAY)), rows };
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
                        { $group: { _id: { division: '$items.division', slug: '$items.slug', name: '$items.name' }, orders: { $addToSet: '$_id' }, pieces: { $sum: '$items.quantity' }, value: { $sum: LINE_VALUE('$items') } } },
                        { $project: { orders: 1, pieces: 1, value: 1 } },
                    ],
                    sources: [{ $group: { _id: { $ifNull: ['$source', 'website'] }, ...counts } }],
                    payments: [{ $group: { _id: { $ifNull: ['$paymentMethod', 'cod'] }, ...counts } }],
                    byStatus: [{ $group: { _id: '$status', n: { $sum: 1 } } }, { $sort: { n: -1 } }],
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
            sources: kinds(r.sources), payments: kinds(r.payments),
            byStatus: r.byStatus.map((x: any) => ({ status: x._id, n: x.n })),
            hours: Array.from({ length: 24 }, (_, h) => at(r.byHour, h)),
            // Mongo's weekday: 1 = Sunday … 7 = Saturday. Saturday first, as the week runs in Bangladesh.
            weekdays: [7, 1, 2, 3, 4, 5, 6].map((d) => at(r.byWeekday, d)),
            cancelReasons: r.cancelReasons.map((x: any) => ({ reason: x._id || 'No reason given', n: x.n })),
            coupons: r.coupons.map((x: any) => ({ code: x._id, n: x.n })),
        };
    },

    /**
     * Money received from customers in the range: every paid order, dated by when the money
     * came — the delivery day for cash on delivery, the order day for bKash / Nagad / card.
     */
    async payments(q: Record<string, unknown>) {
        const { from, end } = rangeOf(q);
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 30));
        const method = q.method && q.method !== 'all' ? String(q.method) : '';
        const search = String(q.search || '').trim();
        const rx = search ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;

        const base: any[] = [
            { $match: { paymentStatus: { $in: ['paid', 'refunded'] }, ...(method ? { paymentMethod: method } : {}), ...(rx ? { $or: [{ orderId: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.phone': rx }] } : {}) } },
            {
                $addFields: {
                    paidAt: {
                        $cond: [
                            { $eq: ['$paymentMethod', 'cod'] },
                            { $ifNull: [{ $first: { $map: { input: { $filter: { input: '$timeline', cond: { $eq: ['$$this.status', 'delivered'] } } }, in: '$$this.createdAt' } } }, '$updatedAt'] },
                            { $ifNull: ['$paidAt', '$createdAt'] },
                        ],
                    },
                },
            },
            { $match: { paidAt: { $gte: from, $lt: end } } },
        ];
        const [r] = await Order.aggregate([
            ...base,
            {
                $facet: {
                    rows: [
                        { $sort: { paidAt: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
                        { $project: { _id: 1, orderId: 1, total: 1, paymentMethod: 1, paymentStatus: 1, status: 1, paidAt: 1, demoPayment: 1, transactionId: 1, customer: '$shippingAddress.fullName', phone: '$shippingAddress.phone' } },
                    ],
                    total: [{ $count: 'n' }],
                    methods: [{ $match: { paymentStatus: 'paid' } }, { $group: { _id: '$paymentMethod', n: { $sum: 1 }, value: { $sum: '$total' } } }],
                    refunded: [{ $match: { paymentStatus: 'refunded' } }, { $group: { _id: null, n: { $sum: 1 }, value: { $sum: '$total' } } }],
                    customers: [
                        { $match: { paymentStatus: 'paid' } },
                        { $group: { _id: '$shippingAddress.phone', name: { $last: '$shippingAddress.fullName' }, n: { $sum: 1 }, value: { $sum: '$total' }, last: { $max: '$paidAt' } } },
                        { $sort: { value: -1 } }, { $limit: 10 },
                    ],
                },
            },
        ]);
        // Still to be paid: orders that stand (not cancelled / returned) and are not paid yet.
        const [due] = await Order.aggregate([
            { $match: { paymentStatus: { $nin: ['paid', 'refunded'] }, status: { $nin: ['cancelled', 'returned', 'refunded'] } } },
            { $group: { _id: null, n: { $sum: 1 }, value: { $sum: '$total' } } },
        ]);
        const methods = (r.methods || []).map((m: any) => ({ method: m._id || 'cod', orders: m.n, value: m.value })).sort((a: any, b: any) => b.value - a.value);
        const refunded = r.refunded?.[0] || { n: 0, value: 0 };
        const received = methods.reduce((a: number, m: any) => a + m.value, 0);
        const total = r.total?.[0]?.n || 0;
        return {
            from: ymd(from), to: ymd(new Date(end.getTime() - DAY)),
            summary: {
                received, orders: total - refunded.n,
                cod: methods.filter((m: any) => m.method === 'cod').reduce((a: number, m: any) => a + m.value, 0),
                online: methods.filter((m: any) => m.method !== 'cod').reduce((a: number, m: any) => a + m.value, 0),
                refunded: { n: refunded.n, value: refunded.value },
                due: { n: due?.n || 0, value: due?.value || 0 },
            },
            methods,
            customers: (r.customers || []).map((c: any) => ({ phone: c._id, name: c.name, orders: c.n, value: c.value, last: c.last })),
            rows: r.rows || [],
            meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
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
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 30));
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
