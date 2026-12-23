import { ReturnRequest } from './return.model';
import { Order } from '../order/order.model';
import OrderService from '../order/order.service';
import { goodsValue, receivedOf } from '../report/sales';
import type { Viewer } from '../order/order.desk';
import AppError from '../../utils/AppError';
import { R } from '../../constants/roles';

interface Requester {
    userId: string;
    role: string;
}

/** Move a request to its next step, once: a double click or two staff at the same moment settle it only one time. */
async function settle(id: string, from: string, to: string, resolver: { userId: string }, note: string, refused: (now: string) => string) {
    const now = new Date();
    const doc: any = await ReturnRequest.findOneAndUpdate(
        { _id: id, status: from },
        { $set: { status: to, resolvedBy: resolver.userId, resolvedAt: now }, $push: { timeline: { status: to, note, createdAt: now } } } as any,
        { new: true },
    );
    if (doc) return doc;
    const cur = await ReturnRequest.findById(id).select('status').lean();
    if (!cur) throw new AppError(404, 'Return request not found');
    throw new AppError(400, refused(String(cur.status)));
}
/** The order could not follow: the request goes back to where it was, with no trace of the try. */
const unsettle = (doc: any, to: string) => ReturnRequest.updateOne({ _id: doc._id, status: doc.status }, {
    $set: { status: to, ...(to === 'pending' ? { resolvedBy: null, resolvedAt: null } : {}) }, $pop: { timeline: 1 },
} as any);

type Line = { item: string; name: string; quantity: number };
/** The request's lines on the order; requests from before lines were kept are matched by product. Null = cannot tell. */
function linesOf(doc: any, order: any): Line[] | null {
    const out: Line[] = [];
    for (const i of doc.items || []) {
        const line = (order?.items || []).find((o: any) => (i.item ? String(o._id) === String(i.item) : i.product && String(o.product) === String(i.product)));
        if (!line) return null;
        out.push({ item: String(line._id), name: i.name, quantity: i.quantity });
    }
    return out;
}
/** What the request's goods were sold for, after their share of the order's discount. */
const worthOf = (doc: any, order: any) => goodsValue(order || {}, (doc.items || []).reduce((n: number, i: any) => n + i.price * i.quantity, 0));
/** Every piece the customer still has is in this request. */
const comesBackWhole = (order: any, lines: Line[]) => (order?.items || []).every((o: any) => {
    const back = lines.filter((l) => l.item === String(o._id)).reduce((n, l) => n + l.quantity, 0);
    return back >= o.quantity - (o.returnedQty || 0);
});

const ReturnService = {
    // ── Customer: create a return request on a delivered order ──────
    async createReturn(userId: string, payload: any) {
        const { orderId } = payload;

        const order = await Order.findOne({ _id: orderId, user: userId });
        if (!order) throw new AppError(404, 'Order not found');
        if (order.status !== 'delivered') {
            throw new AppError(400, 'Returns can only be requested for delivered orders');
        }
        // Sent twice at the same moment: only one of them goes on.
        const lock = await Order.updateOne(
            { _id: order._id, $or: [{ returnAskedAt: null }, { returnAskedAt: { $lt: new Date(Date.now() - 15e3) } }] } as any,
            { $set: { returnAskedAt: new Date() } }, { timestamps: false },
        );
        if (!lock.modifiedCount) throw new AppError(409, 'Your return request is already being sent');
        try {
            return await this.saveReturn(userId, order, payload);
        } finally {
            await Order.updateOne({ _id: order._id }, { $unset: { returnAskedAt: 1 } }, { timestamps: false });
        }
    },

    async saveReturn(userId: string, order: any, payload: any) {
        const { items, reason, description, images } = payload;
        // One open request per order — a second one waits until the first is settled.
        if (await ReturnRequest.exists({ order: order._id, status: { $in: ['pending', 'approved'] } })) {
            throw new AppError(400, 'A return request for this order is already open');
        }

        // The chosen lines of the order, each at most as many as are still with the customer.
        const orderItems: any[] = (order as any).items || [];
        const chosen = new Map<string, { line: any; quantity: number }>();
        for (const sel of items) {
            const line = orderItems.find((it) => (sel.item ? String(it._id) === String(sel.item) : it.product && String(it.product) === String(sel.product)));
            if (!line) throw new AppError(400, 'One of the items is not on this order. Please reload the page and try again.');
            const key = String(line._id);
            const left = line.quantity - (line.returnedQty || 0);
            if (left <= 0) throw new AppError(400, `${line.name} has already been returned`);
            chosen.set(key, { line, quantity: Math.min(left, (chosen.get(key)?.quantity || 0) + sel.quantity) });
        }
        const snapshotItems = [...chosen.values()].map(({ line, quantity }) => ({
            item: line._id, product: line.product || undefined, slug: line.slug || '', name: line.name, size: line.size || '',
            thumbnail: line.thumbnail || '', price: line.price, quantity,
        }));

        // What the customer really paid for them: the order's discount is taken off in the same
        // proportion, and never more than the money that came in on the order.
        const goods = snapshotItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
        const refundAmount = Math.min(goodsValue(order as any, goods), receivedOf(order as any));

        const doc = await ReturnRequest.create({
            order: order._id,
            orderId: order.orderId || order._id.toString(),
            user: userId,
            items: snapshotItems,
            reason,
            description: description || '',
            images: images || [],
            status: 'pending',
            refundAmount,
            timeline: [{ status: 'pending', note: 'Return request submitted', createdAt: new Date() }],
        });

        // ── Tell everyone who works the returns desk ──
        try {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notifyRoles(['superadmin', 'admin', 'manager', 'online_sales'], {
                type: 'return_request',
                title: 'New return request',
                message: `A return was requested on order ${doc.orderId}.`,
                link: '/dashboard/admin/returns',
                meta: { returnId: doc._id.toString(), orderId: doc.orderId },
            }).catch(() => {});
        } catch {
            // never block return creation
        }

        return doc;
    },

    async getMyReturns(userId: string) {
        return ReturnRequest.find({ user: userId }).sort({ createdAt: -1 });
    },

    async getReturnById(id: string, requester: Requester) {
        const doc = await ReturnRequest.findById(id)
            .populate('user', 'firstName lastName email phone')
            .populate('order', 'orderId status total');
        if (!doc) throw new AppError(404, 'Return request not found');

        const isOwner = (doc.user as any)?._id
            ? (doc.user as any)._id.toString() === requester.userId
            : doc.user.toString() === requester.userId;
        const isAdmin = requester.role === 'superadmin' || R.orderDesk.includes(requester.role as any);

        if (!isOwner && !isAdmin) {
            throw new AppError(403, 'You do not have permission to view this return request');
        }
        return doc;
    },

    // ── Admin: list all returns ────────────────────────────────────
    async getAllReturns(query: Record<string, unknown>) {
        const filter: any = {};
        if (query.status) filter.status = query.status;
        return ReturnRequest.find(filter)
            .populate('user', 'firstName lastName email phone')
            .sort({ createdAt: -1 });
    },

    // ── Approve (admin) ────────────────────────────────────────────
    async approveReturn(id: string, resolver: Viewer, note?: string) {
        const doc = await settle(id, 'pending', 'approved', resolver, note || 'Return approved', (d) => `Cannot approve a return that is already "${d}"`);
        // The goods come back. All of them: the order is returned. Some: only those, and the order stands.
        try {
            const order: any = await Order.findById(doc.order).select('items status subtotal discount').lean();
            const lines = linesOf(doc, order);
            if (!lines || comesBackWhole(order, lines)) await OrderService.markOrderReturned(doc.order, note, resolver);
            else await OrderService.takeBackLines(doc.order, lines, worthOf(doc, order), resolver, note || 'Return approved');
        } catch (e) {
            await unsettle(doc, 'pending');
            throw e;
        }

        // ── Notify the customer that their return was approved (fire-and-forget) ──
        try {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notify({
                user: doc.user.toString(),
                type: 'return_update',
                title: 'Return approved',
                message: `Your return request for order ${doc.orderId} was approved.`,
                link: '/dashboard/user/returns',
                meta: { returnId: doc._id.toString(), orderId: doc.orderId, status: 'approved' },
            }).catch(() => {});
        } catch {
            // never block return approval
        }

        return doc;
    },

    // ── Reject (admin) ─────────────────────────────────────────────
    async rejectReturn(id: string, resolver: { userId: string }, rejectionReason: string) {
        const doc = await ReturnRequest.findById(id);
        if (!doc) throw new AppError(404, 'Return request not found');

        if (doc.status !== 'pending') {
            throw new AppError(400, `Cannot reject a return that is already "${doc.status}"`);
        }

        doc.status = 'rejected';
        doc.rejectionReason = rejectionReason;
        doc.resolvedBy = resolver.userId as any;
        doc.resolvedAt = new Date();
        doc.timeline.push({ status: 'rejected', note: rejectionReason, createdAt: new Date() } as any);
        await doc.save();

        return doc;
    },

    // ── Refund (admin only) ────────────────────────────────────────
    async refundReturn(id: string, resolver: Viewer, note?: string) {
        const doc = await settle(id, 'approved', 'refunded', resolver, note || 'Refund processed', (d) => `Only approved returns can be refunded (current: "${d}")`);
        try {
            // Still delivered: only some of the goods came back, so only their money goes back.
            const order: any = await Order.findById(doc.order).select('status subtotal discount').lean();
            if (order?.status === 'delivered') {
                const back = await OrderService.refundPart(doc.order, doc.refundAmount, worthOf(doc, order), resolver, note);
                if (back !== doc.refundAmount) {
                    doc.refundAmount = back;
                    await ReturnRequest.updateOne({ _id: doc._id }, { $set: { refundAmount: back } });
                }
            } else await OrderService.markOrderRefunded(doc.order, note, resolver, doc.refundAmount);
        } catch (e) {
            await unsettle(doc, 'approved');
            throw e;
        }

        // ── Notify the customer that their refund was processed (fire-and-forget) ──
        try {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notify({
                user: doc.user.toString(),
                type: 'return_update',
                title: 'Refund processed',
                message: `Your refund of ৳${doc.refundAmount} for order ${doc.orderId} has been processed.`,
                link: '/dashboard/user/returns',
                meta: { returnId: doc._id.toString(), orderId: doc.orderId, status: 'refunded' },
            }).catch(() => {});
        } catch {
            // never block refund
        }

        return doc;
    },
};

export default ReturnService;
