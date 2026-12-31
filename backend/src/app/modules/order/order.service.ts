import { Types } from 'mongoose';
import { ANY_STATUS, AT_COURIER_ENTRY, INCOMPLETE, shownStatus, Order, ORDER_STATUSES, ORDER_STATUS_LABEL } from './order.model';
import CourierService from '../courier/courier.service';
import { Product } from '../product/product.model';
import { User } from '../user/user.model';
import { Coupon } from '../coupon/coupon.model';
import { type CouponLineItem, checkCoupon, computeCouponDiscount, couponUsesBy, findUsableCoupon, getEligibleAmount, isFreeShippingOnly } from '../coupon/coupon.service';
import AppError from '../../utils/AppError';
import QueryBuilder from '../../utils/QueryBuilder';
import { notifyOrderToWhatsApp } from '../../utils/whatsappNotify';
import { emitFinanceUpdate } from '../../utils/socket';
import { areaOfAddress, computeShippingCost, otherDistrictIn } from '../shipping/shipping.service';
import { type Viewer, actorOf, scopeFor, present, publicTimeline, assertVisible, assertTransition, ensureJobs, rebuildJobs, assertJobsOpen, dhakaDayStart } from './order.desk';
import { phoneVariants } from '../../utils/phone';
import { normPhone, riskFilter } from '../fraud/fraud.service';
import { type Client, assessAndSave, guardCheckout } from '../fraud/fraud.risk';
import { type CatalogueQuote, addProductToParcel, addToParcel, isProductId, parcelOfLines, quoteCatalogueLines } from './order.quote';
import { DISTRICT_NAMES } from './order.places';
import { countSold, variantOf } from './order.goods';
import { CheckoutService } from '../checkout/checkout.service';
import { Vendor } from '../vendor/vendor.model';
import VendorService from '../vendor/vendor.service';
import { cleanAttribution } from '../tracking/tracking.attribution';
import { sendOrderPurchase } from '../tracking/tracking.events';
import { receivedOf, dueOf, goodsValue, toCollectOf } from '../report/sales';
import { ADVANCE_METHODS as ADVANCE_METHOD_LIST, hasOnlineTransaction } from '../accounts/accounts.rules';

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

/**
 * Who sold it, for every page with a vendor filter: 'website' = Karmo's own orders, 'any' = every
 * vendor's, an id = that vendor's; several joined by commas. null = no filter.
 */
export const vendorMatch = (list: unknown): Record<string, any> | null => {
    const picked = String(list || '').split(',').map((v) => v.trim()).filter(Boolean);
    if (!picked.length || picked.includes('all')) return null;
    const ids = picked.filter((v) => Types.ObjectId.isValid(v)).map((v) => new Types.ObjectId(v));
    const any = [
        ...(picked.includes('any') ? [{ vendor: { $ne: null } }] : ids.length ? [{ vendor: { $in: ids } }] : []),
        ...(picked.includes('website') ? [{ vendor: null }] : []),
    ];
    return any.length ? { $or: any } : { vendor: { $in: [] } };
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
        // A mattress or a foam sheet has no colour to choose; anything sent here is not ours.
        color: ['mattress', 'foam'].includes(divisionKey(quote.division || item.division)) ? '' : String(item.color || '').slice(0, 60),
        // The size that was priced, never the text in the request (order.quote.ts).
        size: quote.size || item.size || '',
        ...(quote.dims ? { dims: quote.dims } : {}),
        ...(item.option ? { option: String(item.option) } : {}),
    };
}

/**
 * The coupons on a new order (website or desk), each checked by the same rules as the cart
 * (coupon.service checkCoupon). Any coupon that cannot be used throws its reason. At most ONE
 * discount coupon per order; one free-delivery coupon may go with it. An order of this customer
 * still waiting at the payment page holds its coupon too (per-customer limit). The discount is
 * not yet capped at the subtotal.
 */
async function applyCoupons(rawCodes: unknown[], ctx: { subtotal: number; lines: CouponLineItem[]; userId?: unknown; phone?: string; exceptOrderId?: unknown }) {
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

/* ─── What an order holds: goods counted as sold, coupon uses, the customer's totals ───
 *
 *   status                 counted as sold       coupon uses     customer's totals
 *   pending … delivered    yes                   counted         counted
 *   cancelled              no (given back)       given back      taken off
 *   returned / refunded    no (came back)        kept (used)     taken off
 *
 * A returned order keeps its coupon use: the customer did use the coupon on a sale that was
 * delivered. Re-opening a cancelled or returned order (admin / manager) counts the goods, the
 * coupon uses and the totals again. Every change is written together with the status in one
 * atomic update (moveOrder), so a double click, two staff or a retry can never give back or
 * take anything twice.
 */
const CLOSED_STATUSES = ['cancelled', 'returned', 'refunded'];
const holdsAnything = (status: string) => !CLOSED_STATUSES.includes(status) && status !== INCOMPLETE;

/**
 * What the order holds now. Orders from before these flags are read the way the old code
 * left them: it counted the goods, coupon uses and the customer's totals when the order was
 * placed, took the goods off only on cancel, and never gave back a coupon use or the totals.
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
/** Pieces of a line still with the customer: a part return has put the rest back already. */
const heldQty = (item: any) => Math.max(0, (Number(item.quantity) || 0) - (Number(item.returnedQty) || 0));
const countGoods = async (order: any, sign: 1 | -1) => {
    for (const item of order.items || []) await countSold(item, sign * heldQty(item));
};

/**
 * What a refund gives back: all that came in. For an order whose goods came back (status
 * returned) it is the goods' money: a whole return does not give back the delivery charge,
 * whichever screen the refund is made on.
 */
const refundableOf = (order: any) => {
    const came = receivedOf(order);
    if (order.status !== 'returned') return came;
    return Math.min(came, Math.max(0, goodsValue(order, order.subtotal) - (Number(order.returnedAmount) || 0)));
};

/** What came back with a whole order: the pieces the customer still had, and what they were sold for. */
const goodsBack = (order: any) => {
    const pieces = (order.items || []).reduce((n: number, i: any) => n + heldQty(i), 0);
    const goods = (order.items || []).reduce((n: number, i: any) => n + (Number(i.price) || 0) * heldQty(i), 0);
    return { pieces, amount: goodsValue(order, goods) };
};

/** The parcel's weight for the courier: weighed lines plus each mattress at the courier's mattress weight. */
const parcelKg = (parcel?: { weightKg: number; mattresses: number }): number | undefined => {
    if (!parcel) return undefined;
    const kg = (parcel.weightKg || 0) + (parcel.mattresses || 0) * (Number(process.env.PATHAO_MATTRESS_WEIGHT_KG) || 10);
    return kg > 0 ? Math.round(kg * 100) / 100 : undefined;
};

/**
 * Move an order to another status, and with it what the order holds (see the table above):
 * in one atomic write, only if the status is still what was read. Coupon uses that must be
 * taken again are taken first (and put back if the move loses the race); the rest follows
 * after the move has won. `extra` is $set with the move (cancel reason…).
 * The in-memory order is brought up to date; the caller still saves its other changes.
 */
async function moveOrder(order: any, to: string, extra: Record<string, any> = {}): Promise<{ couponsNotCounted: string[] }> {
    const had = holdsOf(order);
    const from = order.status;
    const live = holdsAnything(to);
    // A part-delivered parcel: some of the goods stayed with the customer and that money came
    // in (report/sales.ts: its sale is advance + courier collected, nothing more is due). It
    // stays delivered — a return would take the sale away.
    if (order.courierOutcome === 'partial' && to === 'returned' && !CLOSED_STATUSES.includes(from)) {
        throw new AppError(400, 'Part of this order was delivered, so it stays delivered');
    }
    // Refunded after a part delivery: nobody knows here which goods came back, so they stay
    // counted as sold.
    const partial = order.courierOutcome === 'partial' && to === 'refunded';
    const wantStock = live || (partial && had.stock);
    const wantCustomer = live;
    const giveCoupons = to === 'cancelled';
    // Only a cancelled order gave its coupon uses back, so only re-opening one takes them
    // again. Ordinary steps (pending → confirmed → …) never retry a code that was not counted.
    const takeCoupons = live && from === 'cancelled';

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
        // Re-opened after a return: the whole order counts again, less what was given back for part of it.
        amount = had.customer && !CLOSED_STATUSES.includes(from) ? had.amount : Math.max(0, total - (Number(order.returnedAmount) || 0));
    }
    const set: Record<string, any> = {
        ...extra,
        status: to,
        // Delivered first, then the goods (or the money) went back: for the courier it stays a
        // delivery — it collected the cash and pays it out (payout.service deliveredFirst). The
        // same from Returns and from the status menu. Opened again: no longer so.
        ...(from === 'delivered' && ['returned', 'refunded'].includes(to) ? { returnedByCustomer: true } : live && order.returnedByCustomer ? { returnedByCustomer: false } : {}),
        stockReserved: wantStock,
        couponsCounted: coupons,
        customerCounted: wantCustomer,
        customerCountedAmount: amount,
        ...(takeCoupons ? { couponsNotCounted: notCounted } : {}),
    };

    const r = await Order.updateOne({ _id: order._id, status: order.status }, { $set: set });
    if (!r.modifiedCount) {
        await giveCouponUses(newlyCounted);
        throw new AppError(409, 'This order has just been changed. Please reload the page.');
    }

    // ── The move has won: give back what the order no longer holds ──
    if (wantStock !== had.stock) await countGoods(order, wantStock ? 1 : -1);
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
 * Only a way to pay that the website offers right now (Admin → Payment settings): one that is
 * switched off there cannot be used by sending the request by hand.
 */
async function assertOffered(paymentMethod: unknown) {
    const { PaymentService } = require('../payment/payment.service');
    const offered: { id: string }[] = (await PaymentService.getAvailableMethods()).methods;
    if (!offered.some((m) => m.id === paymentMethod)) {
        throw new AppError(400, paymentMethod === 'cod'
            ? 'Cash on delivery is not available right now. Please choose another way to pay.'
            : 'This way to pay is not available right now. Please choose another one.');
    }
}

/** Who may sell below a product's own price: the same people who may give a hand discount. */
const MAY_CUT_PRICE = ['superadmin', 'admin', 'manager', 'online_sales'];
/**
 * A price typed at the desk (new order, or an edit). Below the product's own price of today it
 * is for an admin or a manager only; everyone else uses a coupon. `was` is the price already on
 * the line when editing: a low price an admin agreed earlier may stay or go up. Not checked:
 * free-text lines (no price of their own), a vendor's order (the vendor's price list), and
 * mattress / foam lines (the desk form works their price out itself, not yet from the website's
 * list, so the two can differ).
 */
function assertNotBelowPrice(viewer: { role?: string }, name: string, typed: number, own: number, was?: number) {
    if (MAY_CUT_PRICE.includes(String(viewer.role))) return;
    if (!(own > 0) || typed >= own - 1) return;
    if (was !== undefined && typed >= was) return;
    throw new AppError(403, `${name} sells for ৳${own}. Only an admin or a manager can sell it for less (you entered ৳${typed}). Use a coupon code, or ask a manager.`);
}

/** A product's MRP: its regular (list) price, whatever offer of Karmo's own is running. */
const mrpOf = (product: any, variant?: any) => {
    const own = variant || product;
    return Math.round(Math.max(Number(own.originalPrice) || 0, Number(own.price) || 0));
};
/**
 * The MRP of order lines for a vendor's terms: read from the product itself (its size's own,
 * where it has sizes) wherever the line is a product of the catalogue, so a line can never bring
 * its own. A typed or made-to-size line has no product to ask: `fallback`, or what the line says.
 */
async function vendorMrps(lines: any[], fallback?: number[]): Promise<number[]> {
    const ids = lines.map((l) => l.product).filter((p) => p && isProductId(String(p)));
    const products: any[] = ids.length ? await Product.find({ _id: { $in: ids } }).lean() : [];
    return lines.map((l, i) => {
        const p = l.product ? products.find((x) => String(x._id) === String(l.product)) : null;
        if (p) return mrpOf(p, variantOf(p, l.color, l.size));
        return fallback?.[i] ?? Math.max(Number(l.originalPrice) || 0, Number(l.price) || 0);
    });
}
/** Who may put another price on a vendor's line than the vendor's terms of the day, or say who collected the money. */
const MAY_SET_VENDOR_TERMS = ['superadmin', 'admin'];
/**
 * One line of a vendor's order against the vendor's terms (vendor.service termsFor: the
 * product's price row, else the campaign of the day). The line must carry the vendor's price;
 * only an admin can enter another one (it stays flagged on the vendor's figures). `was` is the
 * price already on the line when editing: a line nobody touched is left alone. Sets the MRP on
 * the line. true = the vendor has a price for it; false = no terms that day, so the caller
 * applies the product's own lowest price as on one of Karmo's own orders.
 */
function vendorPriced(viewer: { role?: string }, line: any, t: any, was?: number): boolean {
    if (!t || t.price === null) return false;
    if (line.price !== t.price && !(was !== undefined && line.price === was) && !MAY_SET_VENDOR_TERMS.includes(String(viewer.role))) {
        const why = t.campaign ? `${t.campaign.name}: ${t.discountPct}% off the MRP ৳${t.mrp}` : 'its price list';
        throw new AppError(403, `${line.name} sells for ৳${t.price} through this vendor (${why}). Only an admin can change a vendor's price (you entered ৳${line.price}).`);
    }
    if (line.price === t.price || was === undefined || line.price !== was) line.originalPrice = t.mrp > line.price ? t.mrp : 0;
    return true;
}

/**
 * What a website order costs, worked out from our own lists: each line's price today (offer
 * price only inside its dates, a colour / size by its own price, a mattress or foam sheet by
 * the website's price list), the coupons by the cart's rules, and the delivery charge. Nothing
 * of the request's money is believed; a `price` on a line is only compared, and a difference
 * stops the order. Used when the order is made AND again before an order left at the payment
 * page is placed or paid (stillPriced), so both always follow the same rules.
 */
async function priceWebsiteOrder({ items, couponCodes, shippingAddress, userId, phone, exceptOrderId }: {
    items: any[]; couponCodes: unknown[]; shippingAddress: any; userId?: unknown; phone?: string; exceptOrderId?: unknown;
}) {
    let subtotal = 0;
    const orderItems: any[] = [];
    const stagedItems: any[] = [];

    // Every catalogue line is priced in one round trip to the website.
    const catalogueItems = items.filter((item: any) => !isProductId(item.product));
    const asked = catalogueItems.map((item: any) => ({
        slug: String(item.product),
        division: item.division,
        dims: item.dims,
        size: item.size,
        option: item.option,
    }));
    let quotes = await quoteCatalogueLines(asked);
    // A price changed in the last half minute: ask the website once more before refusing.
    if (catalogueItems.some((item: any, i: number) => item.price != null && !(Math.abs(Number(item.price) - Math.round(quotes[i]?.unit || 0)) <= 1))) {
        quotes = await quoteCatalogueLines(asked, true);
    }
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
        // A colour or size has its own price. (`price` is already the sale price.)
        const variant = variantOf(product, item.color, item.size);
        if (product.variants?.length && !variant) throw new AppError(400, `Please choose the colour and size of ${product.name} again.`);

        const unitPrice = effectivePrice(product, variant);
        if (!(unitPrice > 0)) throw new AppError(400, `${product.name} has no price yet. Please call us to order it.`);
        if (item.price != null && !(Math.abs(Number(item.price) - unitPrice) <= 1)) {
            throw new AppError(400, `The price of ${product.name} has changed. Please open the product again and add it to your cart afresh.`);
        }
        const itemTotal = unitPrice * item.quantity;
        subtotal += itemTotal;
        addProductToParcel(parcel, product, item.quantity);
        // The list (MRP) price, kept when the line sells below it: Accounts' "MRP discount" reads it.
        const listPrice = Math.round(Number((variant || product).originalPrice) || 0);

        orderItems.push({
            product: product._id,
            ...(variant ? { variant: variant._id } : {}),
            name: product.name,
            thumbnail: product.thumbnail,
            price: unitPrice,
            originalPrice: listPrice > unitPrice ? listPrice : 0,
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
        couponCodes,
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
            exceptOrderId,
        },
    );
    let discount = couponDiscount;
    const appliedCodes: string[] = appliedCoupons.map((c: any) => c.code);

    // Authoritative server-side shipping charge (never trust a client-sent value).
    // Free shipping resolves via: all-items-free-delivery → coupon → subtotal
    // threshold → quantity → the weight table.
    const { shippingCost, freeReason } = await computeShippingCost({
        city: shippingAddress?.city || '',
        place: `${shippingAddress?.area || ''} ${shippingAddress?.address || ''}`,
        area: areaOfAddress(shippingAddress),
        parcel,
        subtotal,
        items: stagedItems.map((s: any) => ({ freeShipping: Boolean(s.product?.shippingConfig?.freeShipping) })),
        totalQuantity: orderItems.reduce((n: number, oi: any) => n + (oi.quantity || 0), 0),
        couponFreeShipping,
    });
    // Guard: a fixed/large coupon can't discount more than the order subtotal
    discount = Math.min(discount, subtotal);
    const total = subtotal - discount + shippingCost;
    return { orderItems, parcel, subtotal, discount, shippingCost, freeReason, total, appliedCoupons, appliedCodes };
}

/**
 * An order left at the payment page keeps the price of the moment it was made. Before it is
 * placed without money (cash instead, or staff on the phone) or sent to a gateway again, it
 * is priced afresh: an offer that ended, a changed price, or a coupon that was used up or has
 * expired meanwhile stops it with the reason, and the customer orders again from the cart.
 */
export async function stillPriced(order: any): Promise<void> {
    const items = (order.items || []).map((l: any) => (l.product
        ? { product: String(l.product), quantity: l.quantity, color: l.color, size: l.size, division: l.division }
        : { product: l.slug, name: l.name, quantity: l.quantity, division: l.division, dims: l.dims, size: l.size, option: l.option, color: l.color, image: l.thumbnail }));
    let now: { total: number };
    try {
        now = await priceWebsiteOrder({
            items, couponCodes: order.couponCodes || [], shippingAddress: order.shippingAddress,
            userId: order.user, phone: order.shippingAddress?.phone, exceptOrderId: order._id,
        });
    } catch (e: any) {
        // Our own trouble (the price list could not be reached) is said as it is, never as "order again".
        if (!(e instanceof AppError) || e.statusCode >= 500) throw e;
        const why = String(e.message || '').replace(/\s*Please remove it and try again\.?$/, '').replace(/\.$/, '');
        throw new AppError(409, `This order cannot be placed as it was: ${why}. Please go back to your cart and order again.`);
    }
    if (Math.abs(now.total - (Number(order.total) || 0)) > 1) {
        throw new AppError(409, `The price of this order has changed since it was made (it was ৳${order.total}, it is ৳${now.total} now). Please go back to your cart and order again.`);
    }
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
    // Placed without money (cash instead, send money, staff on the phone): at today's price only.
    // (When the money has come, the order is placed as it was paid for: see below.)
    if (o.method && before.paymentStatus !== 'paid' && before.source !== 'manual') await stillPriced(before);

    // Claim the order first: only the call that moves it out of INCOMPLETE goes on, so the call
    // that places the order is the one that counts its coupon uses (a losing call has taken
    // nothing and gives nothing back). The customer has already paid (or been promised) the
    // discounted price, so a coupon used up meanwhile, or over this customer's own limit, does
    // NOT stop the order and does NOT change its price: that code is not counted and is kept in
    // couponsNotCounted, and staff are told.
    // The money may arrive in this very moment: a paid order is never turned into cash on delivery.
    const r = await Order.collection.updateOne({ _id, status: INCOMPLETE, ...(o.method ? { paymentStatus: { $ne: 'paid' } } : {}) }, {
        $set: {
            status: 'pending', createdAt: now, updatedAt: now,
            stockReserved: true, couponsCounted: [], couponsNotCounted: [],
            customerCounted: true, customerCountedAmount: Number(before.total) || 0,
            ...(o.method ? { paymentMethod: o.method, paymentStatus: 'pending' } : {}),
            ...(o.details?.transactionId ? { paymentDetails: o.details, transactionId: String(o.details.transactionId) } : {}),
        },
        $push: { timeline: { status: 'pending', note: o.note || 'Order placed successfully', ...(by ? { by } : {}), createdAt: now } },
    } as any);
    if (!r.modifiedCount) {
        if (o.method && await Order.exists({ _id, status: INCOMPLETE, paymentStatus: 'paid' })) {
            return placeOrder(_id, { note: 'Order placed after the payment', by: o.by });
        }
        return { order: await Order.findById(_id), placed: false };
    }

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

    await countGoods(order, 1);
    if (notCounted.length) {
        const { NotificationService } = require('../notification/notification.service');
        const what = `coupon ${notCounted.join(', ')} was already used up (or by this customer up to its limit); the discount stays on this order.`;
        NotificationService.notifyAdmins({
            type: 'payment_alert', title: 'Coupon used up', message: `Order ${order.orderId}: ${what}`,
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

/**
 * What a product costs RIGHT NOW. A colour / size has its own prices. `price` is the offer price,
 * and outside the offer's dates the regular (original) price applies. The website shows the same (client utils/offerPrice.ts).
 */
function effectivePrice(product: any, variant?: any): number {
    const own = variant || product;
    const at = (v: unknown) => (v ? new Date(v as any).getTime() : NaN);
    const [now, start, end] = [Date.now(), at(product.offerStartDate), at(product.offerEndDate)];
    const offerActive = (isNaN(start) || now >= start) && (isNaN(end) || now <= end);
    return Number(offerActive || !(own.originalPrice > 0) ? own.price : own.originalPrice) || 0;
}

/** An older order whose "paid" was written by the delivery step itself: no payment of its own, and both at one moment. */
function paidAtTheDoor(order: any): boolean {
    if (order.paymentMethod !== 'cod' || order.timeline.some((t: any) => ['payment_received', 'payment_paid'].includes(t.status))) return false;
    const paidAt = +new Date(order.paidAt || 0);
    return order.timeline.some((t: any) => t.status === 'delivered' && Math.abs(+new Date(t.createdAt) - paidAt) < 60e3);
}

/** Someone else saved the order in between (a save guarded by $where, or by the list it changed). */
const changedMeanwhile = (e: any) => ['DocumentNotFoundError', 'VersionError'].includes(e?.name);

/**
 * The discount after the goods were changed: each coupon by its own rule on the new goods (nothing
 * when they fall under its minimum), plus what staff took off by hand. A coupon that is gone or was
 * changed since cannot be worked out again: its discount follows the goods in proportion.
 */
async function discountAfterEdit(order: any, before: any[], after: any[]): Promise<{ discount: number; dropped: string[] }> {
    const was = Number(order.discount) || 0;
    const sum = (list: any[]) => list.reduce((n, i) => n + (Number(i.total) || 0), 0);
    const now = sum(after);
    if (!was) return { discount: 0, dropped: [] };
    const codes: string[] = order.couponCodes?.length ? order.couponCodes : order.couponCode ? [order.couponCode] : [];
    if (!codes.length) return { discount: Math.min(was, now), dropped: [] };
    const coupons: any[] = (await Coupon.find({ code: { $in: codes } }).lean()).filter((c: any) => !isFreeShippingOnly(c));
    const ids = [...before, ...after].filter((i) => i.product).map((i) => i.product);
    const products = new Map((ids.length ? await Product.find({ _id: { $in: ids } }).select('category slug').lean() : []).map((p: any): [string, any] => [String(p._id), p]));
    const offOf = (c: any, list: any[]) => (sum(list) < (c.minOrderAmount || 0) ? 0 : computeCouponDiscount(c, getEligibleAmount(c, list.map((i) => {
        const p: any = i.product ? products.get(String(i.product)) : null;
        return { productId: i.product ? String(i.product) : null, slug: p ? p.slug || '' : i.slug || '', categoryId: p?.category ? String(p.category) : null, division: i.division || '', lineTotal: i.total };
    }))));
    const then = coupons.reduce((n, c) => n + offOf(c, before), 0);
    if (!then || then > was) return { discount: Math.min(Math.round(sum(before) > 0 ? (was * now) / sum(before) : 0), now), dropped: [] };
    const off = coupons.reduce((n, c) => n + offOf(c, after), 0);
    return { discount: Math.min(off + (was - then), now), dropped: coupons.filter((c) => !offOf(c, after)).map((c) => c.code) };
}

const OrderService = {
    async getAllOrders(query: Record<string, unknown>, viewer: Viewer, most?: number) {
        // The order desk's own filters are pulled out here; everything else (status,
        // paymentStatus, paymentMethod, items.product…) goes to QueryBuilder.filter() as is.
        const { search, searchTerm, dateFrom, dateTo, minTotal, maxTotal, courier, division, places, thana, zonePlaces, risk, view, vendor, ids, plan, extra, ...rest } = query;
        const where: Record<string, any> = {};
        const and: Record<string, any>[] = [];
        const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        // One box for order no, customer name, phone and courier consignment.
        const term = String(searchTerm || search || '').trim();
        if (term) {
            const rx = new RegExp(escapeRx(term), 'i');
            const phones = /^[+\d\s-]{10,}$/.test(term) ? phoneVariants(term) : [];
            and.push({ $or: [
                ...(phones.length ? [{ 'shippingAddress.phone': { $in: phones } }] : []),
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
        // ?ids=a,b,c — the orders ticked in the list.
        if (ids) and.push({ _id: { $in: String(ids).split(',').filter((x) => /^[a-f\d]{24}$/i.test(x)) } });
        // Several statuses at once (the tick boxes, 31 Dec 2026): ?status=pending,confirmed.
        // "payment_done" (owner's flow): delivered, and the money is all in — the customer paid
        // (Karmo's order) or the vendor paid (a vendor's order). Not a status of its own.
        if (typeof rest.status === 'string' && (rest.status.includes(',') || rest.status === 'payment_done')) {
            const list = rest.status.split(',').map((x) => x.trim()).filter(Boolean);
            const plain = list.filter((x) => x !== 'payment_done').flatMap((x) => (x === 'courier_entry' ? AT_COURIER_ENTRY : [x]));
            const any: any[] = plain.length ? [{ status: { $in: plain } }] : [];
            if (list.includes('payment_done')) any.push({ status: 'delivered', $or: [{ vendor: null, paymentStatus: 'paid' }, { vendor: { $ne: null }, vendorPaidAt: { $ne: null } }] });
            and.push(any.length === 1 ? any[0] : { $or: any });
            delete rest.status;
        }
        if (rest.status === 'courier_entry') { and.push({ status: { $in: AT_COURIER_ENTRY } }); delete rest.status; }
        // Several payment ways at once: ?paymentMethod=bkash,sslcommerz.
        if (typeof rest.paymentMethod === 'string' && rest.paymentMethod.includes(',')) {
            and.push({ paymentMethod: { $in: rest.paymentMethod.split(',').map((x) => x.trim()).filter(Boolean) } });
            delete rest.paymentMethod;
        }
        // How the money comes (owner's sheet): full | advance | cod | vendor, several with commas.
        const plans = String(plan || '').split(',').map((x) => x.trim()).filter(Boolean);
        if (plans.length) {
            const hasAdvance = { advancePaid: { $gt: 0 } };
            const noAdvance = { $or: [{ advancePaid: { $exists: false } }, { advancePaid: { $lte: 0 } }] };
            const own = { vendor: null };
            const one: Record<string, any> = {
                full: { $and: [own, noAdvance, { paymentMethod: { $ne: 'cod' } }] },
                advance: { $and: [own, hasAdvance] },
                cod: { $and: [own, noAdvance, { paymentMethod: 'cod' }] },
                vendor: { vendor: { $ne: null } },
            };
            const picked = plans.map((p) => one[p]).filter(Boolean);
            if (picked.length) and.push({ $or: picked });
        }
        // The sheet's last two steps, which are not statuses: delivered and paid; the vendor has paid.
        const extras = String(extra || '').split(',').map((x) => x.trim()).filter(Boolean);
        if (extras.includes('delivered_paid')) and.push({ status: 'delivered', paymentStatus: 'paid' });
        if (extras.includes('vendor_paid')) and.push({ vendor: { $ne: null }, vendorPaidAt: { $ne: null } });
        if (extras.includes('vendor_unpaid')) and.push({ vendor: { $ne: null }, vendorPaidAt: null });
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

        // ?vendor=website | any | <id>, several with commas (vendorMatch).
        const soldBy = vendorMatch(vendor);
        if (soldBy) { and.push(soldBy); where.$and = and; }

        if (courier === 'booked') where.consignmentId = { $nin: ['', null] };
        else if (courier === 'unbooked') where.consignmentId = { $in: ['', null] };

        // Older pillow lines were filed as plain "pillow".
        if (division) {
            const d = divisionKey(division);
            where['items.division'] = { $in: d === 'fiber_pillow' ? ['fiber_pillow', 'pillow'] : [d] };
        }

        const orderQuery = new QueryBuilder(
            Order.find(where).populate('user', 'firstName lastName email phone').populate('items.product', 'name thumbnail'),
            rest,
            most,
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
        const { items, paymentMethod, paymentDetails, couponCode, couponCodes, note, checkoutKey } = payload;

        // Paid through a gateway: nothing is ordered until the money comes. (Cash, and "send
        // money" with its transaction number, are orders at once.)
        const online = paymentMethod !== 'cod' && !String(paymentDetails?.transactionId || '').trim();

        // The same checkout sent twice (double click, a resend after a lost reply) is one order.
        if (checkoutKey) {
            const placed = await Order.findOne({ checkoutKey });
            if (placed) {
                if (String(placed.user) !== String(userId)) throw new AppError(409, 'Please reload the page and place the order again.');
                if (placed.status !== INCOMPLETE) return placed;
                await assertOffered(paymentMethod);
                // Back from the payment page, now with cash or another way to pay. While the saved
                // order is still at today's price, it goes on. When it is not (an offer ended, a
                // coupon was used up, the delivery charge changed), it is let go of and this request
                // makes a new order below, priced now: the customer is never stuck on the old one.
                const stale = placed.paymentStatus !== 'paid' && await stillPriced(placed).then(() => false, (e: any) => {
                    if (e instanceof AppError && e.statusCode === 409) return true;
                    throw e;
                });
                if (!stale) {
                    if (!online) return (await placeOrder(placed._id, { method: paymentMethod, details: paymentDetails, note: 'Order placed successfully' })).order;
                    if (placed.paymentMethod !== paymentMethod) await Order.updateOne({ _id: placed._id }, { $set: { paymentMethod } });
                    return Order.findOne({ _id: placed._id, status: ANY_STATUS }) as any;
                }
                await Order.updateOne({ _id: placed._id, status: INCOMPLETE, paymentStatus: { $ne: 'paid' } }, {
                    $unset: { checkoutKey: 1 },
                    $push: { timeline: { status: INCOMPLETE, note: 'Its price is no longer right: the customer ordered again at today\'s price', createdAt: new Date() } },
                } as any);
            }
        }

        const phone = normPhone(payload.shippingAddress?.phone);
        if (!/^01\d{9}$/.test(phone)) throw new AppError(400, 'Enter an 11-digit mobile number starting with 01');
        const shippingAddress = { ...payload.shippingAddress, phone };
        await guardCheckout(phone, client);

        await assertOffered(paymentMethod);

        // Guard: an order must contain at least one item (defense-in-depth —
        // the guest-checkout route also validates, but any caller is protected here).
        if (!Array.isArray(items) || items.length === 0) {
            throw new AppError(400, 'Your order must contain at least one item');
        }

        // The price of everything: worked out here from our own lists, never taken from the request.
        const { orderItems, parcel, subtotal, discount, shippingCost, freeReason, total, appliedCoupons, appliedCodes } = await priceWebsiteOrder({
            items, couponCodes: Array.isArray(couponCodes) && couponCodes.length ? couponCodes : (couponCode ? [couponCode] : []), shippingAddress, userId, phone,
        });

        // Things staff should raise on the confirmation call. The order is never stopped for them.
        const staffNotes: string[] = [];
        const shownDelivery = Number(payload.shippingCost);
        if (payload.shippingCost != null && Number.isFinite(shownDelivery) && shippingCost > shownDelivery + 1) {
            staffNotes.push(`The checkout page showed a delivery charge of ৳${Math.round(shownDelivery)}; this order charges ৳${shippingCost}. Tell the customer on the confirmation call.`);
        }
        const elsewhere = otherDistrictIn(shippingAddress);
        if (elsewhere) staffNotes.push(`The district is Dhaka but the address names ${elsewhere}. Ask where it goes on the confirmation call: outside Dhaka the delivery charge is different.`);

        const counted: any[] = [];
        const putBack = () => Promise.all(counted.map((c) => Coupon.updateOne({ _id: c._id }, { $inc: { usedCount: -1 } })));
        // The last coupon use may have gone to this same checkout, sent twice
        // at once: then the customer gets that order, not an error.
        const sameCheckout = async () => {
            if (!checkoutKey) return null;
            await new Promise((done) => setTimeout(done, 800));
            return Order.findOne({ checkoutKey, user: userId });
        };
        // Count every coupon now, and only while it has a use left, so a one-use coupon
        // cannot serve five orders placed at the same moment.
        // An incomplete order takes none: that happens when it is placed.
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
            timeline: [
                online ? { status: INCOMPLETE, note: 'Went to the payment page' } : { status: 'pending', note: 'Order placed successfully' },
                ...staffNotes.map((text) => ({ status: 'admin_note', note: text })),
            ],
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
        await countGoods(order, 1);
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
        // If the order is refused (price changed, not available…), the account just made for it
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
        const { items, shippingAddress, paymentMethod, paymentDetails, note, adminNote, checkoutKey } = payload;
        // The same form sent twice (double click, a resend after a lost reply) is one order.
        if (checkoutKey) {
            const made = await Order.findOne({ checkoutKey, source: 'manual' });
            if (made) return present(made, viewer);
        }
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
            }).catch(async (e: any) => {
                // Pressed twice: the other request has just made this account.
                const made = e?.code === 11000 ? await User.findOne({ phone, role: 'user' }) : null;
                if (made) return made;
                throw e;
            });
        } else if (customer.status === 'blocked') {
            throw new AppError(400, 'This customer is blocked — unblock them in Users first');
        }

        // ── The lines ──
        let subtotal = 0;
        const orderItems: any[] = [];
        const ownOrder = !payload.vendor || payload.vendor === 'website';
        // For a vendor's order: each line's MRP and the product's own price of today.
        const mrps: number[] = [];
        const owns: number[] = [];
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
                const variant = variantOf(product, item.color, item.size);
                if (product.variants?.length && !variant) throw new AppError(400, `Choose the colour and size of ${product.name}`);
                if (ownOrder) assertNotBelowPrice(viewer, product.name, price, effectivePrice(product, variant));
                line = { ...line, product: product._id, ...(variant ? { variant: variant._id } : {}), name: line.name || product.name, thumbnail: line.thumbnail || product.thumbnail, cost: product.costPrice || 0 };
                mrps.push(mrpOf(product, variant));
                owns.push(effectivePrice(product, variant));
            } else {
                mrps.push(Math.max(original, price));
                owns.push(0);
            }
            subtotal += line.total;
            orderItems.push(line);
        }
        // A vendor's order sells at the vendor's price of today (its price row, else its campaign);
        // the desk cannot enter another one. With no terms today, the product's own lowest price holds.
        if (!ownOrder) {
            const terms = await VendorService.termsForLines(payload.vendor, orderItems.map((l, i) => ({ ...l, mrp: mrps[i] })));
            orderItems.forEach((l, i) => {
                if (!vendorPriced(viewer, l, terms[i]) && owns[i] > 0) assertNotBelowPrice(viewer, l.name, l.price, owns[i]);
            });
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
                place: `${shippingAddress.city || ''} ${shippingAddress.area || ''} ${shippingAddress.address || ''}`,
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
        // A vendor's order follows the vendor's campaign: no coupon and no extra discount on top, unless an admin gives it.
        if (!ownOrder && !isTop && (deskCodes.length || Math.round(Number(payload.discount) || 0) > 0)) {
            throw new AppError(403, 'A vendor\'s order follows the vendor\'s campaign. Only an admin can add a coupon or a discount to it.');
        }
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
        // A discount typed by hand, on top of any coupon: whoever may cut a price.
        const extraOff = Math.round(Number(payload.discount) || 0);
        if (extraOff > 0 && !MAY_CUT_PRICE.includes(viewer.role)) {
            throw new AppError(403, 'You cannot give an extra discount. Use a coupon code instead.');
        }
        const discount = Math.min(couponOff + Math.max(0, extraOff), subtotal);
        const total = subtotal - discount + shippingCost;

        // ── Sold through a marketplace? ──
        const sold = await vendorOf(payload.vendor, payload.vendorOrderId);

        // ── Paid in full, part paid, or cash on delivery ──
        const advance = Math.round(Number(payload.advancePaid) || 0);
        const mayRecordMoney = isTop || ['manager', 'online_sales'].includes(viewer.role);
        if ((payload.paymentStatus === 'paid' || advance > 0) && !mayRecordMoney) {
            throw new AppError(403, 'You cannot record money already paid');
        }
        if (advance >= total && advance > 0) throw new AppError(400, 'The advance covers the whole order — choose Full payment instead');

        // The customer's own coupon limit, checked before anything is numbered or taken, so a
        // refused desk order never leaves a gap in the order or challan numbers.
        const clash = await perCustomerClash(deskCoupons, undefined, { userId: customer._id, phone });
        if (clash) throw new AppError(409, `Coupon ${clash} was already used by this customer. Remove it and try again.`);

        // ── The order ──
        // Owner, 31 Dec 2026: a Karmo order starts at Pending (a call confirms it); a vendor's order
        // is confirmed already (the vendor took it from the customer), so it starts at Confirmed.
        const held = payload.status === 'hold';
        const confirmed = payload.status === 'confirmed' || (!!sold.vendor && !held);
        const paid = mayRecordMoney && payload.paymentStatus === 'paid';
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
            shippingMode: payload.shipping?.mode || 'auto',
            discount,
            total,
            couponCode: deskCoupons[0]?.code || '',
            couponCodes: deskCoupons.map((c) => c.code),
            // What it holds (see moveOrder): coupon uses and the customer's totals are taken just
            // below, the coupon uses just before saving.
            stockReserved: true,
            couponsCounted: deskCoupons.map((c) => c.code),
            customerCounted: true,
            customerCountedAmount: total,
            paymentMethod: paymentMethod || 'cod',
            paymentStatus: paid ? 'paid' : 'pending',
            ...(paid ? { paidAt: now, paidOnDelivery: false } : {}),
            paymentDetails: paymentDetails || {},
            transactionId: paymentDetails?.transactionId || '',
            note: note || '',
            adminNote: adminNote || '',
            source: 'manual',
            ...(checkoutKey ? { checkoutKey } : {}),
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
        // Each coupon use is counted only while the coupon has one left, and given back if
        // anything fails before the order is saved.
        const deskCounted: string[] = [];
        const undo = async () => {
            await giveCouponUses(deskCounted);
        };
        for (const c of deskCoupons) {
            if (!(await takeCouponUse(c.code))) {
                await undo();
                throw new AppError(400, `Coupon ${c.code} has just been used up. Please remove it and try again.`);
            }
            deskCounted.push(c.code);
        }
        const twin: any = await order.save().then(() => null, async (e: any) => {
            await undo();
            // Sent twice at the same moment: the other one was saved.
            const made = checkoutKey && e?.code === 11000 ? await Order.findOne({ checkoutKey, source: 'manual' }) : null;
            if (!made) throw e;
            return made;
        });
        if (twin) return present(twin, viewer);

        await countGoods(order, 1);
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
        const top = MAY_SET_VENDOR_TERMS.includes(String(viewer.role));
        // Another vendor has other prices: the desk can move an order only when its lines already
        // carry them (each product's MRP is read from the product, not from the line) and it has no
        // discount or coupon of Karmo's own.
        if (vendorChanged && sold.vendor) {
            const plain = order.items.map((i: any) => i.toObject());
            const mrps = await vendorMrps(plain);
            const terms: any[] = await VendorService.termsForLines(sold.vendor, plain.map((l: any, n: number) => ({ ...l, mrp: mrps[n] })), new Date(order.createdAt));
            if (!top) {
                const n = order.items.findIndex((i: any, k: number) => terms[k] && terms[k].price !== null && terms[k].price !== i.price);
                if (n >= 0) throw new AppError(403, `${order.items[n].name} is on this order at ৳${order.items[n].price}; through ${sold.vendorName} it sells for ৳${terms[n].price}. Only an admin can move this order to ${sold.vendorName}; or make a new order.`);
                if ((Number(order.discount) || 0) > 0 || order.couponCode || order.couponCodes?.length) {
                    throw new AppError(403, `This order has a discount or a coupon. A vendor's order follows the vendor's campaign: only an admin can move it to ${sold.vendorName}.`);
                }
            }
            // The MRP the vendor's figures are worked out from.
            order.items.forEach((i: any, k: number) => {
                if (terms[k] && terms[k].price !== null && i.product) i.originalPrice = terms[k].mrp > i.price ? terms[k].mrp : 0;
            });
        }
        if (body && 'vendorCollects' in body) {
            const was = typeof order.vendorCollects === 'boolean' ? order.vendorCollects : undefined;
            const next = typeof body.vendorCollects === 'boolean' && sold.vendor ? body.vendorCollects : undefined;
            if (was !== next && !top) throw new AppError(403, 'Only an admin can say who collected the money of a vendor order');
            // Money that demonstrably reached Karmo cannot also be the vendor's to hand over.
            if (was !== next && next === true && ((Number(order.courierCollected) || 0) > 0 || (Number(order.advancePaid) || 0) > 0 || hasOnlineTransaction(order))) {
                throw new AppError(400, 'Karmo itself received money for this order (courier cash, an advance or an online payment), so it cannot be marked as collected by the vendor');
            }
        }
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

    /**
     * Correct an order before it goes out: the address, the goods and their prices, the delivery
     * charge, the payment reference. Only while it is Pending or Confirmed and not booked with a
     * courier. The total, the challans, the vendor's figures and the customer's totals
     * follow. A paid order keeps its total: money already in is never made to disagree.
     */
    async editOrder(id: string, body: any, viewer: Viewer) {
        await assertVisible(id, viewer);
        const order: any = await Order.findById(id).select('+vendorSnapshot');
        if (!order) throw new AppError(404, 'Order not found');
        if (!['pending', 'confirmed'].includes(order.status)) {
            throw new AppError(400, `An order that is ${(ORDER_STATUS_LABEL[order.status] || order.status).toLowerCase()} can no longer be edited`);
        }
        if (order.consignmentId || order.trackingNumber || order.courierBookingAt) {
            throw new AppError(400, 'This order is already booked with the courier. Change it in the courier panel.');
        }
        const readAt = order.updatedAt;
        const changed: string[] = [];
        const paid = order.paymentStatus === 'paid';

        // ── Who and where ──
        let moved = false;
        if (body.shippingAddress) {
            const phone = normPhone(body.shippingAddress.phone);
            if (!/^01\d{9}$/.test(phone)) throw new AppError(400, 'Enter an 11-digit mobile number starting with 01');
            const was = order.shippingAddress || {};
            const next: any = { fullName: was.fullName, email: '', area: '', city: '', postalCode: '', ...body.shippingAddress, phone };
            const differs = (k: string) => String(was[k] || '').trim() !== String(next[k] || '').trim();
            moved = differs('city') || (!next.city && (differs('area') || differs('address')));
            if (['fullName', 'phone', 'email'].some(differs)) changed.push('customer');
            if (['address', 'area', 'city', 'postalCode'].some(differs)) changed.push('address');
            order.shippingAddress = next;
        }

        // ── The goods ──
        const oldItems: any[] = order.items.map((i: any) => i.toObject());
        let goodsChanged = false;
        if (body.items) {
            const lines: any[] = [];
            const lineMrps: number[] = [];
            const lineTyped: boolean[] = [];
            const lineKept: boolean[] = [];      // the saved line, with the same colour and size
            const seen = new Set<string>();
            for (const sent of body.items) {
                const saved = sent.line ? oldItems.find((i) => String(i._id) === String(sent.line)) : undefined;
                if (sent.line && (!saved || seen.has(String(sent.line)))) throw new AppError(409, 'This order has just been changed. Please reload the page.');
                if (saved) seen.add(String(sent.line));
                let line: any = saved ? { ...saved } : null;
                const otherOption = saved?.product && ((sent.color ?? '') !== (saved.color || '') || (sent.size ?? '') !== (saved.size || ''));
                if (!saved || otherOption) {
                    const pid = saved ? String(saved.product) : sent.product;
                    if (!isProductId(pid)) throw new AppError(400, 'Choose a product from the list');
                    const product: any = await Product.findOne({ _id: pid, isDeleted: false });
                    if (!product) throw new AppError(404, 'That product is no longer in the catalogue');
                    const variant = variantOf(product, sent.color, sent.size);
                    if (product.variants?.length && !variant) throw new AppError(400, `Choose the colour and size of ${product.name}`);
                    line = {
                        ...(saved ? { _id: saved._id } : {}),
                        product: product._id, variant: variant?._id, name: product.name, thumbnail: variant?.images?.[0] || product.thumbnail,
                        division: saved?.division || '', slug: '', cost: product.costPrice || 0, color: sent.color || '', size: sent.size || '',
                        price: effectivePrice(product, variant), originalPrice: 0,
                    };
                    const list = Number((variant || product).originalPrice) || 0;
                    if (list > line.price) line.originalPrice = list;
                }
                // The line's MRP before any typed price: a product's list price, or what was saved.
                lineMrps.push(Math.max(Number(line.originalPrice) || 0, Number(line.price) || 0, line.product ? 0 : Math.round(Number(sent.originalPrice) || 0)));
                lineTyped.push(sent.unitPrice !== undefined);
                lineKept.push(Boolean(saved) && !otherOption);
                if (sent.unitPrice !== undefined) {
                    const typed = Math.round(sent.unitPrice);
                    if (!order.vendor && line.product && typed < line.price && !MAY_CUT_PRICE.includes(viewer.role)) {
                        const kept = Boolean(saved) && !otherOption;
                        const own: any = kept ? await Product.findOne({ _id: line.product, isDeleted: false }) : null;
                        assertNotBelowPrice(viewer, line.name, typed, kept ? (own ? effectivePrice(own, variantOf(own, line.color, line.size)) : 0) : line.price, kept ? saved.price : undefined);
                    }
                    line.price = typed;
                    const list = Math.round(sent.originalPrice ?? line.originalPrice ?? 0);
                    line.originalPrice = list > line.price ? list : 0;
                }
                line.quantity = sent.quantity;
                line.total = line.price * line.quantity;
                lines.push(line);
            }
            // A vendor's order keeps the vendor's prices of the day it was sold (the same day its
            // saved figures use); the desk cannot enter another one.
            if (order.vendor) {
                const mrpsNow = await vendorMrps(lines, lineMrps);
                const terms = await VendorService.termsForLines(order.vendor, lines.map((l, i) => ({ ...l, mrp: mrpsNow[i] })), new Date(order.createdAt));
                for (let i = 0; i < lines.length; i += 1) {
                    const l = lines[i];
                    const old = oldItems.find((o) => l._id && String(o._id) === String(l._id));
                    // Only a line whose colour and size did not change may keep the price it had.
                    const saved = lineKept[i] ? old : undefined;
                    // A product just added, or one whose colour / size changed (with no price typed, or
                    // the old size's price carried over by the form), takes the vendor's price.
                    const t: any = terms[i];
                    const carried = !lineKept[i] && !!old && old.price === l.price;
                    if (t && t.price !== null && (!lineTyped[i] || carried) && !(saved && saved.price === l.price)) l.price = t.price;
                    if (vendorPriced(viewer, l, terms[i], saved?.price)) { l.total = l.price * l.quantity; continue; }
                    if (!l.product || MAY_CUT_PRICE.includes(viewer.role) || (saved && l.price >= saved.price)) continue;
                    const own: any = await Product.findOne({ _id: l.product, isDeleted: false });
                    if (own) assertNotBelowPrice(viewer, l.name, l.price, effectivePrice(own, variantOf(own, l.color, l.size)), saved?.price);
                }
            }
            const brief = (i: any) => [i._id, i.product, i.variant, i.quantity, i.price, i.originalPrice || 0, i.color, i.size].map((x) => String(x ?? '')).join('|');
            goodsChanged = lines.map(brief).join('\n') !== oldItems.map(brief).join('\n');
            if (goodsChanged) {
                assertJobsOpen(order);
                order.items = lines;
                changed.push('products');
            }
        }
        const items: any[] = order.items;
        const subtotal = items.reduce((n: number, i: any) => n + i.total, 0);
        let discount = Math.min(Number(order.discount) || 0, subtotal);
        let dropped: string[] = [];
        if (goodsChanged) ({ discount, dropped } = await discountAfterEdit(order, oldItems, items));

        // ── Delivery ── worked out again only when the goods or the place changed, or staff set it.
        const modeWas = order.shippingMode || (order.shippingFreeReason === 'staff' ? 'free' : 'auto');
        const mode = body.shipping?.mode || modeWas;
        const weighed = () => parcelOfLines(items.map((i: any) => ({
            product: i.product ? String(i.product) : i.slug || '', slug: i.slug || '', division: i.division, size: i.size, dims: i.dims, option: i.option, quantity: i.quantity,
        }))).catch(() => undefined);
        let { shippingCost, shippingFreeReason } = order;
        if (mode === 'custom') { if (body.shipping?.amount !== undefined) shippingCost = Math.round(Number(body.shipping.amount) || 0); shippingFreeReason = ''; }
        else if (mode === 'free') { shippingCost = 0; shippingFreeReason = 'staff'; }
        else if ((goodsChanged || moved || body.deliveryArea || modeWas !== 'auto') && shippingFreeReason !== 'coupon') {
            const w = await weighed();
            const quote = await computeShippingCost({
                city: body.deliveryArea ? '' : order.shippingAddress.city || '',
                place: `${order.shippingAddress.city || ''} ${order.shippingAddress.area || ''} ${order.shippingAddress.address || ''}`,
                area: body.deliveryArea || areaOfAddress(order.shippingAddress),
                parcel: w?.parcel, subtotal, items: w?.items || items.map(() => ({ freeShipping: false })),
                totalQuantity: items.reduce((n: number, i: any) => n + i.quantity, 0),
            });
            shippingCost = quote.shippingCost;
            shippingFreeReason = quote.freeReason || '';
        }
        if (shippingCost !== order.shippingCost) changed.push('delivery charge');
        const wasTotal = Number(order.total) || 0;
        const total = subtotal - discount + shippingCost;
        if (paid && total !== wasTotal) {
            throw new AppError(400, `This order is already paid (৳${wasTotal}), but the new total is ৳${total}. Keep the total the same, or set the payment back to pending first.`);
        }
        if ((order.advancePaid || 0) > 0 && total <= order.advancePaid) {
            throw new AppError(400, `The new total (৳${total}) is not more than the advance already received (৳${order.advancePaid}). Change the advance first.`);
        }
        Object.assign(order, { subtotal, discount, shippingCost, shippingFreeReason, total });
        if (body.shipping) order.shippingMode = mode;

        // ── How it is paid (whether it is paid has its own button) ──
        if (!paid && body.paymentMethod && body.paymentMethod !== order.paymentMethod) {
            order.paymentMethod = body.paymentMethod;
            changed.push('payment method');
        }
        if (body.paymentDetails) {
            const d = body.paymentDetails;
            const was = order.paymentDetails || {};
            const next = { senderNumber: d.senderNumber || '', transactionId: d.transactionId || '', paymentTime: d.paymentTime || '' };
            if ((['senderNumber', 'transactionId', 'paymentTime'] as const).some((k) => (was[k] || '') !== next[k])) {
                order.paymentDetails = next;
                // A gateway's own transaction id is never typed over.
                if (!paid) order.transactionId = next.transactionId;
                changed.push('payment reference');
            }
        }
        if (body.note !== undefined && body.note !== (order.note || '')) { order.note = body.note; changed.push('note'); }
        // The way the charge is set may change while its amount stays the same.
        if (!changed.length && mode !== modeWas) changed.push('how the delivery charge is set');
        if (!changed.length) return present(order, viewer);

        if (goodsChanged) {
            await rebuildJobs(order);
            order.parcelWeightKg = parcelKg((await weighed())?.parcel);
            if (order.vendor) order.vendorSnapshot = await VendorService.snapshotVendorLines(order, { keepTerms: true });
        }
        order.timeline.push({
            status: 'order_edited',
            note: `Changed: ${changed.join(', ')}${dropped.length ? ` · coupon ${dropped.join(', ')} no longer applies to these goods` : ''}${total !== wasTotal ? ` · total ৳${wasTotal} → ৳${total}` : ''}`,
            by: actorOf(viewer), createdAt: new Date(),
        } as any);

        const held = holdsOf(order);
        if (held.customer) order.customerCountedAmount = held.amount + (total - wasTotal);
        // Saved only if nobody else changed the order meanwhile.
        order.$where = { status: order.status, updatedAt: readAt, consignmentId: { $in: ['', null] } };
        await order.save().catch((e: any) => {
            throw changedMeanwhile(e) ? new AppError(409, 'This order has just been changed. Please reload the page.') : e;
        });
        if (goodsChanged && held.stock) {
            for (const i of items) await countSold(i, i.quantity);
            for (const i of oldItems) await countSold(i, -i.quantity);
        }
        if (order.user && held.customer && total !== wasTotal) await User.updateOne({ _id: order.user }, { $inc: { totalSpent: total - wasTotal } });
        if (total !== wasTotal) emitFinanceUpdate('order_edited');
        const { vendorSnapshot: _snapshot, ...shown } = present(order, viewer);
        return shown;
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
        // The status moves together with what the order holds: cancelling gives back
        // the coupon uses and the customer's totals; a return gives back the totals;
        // re-opening takes them again. Each exactly once (moveOrder).
        const moneyIn = status === 'refunded' ? refundableOf(order) : receivedOf(order);
        await moveOrder(order, status, status === 'cancelled' ? { cancelReason: reason, cancelledAt: now, cancelledBy: by } : {});
        if (status === 'confirmed' && ['pending', 'hold'].includes(from)) {
            if (!order.confirmedAt) { order.confirmedAt = now; order.confirmedBy = by; }
            await ensureJobs(order);   // reserve the challans (M1000…) for the factory
            await VendorService.ensureVendorSnapshot(order);   // a vendor order keeps the prices of today
        }

        order.status = status as any;
        order.timeline.push({ status, ...(status === 'returned' ? goodsBack(order) : status === 'refunded' ? { amount: moneyIn } : {}), note: note || '', by, createdAt: now } as any);

        // Cash collected on delivery — also for an online order whose payment never finished
        // and which went out with cash to collect.
        // A partial delivery is not paid in full: it keeps what came in (report/sales.ts).
        if (status === 'delivered' && order.paymentStatus !== 'paid' && order.paymentStatus !== 'refunded' && order.courierOutcome !== 'partial'
            && (order.paymentMethod === 'cod' || order.courierCod > 0)) {
            order.paymentStatus = 'paid';
            order.paidAt = now;
            order.paidOnDelivery = true;
        }
        // Not delivered after all: money that was only assumed at the door is due again, so the
        // courier is asked to collect it. (Older orders: no payment of their own in the log.)
        // Also by the long way round: delivered → returned or cancelled → sent out again.
        if (status !== 'delivered' && !CLOSED_STATUSES.includes(status) && order.paymentStatus === 'paid' && (order.paidOnDelivery ?? paidAtTheDoor(order))) {
            order.paymentStatus = 'pending';
            order.paidAt = undefined;
            order.paidOnDelivery = undefined;
            order.timeline.push({ status: 'admin_note', note: 'No longer delivered, so the cash is due again', by, createdAt: now } as any);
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

        // Gives back the coupon uses and the customer's totals, once (moveOrder).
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
     * A person sets the payment by hand (admins, managers, online sales; a refund only admins). Allowed moves:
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
            if (viewer && !['superadmin', 'admin'].includes(viewer.role)) throw new AppError(403, 'Refunds are for an admin');
            if (reason.length < 3) throw new AppError(400, 'Say why the money is given back');
            if (receivedOf(order as any) <= 0) throw new AppError(400, 'No money has come in on this order, so there is nothing to refund');
        }
        const back = to === 'refunded' ? refundableOf(order) : 0;
        // The parcel is out with a courier that will still ask the customer for cash: the money is
        // taken twice unless the courier is told. Staff must say how it came, and are reminded.
        const o: any = order;
        const withCourier = to === 'paid' && o.consignmentId && !['delivered', 'cancelled', 'returned', 'refunded'].includes(String(o.status))
            ? Math.round(Number(o.courierCod ?? toCollectOf(o)) || 0) : 0;
        if (withCourier > 0 && reason.length < 3) {
            throw new AppError(400, `This parcel is with ${o.carrier || 'the courier'}, who will ask the customer for ৳${withCourier} on delivery. Say how the money came, then set the cash to collect to ৳0 on ${o.carrier || 'the courier'}'s own website.`);
        }

        order.paymentStatus = to as any;
        if (to === 'paid') {
            order.transactionId = order.transactionId || `PAY-${Date.now()}`;
            order.paidAt = order.paidAt || new Date();
            order.paidOnDelivery = false;
            order.demoPayment = false;   // a person says the money really came
            // The money came another way, so the courier is to collect nothing now (staff set it to
            // ৳0 on the courier's website). Without this the books would wait for cash from the
            // courier that never comes, and the money that did come would be in no account.
            if (withCourier > 0) { o.courierCodBefore = withCourier; o.courierCod = 0; }
        }
        if (to === 'pending' && from === 'paid') {
            order.paidAt = undefined as any;
            order.paidOnDelivery = undefined as any;
            // "Paid" undone: the cash is due at the door again.
            if (typeof o.courierCodBefore === 'number') { o.courierCod = o.courierCodBefore; o.courierCodBefore = undefined; }
        }
        const said = to === 'refunded' ? `Payment refunded (৳${back} given back) — ${reason}`
            : `Payment marked as ${to}${reason ? ` — ${reason}` : ''}${withCourier > 0 ? `. The parcel is with ${o.carrier || 'the courier'} to collect ৳${withCourier}: set the cash to collect to ৳0 on the courier's own website` : ''}`;
        order.timeline.push({ status: `payment_${to}`, ...(back ? { amount: back } : {}), note: said, by: actorOf(viewer), createdAt: new Date() } as any);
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
        // Counts only. Money is never worked out here: every page takes it from the reports (report/sales.ts).
        const [counts, confirmedToday, cancelledToday] = await Promise.all([
            Order.aggregate([{ $match: scope }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
            Order.countDocuments({ 'confirmedBy.id': viewer.userId, confirmedAt: { $gte: today } }),
            Order.countDocuments({ 'cancelledBy.id': viewer.userId, cancelledAt: { $gte: today } }),
        ]);

        // One count per status (zero when none), plus the total.
        const stats: Record<string, number> = { total: 0 };
        for (const s of ORDER_STATUSES) if (s !== 'challan_ready') stats[s] = 0;
        for (const c of counts as any[]) {
            const s = shownStatus(c._id);
            stats[s] = (stats[s] || 0) + c.n;
            stats.total += c.n;
        }
        return {
            ...stats,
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
                : toCollectOf(o);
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
    async markOrderReturned(orderId: any, note?: string, viewer?: Viewer) {
        const order = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');

        if (order.status !== 'returned' && order.status !== 'refunded') {
            // The goods came back and the order leaves the customer's totals, once.
            await moveOrder(order, 'returned');
            order.timeline.push({ status: 'returned', ...goodsBack(order), note: note || 'Return approved', ...(viewer ? { by: actorOf(viewer) } : {}), createdAt: new Date() } as any);
            await order.save();
            emitFinanceUpdate('order_status:returned');
        }
        return order;
    },

    /**
     * Part of a delivered order came back: the order stands, less those pieces.
     * Each line only while that many are still with the customer, so nothing comes back twice.
     */
    async takeBackLines(orderId: any, lines: { item: unknown; name: string; quantity: number }[], value: number, viewer?: Viewer, note?: string) {
        const done: { item: any; quantity: number; line: any }[] = [];
        const undo = async () => {
            for (const d of done) {
                await Order.updateOne({ _id: orderId, 'items._id': d.item }, { $inc: { 'items.$.returnedQty': -d.quantity } });
                await countSold(d.line, d.quantity);
            }
        };
        for (const l of lines) {
            const item = new Types.ObjectId(String(l.item));
            const before: any = await Order.findOne({ _id: orderId, status: 'delivered', 'items._id': item }).select('items').lean();
            const line = before?.items.find((i: any) => String(i._id) === String(item));
            const r = line && heldQty(line) >= l.quantity
                ? await Order.updateOne(
                    { _id: orderId, status: 'delivered', items: { $elemMatch: { _id: item, returnedQty: line.returnedQty ?? null } } },
                    { $inc: { 'items.$.returnedQty': l.quantity } },
                ) : null;
            if (!r?.modifiedCount) {
                await undo();
                throw new AppError(409, `${l.name} has already been taken back, or the order has changed. Please reload the page.`);
            }
            await countSold(line, -l.quantity);
            done.push({ item, quantity: l.quantity, line });
        }
        await Order.updateOne({ _id: orderId }, {
            $push: { timeline: { status: 'part_returned', pieces: lines.reduce((n, l) => n + l.quantity, 0), amount: value, note: `Came back: ${lines.map((l) => `${l.quantity} × ${l.name}`).join(', ')}${note ? ` — ${note}` : ''}`, ...(viewer ? { by: actorOf(viewer) } : {}), createdAt: new Date() } },
        } as any);
        emitFinanceUpdate('order_part_returned');
    },

    /**
     * The money for a part return was given back. The order is worth less by what those goods were sold
     * for (`value`); the customer gets no more than the money that came in. Returns what was given back.
     */
    async refundPart(orderId: any, amount: number, value: number, viewer?: Viewer, note?: string) {
        const order: any = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');
        const back = Math.min(Math.max(0, Math.round(amount)), receivedOf(order));
        const off = Math.min(Math.max(back, Math.round(value)), Math.max(0, order.total - (order.returnedAmount || 0)));
        const r = await Order.updateOne({ _id: order._id, returnedAmount: order.get('returnedAmount') || { $in: [0, null] } }, {
            $inc: { returnedAmount: off, ...(order.customerCounted ? { customerCountedAmount: -off } : {}) },
            $push: { timeline: { status: 'part_refunded', amount: back, note: `৳${back} given back for the returned goods${note ? ` — ${note}` : ''}`, ...(viewer ? { by: actorOf(viewer) } : {}), createdAt: new Date() } },
        } as any);
        if (!r.modifiedCount) throw new AppError(409, 'This order has just been changed. Please reload the page.');
        if (order.user && order.customerCounted) await User.updateOne({ _id: order.user }, { $inc: { totalSpent: -off } });
        emitFinanceUpdate('order_part_refunded');
        return back;
    },

    // Mark an order as refunded + flip payment status. `amount`: what the customer was given back.
    async markOrderRefunded(orderId: any, note?: string, viewer?: Viewer, amount?: number) {
        const order = await Order.findById(orderId);
        if (!order) throw new AppError(404, 'Order not found');

        if (order.status !== 'refunded') {
            const back = amount ?? refundableOf(order);
            // Normally already returned (nothing more to give back); else the
            // customer's totals come back now, once.
            await moveOrder(order, 'refunded');
            order.timeline.push({ status: 'refunded', amount: back, note: note || 'Refund processed', ...(viewer ? { by: actorOf(viewer) } : {}), createdAt: new Date() } as any);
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
        const or: any[] = [{ orderId: orderId.trim().toUpperCase() }];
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
