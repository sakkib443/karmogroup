import { Types } from 'mongoose';
import AppError from '../../utils/AppError';
import { Order, INCOMPLETE } from '../order/order.model';
import { type Viewer, actorOf, dhakaDayStart } from '../order/order.desk';
import { normPhone } from '../fraud/fraud.service';
import { CheckoutVisit } from './checkout.model';

/**
 * Incomplete orders: everyone who came to the checkout and did not order. The browser
 * reports coming and typing; the server itself records the payment page and the order.
 * Recording never blocks a checkout or a payment: those calls catch their own errors.
 */

const DAY = 24 * 3600e3;
/** Coming back sooner than this is a refresh, not a new visit. */
const GAP = 10 * 60e3;
const cut = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
const event = (type: string, note = '', by = '') => ({ type, note, by, at: new Date() });
const pushEvent = (...e: ReturnType<typeof event>[]) => ({ events: { $each: e, $slice: -80 } });
const quietly = (what: string, p: Promise<unknown>) => p.then(() => {}, (e) => console.error(`[checkout] ${what} not recorded:`, e?.message || e));

const linesOf = (items: any[]) => (items || []).slice(0, 40).map((i: any) => ({
    name: cut(i.name, 160), image: cut(i.image || i.thumbnail, 500), size: cut(i.size, 80), color: cut(i.color, 60),
    quantity: Math.max(1, Math.min(9999, Math.round(Number(i.quantity)) || 1)), price: Math.max(0, Number(i.price) || 0),
}));

/** What they typed, keeping what was there when a field is empty now. */
function typed(p: any) {
    const phone = normPhone(p.phone);
    const set: Record<string, any> = {};
    if (/^01\d{9}$/.test(phone)) set.phone = phone;
    for (const [k, n] of [['name', 80], ['email', 120], ['address', 300], ['area', 80], ['city', 80], ['method', 20]] as const) if (cut(p[k], n)) set[k] = cut(p[k], n);
    return set;
}

/* ─── Recording ───────────────────────────────────────────── */

/** From the checkout page: they came ("visit"), or typed something ("details"). */
async function track(p: any, client: { ip?: string; userAgent?: string }) {
    const now = new Date();
    const device = String(p.device);
    const items = linesOf(p.items);
    const set: Record<string, any> = { ...typed(p), ip: client.ip || '', userAgent: cut(client.userAgent, 300), lastAt: now };
    if (items.length) Object.assign(set, { items, total: Math.max(0, Math.round(Number(p.total) || 0)) });
    const known = Boolean(set.phone || (set.name || '').length >= 2);

    // The last keystrokes may arrive just after the order itself.
    if (p.type !== 'visit' && await CheckoutVisit.exists({ device, status: 'ordered', orderedAt: { $gte: new Date(+now - 2 * 60e3) } })) return;

    for (let tries = 0; tries < 2; tries++) {
        const v: any = await CheckoutVisit.findOne({ device, status: 'open' }).select('stage lastAt phone name').lean();
        if (!v) {
            try {
                await CheckoutVisit.create({ device, ...set, stage: known ? 'details' : 'opened', firstAt: now, events: [event('visit'), ...(known ? [event('details')] : [])] });
                return;
            } catch (e: any) {
                if (e?.code === 11000) continue;    // the same browser's other request made it
                throw e;
            }
        }
        const again = p.type === 'visit' && +now - +new Date(v.lastAt) > GAP;
        const first = known && v.stage === 'opened';
        if (first) set.stage = 'details';
        const events = [...(again ? [event('visit')] : []), ...(first ? [event('details')] : [])];
        await CheckoutVisit.updateOne({ _id: v._id, status: 'open' }, {
            $set: set, ...(again ? { $inc: { visits: 1 } } : {}), ...(events.length ? { $push: pushEvent(...events) } : {}),
        });
        return;
    }
}

/** An order was saved for the payment page. It is not placed until the money comes. */
const toPayment = (order: any) => quietly('payment page', (async () => {
    const a = order.shippingAddress || {};
    const c = order.client || {};
    const device = c.device || `order-${order._id}`;
    const set = {
        user: order.user, ip: c.ip || '', userAgent: c.userAgent || '', lastAt: new Date(),
        name: a.fullName || '', phone: a.phone || '', email: a.email || '', address: a.address || '', area: a.area || '', city: a.city || '',
        items: linesOf(order.items), total: order.total, method: order.paymentMethod,
        stage: 'payment', order: order._id, orderNo: order.orderId,
    };
    const save = () => CheckoutVisit.updateOne(
        { device, status: 'open' },
        { $set: set, $addToSet: { orders: order._id }, $setOnInsert: { firstAt: new Date(), visits: 1 } },
        { upsert: true },
    );
    await save().catch((e: any) => { if (e?.code === 11000) return save(); throw e; });
})());

/** They went to the payment page, came back without paying, or the payment failed. */
const payment = (orderId: unknown, type: 'payment' | 'left' | 'failed', note = '') => quietly(type, CheckoutVisit.updateOne(
    { orders: orderId, status: 'open' },
    { ...(type === 'payment' ? { $set: { lastAt: new Date() }, $inc: { payVisits: 1 } } : {}), $push: pushEvent(event(type, note)) },
));

/** They ordered: online, on delivery, or by phone with staff. Nothing incomplete is left. */
const ordered = (order: any, note = '') => quietly('order', (async () => {
    const device = order.client?.device;
    const phone = normPhone(order.shippingAddress?.phone);
    await CheckoutVisit.updateMany(
        { status: 'open', $or: [{ orders: order._id }, ...(device ? [{ device }] : []), ...(/^01\d{9}$/.test(phone) ? [{ phone }] : [])] },
        { $set: { status: 'ordered', orderedId: order._id, orderedNo: order.orderId, orderedAt: new Date() }, $push: pushEvent(event('ordered', note || order.orderId)) },
    );
})());

/* ─── The Incomplete orders page ──────────────────────────── */

const TAB: Record<string, Record<string, any>> = {
    all: { status: 'open', stage: { $in: ['payment', 'details'] } },
    payment: { status: 'open', stage: 'payment' },
    details: { status: 'open', stage: 'details' },
    opened: { status: 'open', stage: 'opened' },
    // Left once, or was called, and then ordered. Someone who ordered at the first go is not here.
    recovered: { status: 'ordered', $or: [{ visits: { $gt: 1 } }, { payVisits: { $gt: 1 } }, { 'followUp.state': { $in: ['called', 'no_answer', 'not_interested'] } }, { 'events.type': { $in: ['left', 'failed'] } }] },
};

async function list(q: Record<string, unknown>) {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.limit) || 20));
    const also: Record<string, any>[] = [];
    const term = String(q.search || '').trim();
    if (term) {
        const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        also.push({ $or: [{ name: rx }, { phone: rx }, { orderNo: rx }, { orderedNo: rx }, { 'items.name': rx }] });
    }
    const days = Math.min(366, Math.max(0, Number(q.days) || 0));
    if (days) also.push({ lastAt: { $gte: new Date(+dhakaDayStart() - (days - 1) * DAY) } });
    if (q.follow === 'new') also.push({ 'followUp.state': { $in: ['', null] } });
    else if (['called', 'no_answer', 'not_interested'].includes(String(q.follow))) also.push({ 'followUp.state': String(q.follow) });

    const where = (tab: string) => ({ $and: [TAB[tab] || TAB.all, ...also] });
    const tab = String(q.tab || 'all');
    const [rows, groups, recovered] = await Promise.all([
        CheckoutVisit.find(where(tab)).sort({ lastAt: -1 }).skip((page - 1) * limit).limit(limit).select('-ip -orders').lean(),
        CheckoutVisit.aggregate([{ $match: { $and: [{ status: 'open' }, ...also] } }, { $group: { _id: '$stage', n: { $sum: 1 }, value: { $sum: '$total' } } }]),
        CheckoutVisit.countDocuments(where('recovered')),
    ]);

    // What each of these numbers ordered before, so staff know who they are calling.
    const phones = [...new Set(rows.map((r: any) => r.phone).filter(Boolean))];
    const past: any[] = phones.length ? await Order.aggregate([
        { $match: { 'shippingAddress.phone': { $in: phones } } },
        { $group: { _id: '$shippingAddress.phone', orders: { $sum: 1 }, delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } } } },
    ]) : [];

    const g = (s: string) => { const x = groups.find((y: any) => y._id === s); return { n: x?.n || 0, value: x?.value || 0 }; };
    const payment_ = g('payment'), details = g('details'), opened = g('opened');
    const counts = { payment: payment_, details, opened, recovered: { n: recovered, value: 0 }, all: { n: payment_.n + details.n, value: payment_.value + details.value } };
    const total = (counts as any)[TAB[tab] ? tab : 'all'].n;
    const now = Date.now();
    return {
        data: rows.map((r: any) => {
            const p = past.find((x) => x._id === r.phone);
            return { ...r, device: undefined, here: r.status === 'open' && now - +new Date(r.lastAt) < GAP, pastOrders: p?.orders || 0, pastDelivered: p?.delivered || 0 };
        }),
        counts,
        meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
}

/** What came of the phone call. */
async function follow(id: string, viewer: Viewer, b: { state: string; note?: string }) {
    const by = actorOf(viewer)!;
    const note = cut(b.note, 300);
    const v = await CheckoutVisit.findByIdAndUpdate(id, {
        $set: { followUp: { state: b.state, note, by, at: new Date() } },
        ...(b.state ? { $push: pushEvent(event(b.state, note, by.name)) } : {}),
    }, { new: true }).lean();
    if (!v) throw new AppError(404, 'Not found. It may have been removed.');
    return v;
}

/** On the phone the customer said yes: place the saved order, to be paid on delivery. */
async function makeOrder(id: string, viewer: Viewer) {
    const v: any = Types.ObjectId.isValid(id) ? await CheckoutVisit.findById(id).lean() : null;
    if (!v) throw new AppError(404, 'Not found. It may have been removed.');
    if (v.status !== 'open') throw new AppError(400, `This customer has already ordered (${v.orderedNo}).`);
    if (!v.order) throw new AppError(400, 'There is no saved order here. Take it as a new order.');
    // The page shows the bag the browser reported last; "Place order" places the order that was
    // saved for the payment page. When the customer has changed the bag since, the two differ:
    // the saved one is then not what staff see, so it is not placed.
    const saved: any = await Order.findOne({ _id: v.order, status: INCOMPLETE }).select('items total orderId').lean();
    if (saved) {
        // Only the goods are compared (the page's total may lack the delivery charge until the district
        // is typed again): the first 40 lines, as the page keeps them, with ৳1 of rounding allowed.
        const bag = (lines: any[]) => (lines || []).slice(0, 40).map((i: any) => [Math.round(Number(i.quantity) || 0), Math.round(Number(i.price) || 0)]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
        const was = bag(saved.items);
        const now = bag(v.items);
        if (now.length && (was.length !== now.length || was.some((x, i) => x[0] !== now[i][0] || Math.abs(x[1] - now[i][1]) > 1))) {
            throw new AppError(409, `The customer changed the bag after the order was saved: the saved order (${saved.orderId || 'not numbered'}) is ৳${saved.total}, the page now shows ৳${v.total || 0}. Take it as a new order with what the customer wants now.`);
        }
    }
    const { placeOrder } = require('../order/order.service');
    const { order, placed } = await placeOrder(v.order, { method: 'cod', by: actorOf(viewer), note: `Placed by ${viewer.name || 'staff'} on the phone, to be paid on delivery` }).catch((e: any) => {
        // Said for staff, not for the customer's screen.
        if (e instanceof AppError && e.statusCode === 409) throw new AppError(409, String(e.message).replace('Please go back to your cart and order again.', 'Take it as a new order instead.'));
        throw e;
    });
    if (!placed) throw new AppError(409, 'This order has just been placed. Please reload the page.');
    // It came from a call, so it counts among those who came back.
    if (!v.followUp?.state) await CheckoutVisit.updateOne({ _id: v._id }, { $set: { followUp: { state: 'called', note: '', by: actorOf(viewer), at: new Date() } } });
    return { orderId: order.orderId, _id: String(order._id) };
}

export const CheckoutService = { track, toPayment, payment, ordered, list, follow, makeOrder };
