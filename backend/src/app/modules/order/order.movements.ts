import { Types } from 'mongoose';
import { Order } from './order.model';
import { scopeFor, type Viewer } from './order.desk';
import { paging } from '../../utils/paging';
import { phoneVariants } from '../../utils/phone';

/**
 * Goods out and goods back: one line for every parcel sent, every return and every refund, with who did
 * it. Read from the orders' own history (timeline), so nothing is counted twice and no stock is kept.
 */
const KINDS = {
    sent: ['shipped'],
    returned: ['returned', 'part_returned'],
    refunded: ['refunded', 'part_refunded', 'payment_refunded'],
} as const;
type Kind = keyof typeof KINDS;
const ALL = Object.values(KINDS).flat() as string[];
/** With the courier now: sent, and neither delivered nor back. */
const OUT_NOW = ['shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "2026-12-24" → that Dhaka day's start (`next`: the day after). */
const day = (v: unknown, next = false) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return null;
    const d = new Date(`${v}T00:00:00+06:00`);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getTime() + (next ? 864e5 : 0));
};

export async function movements(query: Record<string, unknown>, viewer: Viewer) {
    const { page, limit } = paging(query, 20, 100);
    const from = day(query.from), to = day(query.to, true);
    const at = { ...(from ? { $gte: from } : {}), ...(to ? { $lt: to } : {}) };
    const inTime = Object.keys(at).length ? { createdAt: at } : {};
    const kind = Object.keys(KINDS).includes(String(query.kind || '')) ? (query.kind as Kind) : null;
    const by = Types.ObjectId.isValid(String(query.by || '')) ? new Types.ObjectId(String(query.by)) : null;
    const text = String(query.search || '').trim();
    const like = { $regex: esc(text), $options: 'i' };

    const match: Record<string, any>[] = [scopeFor(viewer), { timeline: { $elemMatch: { status: { $in: ALL }, ...inTime } } }];
    if (text) match.push({ $or: [{ orderId: like }, { 'shippingAddress.fullName': like }, { 'shippingAddress.phone': { $in: [text, ...phoneVariants(text)] } }] });

    const pieces = { $sum: '$items.quantity' };
    const event = '$timeline.status';
    // Older lines carry no figures of their own: the whole order's are used. A refund already written as
    // "payment refunded" is not counted again when the order's status follows.
    const amount = {
        $switch: {
            branches: [
                { case: { $eq: [event, 'shipped'] }, then: { $ifNull: ['$total', 0] } },
                { case: { $ne: [{ $type: '$timeline.amount' }, 'missing'] }, then: { $ifNull: ['$timeline.amount', 0] } },
                { case: { $and: [{ $eq: [event, 'refunded'] }, { $in: ['payment_refunded', '$_events'] }] }, then: 0 },
            ],
            default: { $ifNull: ['$total', 0] },
        },
    };
    const [r]: any[] = await Order.aggregate([
        { $match: { $and: match } },
        {
            $project: {
                orderId: 1, total: 1, 'items.name': 1, 'items.size': 1, 'items.quantity': 1, carrier: 1, consignmentId: 1, trackingNumber: 1,
                customer: '$shippingAddress.fullName', phone: '$shippingAddress.phone', timeline: 1, _events: { $ifNull: ['$timeline.status', []] },
            },
        },
        { $unwind: '$timeline' },
        { $match: { 'timeline.status': { $in: ALL }, ...(inTime.createdAt ? { 'timeline.createdAt': at } : {}) } },
        {
            $project: {
                orderId: 1, items: 1, carrier: 1, consignmentId: 1, trackingNumber: 1, customer: 1, phone: 1,
                event, at: '$timeline.createdAt', note: '$timeline.note', by: '$timeline.by', amount,
                pieces: { $cond: [{ $eq: [event, 'shipped'] }, pieces, { $ifNull: ['$timeline.pieces', { $cond: [{ $eq: [event, 'returned'] }, pieces, 0] }] }] },
                kind: { $switch: { branches: (Object.keys(KINDS) as Kind[]).map((k) => ({ case: { $in: [event, KINDS[k]] }, then: k })), default: '' } },
            },
        },
        {
            $facet: {
                staff: [{ $match: { 'by.id': { $exists: true } } }, { $group: { _id: '$by.id', name: { $last: '$by.name' } } }, { $sort: { name: 1 } }],
                totals: [...(by ? [{ $match: { 'by.id': by } }] : []), { $group: { _id: '$kind', lines: { $sum: 1 }, pieces: { $sum: '$pieces' }, amount: { $sum: '$amount' } } }],
                rows: [
                    ...(by || kind ? [{ $match: { ...(by ? { 'by.id': by } : {}), ...(kind ? { kind } : {}) } }] : []),
                    { $sort: { at: -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
                ],
            },
        },
    ] as any[]);

    const totals = Object.fromEntries((Object.keys(KINDS) as Kind[]).map((k) => {
        const t = (r?.totals || []).find((x: any) => x._id === k);
        return [k, { lines: t?.lines || 0, pieces: t?.pieces || 0, amount: Math.round(t?.amount || 0) }];
    })) as Record<Kind, { lines: number; pieces: number; amount: number }>;
    const total = kind ? totals[kind].lines : totals.sent.lines + totals.returned.lines + totals.refunded.lines;
    const outNow = await Order.countDocuments({ $and: [scopeFor(viewer), { status: { $in: OUT_NOW } }] });
    return {
        rows: (r?.rows || []).map((x: any) => ({
            order: x._id, orderId: x.orderId, kind: x.kind, part: String(x.event).startsWith('part_'), at: x.at, note: x.note || '',
            customer: x.customer || '', phone: x.phone || '', by: x.by?.name ? { name: x.by.name, role: x.by.role } : null,
            pieces: x.pieces, amount: Math.round(x.amount || 0), carrier: x.carrier || '', tracking: x.trackingNumber || x.consignmentId || '',
            items: (x.items || []).map((i: any) => ({ name: i.name, size: i.size || '', quantity: i.quantity })),
        })),
        totals: { ...totals, outNow },
        staff: (r?.staff || []).map((s: any) => ({ id: s._id, name: s.name || 'Staff' })),
        meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
}
