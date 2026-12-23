import { Order } from '../order/order.model';
import { onOrderStatus } from '../tracking/tracking.events';
import { Product } from '../product/product.model';
import AppError from '../../utils/AppError';
import config from '../../config';
import SteadfastService from './steadfast.service';
import PathaoService from './pathao.service';
import { actorOf, type Viewer } from '../order/order.desk';
import { emitFinanceUpdate } from '../../utils/socket';
import { toCollectOf } from '../report/sales';

/**
 * The courier board. Every order is one parcel (its packageId is the order's own id), sent
 * with Pathao or Steadfast from Courier Entry. TAB_EXPR puts each parcel in exactly one tab,
 * and the same expression drives the list and the counts, so a tab's number always matches
 * what the tab shows.
 */

export type Carrier = 'pathao' | 'steadfast';

const IN_TRANSIT = ['shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];
const FINISHED = ['delivered', 'cancelled', 'returned', 'refunded'];
const BEFORE_COURIER = ['pending', 'hold', 'confirmed', 'factory', 'challan_ready', 'processing'];

// Courier words, as Steadfast (snake_case) and Pathao (Title Case) write them.
const RX_SENT = '^(|pending|in_review|pickup.*|.*approval_pending|order.?created|assigned.?for.?pickup)$';
const RX_HOLD = 'hold';
const RX_BACK = 'cancel|return';

const notSent = { $in: [{ $ifNull: ['$consignmentId', ''] }, ['', null]] };
const said = (rx: string) => ({ $regexMatch: { input: { $ifNull: ['$courierStatus', ''] }, regex: rx, options: 'i' } });

/** Which tab a parcel is in — used by both the list and the counts. */
const TAB_EXPR = {
    $switch: {
        branches: [
            { case: { $in: ['$status', BEFORE_COURIER] }, then: 'new' },
            { case: { $eq: ['$status', 'courier_entry'] }, then: 'ready' },
            { case: { $eq: ['$status', 'delivered'] }, then: 'delivered' },
            { case: { $in: ['$status', ['returned', 'refunded']] }, then: 'returned' },
            { case: { $eq: ['$status', 'cancelled'] }, then: 'cancelled' },
            // With the courier, by what the courier last said.
            { case: { $and: [{ $not: [notSent] }, said(RX_BACK)] }, then: 'returned' },
            { case: { $and: [{ $not: [notSent] }, said(RX_HOLD)] }, then: 'on_hold' },
            { case: { $and: [{ $not: [notSent] }, said(RX_SENT)] }, then: 'sent' },
        ],
        default: 'in_transit',
    },
};

export const TABS = ['new', 'ready', 'sent', 'in_transit', 'on_hold', 'delivered', 'returned', 'cancelled'] as const;

const configured = {
    steadfast: () => !!(config.steadfast.api_key && config.steadfast.secret_key),
    pathao: () => {
        const p = config.pathao;
        return !!(p.client_id && p.client_secret && p.username && p.password && p.store_id);
    },
};

/** What the courier collects at the door: the order total less any advance, unless it is already paid. */
const codFor = (o: any) => toCollectOf(o);

const carrierOf = (o: any): Carrier | '' => {
    const c = String(o.carrier || '').toLowerCase();
    return c.includes('pathao') ? 'pathao' : c.includes('steadfast') ? 'steadfast' : '';
};

/** A courier status → what it means for the order. "Partial Delivery" / partial_delivered is delivered, but not in full. */
function readCourierStatus(raw: string) {
    const v = (raw || '').toLowerCase();
    if (/^(partial[ _]?)?deliver(ed|y)$/.test(v)) return { delivered: true, partial: /partial/.test(v), back: false, hold: false };
    if (/cancel|return/.test(v)) return { delivered: false, partial: false, back: true, hold: false };
    return { delivered: false, partial: false, back: false, hold: /hold/.test(v) };
}

/** What the courier was asked to collect on this parcel (stored at booking). */
const expectedCod = (o: any) => (typeof o.courierCod === 'number' ? o.courierCod : codFor(o));

const WALLETS = ['bkash', 'rocket', 'nagad'];
/** The customer says they sent bKash / Rocket / Nagad money, but nobody has checked it yet. */
const unverifiedWallet = (o: any) =>
    WALLETS.includes(o.paymentMethod) && !!(o.transactionId || o.paymentDetails?.transactionId) && o.paymentStatus !== 'paid';

/** The parcel as the board shows it. */
function parcel(o: any) {
    const a = o.shippingAddress || {};
    const back = readCourierStatus(o.courierStatus).back;
    return {
        orderId: String(o._id),
        orderNo: o.orderId,
        packageId: String(o._id),
        tab: o.tab,
        attention: o.tab === 'returned' && back && !['returned', 'refunded'].includes(o.status) ? 'confirm_return'
            : o.tab === 'on_hold' ? 'on_hold'
                : o.courierOutcome === 'partial' ? 'partial_delivery' : null,
        courierOutcome: o.courierOutcome || '',
        courierCollected: typeof o.courierCollected === 'number' ? o.courierCollected : null,
        warnings: o.courierWarnings || [],
        paymentUnverified: unverifiedWallet(o),
        status: o.status,
        subtotal: o.total || 0,
        itemCount: (o.items || []).length,
        items: (o.items || []).slice(0, 4).map((it: any) => ({ thumbnail: it.thumbnail, name: it.name, quantity: it.quantity, color: it.color, size: it.size })),
        consignmentId: o.consignmentId || '',
        trackingNumber: o.trackingNumber || '',
        courierStatus: o.courierStatus || '',
        carrier: o.carrier || '',
        booked: !!o.consignmentId,
        bookedAt: o.courierBookedAt,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        codAmount: o.consignmentId ? expectedCod(o) : codFor(o),
        customer: a.fullName || '',
        phone: a.phone || '',
        address: a.address || '',
        area: a.area || '',
        city: a.city || '',
        postalCode: a.postalCode || '',
        note: o.note || '',
        createdAt: o.createdAt,
    };
}

function searchMatch(search?: string) {
    if (!search) return {};
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return { $or: [{ orderId: rx }, { 'shippingAddress.fullName': rx }, { 'shippingAddress.phone': rx }, { trackingNumber: rx }, { consignmentId: rx }] };
}

/** One courier's parcels, and the ready ones nobody has been given yet (either can take them). */
function carrierMatch(carrier?: string) {
    if (carrier !== 'pathao' && carrier !== 'steadfast') return {};
    return { $and: [{ $or: [{ carrier: new RegExp(carrier, 'i') }, { status: 'courier_entry', consignmentId: { $in: ['', null] } }] }] };
}

/* ─── Booking ──────────────────────────────────────────────── */

/** A booking that has not answered in this long is taken to have failed (the lock lapses). */
const LOCK_MS = 10 * 60 * 1000;
/** Goods nobody has weighed count as 1 kg a piece, as at checkout (order.quote.ts). */
const DEFAULT_UNIT_KG = 1;
const MATTRESS_KG = () => Number(process.env.PATHAO_MATTRESS_WEIGHT_KG) || 10;
const PATHAO_MAX_KG = 10;

/** "500 g", "1.5 kg" or a bare number of kilos (product.weight). */
const kgOf = (raw: unknown): number => {
    const m = String(raw || '').match(/(\d+(?:\.\d+)?)\s*(kg|g)?/i);
    const n = m ? Number(m[1]) : 0;
    if (!n) return 0;
    return m?.[2]?.toLowerCase() === 'g' ? n / 1000 : n;
};

/** What the parcel weighs: saved on the order, else worked out from its lines (and which lines were guessed). */
async function parcelWeight(order: any): Promise<{ kg: number; guessed: string[] }> {
    if (Number(order.parcelWeightKg) > 0) return { kg: Number(order.parcelWeightKg), guessed: [] };
    const items: any[] = order.items || [];
    const ids = items.map((it) => it.product).filter(Boolean);
    const products: any[] = ids.length ? await Product.find({ _id: { $in: ids } }).select('weight').lean() : [];
    let kg = 0;
    const guessed: string[] = [];
    for (const it of items) {
        const q = Math.max(1, Number(it.quantity) || 1);
        let w = 0;
        if (it.product) w = kgOf(products.find((p) => String(p._id) === String(it.product))?.weight);
        if (!w) {
            w = it.division === 'mattress' ? MATTRESS_KG() : DEFAULT_UNIT_KG;
            guessed.push(it.name);
        }
        kg += w * q;
    }
    return { kg: Math.round(kg * 100) / 100, guessed };
}

/** Why this order cannot go to the courier now ('' = it can). */
function blockReason(o: any): string {
    if (o.consignmentId) return `Already sent with ${o.carrier || 'the courier'} (${o.consignmentId})`;
    if (o.status !== 'courier_entry') return 'Move the order to Courier Entry before sending it to the courier';
    if (unverifiedWallet(o)) {
        const txn = o.transactionId || o.paymentDetails?.transactionId;
        return `Payment not verified yet: the customer says they paid by ${o.paymentMethod} (transaction ${txn}), but nobody has checked it. Verify the payment on the order first, then send it to the courier.`;
    }
    return '';
}

/** Exactly what will go to the courier — the send window shows it, and booking sends it. */
async function planParcel(order: any, carrier: Carrier) {
    const a = order.shippingAddress || {};
    const items: any[] = order.items || [];
    const warnings: string[] = [];
    const plan = {
        blocked: blockReason(order),
        cod: codFor(order),
        address: [a.address, a.area, a.city, a.postalCode].filter(Boolean).join(', '),
        itemQuantity: items.reduce((n: number, it: any) => n + (Number(it.quantity) || 0), 0) || 1,
        description: items.map((it: any) => `${it.quantity} x ${it.name}${it.size ? ` (${it.size})` : ''}`).join(', '),
        weightKg: 0 as number,
        cityId: undefined as number | undefined,
        cityName: '' as string,
        zoneId: undefined as number | undefined,
        zoneName: '' as string,
        warnings,
    };
    if (carrier === 'pathao') {
        const w = await parcelWeight(order);
        plan.weightKg = Math.min(PATHAO_MAX_KG, Math.max(0.5, w.kg));
        if (w.guessed.length) warnings.push(`Weight guessed for ${w.guessed.join(', ')} (${w.kg} kg in all) — correct it in Pathao if it is wrong`);
        if (w.kg > PATHAO_MAX_KG) warnings.push(`The parcel weighs about ${w.kg} kg; Pathao takes at most ${PATHAO_MAX_KG} kg, so it is sent as ${PATHAO_MAX_KG} kg`);
        if (configured.pathao()) {
            const place = await PathaoService.findPlace(a.city || '', a.area || '');
            plan.cityId = place.cityId; plan.cityName = place.cityName || '';
            plan.zoneId = place.zoneId; plan.zoneName = place.zoneName || '';
            warnings.push(...place.warnings);
        }
    }
    return plan;
}

/** Book with the courier. Only ever called with the order locked (see book). */
async function sendToCourier(order: any, carrier: Carrier, plan: Awaited<ReturnType<typeof planParcel>>) {
    const a = order.shippingAddress || {};
    if (carrier === 'pathao') {
        const booked = await PathaoService.createOrder({
            merchantOrderId: order.orderId || String(order._id),
            recipientName: a.fullName,
            recipientPhone: a.phone,
            recipientAddress: plan.address,
            amountToCollect: plan.cod,
            itemQuantity: plan.itemQuantity,
            itemWeightKg: plan.weightKg,
            cityId: plan.cityId,
            zoneId: plan.zoneId,
            itemDescription: plan.description,
            specialInstruction: order.note || '',
        });
        return {
            carrier: 'Pathao', consignmentId: booked.consignmentId, trackingNumber: booked.consignmentId,
            courierStatus: booked.status, courierFee: booked.deliveryFee,
            parcelWeightKg: plan.weightKg, courierCityId: plan.cityId, courierZoneId: plan.zoneId,
        };
    }
    const c = await SteadfastService.createConsignment({
        invoice: String(order.orderId || order._id),
        recipientName: a.fullName,
        recipientPhone: String(a.phone || '').replace(/\D/g, '').slice(-11),
        recipientAddress: plan.address,
        codAmount: plan.cod,
        note: order.note || '',
    });
    return {
        carrier: 'Steadfast', consignmentId: String(c.consignment_id), trackingNumber: c.tracking_code || '',
        courierStatus: String(c.status || 'in_review'),
    };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ─── Status from the courier ──────────────────────────────── */

type CourierMoney = { collected?: number; fee?: number; codFee?: number };
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Apply what the courier says. A full delivery is applied at once (cash on delivery is
 * then paid). A partial delivery moves the order to delivered but NOT paid, and keeps what
 * the courier collected. A parcel coming back is only flagged — a person confirms the return.
 */
function applyCourierStatus(order: any, raw: string, source: string, money: CourierMoney = {}) {
    if (!raw) return { courierStatus: order.courierStatus || '', packageStatus: order.status, needsConfirmation: false, suggestedStatus: null };
    order.courierStatus = raw;
    const s = readCourierStatus(raw);
    // "Pickup Cancelled": the courier never had it — the fee it echoes is no return charge.
    const pickupCancelled = /pickup[ _-]?cancel/i.test(raw);
    if (isNum(money.fee) && money.fee > 0 && !pickupCancelled) {
        if (s.back) order.courierReturnFee = money.fee;
        else order.courierFee = money.fee;
    }
    if (isNum(money.codFee)) order.courierCodCharge = money.codFee;
    if (s.back) order.courierOutcome = 'returned';

    if (s.delivered) {
        const expected = expectedCod(order);
        // A collected figure of 0 (or none) on a plain "delivered" before settlement means "not
        // reported yet", not "nothing collected": keep it only when it is positive, the courier
        // itself says partial, or nothing was to be collected anyway.
        if (isNum(money.collected) && (money.collected > 0 || s.partial || expected === 0)) order.courierCollected = Math.max(0, Math.round(money.collected));
        const collected = isNum(order.courierCollected) ? order.courierCollected : undefined;
        // Partial only when the courier says so, or reports a positive amount below what was asked.
        const partial = s.partial || (collected !== undefined && collected > 0 && collected < expected);
        order.courierOutcome = partial ? 'partial' : 'delivered';
        const said = partial
            ? `Partial delivery — courier collected ${collected !== undefined ? `৳${collected}` : 'an amount not reported yet'} of ৳${expected}`
            : raw;
        if (IN_TRANSIT.includes(order.status)) {
            order.status = 'delivered';
            if (!partial && order.paymentStatus !== 'paid' && (order.paymentMethod === 'cod' || expected > 0)) {
                order.paymentStatus = 'paid';
                order.paidAt = new Date();
                order.paidOnDelivery = true;
            }
            order.timeline.push({ status: 'delivered', note: `${source}: ${said}`, createdAt: new Date() });
        } else if (partial && order.status === 'delivered') {
            // Staff marked it delivered first, and that marked the cash on delivery paid. The
            // courier now says only part came in: the order is not paid in full, it keeps what
            // came in (report/sales.ts partial rule). Only when the "paid" came from the
            // delivery step — cash the courier was asked to collect, never confirmed by a person.
            const paidByDelivery = order.paymentStatus === 'paid' && expected > 0
                && !(order.timeline || []).some((t: any) => t.status === 'payment_paid');
            if (paidByDelivery) {
                order.paymentStatus = 'pending';
                order.paidAt = null;
            }
            if (paidByDelivery || !(order.timeline || []).some((t: any) => /Partial delivery/.test(t.note || ''))) {
                order.timeline.push({
                    status: 'delivered',
                    note: `${source}: ${said}${paidByDelivery ? ' — it was marked paid at delivery; set back to unpaid, the order counts for what came in' : ' — check the payment on this order'}`,
                    createdAt: new Date(),
                });
            }
        }
    } else if (!s.back && !s.delivered && order.status === 'shipped' && raw && !new RegExp(RX_SENT, 'i').test(raw)) {
        order.status = 'on_the_way';
        order.timeline.push({ status: 'on_the_way', note: `${source}: ${raw}`, createdAt: new Date() });
    }
    return { courierStatus: raw, packageStatus: order.status, needsConfirmation: s.back, suggestedStatus: s.back ? 'returned' : null };
}

/** Ask the courier where the parcel is (each call gives up after 20 s). Reads only — saves nothing. */
async function readCourier(order: any): Promise<{ raw: string; money: CourierMoney }> {
    if (!order.consignmentId) throw new AppError(400, 'This parcel has not been sent to a courier yet');
    const carrier = carrierOf(order);
    if (carrier === 'pathao') {
        const st = await PathaoService.getStatus(order.consignmentId);
        return { raw: st.status, money: { collected: st.collected, fee: st.deliveryFee, codFee: st.codFee } };
    }
    if (carrier === 'steadfast') {
        const d = order.trackingNumber
            ? await SteadfastService.getStatusByTrackingCode(order.trackingNumber)
            : await SteadfastService.getStatusByCid(order.consignmentId);
        return { raw: String(d?.delivery_status || ''), money: {} };
    }
    throw new AppError(400, `Sent with ${order.carrier || 'an unknown courier'} — its status cannot be checked from here`);
}

/** What applyCourierStatus may change on an order — the only fields a courier update writes. */
const COURIER_FIELDS = ['courierStatus', 'courierFee', 'courierReturnFee', 'courierCodCharge', 'courierOutcome', 'courierCollected', 'status', 'paymentStatus', 'paidOnDelivery', 'paidAt'] as const;
/** Orders a courier status never moves out of: a person closed them. */
const CLOSED = ['cancelled', 'returned', 'refunded'];

/**
 * Write what the courier says, safely. The order is read fresh, the change is worked out on
 * a copy, and it is written only if the order's status and payment are still what was read
 * (one atomic update). If a person changed the order meanwhile, it is read again and the
 * courier's word is weighed against the new state (up to 3 times). A cancelled, returned or
 * refunded order never changes status or payment here. Money figures move → finance update.
 */
async function applyGuarded(orderId: unknown, raw: string, source: string, money: CourierMoney = {}) {
    for (let attempt = 0; attempt < 3; attempt++) {
        const cur: any = await Order.findById(orderId).lean();
        if (!cur) throw new AppError(404, 'Order not found');
        const before = [...(cur.timeline || [])];
        const copy: any = { ...cur, timeline: [...before] };
        const out = applyCourierStatus(copy, raw, source, money);
        if (CLOSED.includes(cur.status)) {
            // Staff closed it: the courier's word is recorded (status text, charges) but moves no money.
            copy.courierOutcome = cur.courierOutcome;
            copy.courierCollected = cur.courierCollected;
            copy.status = cur.status;
            copy.paymentStatus = cur.paymentStatus;
            copy.paidAt = cur.paidAt;
            copy.paidOnDelivery = cur.paidOnDelivery;
            copy.timeline = before;
        }
        const $set: Record<string, unknown> = {};
        for (const k of COURIER_FIELDS) if (copy[k] !== cur[k] && copy[k] !== undefined) $set[k] = copy[k];
        const added = copy.timeline.slice(before.length);
        if (!Object.keys($set).length && !added.length) return { out: { ...out, packageStatus: cur.status }, order: cur };
        const update: Record<string, any> = { $set };
        if (added.length) update.$push = { timeline: { $each: added } };
        const r = await Order.updateOne({ _id: cur._id, status: cur.status, paymentStatus: cur.paymentStatus ?? null }, update);
        if (!r.matchedCount) continue; // a person (or another sync) changed it meanwhile — weigh it again
        if ('status' in $set || 'paymentStatus' in $set || 'courierCollected' in $set || 'courierOutcome' in $set) {
            emitFinanceUpdate('paymentStatus' in $set ? `courier_payment:${$set.paymentStatus}` : `courier_status:${copy.status}`);
        }
        // Ad tracking: a courier-delivered order is a Delivered event, a returned one a refund.
        // (This write skips the order's save hook, which does it for staff changes.)
        if ('status' in $set) {
            onOrderStatus(cur._id, String($set.status)).catch((e) => console.error('[tracking] courier status:', e?.message || e));
        }
        return { out: { ...out, packageStatus: copy.status }, order: { ...cur, ...$set } };
    }
    throw new AppError(409, 'The order was changed while the courier status was being read. Refresh and check it again.');
}

/* ─── The service ──────────────────────────────────────────── */

const CourierService = {
    /** The board: parcels of one tab (or all), newest first. */
    async listPackages(opts: { tab?: string; carrier?: string; search?: string; page?: number; limit?: number }) {
        const page = Math.max(1, Number(opts.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));
        const tabMatch = opts.tab && (TABS as readonly string[]).includes(opts.tab) ? { tab: opts.tab } : {};
        // "Ready to ship" lists the longest-waiting first; everything else the newest first.
        const sort: Record<string, 1 | -1> = opts.tab === 'ready' || opts.tab === 'new' ? { createdAt: 1 } : { createdAt: -1 };
        const [out] = await Order.aggregate([
            { $match: { ...searchMatch(opts.search), ...carrierMatch(opts.carrier) } },
            { $addFields: { tab: TAB_EXPR } },
            { $match: tabMatch },
            {
                $facet: {
                    rows: [{ $sort: sort }, { $skip: (page - 1) * limit }, { $limit: limit }],
                    total: [{ $count: 'n' }],
                },
            },
        ]);
        const total = out?.total?.[0]?.n || 0;
        return {
            data: (out?.rows || []).map(parcel),
            meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
    },

    /** Parcels per tab, what needs a person, and which couriers are connected. */
    async counts(search?: string, carrier?: string) {
        const rows = await Order.aggregate([
            { $match: { ...searchMatch(search), ...carrierMatch(carrier) } },
            { $addFields: { tab: TAB_EXPR, back: said(RX_BACK) } },
            {
                $group: {
                    _id: '$tab', n: { $sum: 1 },
                    confirmReturn: { $sum: { $cond: [{ $and: ['$back', { $not: [{ $in: ['$status', ['returned', 'refunded']] }] }] }, 1, 0] } },
                },
            },
        ]);
        const counts: Record<string, number> = { all: 0 };
        for (const t of TABS) counts[t] = 0;
        let confirmReturn = 0;
        for (const r of rows) {
            counts[r._id] = r.n;
            counts.all += r.n;
            if (r._id === 'returned') confirmReturn += r.confirmReturn;
        }
        return {
            counts,
            attention: { confirmReturn, onHold: counts.on_hold },
            setup: {
                configured: configured.steadfast() || configured.pathao(),
                steadfast: configured.steadfast(),
                pathao: configured.pathao(),
                webhookSecured: !!config.steadfast.webhook_secret,
                autoSync: !!config.steadfast.auto_sync,
            },
        };
    },

    /** What sending this order would send — shown in the send window before staff confirm. */
    async preview(orderId: string, carrier: Carrier) {
        const order: any = await Order.findById(orderId).lean();
        if (!order) throw new AppError(404, 'Order not found');
        const p = await planParcel(order, carrier);
        return {
            blocked: p.blocked, cod: p.cod, address: p.address, itemQuantity: p.itemQuantity, description: p.description,
            weightKg: carrier === 'pathao' ? p.weightKg : null,
            city: p.cityName, zone: p.zoneName, warnings: p.warnings,
        };
    },

    /**
     * Send one order to the courier. The order is first claimed in one atomic step (no
     * consignment yet, no booking in progress), so two clicks, or a bulk send and a single
     * send at once, can never make two parcels. The claim is let go when the courier says
     * no; when the courier did not answer it is kept (LOCK_MS), because the parcel may exist.
     */
    async book(orderId: string, carrier: Carrier, viewer?: Viewer) {
        if (!/^[a-f0-9]{24}$/i.test(String(orderId))) throw new AppError(404, 'Order not found');
        const lockAt = new Date();
        const claimed: any = await Order.findOneAndUpdate(
            {
                _id: orderId, status: 'courier_entry', consignmentId: { $in: ['', null] },
                $or: [{ courierBookingAt: null }, { courierBookingAt: { $lt: new Date(lockAt.getTime() - LOCK_MS) } }],
            },
            { $set: { courierBookingAt: lockAt } },
            { new: true },
        );
        if (!claimed) {
            const o: any = await Order.findById(orderId).lean();
            if (!o) throw new AppError(404, 'Order not found');
            const why = blockReason(o);
            if (why) throw new AppError(400, why);
            throw new AppError(409, 'This order is being sent to the courier right now (another click or a bulk send). Wait a minute, refresh, and check before sending again.');
        }
        const release = () => Order.updateOne({ _id: claimed._id, courierBookingAt: lockAt }, { $unset: { courierBookingAt: 1 } }).catch(() => {});

        let plan: Awaited<ReturnType<typeof planParcel>>;
        try {
            plan = await planParcel(claimed, carrier);
            if (plan.blocked) throw new AppError(400, plan.blocked);
        } catch (e) {
            await release();
            throw e;
        }

        let booked: Record<string, any>;
        try {
            booked = await sendToCourier(claimed, carrier, plan);
        } catch (e: any) {
            if (!e?.unsure) await release();
            throw e;
        }

        // The courier has the parcel: save it, trying again if the database hiccups, so a retry never books twice.
        const now = new Date();
        const set: Record<string, any> = {
            ...booked, courierBookedAt: now, courierCod: plan.cod, status: 'shipped',
            courierWarnings: plan.warnings.length ? plan.warnings : undefined,
        };
        for (const k of Object.keys(set)) if (set[k] === undefined) delete set[k];
        const entry = { status: 'shipped', note: `Sent with ${booked.carrier} · ${booked.trackingNumber || booked.consignmentId}`, by: actorOf(viewer), createdAt: now };
        let saved = false;
        let lastErr: any = null;
        for (let attempt = 1; attempt <= 5 && !saved; attempt++) {
            try {
                const r = await Order.updateOne(
                    { _id: claimed._id, consignmentId: { $in: ['', null] } },
                    { $set: set, $unset: { courierBookingAt: 1 }, $push: { timeline: entry } },
                );
                if (r.matchedCount) saved = true;
                else { lastErr = new Error('the order already has another consignment'); break; }
            } catch (e) {
                lastErr = e;
                await sleep(400 * attempt);
            }
        }
        if (!saved) {
            console.error(`[courier] BOOKED BUT NOT SAVED: order ${claimed.orderId} · ${booked.carrier} consignment ${booked.consignmentId} · ${lastErr?.message || lastErr}`);
            throw new AppError(500, `${booked.carrier} booked it (consignment ${booked.consignmentId}) but the order could not be updated. Do NOT send it again — note this consignment on the order.`);
        }
        const order: any = await Order.findById(claimed._id);
        // Shipped moves the money figures, and the customer hears about it.
        emitFinanceUpdate('order_status:shipped');
        try {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notify({
                user: String(order.user), type: 'order_status', title: 'Order status updated',
                message: `Your order ${order.orderId} is now "Shipped".`,
                link: '/dashboard/user/orders/' + String(order._id), meta: { orderId: String(order._id), status: 'shipped' },
            }).catch(() => {});
        } catch { /* never block the booking */ }
        return order;
    },

    async bulkBook(orderIds: string[], carrier: Carrier, viewer?: Viewer) {
        const results: { orderId: string; packageId: string; ok: boolean; trackingNumber?: string; warnings?: string[]; error?: string }[] = [];
        for (const orderId of [...new Set((orderIds || []).map(String))]) {
            try {
                const order = await this.book(orderId, carrier, viewer);
                results.push({ orderId, packageId: orderId, ok: true, trackingNumber: order.trackingNumber || order.consignmentId, warnings: order.courierWarnings || [] });
            } catch (e: any) {
                results.push({ orderId, packageId: orderId, ok: false, error: e?.message || 'Booking failed' });
            }
        }
        const booked = results.filter((r) => r.ok).length;
        return { total: results.length, booked, failed: results.length - booked, results };
    },

    async refreshStatus(orderId: string) {
        if (!/^[a-f0-9]{24}$/i.test(String(orderId))) throw new AppError(404, 'Order not found');
        const order: any = await Order.findById(orderId).lean();
        if (!order) throw new AppError(404, 'Order not found');
        const { raw, money } = await readCourier(order);
        const { out } = await applyGuarded(order._id, raw, order.carrier, money);
        return out;
    },

    async bulkRefresh(orderIds: string[]) {
        const results: { orderId: string; packageId: string; ok: boolean; courierStatus?: string; needsConfirmation?: boolean; error?: string }[] = [];
        for (const orderId of orderIds || []) {
            try {
                const out = await this.refreshStatus(orderId);
                results.push({ orderId, packageId: orderId, ok: true, courierStatus: out.courierStatus, needsConfirmation: out.needsConfirmation });
            } catch (e: any) {
                results.push({ orderId, packageId: orderId, ok: false, error: e?.message || 'Refresh failed' });
            }
        }
        const ok = results.filter((r) => r.ok).length;
        return { total: results.length, ok, failed: results.length - ok, results };
    },

    /** Every parcel still with a connected courier (oldest-checked first, at most 80 at a time). */
    async syncActive() {
        const carriers = [configured.steadfast() && /steadfast/i, configured.pathao() && /pathao/i].filter(Boolean) as RegExp[];
        if (!carriers.length) return { total: 0, ok: 0, failed: 0, results: [] };
        const orders = await Order.find({ consignmentId: { $nin: [null, ''] }, status: { $in: IN_TRANSIT }, carrier: { $in: carriers } })
            .sort({ updatedAt: 1 }).limit(80).select('_id').lean();
        return this.bulkRefresh(orders.map((o: any) => String(o._id)));
    },

    /** Steadfast pushes a delivery-status change to us. */
    async applyWebhook(payload: any) {
        const cid = payload?.consignment_id ?? payload?.cid;
        const invoice: string = payload?.invoice || '';
        if (!cid && !invoice) throw new AppError(400, 'Webhook payload missing consignment_id / invoice.');
        const order: any = cid
            ? await Order.findOne({ consignmentId: String(cid), carrier: /steadfast/i }).lean()
            : await Order.findOne({ orderId: invoice, carrier: /steadfast/i }).lean();
        if (!order) return { matched: false };
        // A tracking update carries a message only — no status, no money.
        if (payload?.notification_type === 'tracking_update') return { matched: true, orderStatus: order.status, needsConfirmation: false };
        const raw = String(payload?.delivery_status || payload?.status || '');
        const num = (v: unknown) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
        // Steadfast sends what it collected (cod_amount) and what it charged (delivery_charge).
        if (!raw) return { matched: true, orderStatus: order.status, needsConfirmation: false };
        const { out, order: saved } = await applyGuarded(order._id, raw, 'Steadfast webhook', {
            collected: num(payload?.cod_amount ?? payload?.collected_amount),
            fee: num(payload?.delivery_charge),
            codFee: num(payload?.cod_charge),
        });
        return { matched: true, orderStatus: saved.status, needsConfirmation: out.needsConfirmation };
    },

    async getBalance() {
        return SteadfastService.getBalance();
    },
};

export default CourierService;
