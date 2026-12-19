import { isIP } from 'net';
import { Order } from '../order/order.model';
import AppError from '../../utils/AppError';
import { type Viewer, actorOf, present } from '../order/order.desk';
import { FraudBlock } from './fraud.model';

/**
 * Fraud check, worked out live from the orders (nothing is stored): every phone number's
 * history — how many orders it placed, took, refused at the door and cancelled. A customer
 * who refused a parcel or cancelled shows up here; one with an order still open is the one
 * to look at before confirming. Super admin, admin, manager, online sales.
 *
 * Each website order is also scored when it is placed (fraud.risk.ts, saved on order.risk);
 * staff mark it genuine or fake here, and block a number or address.
 */

export type Risk = 'none' | 'low' | 'medium' | 'high';

const OPEN = ['pending', 'confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'];
const DONE_BACK = ['returned', 'refunded'];

/** Cancelled for our own reasons, or a copy of a real order: not held against the customer. */
const NOT_THEIR_FAULT = 'not available|out of stock|stock out|outside our delivery|duplicate';

/** Website orders still open that were placed before the check existed, so nobody has scored them. */
const UNCHECKED = { source: 'website', status: { $in: OPEN }, 'risk.checkedAt': { $exists: false }, 'risk.verdict': { $nin: ['genuine', 'fake'] } };

/** Orders by the fake-order check. "review" = doubtful, still open, nobody has judged it. */
export function riskFilter(tab: string): Record<string, any> {
    const unjudged = { 'risk.verdict': { $nin: ['genuine', 'fake'] }, status: { $in: OPEN } };
    if (tab === 'review') return { 'risk.level': { $in: ['medium', 'high'] }, ...unjudged };
    if (tab === 'high') return { 'risk.level': 'high', ...unjudged };
    if (tab === 'fake' || tab === 'genuine') return { 'risk.verdict': tab };
    return { $or: [{ 'risk.level': { $in: ['low', 'medium', 'high'] } }, { 'risk.verdict': { $in: ['genuine', 'fake'] } }] };
}

// "+880 1712-345 678" → "01712345678" (same as Analytics).
const PHONE = {
    $let: {
        vars: { p: { $replaceAll: { input: { $replaceAll: { input: { $ifNull: ['$shippingAddress.phone', ''] }, find: ' ', replacement: '' } }, find: '-', replacement: '' } } },
        in: {
            $cond: [{ $eq: [{ $substrCP: ['$$p', 0, 3] }, '+88'] }, { $substrCP: ['$$p', 3, 20] },
                { $cond: [{ $and: [{ $eq: [{ $substrCP: ['$$p', 0, 2] }, '88'] }, { $eq: [{ $strLenCP: '$$p' }, 13] }] }, { $substrCP: ['$$p', 2, 20] }, '$$p'] }],
        },
    },
};
export const normPhone = (raw: string) => {
    const d = String(raw || '').replace(/\D/g, '');
    return d.startsWith('880') ? d.slice(2) : d.startsWith('88') && d.length === 13 ? d.slice(2) : d;
};

/** What happened to each order, for counting. */
const ORDER_FLAGS = {
    phone: PHONE,
    wasDelivered: { $in: ['delivered', { $ifNull: ['$timeline.status', []] }] },
    // Refunded before it ever left is not a refused parcel.
    wentOut: { $or: [{ $eq: ['$status', 'returned'] }, { $gt: [{ $strLenCP: { $ifNull: ['$consignmentId', ''] } }, 0] }, { $in: ['shipped', { $ifNull: ['$timeline.status', []] }] }] },
};
const REFUSED = {
    $or: [
        { $and: [{ $in: ['$status', DONE_BACK] }, { $not: ['$wasDelivered'] }, '$wentOut'] },
        { $and: [{ $ne: ['$status', 'delivered'] }, { $gt: [{ $strLenCP: { $ifNull: ['$consignmentId', ''] } }, 0] }, { $regexMatch: { input: { $ifNull: ['$courierStatus', ''] }, regex: 'cancel|return', options: 'i' } }] },
    ],
};

const CANCELLED = {
    $and: [
        { $eq: ['$status', 'cancelled'] }, { $not: [REFUSED] },
        { $not: [{ $regexMatch: { input: { $ifNull: ['$cancelReason', ''] }, regex: NOT_THEIR_FAULT, options: 'i' } }] },
    ],
};

const GROUP = {
    _id: '$phone',
    name: { $last: '$shippingAddress.fullName' },
    orders: { $sum: 1 },
    delivered: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'delivered'] }, { $and: [{ $in: ['$status', DONE_BACK] }, '$wasDelivered'] }] }, 1, 0] } },
    refused: { $sum: { $cond: [REFUSED, 1, 0] } },
    cancelled: { $sum: { $cond: [CANCELLED, 1, 0] } },
    returnedLater: { $sum: { $cond: [{ $and: [{ $in: ['$status', DONE_BACK] }, '$wasDelivered'] }, 1, 0] } },
    open: { $sum: { $cond: [{ $in: ['$status', OPEN] }, 1, 0] } },
    spent: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, '$total', 0] } },
    lastAt: { $max: '$createdAt' },
    openOrders: { $push: { $cond: [{ $in: ['$status', OPEN] }, { _id: '$_id', orderId: '$orderId', status: '$status', total: '$total' }, '$$REMOVE'] } },
    problems: {
        $push: {
            $cond: [{ $or: [REFUSED, CANCELLED] },
                { orderId: '$orderId', _id: '$_id', kind: { $cond: [REFUSED, 'refused', 'cancelled'] }, reason: { $ifNull: ['$cancelReason', ''] }, at: '$updatedAt' },
                '$$REMOVE'],
        },
    },
};

/** How careful to be with this number. */
export function riskOf(c: { delivered: number; refused: number; cancelled: number }): Risk {
    const bad = c.refused + c.cancelled;
    const finished = c.delivered + bad;
    if (c.refused >= 2 || (bad >= 2 && finished >= 2 && bad / finished >= 0.5)) return 'high';
    if (c.refused >= 1 || c.cancelled >= 2) return 'medium';
    if (c.cancelled >= 1) return 'low';
    return 'none';
}
const RISK_RANK: Record<Risk, number> = { high: 3, medium: 2, low: 1, none: 0 };

const shape = (g: any) => {
    const problems = (g.problems || []).sort((a: any, b: any) => +new Date(b.at) - +new Date(a.at));
    const finished = g.delivered + g.refused + g.cancelled;
    return {
        phone: g._id, name: g.name || '', orders: g.orders, delivered: g.delivered, refused: g.refused, cancelled: g.cancelled,
        returnedLater: g.returnedLater, open: g.open, spent: g.spent, lastAt: g.lastAt,
        success: finished ? Math.round((g.delivered / finished) * 100) : null,
        risk: riskOf(g), openOrders: g.openOrders || [], lastProblem: problems[0] || null, problems: problems.slice(0, 5),
    };
};

const FraudService = {
    /** Customers who refused a parcel or cancelled — with counts for the tabs. */
    async customers(q: Record<string, unknown>) {
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 20));
        const rows = await Order.aggregate([
            { $addFields: ORDER_FLAGS },
            { $match: { phone: { $ne: '' } } },
            { $group: GROUP },
            { $match: { $or: [{ refused: { $gt: 0 } }, { cancelled: { $gt: 0 } }] } },
        ]);
        let list = rows.map(shape);
        const summary = {
            risky: list.length,
            high: list.filter((c) => c.risk === 'high').length,
            open: list.filter((c) => c.open > 0).length,
            refused: list.filter((c) => c.refused > 0).length,
            cancelled: list.filter((c) => c.cancelled > 0).length,
        };
        const tab = String(q.tab || 'open');
        if (tab === 'open') list = list.filter((c) => c.open > 0);
        if (tab === 'refused') list = list.filter((c) => c.refused > 0);
        if (tab === 'cancelled') list = list.filter((c) => c.cancelled > 0);
        if (tab === 'high') list = list.filter((c) => c.risk === 'high');
        if (q.search) {
            const s = String(q.search).toLowerCase().trim();
            const d = normPhone(s);
            list = list.filter((c) => c.name.toLowerCase().includes(s) || (d && c.phone.includes(d)));
        }
        list.sort((a, b) => (RISK_RANK[b.risk] - RISK_RANK[a.risk]) || (b.open - a.open) || (+new Date(b.lastAt) - +new Date(a.lastAt)));
        const total = list.length;
        return {
            data: list.slice((page - 1) * limit, page * limit),
            meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
            summary,
        };
    },

    /** One phone number's whole history. */
    async lookup(raw: string, exceptOrder?: string) {
        const phone = normPhone(raw);
        if (phone.length < 10) throw new AppError(400, 'Type a full mobile number');
        const tail = phone.slice(-10);
        const docs = await Order.find({ 'shippingAddress.phone': new RegExp(tail.split('').join('[\\s-]*') + '$') })
            .select('orderId status total createdAt updatedAt shippingAddress.fullName shippingAddress.phone cancelReason consignmentId courierStatus timeline.status')
            .sort({ createdAt: -1 }).lean();
        const others = docs.filter((o: any) => String(o._id) !== String(exceptOrder || ''));
        if (!others.length) return null;
        const [g] = await Order.aggregate([
            { $match: { _id: { $in: others.map((o: any) => o._id) } } },
            { $addFields: ORDER_FLAGS },
            { $addFields: { phone } },
            { $group: GROUP },
        ]);
        const c = shape(g);
        return {
            ...c,
            recent: others.slice(0, 8).map((o: any) => {
                const wasDelivered = (o.timeline || []).some((t: any) => t.status === 'delivered');
                const wentOut = o.status === 'returned' || !!o.consignmentId || (o.timeline || []).some((t: any) => t.status === 'shipped');
                const refused = (DONE_BACK.includes(o.status) && !wasDelivered && wentOut) || (o.status !== 'delivered' && !!o.consignmentId && /cancel|return/i.test(o.courierStatus || ''));
                return { _id: o._id, orderId: o.orderId, status: o.status, total: o.total, createdAt: o.createdAt, refused, reason: o.cancelReason || '' };
            }),
        };
    },

    /** The warning on an order page: this customer's other orders, if any went wrong. */
    async forOrder(orderId: string) {
        const order: any = await Order.findById(orderId).select('shippingAddress.phone').lean();
        if (!order) throw new AppError(404, 'Order not found');
        const h = order.shippingAddress?.phone ? await this.lookup(order.shippingAddress.phone, orderId).catch(() => null) : null;
        return h && h.risk !== 'none' ? h : null;
    },

    /** Orders to check, with the reasons, and the counts for the tabs. */
    async orders(q: Record<string, unknown>) {
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 20));
        const and: any[] = [riskFilter(String(q.tab || 'review'))];
        const term = String(q.search || '').trim();
        if (term) {
            const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            and.push({ $or: [{ orderId: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.phone': rx }] });
        }
        const [rows, total, review, high, fake, genuine, unchecked] = await Promise.all([
            Order.find({ $and: and }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
                .select('orderId status total paymentMethod paymentStatus demoPayment createdAt items.quantity shippingAddress risk').lean(),
            Order.countDocuments({ $and: and }),
            ...['review', 'high', 'fake', 'genuine'].map((t) => Order.countDocuments(riskFilter(t))),
            Order.countDocuments(UNCHECKED),
        ] as any[]);
        return {
            data: rows.map((o: any) => {
                const a = o.shippingAddress || {};
                return { ...o, items: (o.items || []).reduce((n: number, i: any) => n + (i.quantity || 0), 0), shippingAddress: { fullName: a.fullName, phone: a.phone, address: a.address, city: a.city } };
            }),
            meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
            summary: { review, high, fake, genuine, unchecked },
        };
    },

    /**
     * Staff's decision after the phone call. "Fake" also cancels the order when it can
     * still be cancelled, and may block the number or the address it came from.
     */
    async verdict(id: string, viewer: Viewer, b: { verdict: string; note?: string; blockPhone?: boolean; blockIp?: boolean }) {
        const order: any = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');
        const note = String(b.note || '').trim();
        const by = actorOf(viewer);
        const text = b.verdict === 'fake' ? 'Marked as a fake order' : b.verdict === 'genuine' ? 'Marked as a genuine order' : 'Fake-order decision removed';

        await Order.updateOne({ _id: id }, {
            $set: { 'risk.verdict': b.verdict, 'risk.verdictBy': by, 'risk.verdictAt': new Date(), 'risk.verdictNote': note },
            $push: { timeline: { status: 'fraud_check', note: note ? `${text}: ${note}` : text, by, createdAt: new Date() } },
        });

        let message = text;
        if (b.verdict === 'fake') {
            const reason = note || `Fake order ${order.orderId}`;
            if (b.blockPhone) await this.block(viewer, { type: 'phone', value: order.shippingAddress?.phone, reason });
            if (b.blockIp && order.client?.ip) await this.block(viewer, { type: 'ip', value: order.client.ip, reason });
            if (!['cancelled', 'returned', 'refunded', 'delivered'].includes(order.status)) {
                try {
                    const { default: OrderService } = require('../order/order.service');
                    await OrderService.updateOrderStatus(id, 'cancelled', `Fake order${note ? ` — ${note}` : ''}`, viewer);
                    message = 'Marked as fake and cancelled';
                } catch (e) {
                    message = `Marked as fake, but not cancelled: ${(e as Error).message}`;
                }
            }
        }
        return { order: present(await Order.findById(id), viewer), message };
    },

    /** Score the open website orders that never were. No alerts: they are old. */
    async checkOpen() {
        const { assessAndSave } = require('./fraud.risk');
        const ids = await Order.find(UNCHECKED).sort({ createdAt: -1 }).limit(300).select('_id').lean();
        let checked = 0, risky = 0;
        for (const { _id } of ids) {
            const r = await assessAndSave(_id, true);
            if (r) checked++;
            if (r && ['medium', 'high'].includes(r.level)) risky++;
        }
        return { checked, risky };
    },

    async recheck(id: string, viewer: Viewer) {
        if (!(await Order.exists({ _id: id }))) throw new AppError(404, 'Order not found');
        const { assessAndSave } = require('./fraud.risk');
        await assessAndSave(id);
        return present(await Order.findById(id), viewer);
    },

    async blocks() {
        return FraudBlock.find().sort({ createdAt: -1 }).limit(500).lean();
    },

    async block(viewer: Viewer, b: { type: string; value: string; reason?: string }) {
        const value = b.type === 'phone' ? normPhone(b.value) : String(b.value || '').trim();
        if (b.type === 'phone' && !/^01\d{9}$/.test(value)) throw new AppError(400, 'Type an 11-digit mobile number starting with 01');
        if (b.type === 'ip' && !isIP(value)) throw new AppError(400, 'Type a full IP address, like 103.10.20.30');
        return FraudBlock.findOneAndUpdate(
            { type: b.type, value },
            { $set: { reason: String(b.reason || '').trim(), by: actorOf(viewer) } },
            { upsert: true, new: true },
        ).lean();
    },

    async unblock(id: string) {
        const gone = await FraudBlock.findByIdAndDelete(id);
        if (!gone) throw new AppError(404, 'Already unblocked');
        return gone;
    },
};

export default FraudService;
