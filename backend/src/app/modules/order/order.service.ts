import { Types } from 'mongoose';
import { ANY_STATUS, INCOMPLETE, Order, ORDER_STATUSES, ORDER_STATUS_LABEL } from './order.model';
import CourierService from '../courier/courier.service';
import { Product } from '../product/product.model';
import { User } from '../user/user.model';
import { Coupon } from '../coupon/coupon.model';
import { type CouponLineItem, checkCoupon, couponUsesBy, findUsableCoupon, isFreeShippingOnly } from '../coupon/coupon.service';
import AppError from '../../utils/AppError';
import QueryBuilder from '../../utils/QueryBuilder';
import { notifyOrderToWhatsApp } from '../../utils/whatsappNotify';
import { emitFinanceUpdate } from '../../utils/socket';
import { computeShippingCost } from '../shipping/shipping.service';
import { type Viewer, actorOf, scopeFor, present, publicTimeline, assertVisible, assertTransition, ensureJobs, dhakaDayStart } from './order.desk';
import { normPhone, riskFilter } from '../fraud/fraud.service';
import { type Client, assessAndSave, guardCheckout } from '../fraud/fraud.risk';
import { type CatalogueQuote, addProductToParcel, addToParcel, isProductId, parcelOfLines, quoteCatalogueLines } from './order.quote';
import { DISTRICT_NAMES } from './order.places';
import { CheckoutService } from '../checkout/checkout.service';
import { Vendor } from '../vendor/vendor.model';
import VendorService from '../vendor/vendor.service';
import { cleanAttribution } from '../tracking/tracking.attribution';
import { sendOrderPurchase } from '../tracking/tracking.events';
import { receivedOf, dueOf } from '../report/sales';
import { ADVANCE_METHODS as ADVANCE_METHOD_LIST } from '../accounts/accounts.rules';

const ADVANCE_METHODS: readonly unknown[] = ADVANCE_METHOD_LIST;

/** A guest's new account. `quickHash`: the password is only their phone number (see user.model). */
const createShopper = (doc: Record<string, unknown>, quickHash: boolean) => {
    const user: any = new User(doc);
    user.$locals.quickHash = quickHash;
    return user.save();
};

/**
 * Tell the customer their payment status changed. Shared by the admin's manual
 * "mark as paid" and by the payment-gateway callback, so money moving through
 * either path notifies identically. Fire-and-forget — a notification failure
 * must never break a payment.
 */
export const notifyOrderPayment = (order: any, paymentStatus: string): void => {
    const COPY: Record<string, { title: string; message: (ref: string, total: number) => string }> = {
        paid: {
            title: 'Payment received',
            message: (ref, total) => `We have received your ৳${total} payment for order ${ref}. Thank you!`,
        },
        failed: {
            title: 'Payment failed',
            message: (ref) => `Your payment for order ${ref} did not go through. You can retry it from My Orders.`,
        },
        refunded: {
            title: 'Payment refunded',
            message: (ref, total) => `৳${total} for order ${ref} has been refunded.`,
        },
    };
    const copy = COPY[paymentStatus];
    if (!copy || !order?.user) return;

    try {
        const { NotificationService } = require('../notification/notification.service');
        const orderIdStr = order._id.toString();
        NotificationService.notify({
            user: order.user,
            type: 'payment_' + paymentStatus,
            title: copy.title,
            message: copy.message(order.orderId || orderIdStr, order.total || 0),
            link: '/dashboard/user/orders/' + orderIdStr,
            meta: { orderId: orderIdStr, paymentStatus, total: order.total },
        }).catch(() => {});
    } catch {
        // never block the payment flow on a notification failure
    }
};

/** Tell the customer their order moved. Fire-and-forget — never blocks the status change. */
const notifyOrderStatus = (order: any, status: string): void => {
    try {
        const { NotificationService } = require('../notification/notification.service');
        const orderIdStr = order._id.toString();
        NotificationService.notify({
            user: order.user.toString(),
            type: 'order_status',
            title: 'Order status updated',
            message: `Your order ${order.orderId || orderIdStr} is now "${ORDER_STATUS_LABEL[status] || status}".`,
            link: '/dashboard/user/orders/' + orderIdStr,
            meta: { orderId: orderIdStr, status },
        }).catch(() => {});
    } catch {
        // never block status update
    }
};

/* Dashboard groups. The older courier steps (processing, on_the_way…) still sit on some orders. */
const IN_PROCESS = ['confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'];
const ON_THE_WAY = ['shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];

/** ?view= on the order list: the dashboard's cards that stand for more than one status. */
const viewMatch = (view: unknown): Record<string, any> | null => {
    if (view === 'in_process') return { status: { $in: IN_PROCESS } };
    if (view === 'out_on_road') return { status: { $in: ON_THE_WAY.filter((s) => s !== 'shipped') } };
    if (view === 'delivered_today') return { status: 'delivered', timeline: { $elemMatch: { status: 'delivered', createdAt: { $gte: dhakaDayStart() } } } };
    return null;
};

/**
 * Division / district / delivery-zone filters: the admin sends every way the place is
 * written, '|'-separated; any one of them as a whole word in the city, area or address is
 * a match. The word edge is built from real Bangla characters (not escapes) so MongoDB's
 * regex engine reads it. Used by the order list and by Analytics.
 *
 * `cityFirst` (division / district filters): when the city box names a district, only that
 * counts. Many thanas share a name with another place — Mirpur is in Dhaka and in Kushtia,
 * Sherpur is a district and a thana of Bogura — so the area may not decide it.
 */
const wordRx = (terms: string[]) => {
    const escapeRx = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const EDGE = `[^a-z${'ঀ'}-${'৿'}]`;
    const alts = terms.map((t) => escapeRx(t).replace(/\s+/g, '\\s*')).join('|');
    return new RegExp(`(?:^|${EDGE})(?:${alts})(?:$|${EDGE})`, 'i');
};
const KNOWN_CITY = wordRx(DISTRICT_NAMES);

export const placeMatch = (list: unknown, cityFirst = false) => {
    const terms = String(list || '').split('|').map((t) => t.trim()).filter(Boolean).slice(0, 400);
    if (!terms.length) return null;
    const rx = wordRx(terms);
    const elsewhere = [{ 'shippingAddress.area': rx }, { 'shippingAddress.address': rx }];
    if (!cityFirst) return { $or: [{ 'shippingAddress.city': rx }, ...elsewhere] };
    return { $or: [{ 'shippingAddress.city': rx }, { 'shippingAddress.city': { $not: KNOWN_CITY }, $or: elsewhere }] };
};

/** The customer an order belongs to, by phone: "+880 1712-345 678" → "01712345678". */
export const PHONE_KEY = {
    $let: {
        vars: { p: { $replaceAll: { input: { $replaceAll: { input: { $ifNull: ['$shippingAddress.phone', ''] }, find: ' ', replacement: '' } }, find: '-', replacement: '' } } },
        in: {
            $cond: [{ $eq: [{ $substrCP: ['$$p', 0, 3] }, '+88'] }, { $substrCP: ['$$p', 3, 20] },
                { $cond: [{ $and: [{ $eq: [{ $substrCP: ['$$p', 0, 2] }, '88'] }, { $eq: [{ $strLenCP: '$$p' }, 13] }] }, { $substrCP: ['$$p', 2, 20] }, '$$p'] }],
        },
    },
};

/** One thana, as chosen at checkout; older orders without an area are read from the address. */
export const thanaMatch = (name: unknown) => {
    const term = String(name || '').trim().slice(0, 80);
    if (!term) return null;
    const rx = wordRx([term]);
    return { $or: [
        { 'shippingAddress.area': rx }, { 'shippingAddress.city': rx },
        { 'shippingAddress.area': { $in: ['', null] }, 'shippingAddress.address': rx },
    ] };
};

/** "Fiber Pillow" → "fiber_pillow" — the key the factory challans are grouped by. */
const divisionKey = (v: unknown) => String(v || '').trim().toLowerCase().replace(/[\s-]+/g, '_');

/**
 * A line for Karmo's own catalogue. Mattresses and foam are priced by size on the product
 * page and are not in the products collection, so the line arrives by slug with its size.
 * The price is the website's own quote for that size (order.quote.ts), never the one in
 * the request: a line whose price differs from it by more than ৳1 is refused, so a
 * tampered checkout cannot buy a King Mattress for ৳1.
 */
function catalogueLine(item: any, quote: CatalogueQuote | undefined) {
    const label = String(item.name || item.product || 'this item').trim();
    const quantity = Math.floor(Number(item.quantity));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) throw new AppError(400, `Invalid quantity for: ${label}`);
    if (!quote?.name) throw new AppError(400, `${label} isn't sold online. Please call us to order it.`);
    if (!quote.ok || !(quote.unit > 0)) {
        throw new AppError(400, `${quote.name} can't be ordered online at this size. Please call us to order it.`);
    }
    const price = Math.round(quote.unit);
    const sent = Number(item.price);
    if (item.price != null && !(Math.abs(sent - price) <= 1)) {
        throw new AppError(400, `The price of ${quote.name || label} has changed. Please open the product again and add it to your cart afresh.`);
    }
    return {
        slug: String(item.product),
        division: divisionKey(quote.division || item.division),
        name: quote.name || label,
        thumbnail: item.image || '',
        price,
        cost: 0,
        quantity,
        total: price * quantity,
        color: item.color || '',
        size: item.size || '',
    };
}

/**
 * The coupons on a new order (website or desk), each checked by the same rules as the cart
 * (coupon.service checkCoupon). Any coupon that cannot be used throws its reason. At most ONE
 * discount coupon per order; one free-delivery coupon may go with it. An order of this customer
 * still waiting at the payment page holds its coupon too (per-customer limit). The discount is
 * not yet capped at the subtotal.
 */
async function applyCoupons(rawCodes: unknown[], ctx: { subtotal: number; lines: CouponLineItem[]; userId?: unknown; phone?: string }) {
    const codes = Array.from(new Set((rawCodes || []).map((c) => String(c || '').toUpperCase().trim()).filter(Boolean)));
    if (codes.length > 2) throw new AppError(400, 'Only one discount coupon can be used on an order, and one free-delivery coupon with it.');
    const found: any[] = [];
    for (const code of codes) {
        found.push(await findUsableCoupon(code).catch(() => {
            throw new AppError(400, `Coupon ${code} is not valid. Please remove it and try again.`);
        }));
    }
    const discounts = found.filter((c) => !isFreeShippingOnly(c));
    if (discounts.length > 1) {
        throw new AppError(400, `Only one discount coupon can be used on an order (a free-delivery coupon can go with it). Please remove ${discounts.slice(1).map((c) => c.code).join(', ')}.`);
    }
    if (found.length - discounts.length > 1) throw new AppError(400, 'Only one free-delivery coupon can be used on an order.');
    let discount = 0;
    let freeShipping = false;
    const coupons: any[] = [];
    for (const coupon of found) {
        const code = coupon.code;
        const r = await checkCoupon(coupon, { ...ctx, pendingPayments: true }).catch((e: any) => {
            throw new AppError(400, `${e?.message || `Coupon ${code} cannot be used`}. Please remove it and try again.`);
        });
        if (r.freeShipping) freeShipping = true;
        else discount += r.discount;
        coupons.push(coupon);
    }
    return { discount, freeShipping, coupons };
}

/**
 * Written, then read: once this order is saved, the coupon is checked again against this
 * customer's other orders (also those waiting at the payment page). Two tabs placing at the
 * same moment then see each other, so a one-per-customer coupon is never used twice (at worst
 * both are refused and the customer tries again). The first code over its limit, or null.
 */
async function perCustomerClash(coupons: any[], orderId: unknown, who: { userId?: unknown; phone?: string }): Promise<string | null> {
    for (const c of coupons) {
        if (!(c.perUserLimit > 0)) continue;
        if (await couponUsesBy(c.code, who, orderId, { pendingPayments: true }) >= c.perUserLimit) return c.code;
    }
    return null;
}

/* ─── What an order holds: stock, coupon uses, the customer's totals ─────────────────
 *
 *   status                 stock off the shelf   coupon uses     customer's totals
 *   pending … delivered    yes                   counted         counted
 *   cancelled              no (given back)       given back      taken off
 *   returned / refunded    no (came back)        kept (used)     taken off
 *
 * A returned order keeps its coupon use: the customer did use the coupon on a sale that was
 * delivered. Re-opening a cancelled or returned order (admin / manager) takes the stock, the
 * coupon uses and the totals again. Every change is written together with the status in one
 * atomic update (moveOrder), so a double click, two staff or a retry can never give back or
 * take anything twice.
 */
const CLOSED_STATUSES = ['cancelled', 'returned', 'refunded'];
const holdsAnything = (status: string) => !CLOSED_STATUSES.includes(status) && status !== INCOMPLETE;

/**
 * What the order holds now. Orders from before these flags are read the way the old code
 * left them: it took stock, coupon uses and the customer's totals when the order was placed,
 * gave the stock back only on cancel, and never gave back a coupon use or the totals.
 */
function holdsOf(order: any) {
    const placed = order.status !== INCOMPLETE;
    const counted = order.couponsCounted;
    return {
        stock: typeof order.stockReserved === 'boolean' ? order.stockReserved : placed && order.status !== 'cancelled',
        coupons: Array.isArray(counted) ? [...counted] as string[] : (placed ? [...(order.couponCodes || [])] as string[] : []),
        customer: typeof order.customerCounted === 'boolean' ? order.customerCounted : placed,
        amount: typeof order.customerCountedAmount === 'number' ? order.customerCountedAmount : Number(order.total) || 0,
    };
}

/** Count one use of a coupon, only while it has a use left. */
const takeCouponUse = async (code: string): Promise<boolean> => {
    const c: any = await Coupon.findOne({ code }).select('usageLimit').lean();
    if (!c) return false;
    const r = await Coupon.updateOne(
        { _id: c._id, ...(c.usageLimit ? { usedCount: { $lt: c.usageLimit } } : {}) },
        { $inc: { usedCount: 1 } },
    );
    return r.modifiedCount > 0;
};
/** Give back one use of each code (never below 0). */
const giveCouponUses = async (codes: string[]) => {
    if (codes.length) await Coupon.updateMany({ code: { $in: codes }, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
};
const giveStockBack = async (order: any) => {
    for (const item of order.items || []) {
        if (item.product) await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity, totalSold: -item.quantity } });
    }
};

/** The parcel's weight for the courier: weighed lines plus each mattress at the courier's mattress weight. */
const parcelKg = (parcel?: { weightKg: number; mattresses: number }): number | undefined => {
    if (!parcel) return undefined;
    const kg = (parcel.weightKg || 0) + (parcel.mattresses || 0) * (Number(process.env.PATHAO_MATTRESS_WEIGHT_KG) || 10);
    return kg > 0 ? Math.round(kg * 100) / 100 : undefined;
};

/**
 * Move an order to another status, and with it what the order holds (see the table above):
 * in one atomic write, only if the status is still what was read. Stock and coupon uses that
 * must be taken again are taken first (and put back if the move loses the race); what must be
 * given back is given after the move has won. `extra` is $set with the move (cancel reason…).
 * The in-memory order is brought up to date; the caller still saves its other changes.
 */
async function moveOrder(order: any, to: string, extra: Record<string, any> = {}): Promise<{ couponsNotCounted: string[] }> {
    const had = holdsOf(order);
    const from = order.status;
    const live = holdsAnything(to);
    // A part-delivered parcel: some of the goods stayed with the customer and that money came
    // in (report/sales.ts: its sale is advance + courier collected, nothing more is due). It
    // stays delivered — a return would take the sale away. Stock of what came back is counted
    // by hand.
    if (order.courierOutcome === 'partial' && to === 'returned' && !CLOSED_STATUSES.includes(from)) {
        throw new AppError(400, 'Part was delivered — keep it delivered and adjust stock by hand');
    }
    // Refunded after a part delivery: nobody knows here which goods came back, so nothing goes
    // back on the shelf by itself (staff count it by hand).
    const partial = order.courierOutcome === 'partial' && to === 'refunded';
    const wantStock = live || (partial && had.stock);
    const wantCustomer = live;
    const giveCoupons = to === 'cancelled';
    // Only a cancelled order gave its coupon uses back, so only re-opening one takes them
    // again. Ordinary steps (pending → confirmed → …) never retry a code that was not counted.
    const takeCoupons = live && from === 'cancelled';

    // ── Take again what a re-opened order needs ──
    const taken: any[] = [];
    const putBack = async () => {
        for (const i of taken) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity, totalSold: -i.quantity } });
    };
    if (wantStock && !had.stock) {
        for (const item of order.items || []) {
            if (!item.product) continue;
            const r = await Product.updateOne({ _id: item.product, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity, totalSold: item.quantity } });
            if (!r.modifiedCount) {
                await putBack();
                throw new AppError(400, `Not enough ${item.name} in stock to open this order again`);
            }
            taken.push(item);
        }
    }
    const newlyCounted: string[] = [];
    const notCounted: string[] = [];
    if (takeCoupons) {
        for (const code of order.couponCodes || []) {
            if (had.coupons.includes(code)) continue;
            if (await takeCouponUse(code)) newlyCounted.push(code);
            else notCounted.push(code);
        }
    }
    const coupons = giveCoupons ? [] : [...had.coupons, ...newlyCounted];
    const total = Number(order.total) || 0;
    let amount = 0;
    if (wantCustomer) {
        // Re-opened after a return: the whole order counts again.
        amount = had.customer && !CLOSED_STATUSES.includes(from) ? had.amount : total;
    }
    const set: Record<string, any> = {
        ...extra,
        status: to,
        stockReserved: wantStock,
        couponsCounted: coupons,
        customerCounted: wantCustomer,
        customerCountedAmount: amount,
        ...(takeCoupons ? { couponsNotCounted: notCounted } : {}),
    };

    const r = await Order.updateOne({ _id: order._id, status: order.status }, { $set: set });
    if (!r.modifiedCount) {
        await putBack();
        await giveCouponUses(newlyCounted);
        throw new AppError(409, 'This order has just been changed. Please reload the page.');
    }

    // ── The move has won: give back what the order no longer holds ──
    if (!wantStock && had.stock) await giveStockBack(order);
    if (giveCoupons) await giveCouponUses(had.coupons);
    if (order.user) {
        if (wantCustomer && !had.customer) await User.updateOne({ _id: order.user }, { $inc: { totalOrders: 1, totalSpent: amount } });
        if (wantCustomer && had.customer && amount !== had.amount) await User.updateOne({ _id: order.user }, { $inc: { totalSpent: amount - had.amount } });
        if (!wantCustomer && had.customer) await User.updateOne({ _id: order.user }, { $inc: { totalOrders: -1, totalSpent: -had.amount } });
    }
    // Keep the in-memory order in step, so the caller's save writes the same values.
    for (const [k, v] of Object.entries(set)) order.set(k, v);
    if (notCounted.length) {
        order.timeline.push({ status: 'admin_note', note: `Coupon ${notCounted.join(', ')} had no uses left when the order was opened again, so this use was not counted. The customer keeps the discount.`, createdAt: new Date() } as any);
    }
    if (partial && !CLOSED_STATUSES.includes(from)) {
        order.timeline.push({ status: 'admin_note', note: 'Partial delivery refunded — adjust stock by hand. Nothing was put back in stock automatically.', createdAt: new Date() } as any);
    }
    return { couponsNotCounted: notCounted };
}

/**
 * Everything that happens once an order is really placed: staff and customer are told, the
 * invoice goes out, the customer's totals move. Never before, so a customer who only
 * looked at the payment page gets no "order placed".
 */
async function afterPlaced(order: any): Promise<void> {
    const a = order.shippingAddress || {};
    const userId = String(order.user);
    const total = order.total;
    // The fraud check reads the number's whole history. It saves its own result (and never
    // throws), so the customer is not kept waiting for it.
    assessAndSave(order._id);


    // Update user stats
    const user = await User.findByIdAndUpdate(userId, { $inc: { totalOrders: 1, totalSpent: total } }, { new: true });

    // Live-refresh admin dashboards (new order affects order counts + pipeline).
    emitFinanceUpdate('order_placed');

    // Send WhatsApp notification to admin (fire & forget)
    notifyOrderToWhatsApp({
        orderNumber: order.orderId || order._id.toString(),
        customerName: a.fullName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
        customerPhone: a.phone || user?.phone || '',
        address: a.address || '',
        items: order.items.map((i: any) => ({ name: i.name, quantity: i.quantity, price: i.price, color: i.color, size: i.size })),
        total,
        note: order.note || '',
    }).catch(() => {}); // never block order flow

    // Auto-send invoice email (fire & forget; lazy require avoids circular import)
    try {
        const { default: InvoiceService } = require('../invoice/invoice.service');
        InvoiceService.emailInvoiceToCustomer(order._id.toString()).catch(() => {});
    } catch {
        // never block order flow
    }

    // ── In-app notifications: customer + all admins ──
    // Fire-and-forget: any failure here must NEVER break order placement.
    try {
        const { NotificationService } = require('../notification/notification.service');
        const orderIdStr = order._id.toString();

        const fanOut = async () => {
            // 1) Customer — order placed confirmation
            await NotificationService.notify({
                user: userId,
                type: 'order_placed',
                title: 'Order placed',
                message: `Your order ${order.orderId || orderIdStr} has been placed successfully.`,
                link: '/dashboard/user/orders/' + orderIdStr,
                meta: { orderId: orderIdStr, total },
            });

            // 2) Everyone who handles new orders: admins, managers and the agency
            //    that confirms them by phone.
            await NotificationService.notifyRoles(['superadmin', 'admin', 'manager', 'agency'], {
                type: 'new_order',
                title: 'New order placed',
                message: `A new order ${order.orderId || orderIdStr} was placed (৳${total}).${order.paymentStatus === 'paid' ? ' Paid online.' : ''}`,
                link: '/dashboard/admin/orders/' + orderIdStr,
                meta: { orderId: orderIdStr, total },
            });
        };

        fanOut().catch(() => {});
    } catch {
        // never block order flow
    }
    await CheckoutService.ordered(order);

    // Purchase to Meta, GA4 and TikTok from our own server (fire & forget: a slow or failing
    // ad platform must never hold up or break an order).
    sendOrderPurchase(order._id).catch((e) => console.error('[tracking] purchase:', e?.message || e));
}

/**
 * Turn an incomplete order into a real one: the money came, or the customer (or staff, on
 * the phone) chose cash. Safe to call from two places at once: only the first does anything.
 */
export async function placeOrder(id: unknown, o: { method?: string; details?: any; note?: string; by?: ReturnType<typeof actorOf> } = {}): Promise<{ order: any; placed: boolean }> {
    const _id = new Types.ObjectId(String(id));
    const now = new Date();
    const by = o.by ? { ...o.by, id: new Types.ObjectId(String(o.by.id)) } : undefined;
    const before: any = await Order.findOne({ _id, status: INCOMPLETE }).lean();
    if (!before) return { order: await Order.findById(_id), placed: false };

    // Claim the order first: only the call that moves it out of INCOMPLETE goes on, so the call
    // that places the order is the one that counts its coupon uses (a losing call has taken
    // nothing and gives nothing back). The customer has already paid (or been promised) the
    // discounted price, so a coupon used up meanwhile, or over this customer's own limit, does
    // NOT stop the order and does NOT change its price: that code is not counted and is kept in
    // couponsNotCounted, and staff are told.
    const r = await Order.collection.updateOne({ _id, status: INCOMPLETE }, {
        $set: {
            status: 'pending', createdAt: now, updatedAt: now,
            stockReserved: true, couponsCounted: [], couponsNotCounted: [],
            customerCounted: true, customerCountedAmount: Number(before.total) || 0,
            ...(o.method ? { paymentMethod: o.method, paymentStatus: 'pending' } : {}),
            ...(o.details?.transactionId ? { paymentDetails: o.details, transactionId: String(o.details.transactionId) } : {}),
        },
        $push: { timeline: { status: 'pending', note: o.note || 'Order placed successfully', ...(by ? { by } : {}), createdAt: now } },
    } as any);
    if (!r.modifiedCount) return { order: await Order.findById(_id), placed: false };

    // Now each use: this customer's own limit first (their other placed orders with the code),
    // then the coupon's overall limit, each use only while one is left.
    const counted: string[] = [];
    const notCounted: string[] = [];
    const overCustomer: string[] = [];
    const who = { userId: before.user, phone: before.shippingAddress?.phone };
    for (const code of before.couponCodes || []) {
        const c: any = await Coupon.findOne({ code }).select('perUserLimit').lean();
        if (c?.perUserLimit > 0 && await couponUsesBy(code, who, _id) >= c.perUserLimit) {
            notCounted.push(code);
            overCustomer.push(code);
            continue;
        }
        if (await takeCouponUse(code)) counted.push(code);
        else notCounted.push(code);
    }
    if (counted.length || notCounted.length) {
        const usedUp = notCounted.filter((c) => !overCustomer.includes(c));
        const notes = [
            ...(usedUp.length ? [{ status: 'admin_note', note: `Coupon ${usedUp.join(', ')} had no uses left when this order was placed. The customer keeps the discount; this use was not counted.`, createdAt: now }] : []),
            ...(overCustomer.length ? [{ status: 'admin_note', note: `Coupon ${overCustomer.join(', ')} was already used by this customer up to its per-customer limit when this order was placed. The customer keeps the discount; this use was not counted.`, createdAt: now }] : []),
        ];
        // Not if the order was cancelled in this very moment (the cancel gave nothing back).
        const w = await Order.collection.updateOne({ _id, status: { $ne: 'cancelled' } }, {
            $set: { couponsCounted: counted, couponsNotCounted: notCounted },
            ...(notes.length ? { $push: { timeline: { $each: notes } } } : {}),
        } as any);
        if (!w.modifiedCount) await giveCouponUses(counted);
    }
    const order: any = await Order.findById(_id);

    // The stock is taken now. The customer has paid (or been promised), so a product that ran
    // out meanwhile does not stop the order; staff are told instead.
    const short: string[] = [];
    for (const item of order.items) {
        if (!item.product) continue;
        const p: any = await Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity, totalSold: item.quantity } }, { new: true }).select('stock').lean();
        if (p && p.stock < 0) short.push(item.name);
    }
    if (short.length || notCounted.length) {
        const { NotificationService } = require('../notification/notification.service');
        const what = [
            short.length ? `not enough left of ${short.join(', ')}. Call the customer.` : '',
            notCounted.length ? `coupon ${notCounted.join(', ')} was already used up (or by this customer up to its limit); the discount stays on this order.` : '',
        ].filter(Boolean).join(' Also, ');
        NotificationService.notifyAdmins({
            type: 'payment_alert', title: short.length ? 'Ordered, but out of stock' : 'Coupon used up', message: `Order ${order.orderId}: ${what}`,
            link: '/dashboard/admin/orders/' + order._id, meta: { orderId: String(order._id) },
        }).catch(() => {});
    }
    await afterPlaced(order).catch((e) => console.error('[order] after placing:', e?.message || e));
    return { order, placed: true };
}

/**
 * The vendor fields of an order from what staff picked: the vendor (must exist), its order
 * number, never one already on another order of the same vendor. No vendor = Karmo's own.
 */
async function vendorOf(vendorId: unknown, vendorOrderId: unknown, exceptOrder?: unknown) {
    const id = String(vendorId ?? '').trim();
    const ref = String(vendorOrderId ?? '').trim();
    if (!id || id === 'website') return { vendor: null, vendorName: '', vendorOrderId: '' };
    if (!Types.ObjectId.isValid(id)) throw new AppError(400, 'Pick a vendor from the list');
    const v: any = await VendorService.vendorForOrder(id, exceptOrder);
    if (!v) throw new AppError(400, 'That vendor no longer exists');
    if (ref) {
        const used: any = await VendorService.findVendorOrderId(id, ref, exceptOrder);
        if (used) throw new AppError(409, `This ${v.name} order ID is already used on order ${used.orderId}`);
    }
    return { vendor: v._id, vendorName: v.name, vendorOrderId: ref };
}

const OrderService = {
    async getAllOrders(query: Record<string, unknown>, viewer: Viewer) {
        // The order desk's own filters are pulled out here; everything else (status,
        // paymentStatus, paymentMethod, items.product…) goes to QueryBuilder.filter() as is.
        const { search, searchTerm, dateFrom, dateTo, minTotal, maxTotal, courier, division, places, thana, zonePlaces, risk, view, vendor, ...rest } = query;
        const where: Record<string, any> = {};
        const and: Record<string, any>[] = [];
        const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        // One box for order no, customer name, phone and courier consignment.
        const term = String(searchTerm || search || '').trim();
        if (term) {
            const rx = new RegExp(escapeRx(term), 'i');
            and.push({ $or: [
                { orderId: rx },
                { 'shippingAddress.fullName': rx },
                { 'shippingAddress.phone': rx },
                { consignmentId: rx },
                { trackingNumber: rx },
                { vendorOrderId: rx },
            ] });
        }

        // Division / district (`places`) and delivery zone (`zonePlaces`) — see placeMatch.
        for (const m of [placeMatch(places, true), thanaMatch(thana), placeMatch(zonePlaces)]) if (m) and.push(m);
        // What this viewer may see at all (agency: pending; factory: its divisions…).
        const scope = scopeFor(viewer);
        if (Object.keys(scope).length) and.push(scope);
        // ?risk=review|high|fake|genuine — the fake-order check.
        if (risk && risk !== 'all') and.push(riskFilter(String(risk)));
        const group = viewMatch(view);
        if (group) and.push(group);
        if (and.length) where.$and = and;

        // Placed between two moments — the browser sends the start / end of its local days.
        if (dateFrom || dateTo) {
            where.createdAt = {};
            if (dateFrom) where.createdAt.$gte = new Date(String(dateFrom));
            if (dateTo) where.createdAt.$lte = new Date(String(dateTo));
        }

        if (minTotal || maxTotal) {
            where.total = {};
            if (minTotal) where.total.$gte = Number(minTotal);
            if (maxTotal) where.total.$lte = Number(maxTotal);
        }

        // ?vendor=website — Karmo's own orders; ?vendor=<id> — one marketplace's; several with commas.
        if (vendor && vendor !== 'all') {
            const picked = String(vendor).split(',').map((v) => v.trim()).filter(Boolean);
            const ids = picked.filter((v) => Types.ObjectId.isValid(v)).map((v) => new Types.ObjectId(v));
            const own = picked.includes('website');
            and.push({ $or: [...(ids.length ? [{ vendor: { $in: ids } }] : []), ...(own ? [{ vendor: null }] : [])] });
            where.$and = and;
        }

        if (courier === 'booked') where.consignmentId = { $nin: ['', null] };
        else if (courier === 'unbooked') where.consignmentId = { $in: ['', null] };

        // Older pillow lines were filed as plain "pillow".
        if (division) {
            const d = divisionKey(division);
            where['items.division'] = { $in: d === 'fiber_pillow' ? ['fiber_pillow', 'pillow'] : [d] };
        }

        const orderQuery = new QueryBuilder(
            Order.find(where).populate('user', 'firstName lastName email phone').populate('items.product', 'name thumbnail'),
            rest
        )
            .filter()              // status tabs (?status=shipped, etc.)
            .sort()
            .paginate();

        const orders = (await orderQuery.modelQuery).map((o: any) => present(o, viewer));
        const meta = await orderQuery.countTotal();
        return { orders, meta };
    },

    /** One order for the admin panel, as this staff member may see it. */
    async getOrderForStaff(id: string, viewer: Viewer) {
        await assertVisible(id, viewer);
        const order: any = await Order.findById(id)
            .populate('user', 'firstName lastName email phone')
            .populate('items.product', 'name thumbnail slug price');
        if (!order) throw new AppError(404, 'Order not found');
        if (!order.jobs?.length && !['pending', 'hold', 'cancelled', INCOMPLETE].includes(order.status) && await ensureJobs(order)) await order.save();
        return present(order, viewer);
    },

    async getMyOrders(userId: string, query: Record<string, unknown>) {
        // The client sends `search` for order-number lookups, but QueryBuilder.search()
        // reads `searchTerm` — normalise so the "Search by order number" box works.
        const normalizedQuery = { ...query };
        if (normalizedQuery.search && !normalizedQuery.searchTerm) {
            normalizedQuery.searchTerm = normalizedQuery.search;
        }

        // Only what the page itself asks for. Any other field would let a customer filter or
        // sort by what we keep from them (their risk level) and read it from the result.
        const asked: Record<string, unknown> = {};
        for (const key of ['searchTerm', 'status', 'paymentStatus', 'page', 'limit']) {
            if (['string', 'number'].includes(typeof normalizedQuery[key])) asked[key] = normalizedQuery[key];
        }
        if (['createdAt', '-createdAt', 'total', '-total'].includes(String(normalizedQuery.sort))) asked.sort = normalizedQuery.sort;

        const orderQuery = new QueryBuilder(
            // `tracking` is for staff and the ad platforms, not the customer's own order list.
            Order.find({ user: userId }).select('-tracking').populate('items.product', 'name thumbnail slug'),
            asked
        )
            .search(['orderId'])   // enable "My Orders" search by human order id (ABM-XXXX)
            .filter()              // enable the status tabs (?status=shipped, etc.)
            .sort()
            .paginate();

        const orders = await orderQuery.modelQuery;
        const meta = await orderQuery.countTotal();
        return { orders, meta };
    },

    async getOrderById(id: string, userId?: string) {
        const filter: any = { _id: id };
        if (userId) filter.user = userId; // non-admin can only see their own

        const order = await Order.findOne(filter)
            // A customer opening their own order does not get the ad-tracking record.
            .select(userId ? '-tracking' : '')
            .populate('user', 'firstName lastName email phone')
            .populate('items.product', 'name thumbnail slug price');
        if (!order) throw new AppError(404, 'Order not found');
        return order;
    },

    async createOrder(userId: string, payload: any, client: Client = {}) {
        const { items, deliveryArea, paymentMethod, paymentDetails, couponCode, couponCodes, note, checkoutKey } = payload;

        // Paid through a gateway: nothing is ordered until the money comes. (Cash, and "send
        // money" with its transaction number, are orders at once.)
        const online = paymentMethod !== 'cod' && !String(paymentDetails?.transactionId || '').trim();

        // The same checkout sent twice (double click, a resend after a lost reply) is one order.
        if (checkoutKey) {
            const placed = await Order.findOne({ checkoutKey });
            if (placed) {
                if (String(placed.user) !== String(userId)) throw new AppError(409, 'Please reload the page and place the order again.');
                if (placed.status !== INCOMPLETE) return placed;
                // Back from the payment page, now with cash or another way to pay.
                if (!online) return (await placeOrder(placed._id, { method: paymentMethod, details: paymentDetails, note: 'Order placed successfully' })).order;
                if (placed.paymentMethod !== paymentMethod) await Order.updateOne({ _id: placed._id }, { $set: { paymentMethod } });
                return Order.findOne({ _id: placed._id, status: ANY_STATUS }) as any;
            }
        }

        const phone = normPhone(payload.shippingAddress?.phone);
        if (!/^01\d{9}$/.test(phone)) throw new AppError(400, 'Enter an 11-digit mobile number starting with 01');
        const shippingAddress = { ...payload.shippingAddress, phone };
        await guardCheckout(phone, client);

        // Guard: an order must contain at least one item (defense-in-depth —
        // the guest-checkout route also validates, but any caller is protected here).
        if (!Array.isArray(items) || items.length === 0) {
            throw new AppError(400, 'Your order must contain at least one item');
        }

        // Get product details and calculate totals
        let subtotal = 0;
        const orderItems: any[] = [];
        const stagedItems: any[] = [];

        // Resolve the price a customer actually pays RIGHT NOW, honouring the offer
        // validity window. `price` is the offer price; outside the window the regular
        // (original) price applies. Server-authoritative — never trust a client price.
        const resolveEffectivePrice = (product: any): number => {
            const now = new Date();
            const start = product.offerStartDate ? new Date(product.offerStartDate) : null;
            const end = product.offerEndDate ? new Date(product.offerEndDate) : null;
            const afterStart = !start || isNaN(start.getTime()) || now.getTime() >= start.getTime();
            const beforeEnd = !end || isNaN(end.getTime()) || now.getTime() <= end.getTime();
            const offerActive = afterStart && beforeEnd;
            if (offerActive) return product.price;
            return product.originalPrice && product.originalPrice > 0 ? product.originalPrice : product.price;
        };

        // Every catalogue line is priced in one round trip to the website.
        const catalogueItems = items.filter((item: any) => !isProductId(item.product));
        const quotes = await quoteCatalogueLines(catalogueItems.map((item: any) => ({
            slug: String(item.product),
            division: item.division,
            dims: item.dims,
            size: item.size,
            option: item.option,
        })));
        const parcel = { weightKg: 0, mattresses: 0 };

        for (const item of items) {
            if (!isProductId(item.product)) {
                const quote = quotes[catalogueItems.indexOf(item)];
                const line = catalogueLine(item, quote);
                subtotal += line.total;
                orderItems.push(line);
                // The coupon's division comes from the website's own catalogue, never the request.
                stagedItems.push({ product: null, division: quote?.division ? divisionKey(quote.division) : '' });
                addToParcel(parcel, quote, line.quantity);
                continue;
            }

            const product = await Product.findOne({ _id: item.product, isDeleted: false, status: 'active' });
            if (!product) throw new AppError(404, `Product not found: ${item.product}`);
            if (product.stock < item.quantity) throw new AppError(400, `Insufficient stock for: ${product.name}`);

            const unitPrice = resolveEffectivePrice(product);
            const itemTotal = unitPrice * item.quantity;
            subtotal += itemTotal;
            addProductToParcel(parcel, product, item.quantity);

            orderItems.push({
                product: product._id,
                name: product.name,
                thumbnail: product.thumbnail,
                price: unitPrice,
                cost: product.costPrice || 0,   // snapshot buying price for COGS/profit
                quantity: item.quantity,
                total: itemTotal,
                color: item.color || '',
                size: item.size || '',
                division: divisionKey(item.division),
            });
            stagedItems.push({ product });
        }

        // ── Apply coupons (percentage / fixed / free_shipping) — supports stacking ──
        // Accepts either couponCodes[] (multiple, stacked) or a single couponCode (legacy).
        // Each coupon is checked by the same rules as the cart (checkCoupon: started, not
        // expired, uses left, this customer's own limit, min-order, scope) and its discount
        // summed; at most one free-shipping coupon takes effect; the total is capped at the
        // subtotal. A coupon that cannot be used stops the order with the reason — never
        // dropped quietly, so the customer is never shown a discount they are not given.
        const { discount: couponDiscount, freeShipping: couponFreeShipping, coupons: appliedCoupons } = await applyCoupons(
            Array.isArray(couponCodes) && couponCodes.length ? couponCodes : (couponCode ? [couponCode] : []),
            {
                subtotal,
                lines: orderItems.map((oi: any, idx: number) => {
                    const product = stagedItems[idx]?.product;
                    return {
                        productId: oi.product ? String(oi.product) : null,
                        slug: product ? product.slug || '' : oi.slug || '',
                        categoryId: product?.category ? String(product.category) : null,
                        // A products-collection line is matched by its product and category only:
                        // the division on it came from the request.
                        division: product ? '' : stagedItems[idx]?.division || '',
                        lineTotal: oi.total,
                    };
                }),
                userId,
                phone,
            },
        );
        let discount = couponDiscount;
        const appliedCodes: string[] = appliedCoupons.map((c: any) => c.code);

        // Authoritative server-side shipping charge (never trust a client-sent value).
        // Free shipping resolves via: all-items-free-delivery → coupon → subtotal
        // threshold → quantity → the weight table.
        const { shippingCost, freeReason } = await computeShippingCost({
            city: shippingAddress?.city || '',
            area: deliveryArea,
            parcel,
            subtotal,
            items: stagedItems.map((s: any) => ({ freeShipping: Boolean(s.product?.shippingConfig?.freeShipping) })),
            totalQuantity: orderItems.reduce((n: number, oi: any) => n + (oi.quantity || 0), 0),
            couponFreeShipping,
        });
        // Guard: a fixed/large coupon can't discount more than the order subtotal
        discount = Math.min(discount, subtotal);
        const total = subtotal - discount + shippingCost;

        // Take the products off the shelf first, only where enough are left, so two people
        // buying the last one at the same moment cannot both get it. Put back if anything fails.
        // (Catalogue lines have no stock record.)
        const taken: any[] = [];
        const counted: any[] = [];
        const putBack = () => Promise.all([
            ...taken.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity, totalSold: -i.quantity } })),
            ...counted.map((c) => Coupon.updateOne({ _id: c._id }, { $inc: { usedCount: -1 } })),
        ]);
        // The last piece or the last coupon use may have gone to this same checkout, sent twice
        // at once: then the customer gets that order, not an error.
        const sameCheckout = async () => {
            if (!checkoutKey) return null;
            await new Promise((done) => setTimeout(done, 800));
            return Order.findOne({ checkoutKey, user: userId });
        };
        // Count every coupon now, and only while it has a use left, so a one-use coupon
        // cannot serve five orders placed at the same moment.
        // An incomplete order takes neither: that happens when it is placed.
        for (const c of online ? [] : appliedCoupons) {
            const r = await Coupon.updateOne(
                { _id: c._id, ...(c.usageLimit ? { usedCount: { $lt: c.usageLimit } } : {}) },
                { $inc: { usedCount: 1 } },
            );
            if (!r.modifiedCount) {
                await putBack();
                const twin = await sameCheckout();
                if (twin) return twin;
                throw new AppError(400, `Coupon ${c.code} has just been used up. Please remove it and try again.`);
            }
            counted.push(c);
        }
        for (const item of online ? [] : orderItems) {
            if (!item.product) continue;
            const r = await Product.updateOne({ _id: item.product, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity, totalSold: item.quantity } });
            if (!r.modifiedCount) {
                await putBack();
                const twin = await sameCheckout();
                if (twin) return twin;
                throw new AppError(400, `Insufficient stock for: ${item.name}`);
            }
            taken.push(item);
        }

        // Where the order came from (ad cookies, click IDs, UTM tags), for server-side tracking.
        const tracking = cleanAttribution(payload.tracking);

        // Create order
        const order = await Order.create({
            user: userId,
            client: { ip: client.ip || '', userAgent: String(client.userAgent || '').slice(0, 300), device: client.device || '' },
            ...(Object.keys(tracking).length ? { tracking } : {}),
            ...(checkoutKey ? { checkoutKey } : {}),
            items: orderItems,
            parcelWeightKg: parcelKg(parcel),
            shippingAddress,
            subtotal,
            shippingCost,
            shippingFreeReason: freeReason || '',
            discount,
            total,
            couponCode: appliedCodes[0] || '',
            couponCodes: appliedCodes,
            // What it holds: nothing yet while it waits for the payment (placeOrder takes it).
            stockReserved: !online,
            couponsCounted: online ? [] : counted.map((c: any) => c.code),
            customerCounted: !online,
            customerCountedAmount: online ? 0 : total,
            paymentMethod,
            paymentDetails: paymentDetails || {},
            transactionId: paymentDetails?.transactionId || '',
            note: note || '',
            ...(online ? { status: INCOMPLETE } : {}),
            timeline: [online ? { status: INCOMPLETE, note: 'Went to the payment page' } : { status: 'pending', note: 'Order placed successfully' }],
        }).catch(async (e: any) => {
            await putBack();
            // The same checkout arrived twice at once: the other one was saved.
            const twin = checkoutKey && e?.code === 11000 ? await Order.findOne({ checkoutKey, user: userId }) : null;
            if (twin) return Object.assign(twin, { $isTwin: true });
            throw e;
        });
        if ((order as any).$isTwin) return order;
        // Two tabs at the same moment: the per-customer limit, checked again now this order exists.
        const clash = await perCustomerClash(appliedCoupons, order._id, { userId, phone });
        if (clash) {
            await Order.deleteOne({ _id: order._id, status: order.status });
            await putBack();
            throw new AppError(409, `Coupon ${clash} was just used on another order of this customer. Please check your orders, or remove the coupon and try again.`);
        }
        if (online) {
            await CheckoutService.toPayment(order);
            return order;
        }
        await afterPlaced(order);
        return order;
    },

    // ── Guest checkout: auto-create user + place order ────────────────
    async createGuestOrder(payload: any, client: Client = {}) {
        const { shippingAddress, password } = payload;
        const { fullName, email, phone } = shippingAddress;

        if (!phone || !fullName) {
            throw new AppError(400, 'Full name and phone number are required for checkout');
        }

        const cleanPhone = normPhone(phone);
        if (!/^01\d{9}$/.test(cleanPhone)) throw new AppError(400, 'Enter an 11-digit mobile number starting with 01');
        await guardCheckout(cleanPhone, client);   // before an account is made for a blocked number
        const placeholderEmail = `${cleanPhone}@guest.karmogroup.com`;
        const typedEmail = String(email || '').trim().toLowerCase();

        // SECURITY: a guest is only ever matched to a shopper account, and only a NEW
        // account is signed in here. Typing someone else's phone or email (a customer's,
        // or a staff member's) must never hand out a login for that account — the order
        // is still saved to the customer, who signs in with their own password to see it.
        const findShopper = () => User.findOne({
            role: 'user',
            $or: [{ phone: cleanPhone }, { email: placeholderEmail }, ...(typedEmail ? [{ email: typedEmail }] : [])],
        });
        let user = await findShopper();
        let isNewUser = false;

        if (!user) {
            // Auto-create account: phone number as password
            const nameParts = fullName.trim().split(' ');
            const firstName = nameParts[0] || 'Customer';
            const lastName = nameParts.slice(1).join(' ') || '.';
            // An email that already belongs to another account (e.g. staff) is not reused.
            const emailFree = typedEmail && !(await User.exists({ email: typedEmail }));

            user = await createShopper({
                email: emailFree ? typedEmail : placeholderEmail,
                password: password || cleanPhone,   // matches the "your phone number is your password" message
                firstName,
                lastName,
                phone: cleanPhone,
                role: 'user',
                status: 'active',
                isEmailVerified: false,
            }, !password).then((u: any) => { isNewUser = true; return u; }, async (e: any) => {
                // A double click: the other request has just made this account.
                const made = e?.code === 11000 ? await findShopper() : null;
                if (made) return made;
                throw e;
            }) as any;
        } else if (user.status === 'blocked') {
            throw new AppError(403, 'We could not place this order. Please call us to order.');
        }

        // Now create order using the existing createOrder method
        // If the order is refused (price changed, out of stock…), the account just made for it
        // goes too — else the next try says "you already have an account" to a new customer.
        const order = await this.createOrder(user._id!.toString(), payload, client).catch(async (e: any) => {
            if (isNewUser && !(await Order.exists({ user: user._id }))) await User.deleteOne({ _id: user._id });
            throw e;
        });

        // Only the account just created is signed in (see the SECURITY note above).
        if (!isNewUser) return { order, isNewUser };

        const jwt = require('jsonwebtoken');
        const appConfig = require('../../config').default;
        const accessToken = jwt.sign(
            { userId: user._id!.toString(), email: user.email, role: user.role },
            appConfig.jwt.access_secret,
            { expiresIn: appConfig.jwt.access_expires_in }
        );

        return {
            order,
            user: {
                _id: user._id!.toString(),
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                phone: user.phone,
            },
            accessToken,
            isNewUser,
        };
    },

    /**
     * An order taken by hand at the desk — by phone or for a walk-in customer. Staff set
     * the price agreed with the customer on each line. The customer is found by phone, or
     * added (their phone number is their password, as at guest checkout). Created as
     * Pending, or straight away Confirmed when the call already confirmed it.
     */
    async createStaffOrder(viewer: Viewer, payload: any) {
        const { items, shippingAddress, paymentMethod, paymentDetails, note, adminNote } = payload;
        const by = actorOf(viewer);
        const now = new Date();
        const isTop = viewer.role === 'superadmin' || viewer.role === 'admin';

        // ── The customer ──
        const phone = String(shippingAddress.phone || '').replace(/[\s-]/g, '');
        if (!/^01\d{9}$/.test(phone)) throw new AppError(400, 'Enter an 11-digit mobile number starting with 01');
        const fullName = String(shippingAddress.fullName || '').trim();
        let customer: any = await User.findOne({ phone, role: 'user' });
        if (!customer) {
            const email = String(shippingAddress.email || '').trim().toLowerCase();
            const emailFree = email && !(await User.exists({ email }));
            const parts = fullName.split(/\s+/);
            customer = await User.create({
                email: emailFree ? email : `${phone}@guest.karmogroup.com`,
                password: phone,
                firstName: parts[0] || 'Customer',
                lastName: parts.slice(1).join(' ') || '.',
                phone,
                role: 'user',
                status: 'active',
                isEmailVerified: false,
            });
        } else if (customer.status === 'blocked') {
            throw new AppError(400, 'This customer is blocked — unblock them in Users first');
        }

        // ── The lines ──
        let subtotal = 0;
        const orderItems: any[] = [];
        const fromStock: { id: any; qty: number }[] = [];
        for (const item of items) {
            const quantity = Math.floor(Number(item.quantity));
            const price = Math.round(Number(item.price));
            const original = Math.round(Number(item.originalPrice) || 0);
            let line: any = {
                slug: isProductId(item.product) ? '' : String(item.product || ''),
                division: divisionKey(item.division),
                name: String(item.name).trim(),
                thumbnail: item.image || '',
                price,
                originalPrice: original > price ? original : 0,
                cost: 0,
                quantity,
                total: price * quantity,
                color: item.color || '',
                size: item.size || '',
            };
            if (isProductId(item.product)) {
                const product: any = await Product.findOne({ _id: item.product, isDeleted: false });
                if (!product) throw new AppError(404, `Product not found: ${item.name}`);
                if (product.stock < quantity) throw new AppError(400, `Only ${product.stock} of ${product.name} in stock`);
                line = { ...line, product: product._id, name: line.name || product.name, thumbnail: line.thumbnail || product.thumbnail, cost: product.costPrice || 0 };
                fromStock.push({ id: product._id, qty: quantity });
            }
            subtotal += line.total;
            orderItems.push(line);
        }

        // ── Delivery and discount ──
        const mode = payload.shipping?.mode || 'auto';
        let shippingCost = 0;
        let freeReason = '';
        if (mode === 'custom') {
            shippingCost = Math.round(Number(payload.shipping?.amount) || 0);
        } else if (mode === 'auto') {
            const area = payload.deliveryArea;
            const city = area === 'inside_dhaka' ? 'dhaka'
                : area === 'outside_dhaka' ? (/dhaka/i.test(shippingAddress.city || '') ? '' : shippingAddress.city || '')
                    : shippingAddress.city || '';
            // Free-text desk lines count as one piece each; with the website down, the flat rate.
            const parcel = await parcelOfLines(items).then((r) => r.parcel).catch(() => undefined);
            const quote = await computeShippingCost({
                city,
                area,
                parcel,
                subtotal,
                items: orderItems.map(() => ({ freeShipping: false })),
                totalQuantity: orderItems.reduce((n, oi) => n + oi.quantity, 0),
            });
            shippingCost = quote.shippingCost;
            freeReason = quote.freeReason || '';
        } else {
            freeReason = 'staff';
        }
        // A coupon the customer gave on the phone: checked like on the website (active, dates,
        // uses left, this customer's own limit, minimum, scope), on the prices agreed here.
        const deskCodes = Array.isArray(payload.couponCodes) && payload.couponCodes.length
            ? payload.couponCodes : (payload.couponCode ? [payload.couponCode] : []);
        let couponOff = 0;
        let deskCoupons: any[] = [];
        if (deskCodes.length) {
            const ids = orderItems.filter((oi) => oi.product).map((oi) => oi.product);
            const cats = new Map((ids.length ? await Product.find({ _id: { $in: ids } }).select('category slug').lean() : [])
                .map((p: any) => [String(p._id), p]));
            const applied = await applyCoupons(deskCodes, {
                subtotal,
                lines: orderItems.map((oi) => {
                    const p: any = oi.product ? cats.get(String(oi.product)) : null;
                    return {
                        productId: oi.product ? String(oi.product) : null,
                        slug: p ? p.slug || '' : oi.slug || '',
                        categoryId: p?.category ? String(p.category) : null,
                        division: oi.division || '',
                        lineTotal: oi.total,
                    };
                }),
                userId: customer._id,
                phone,
            });
            couponOff = applied.discount;
            deskCoupons = applied.coupons;
            if (applied.freeShipping && shippingCost > 0) { shippingCost = 0; freeReason = 'coupon'; }
        }
        // A discount typed by hand, on top of any coupon: admins and managers only.
        const extraOff = Math.round(Number(payload.discount) || 0);
        if (extraOff > 0 && !['superadmin', 'admin', 'manager'].includes(viewer.role)) {
            throw new AppError(403, 'Only an admin or a manager can give an extra discount. Use a coupon code instead.');
        }
        const discount = Math.min(couponOff + Math.max(0, extraOff), subtotal);
        const total = subtotal - discount + shippingCost;

        // ── Sold through a marketplace? ──
        const sold = await vendorOf(payload.vendor, payload.vendorOrderId);

        // ── Paid in full, part paid, or cash on delivery ──
        const advance = Math.round(Number(payload.advancePaid) || 0);
        if ((payload.paymentStatus === 'paid' || advance > 0) && !isTop) {
            throw new AppError(403, 'Only an admin can record money already paid');
        }
        if (advance >= total && advance > 0) throw new AppError(400, 'The advance covers the whole order — choose Full payment instead');

        // The customer's own coupon limit, checked before anything is numbered or taken, so a
        // refused desk order never leaves a gap in the order or challan numbers.
        const clash = await perCustomerClash(deskCoupons, undefined, { userId: customer._id, phone });
        if (clash) throw new AppError(409, `Coupon ${clash} was already used by this customer. Remove it and try again.`);

        // ── The order ──
        const confirmed = payload.status === 'confirmed';
        const held = payload.status === 'hold';
        const paid = isTop && payload.paymentStatus === 'paid';
        const order: any = new Order({
            user: customer._id,
            items: orderItems,
            shippingAddress: {
                fullName: fullName || `${customer.firstName} ${customer.lastName}`.replace(/\s\.$/, ''),
                phone,
                email: shippingAddress.email || '',
                address: shippingAddress.address,
                area: shippingAddress.area || '',
                city: shippingAddress.city || '',
                postalCode: shippingAddress.postalCode || '',
            },
            subtotal,
            shippingCost,
            shippingFreeReason: freeReason,
            discount,
            total,
            couponCode: deskCoupons[0]?.code || '',
            couponCodes: deskCoupons.map((c) => c.code),
            // What it holds (see moveOrder): stock and the customer's totals are taken just
            // below, the coupon uses just before saving.
            stockReserved: true,
            couponsCounted: deskCoupons.map((c) => c.code),
            customerCounted: true,
            customerCountedAmount: total,
            paymentMethod: paymentMethod || 'cod',
            paymentStatus: paid ? 'paid' : 'pending',
            paymentDetails: paymentDetails || {},
            transactionId: paymentDetails?.transactionId || '',
            note: note || '',
            adminNote: adminNote || '',
            source: 'manual',
            createdBy: by,
            ...sold,
            advancePaid: paid ? 0 : advance,
            ...(!paid && advance > 0 && ADVANCE_METHODS.includes(payload.advanceMethod) ? { advanceMethod: payload.advanceMethod } : {}),
            status: confirmed ? 'confirmed' : held ? 'hold' : 'pending',
            timeline: [
                { status: 'pending', note: `Order taken by ${viewer.name || 'staff'} (${sold.vendorName ? `${sold.vendorName} order${sold.vendorOrderId ? ` ${sold.vendorOrderId}` : ''}` : 'phone / walk-in'})`, by, createdAt: now },
                ...(confirmed ? [{ status: 'confirmed', note: 'Confirmed with the customer when the order was taken', by, createdAt: now }] : []),
                ...(held ? [{ status: 'hold', note: 'Put on hold when the order was taken', by, createdAt: now }] : []),
                ...(!paid && advance > 0 ? [{ status: 'payment_advance', note: `Advance ৳${advance} received, ৳${total - advance} to collect`, by, createdAt: now }] : []),
            ],
            ...(confirmed ? { confirmedAt: now, confirmedBy: by } : {}),
        });
        if (confirmed) await ensureJobs(order);   // reserve the challans (M1000…) for the factory
        // The parcel weight for the courier, and the vendor's prices and commission as they are today
        // (saved, so later price changes never move this order's figures).
        order.parcelWeightKg = parcelKg(await parcelOfLines(items).then((r) => r.parcel).catch(() => undefined));
        if (order.vendor) order.vendorSnapshot = await VendorService.snapshotVendorLines(order);
        // Each coupon use is counted only while the coupon has one left, and the goods come off
        // the shelf only where enough are left (the same guarded take as the website checkout):
        // everything is given back if anything fails before the order is saved.
        const deskCounted: string[] = [];
        const deskTaken: { id: any; qty: number }[] = [];
        const undo = async () => {
            await giveCouponUses(deskCounted);
            for (const t of deskTaken) await Product.updateOne({ _id: t.id }, { $inc: { stock: t.qty, totalSold: -t.qty } });
        };
        for (const c of deskCoupons) {
            if (!(await takeCouponUse(c.code))) {
                await undo();
                throw new AppError(400, `Coupon ${c.code} has just been used up. Please remove it and try again.`);
            }
            deskCounted.push(c.code);
        }
        for (const s of fromStock) {
            const r = await Product.updateOne({ _id: s.id, stock: { $gte: s.qty } }, { $inc: { stock: -s.qty, totalSold: s.qty } });
            if (!r.modifiedCount) {
                await undo();
                const p: any = await Product.findById(s.id).select('name stock').lean();
                throw new AppError(400, `Only ${Math.max(0, p?.stock ?? 0)} of ${p?.name || 'this product'} in stock — lower the quantity or remove it`);
            }
            deskTaken.push(s);
        }
        await order.save().catch(async (e: any) => { await undo(); throw e; });

        await User.findByIdAndUpdate(customer._id, { $inc: { totalOrders: 1, totalSpent: total } });
        emitFinanceUpdate('order_placed');
        await CheckoutService.ordered(order, `${order.orderId} · taken by ${viewer.name || 'staff'}`);

        try {
            const { NotificationService } = require('../notification/notification.service');
            const ref = order.orderId || order._id.toString();
            NotificationService.notifyRoles(confirmed ? ['superadmin', 'admin', 'manager'] : ['superadmin', 'admin', 'manager', 'agency'], {
                type: 'new_order',
                title: confirmed ? 'New confirmed order' : 'New order taken by phone',
                message: `${viewer.name || 'Staff'} added order ${ref} (৳${total}).`,
                link: '/dashboard/admin/orders/' + order._id.toString(),
                meta: { orderId: order._id.toString(), total },
            }).catch(() => {});
        } catch {
            // never block the order on a notification
        }

        return present(order, viewer);
    },

    /** Which marketplace sold the order, and its own order number (none = Karmo's website). */
    async setVendor(id: string, body: any, viewer: Viewer) {
        await assertVisible(id, viewer);
        const order: any = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');
        const sold = await vendorOf(body?.vendor, body?.vendorOrderId, order._id);
        const before = order.vendorName ? `${order.vendorName}${order.vendorOrderId ? ` ${order.vendorOrderId}` : ''}` : 'Karmo website';
        const vendorChanged = String(order.vendor || '') !== String(sold.vendor || '');
        order.vendor = sold.vendor || undefined;
        order.vendorName = sold.vendorName;
        order.vendorOrderId = sold.vendorOrderId;
        if (vendorChanged) order.vendorSnapshot = await VendorService.snapshotVendorLines(order);
        // Who took the customer's money (Accounts): true = the vendor, false = Karmo, null = the automatic rule.
        if (body && 'vendorCollects' in body) {
            const was = typeof order.vendorCollects === 'boolean' ? order.vendorCollects : undefined;
            const next = typeof body.vendorCollects === 'boolean' && order.vendor ? body.vendorCollects : undefined;
            if (was !== next) {
                order.vendorCollects = next;
                const word = (v: boolean | undefined) => (v === true ? 'Vendor' : v === false ? 'Karmo' : 'automatic');
                order.timeline.push({ status: 'admin_note', note: `Money collected by: ${word(was)} → ${word(next)}`, by: actorOf(viewer), createdAt: new Date() } as any);
                emitFinanceUpdate('order_vendor_collects');
            }
        }
        const after = sold.vendorName ? `${sold.vendorName}${sold.vendorOrderId ? ` ${sold.vendorOrderId}` : ''}` : 'Karmo website';
        if (before !== after) order.timeline.push({ status: 'admin_note', note: `Sold through: ${before} → ${after}`, by: actorOf(viewer), createdAt: new Date() } as any);
        await order.save();
        return present(order, viewer);
    },

    /** Money paid before delivery, less than the total; the courier collects the rest. 0 clears it. */
    async setAdvance(id: string, amount: unknown, viewer: Viewer, method?: unknown) {
        await assertVisible(id, viewer);
        const order: any = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');
        const n = Math.round(Number(amount));
        if (!(n >= 0)) throw new AppError(400, 'Enter the advance in taka');
        if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') throw new AppError(400, 'This order is already marked paid');
        if (n >= order.total) throw new AppError(400, 'The advance covers the whole order — mark it Paid instead');
        if (order.consignmentId && n !== (order.advancePaid || 0)) {
            throw new AppError(400, 'The parcel is already booked with the courier for the old amount — change it with the courier first');
        }
        order.advancePaid = n;
        // How it came in (Accounts cashbook); kept when not sent, cleared with the advance.
        if (!n) order.advanceMethod = undefined;
        else if (typeof method === 'string' && ADVANCE_METHODS.includes(method)) order.advanceMethod = method;
        order.timeline.push({
            status: 'payment_advance',
            note: n ? `Advance ৳${n} received${order.advanceMethod ? ` by ${order.advanceMethod}` : ''}, ৳${order.total - n} to collect` : 'Advance cleared — the whole amount is due',
            by: actorOf(viewer), createdAt: new Date(),
        } as any);
        await order.save();
        emitFinanceUpdate('order_advance');
        return present(order, viewer);
    },

    /** The vendor challan: each line with the vendor's commission and what the vendor pays Karmo. */
    async getVendorChallan(id: string, viewer: Viewer) {
        await assertVisible(id, viewer);
        const order: any = await Order.findById(id).select('+vendorSnapshot').lean();
        if (!order) throw new AppError(404, 'Order not found');
        return VendorService.vendorChallan(order);
    },

    async updateOrderStatus(id: string, status: string, note: string | undefined, viewer: Viewer) {
        await assertVisible(id, viewer);
        const order: any = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');
        assertTransition(viewer, order, status);

        const by = actorOf(viewer);
        const now = new Date();
        const reason = String(note || '').trim();
        if (status === 'cancelled' && reason.length < 3) throw new AppError(400, 'Say why the order is cancelled');
        const from = order.status;
        // A cancelled marketplace order frees its vendor order ID; it cannot be opened again
        // once another order uses that ID.
        if (from === 'cancelled' && order.vendor && order.vendorOrderId) {
            const used: any = await VendorService.findVendorOrderId(order.vendor, order.vendorOrderId, order._id);
            if (used) throw new AppError(409, `This vendor order ID is now used on order ${used.orderId}. Change it before opening this order again.`);
        }
        // The status moves together with what the order holds: cancelling gives back the stock,
        // the coupon uses and the customer's totals; a return gives back the stock and the totals;
        // re-opening takes them again. Each exactly once (moveOrder).
        await moveOrder(order, status, status === 'cancelled' ? { cancelReason: reason, cancelledAt: now, cancelledBy: by } : {});
        if (status === 'confirmed' && ['pending', 'hold'].includes(from)) {
            if (!order.confirmedAt) { order.confirmedAt = now; order.confirmedBy = by; }
            await ensureJobs(order);   // reserve the challans (M1000…) for the factory
            await VendorService.ensureVendorSnapshot(order);   // a vendor order keeps the prices of today
        }

        order.status = status as any;
        order.timeline.push({ status, note: note || '', by, createdAt: now } as any);

        // Cash collected on delivery — also for an online order whose payment never finished
        // and which went out with cash to collect.
        // A partial delivery is not paid in full: it keeps what came in (report/sales.ts).
        if (status === 'delivered' && order.paymentStatus !== 'paid' && order.paymentStatus !== 'refunded' && order.courierOutcome !== 'partial'
            && (order.paymentMethod === 'cod' || order.courierCod > 0)) {
            order.paymentStatus = 'paid';
            order.paidAt = now;
        }
        // Refund flips the payment status to refunded
        if (status === 'refunded') {
            order.paymentStatus = 'refunded';
        }

        await order.save();
        // Status/payment change can move revenue & net profit — refresh admins live.
        emitFinanceUpdate('order_status:' + status);
        notifyOrderStatus(order, status);

        return present(order, viewer);
    },

    /**
     * Book the parcel with Pathao and mark the order shipped. Only from Courier Entry,
     * and only once — a second booking would be a second parcel.
     */
    async sendWithPathao(id: string, viewer: Viewer) {
        const order = await CourierService.book(id, 'pathao', viewer);
        return present(order, viewer);
    },

    async cancelOrder(id: string, userId: string) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Order not found');
        const order: any = await Order.findOne({ _id: id, user: userId });
        if (!order) throw new AppError(404, 'Order not found');
        // Once the desk has confirmed it by phone, the factory may already be making it —
        // the customer calls instead.
        if (order.status !== 'pending') {
            throw new AppError(400, 'This order is already confirmed. Please call us to cancel it.');
        }

        // Gives back the stock, the coupon uses and the customer's totals, once (moveOrder).
        await moveOrder(order, 'cancelled', { cancelReason: 'Cancelled by the customer', cancelledAt: new Date() });
        order.timeline.push({ status: 'cancelled', note: 'Cancelled by the customer', createdAt: new Date() } as any);

        await order.save();
        const refundDue = order.paymentStatus === 'paid' && !order.demoPayment;

        // Tell the admins straight away — otherwise they keep packing an order
        // the customer has already cancelled. Fire-and-forget.
        try {
            const { NotificationService } = require('../notification/notification.service');
            const orderIdStr = order._id.toString();
            NotificationService.notifyAdmins({
                type: 'order_cancelled',
                title: 'Order cancelled by customer',
                message: `Order ${order.orderId || orderIdStr} was cancelled by the customer (৳${order.total}).${refundDue ? ' It was already paid online — send the money back from the order page.' : ''}`,
                link: '/dashboard/admin/orders/' + orderIdStr,
                meta: { orderId: orderIdStr, total: order.total },
            }).catch(() => {});
        } catch {
            // never block the cancellation
        }
        emitFinanceUpdate('order_cancelled');

        return order;
    },

    /**
     * A person sets the payment by hand (admins). Allowed moves:
     *   pending → paid | failed | refunded      failed → pending | paid
     *   paid    → pending (marked by mistake) | refunded
     * A refund is final, needs a reason, and needs money that came in. A refunded order is no
     * sale anywhere (report/sales.ts), whatever its status.
     */
    async updatePaymentStatus(id: string, paymentStatus: string, viewer?: Viewer, note?: string) {
        const order = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');
        const from = String(order.paymentStatus || 'pending');
        const to = String(paymentStatus || '');
        const ALLOWED: Record<string, string[]> = { pending: ['paid', 'failed', 'refunded'], failed: ['pending', 'paid'], paid: ['pending', 'refunded'], refunded: [] };
        if (!['pending', 'paid', 'failed', 'refunded'].includes(to)) throw new AppError(400, 'Choose a payment status: pending, paid, failed or refunded');
        if (from === to) throw new AppError(400, `The payment is already ${to}`);
        if (from === 'refunded') throw new AppError(400, 'This payment was refunded — a refund cannot be undone');
        if (!(ALLOWED[from] || []).includes(to)) throw new AppError(400, `The payment cannot go from ${from} to ${to}`);
        const reason = String(note || '').trim();
        if (to === 'refunded') {
            if (reason.length < 3) throw new AppError(400, 'Say why the money is given back');
            if (receivedOf(order as any) <= 0) throw new AppError(400, 'No money has come in on this order, so there is nothing to refund');
        }
        const back = to === 'refunded' ? receivedOf(order as any) : 0;

        order.paymentStatus = to as any;
        if (to === 'paid') {
            order.transactionId = order.transactionId || `PAY-${Date.now()}`;
            order.paidAt = order.paidAt || new Date();
            order.demoPayment = false;   // a person says the money really came
        }
        if (to === 'pending' && from === 'paid') order.paidAt = undefined as any;
        const said = to === 'refunded' ? `Payment refunded (৳${back} given back) — ${reason}` : `Payment marked as ${to}${reason ? ` — ${reason}` : ''}`;
        order.timeline.push({ status: `payment_${to}`, note: said, by: actorOf(viewer), createdAt: new Date() } as any);
        await order.save();
        emitFinanceUpdate('payment_status:' + to);

        // Tell the customer — their money moved, they should hear about it.
        notifyOrderPayment(order, to);
        return order;
    },

    async addAdminNote(id: string, note: string, viewer: Viewer) {
        await assertVisible(id, viewer);
        const order = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');

        // Persist the current note so the admin detail page can read it back
        // (order.adminNote), and keep a timeline trail of every note added.
        order.adminNote = note;
        order.timeline.push({ status: 'admin_note', note, by: actorOf(viewer), createdAt: new Date() } as any);
        await order.save();
        return present(order, viewer);
    },

    /** Counts per status within what the viewer may see, plus their own work today. */
    async getOrderStats(viewer: Viewer) {
        const scope = scopeFor(viewer);
        const today = dhakaDayStart();
        const seesMoney = ['superadmin', 'admin', 'manager'].includes(viewer.role);
        const [counts, revenueData, confirmedToday, cancelledToday] = await Promise.all([
            Order.aggregate([{ $match: scope }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
            seesMoney
                ? Order.aggregate([
                    { $match: { status: 'delivered' } },
                    { $group: { _id: null, totalRevenue: { $sum: '$total' } } },
                ])
                : Promise.resolve([]),
            Order.countDocuments({ 'confirmedBy.id': viewer.userId, confirmedAt: { $gte: today } }),
            Order.countDocuments({ 'cancelledBy.id': viewer.userId, cancelledAt: { $gte: today } }),
        ]);

        // One count per status (zero when none), plus the total.
        const stats: Record<string, number> = { total: 0 };
        for (const s of ORDER_STATUSES) stats[s] = 0;
        for (const c of counts as any[]) {
            stats[c._id] = c.n;
            stats.total += c.n;
        }
        return {
            ...stats,
            ...(seesMoney ? { totalRevenue: (revenueData as any[])[0]?.totalRevenue || 0 } : {}),
            mine: { confirmedToday, cancelledToday },
        };
    },

    /**
     * The admin / manager dashboard (GET /orders/admin/overview): the same numbers as
     * GET /reports/overview — one definition (report/sales.ts via ReportService.overview).
     */
    async getOrderOverview(_viewer: Viewer, daysParam?: unknown) {
        // Loaded here: report.service reads helpers from this file.
        const { default: ReportService } = require('../report/report.service');
        return ReportService.overview({ days: daysParam });
    },

    /**
     * The orders behind "Print invoice" and "Print label" (POST /admin/print), in the
     * order asked for, shaped as the print documents read them (client
     * components/admin/print/printDocs.ts → PrintOrder). At most 100 at a time; ids that
     * are not valid, not found or outside the viewer's scope are left out.
     */
    async getPrintData(viewer: Viewer, idsParam: unknown) {
        const ids = (Array.isArray(idsParam) ? idsParam : [])
            .map((v) => String(v || ''))
            .filter((v) => isProductId(v))
            .slice(0, 100);
        if (!ids.length) throw new AppError(400, 'Pick at least one order to print');

        const orders = await Order.find({ ...scopeFor(viewer), _id: { $in: ids } })
            .populate('user', 'firstName lastName email phone')
            .lean();
        const byId = new Map(orders.map((o: any) => [String(o._id), o]));

        return ids.map((id) => byId.get(id)).filter(Boolean).map((o: any) => {
            const a = o.shippingAddress || {};
            const u = o.user || {};
            const total = Number(o.total) || 0;
            // The one money rule (report/sales.ts): what came in, what is still due.
            const received = receivedOf(o);
            const due = dueOf(o);
            const advance = o.paymentStatus === 'paid' || o.paymentStatus === 'refunded' ? 0 : Math.min(total, Math.max(0, Number(o.advancePaid) || 0));
            const collected = o.paymentStatus === 'paid' || o.paymentStatus === 'refunded' ? 0 : Math.max(0, Math.min(total - advance, Number(o.courierCollected) || 0));
            // Cash the rider collects: what the parcel was booked for, else the total less any advance (0 once paid).
            const cashToCollect = o.consignmentId && typeof o.courierCod === 'number'
                ? Math.max(0, o.courierCod)
                : o.paymentStatus === 'paid' || o.paymentStatus === 'refunded' ? 0 : Math.max(0, total - advance);
            return {
                _id: String(o._id),
                orderId: o.orderId,
                createdAt: o.createdAt,
                status: o.status,
                paymentMethod: o.paymentMethod,
                paymentStatus: o.paymentStatus,
                customer: {
                    name: a.fullName || [u.firstName, u.lastName].filter(Boolean).join(' '),
                    phone: a.phone || u.phone || '',
                    email: a.email || u.email || '',
                },
                shippingAddress: {
                    fullName: a.fullName || '', phone: a.phone || '', address: a.address || '',
                    area: a.area || '', city: a.city || '', postalCode: a.postalCode || '',
                },
                items: (o.items || []).map((it: any) => ({
                    name: it.name || '',
                    sku: it.slug || '',
                    color: it.color || '',
                    size: it.size || '',
                    quantity: Number(it.quantity) || 0,
                    price: Number(it.price) || 0,
                    discount: 0,
                    total: Number(it.total) || 0,
                })),
                subtotal: Number(o.subtotal) || 0,
                discount: Number(o.discount) || 0,
                shippingCost: Number(o.shippingCost) || 0,
                total,
                paid: received,
                received,
                advance,
                collected,
                due,
                cashToCollect,
                refunded: o.paymentStatus === 'refunded',
                note: o.note || '',
                consignmentId: o.consignmentId || '',
                consignmentIds: o.consignmentId ? [o.consignmentId] : [],
            };
        });
    },

    // ════════════════════════════════════════════════════════════
    //  RETURN / REFUND (called from the return module)
    // ════════════════════════════════════════════════════════════

    // Mark an order as returned, then set order status.
    async markOrderReturned(orderId: any, note?: string) {
        const order = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');

        if (order.status !== 'returned' && order.status !== 'refunded') {
            // The goods come back on the shelf and the order leaves the customer's totals, once.
            await moveOrder(order, 'returned');
            order.timeline.push({ status: 'returned', note: note || 'Return approved', createdAt: new Date() } as any);
            await order.save();
            emitFinanceUpdate('order_status:returned');
        }
        return order;
    },

    // Mark an order as refunded + flip payment status.
    async markOrderRefunded(orderId: any, note?: string) {
        const order = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');

        if (order.status !== 'refunded') {
            // Normally already returned (nothing more to give back); else the stock and the
            // customer's totals come back now, once.
            await moveOrder(order, 'refunded');
            order.timeline.push({ status: 'refunded', note: note || 'Refund processed', createdAt: new Date() } as any);
        }
        order.paymentStatus = 'refunded';
        await order.save();
        emitFinanceUpdate('order_status:refunded');
        return order;
    },

    // ════════════════════════════════════════════════════════════
    //  TRACKING (admin set) + PUBLIC TRACK
    // ════════════════════════════════════════════════════════════

    // Admin sets the order tracking number + carrier
    async updateOrderTracking(id: string, trackingNumber: string, carrier: string, viewer?: Viewer) {
        const order = await Order.findById(id);
        if (!order) throw new AppError(404, 'Order not found');

        order.trackingNumber = trackingNumber;
        order.carrier = carrier;
        order.timeline.push({
            status: 'tracking_updated',
            note: `Tracking: ${trackingNumber} via ${carrier}`,
            by: actorOf(viewer),
            createdAt: new Date(),
        } as any);

        await order.save();
        return order;
    },

    // Public order tracking — matches human orderId (case-insensitive) OR Mongo _id
    async trackOrder(orderId: string): Promise<any> {
        const escaped = orderId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const or: any[] = [{ orderId: new RegExp('^' + escaped + '$', 'i') }];
        if (Types.ObjectId.isValid(orderId)) or.push({ _id: orderId });

        const order = await Order.findOne({ $or: or });
        if (!order) throw new AppError(404, 'Order not found');

        const o: any = order;
        const itemsCount = (o.items || []).reduce((sum: number, it: any) => sum + (it.quantity || 0), 0);
        const customerName = (o.shippingAddress?.fullName || '').trim().split(/\s+/)[0] || '';

        return {
            orderId: o.orderId,
            status: o.status,
            paymentStatus: o.paymentStatus,
            paymentMethod: o.paymentMethod,
            createdAt: o.createdAt,
            customerName,
            itemsCount,
            trackingNumber: o.trackingNumber || '',
            carrier: o.carrier || '',
            courierStatus: o.courierStatus || '',   // raw courier state (e.g. hub transit) for the tracker
            timeline: publicTimeline(o.timeline, o.risk?.verdict === 'fake'),
        };
    },
};

export default OrderService;
