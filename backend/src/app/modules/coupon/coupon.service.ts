import { phoneVariants } from '../../utils/phone';
import { Types } from 'mongoose';
import { Coupon } from './coupon.model';
import { Product } from '../product/product.model';
import { INCOMPLETE, Order } from '../order/order.model';
import { divisionOf } from '../../constants/roles';
import AppError from '../../utils/AppError';
import { isProductId, quoteCatalogueLines } from '../order/order.quote';

// ── Coupon days are Dhaka days ───────────────────────────────────────────────
// The admin picks a date; the coupon runs from 00:00 of that day in Dhaka (startDate) to
// 23:59:59.999 of its last day in Dhaka (expiresAt), never by UTC.
const DHAKA_OFFSET_MS = 6 * 3600e3;
/** "2026-12-31": the Dhaka calendar day of a moment. */
export const dhakaDayOf = (d: Date | string | number): string => new Date(new Date(d).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
export const dhakaDayStartOf = (ymd: string) => new Date(`${ymd}T00:00:00.000+06:00`);
export const dhakaDayEndOf = (ymd: string) => new Date(`${ymd}T23:59:59.999+06:00`);
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** A date from the form ("2026-12-31" or a full date) → its Dhaka day; null when empty. */
const dayOfInput = (v: unknown, label: string): string | null => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'string' && YMD.test(v.trim())) {
        const ymd = v.trim();
        const t = dhakaDayStartOf(ymd);
        if (Number.isNaN(t.getTime()) || dhakaDayOf(t) !== ymd) throw new AppError(400, `${label} is not a valid date`);
        return ymd;
    }
    const d = new Date(v as any);
    if (Number.isNaN(d.getTime())) throw new AppError(400, `${label} is not a valid date`);
    return dhakaDayOf(d);
};

/**
 * The coupon's dates as stored: startDate at the start of its Dhaka day, expiresAt at the end
 * of its Dhaka day. Only the fields present in the payload are touched.
 */
function normaliseDates(payload: Record<string, any>) {
    if ('startDate' in payload) {
        const day = dayOfInput(payload.startDate, 'Start date');
        payload.startDate = day ? dhakaDayStartOf(day) : null;
    }
    if ('expiresAt' in payload) {
        const day = dayOfInput(payload.expiresAt, 'End date');
        if (!day) throw new AppError(400, 'Pick the last day of the coupon');
        payload.expiresAt = dhakaDayEndOf(day);
    }
}

/** Started: from 00:00 Dhaka of the start day. Old coupons saved at a UTC midnight read the same. */
const hasStarted = (coupon: any, now: Date) => !coupon.startDate || dhakaDayStartOf(dhakaDayOf(coupon.startDate)) <= now;
/** Not expired: until 23:59:59.999 Dhaka of the last day. */
const notExpired = (coupon: any, now: Date) => Boolean(coupon.expiresAt) && now <= dhakaDayEndOf(dhakaDayOf(coupon.expiresAt));

/** A coupon that only takes off the delivery charge (may go with one discount coupon). */
export const isFreeShippingOnly = (coupon: any) => coupon?.discountType === 'free_shipping';

/** How long an order waiting at the payment page keeps its coupon from a second order. */
export const PAYMENT_WINDOW_MS = 2 * 3600e3;

// ── Coupon scope / discount helpers (shared with order.service) ──────────────

/**
 * One line of an order, as a coupon sees it. A line from the products collection has its
 * productId (and category); a Karmo catalogue line (mattress, foam, pillows… priced on the
 * website) has no productId and is known by its slug and division instead.
 */
export interface CouponLineItem {
    productId?: string | null;
    slug?: string;
    categoryId?: string | null;
    division?: string;
    lineTotal: number; // unit price × quantity
}

const isObjectId = (v: unknown) => /^[a-f0-9]{24}$/i.test(String(v || ''));

// Sum of the line totals a coupon actually covers, based on its scope.
//   'all'                 → the whole order
//   'specific_products'   → items whose product is in specificProducts, or whose slug is in specificSlugs
//   'specific_categories' → items whose category is in specificCategories, or whose division is in specificDivisions
export const getEligibleAmount = (coupon: any, items: CouponLineItem[]): number => {
    if (coupon.applicableTo === 'specific_products') {
        const ids = new Set((coupon.specificProducts || []).map((p: any) => String(p)));
        const slugs = new Set((coupon.specificSlugs || []).map((s: any) => String(s).trim().toLowerCase()).filter(Boolean));
        return items
            .filter((i) => (i.productId && ids.has(String(i.productId))) || (i.slug && slugs.has(String(i.slug).trim().toLowerCase())))
            .reduce((s, i) => s + i.lineTotal, 0);
    }
    if (coupon.applicableTo === 'specific_categories') {
        const cats = new Set((coupon.specificCategories || []).map((c: any) => String(c)));
        const divs = new Set((coupon.specificDivisions || []).map((d: any) => divisionOf(d)));
        return items
            .filter((i) => (i.categoryId && cats.has(String(i.categoryId))) || (i.division && divs.has(divisionOf(i.division))))
            .reduce((s, i) => s + i.lineTotal, 0);
    }
    return items.reduce((s, i) => s + i.lineTotal, 0);
};

// Discount for a given eligible amount. Never exceeds the eligible amount;
// percentage coupons respect maxDiscount. free_shipping yields no price discount.
export const computeCouponDiscount = (coupon: any, eligibleAmount: number): number => {
    if (coupon.discountType === 'free_shipping') return 0;
    let discount = coupon.discountType === 'percentage'
        ? (eligibleAmount * coupon.discountValue) / 100
        : coupon.discountValue;
    if (coupon.discountType === 'percentage' && coupon.maxDiscount) {
        discount = Math.min(discount, coupon.maxDiscount);
    }
    // Whole taka: the shop has no paisa, and the page and the bill must agree.
    return Math.min(Math.round(discount), eligibleAmount);
};

/** The active coupon with this code, or a clear "no". */
export async function findUsableCoupon(code: string) {
    const clean = String(code || '').toUpperCase().trim();
    const coupon = clean ? await Coupon.findOne({ code: clean, isActive: true }) : null;
    if (!coupon) throw new AppError(404, clean ? `Coupon ${clean} is not valid` : 'Enter a coupon code');
    return coupon;
}

/**
 * How many orders this customer already has with the code: their account's orders and any
 * order to their phone number (a guest is known by phone). Cancelled orders do not count —
 * cancelling gives the use back. With `pendingPayments`, an order still at the payment page
 * counts too while it may yet be paid (made in the last 2 hours, or already paid), so a second
 * tab cannot use a one-per-customer coupon again while the first one waits for the money.
 */
export async function couponUsesBy(
    code: string,
    who: { userId?: unknown; phone?: string },
    exceptOrderId?: unknown,
    opts: { pendingPayments?: boolean } = {},
): Promise<number> {
    const or: Record<string, any>[] = [];
    if (who.userId && isObjectId(who.userId)) or.push({ user: new Types.ObjectId(String(who.userId)) });
    if (who.phone) or.push({ 'shippingAddress.phone': { $in: phoneVariants(who.phone) } });
    if (!or.length) return 0;
    const status = opts.pendingPayments
        ? { $or: [
            { status: { $nin: ['cancelled', INCOMPLETE] } },
            { status: INCOMPLETE, $or: [{ createdAt: { $gte: new Date(Date.now() - PAYMENT_WINDOW_MS) } }, { paymentStatus: 'paid' }] },
        ] }
        : { status: { $nin: ['cancelled', INCOMPLETE] } };
    return Order.countDocuments({
        couponCodes: code,
        $and: [{ $or: or }, status],
        ...(exceptOrderId ? { _id: { $ne: exceptOrderId } } : {}),
    });
}

/**
 * Every rule of a coupon for one order, the same at the cart, at checkout and at the desk:
 * started, not expired, uses left, this customer's own limit, minimum order, and scope.
 * Throws a clear message when the coupon cannot be used; otherwise its discount.
 */
export async function checkCoupon(
    coupon: any,
    ctx: { subtotal: number; lines: CouponLineItem[]; userId?: unknown; phone?: string; scoped?: boolean; pendingPayments?: boolean },
): Promise<{ discount: number; freeShipping: boolean; eligibleAmount: number }> {
    const now = new Date();
    const code = coupon.code;
    if (!hasStarted(coupon, now)) throw new AppError(400, `Coupon ${code} is not active yet`);
    if (!notExpired(coupon, now)) throw new AppError(400, `Coupon ${code} has expired`);
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) throw new AppError(400, `Coupon ${code} has been fully used`);
    if (coupon.perUserLimit && coupon.perUserLimit > 0) {
        const used = await couponUsesBy(code, { userId: ctx.userId, phone: ctx.phone }, undefined, { pendingPayments: ctx.pendingPayments });
        if (used >= coupon.perUserLimit) {
            if (ctx.pendingPayments) {
                const placed = await couponUsesBy(code, { userId: ctx.userId, phone: ctx.phone });
                if (placed < coupon.perUserLimit) {
                    throw new AppError(400, `Coupon ${code} is already on an order of this customer that is waiting for payment. Finish that payment, or try again in 2 hours`);
                }
            }
            throw new AppError(400, coupon.perUserLimit === 1
                ? `Coupon ${code} has already been used by this customer`
                : `Coupon ${code} can be used ${coupon.perUserLimit} times per customer, and it has been used ${used} times`);
        }
    }
    if (ctx.subtotal < (coupon.minOrderAmount || 0)) {
        throw new AppError(400, `Coupon ${code} needs an order of at least ৳${coupon.minOrderAmount}`);
    }
    // Without the lines (an old caller) the scope cannot be checked: the whole order counts.
    const scoped = ctx.scoped !== false && ctx.lines.length > 0;
    const eligibleAmount = scoped ? getEligibleAmount(coupon, ctx.lines) : ctx.subtotal;
    if (coupon.applicableTo && coupon.applicableTo !== 'all' && scoped && eligibleAmount <= 0) {
        throw new AppError(400, `Coupon ${code} does not apply to the items in this order`);
    }
    const freeShipping = coupon.discountType === 'free_shipping';
    return { discount: computeCouponDiscount(coupon, eligibleAmount), freeShipping, eligibleAmount };
}

const cleanCode = (v: unknown) => {
    const code = String(v ?? '').trim().toUpperCase();
    if (!code) throw new AppError(400, 'Enter a coupon code');
    if (!/^[A-Z0-9_-]{1,20}$/.test(code)) throw new AppError(400, 'The coupon code can have only letters, digits, - and _ (no spaces), at most 20');
    return code;
};

/** Empty, 0 or a negative number = no limit (null). */
const limitOf = (v: unknown) => {
    const n = Number(v);
    return v === null || v === undefined || v === '' || !Number.isFinite(n) || n <= 0 ? null : Math.floor(n);
};

/**
 * The coupon's own rules, on the coupon as it will be saved (`merged`); the tidied values are
 * written into `out` (the create payload, or the fields an edit sets):
 *  percentage 1–100 (max discount optional), fixed above 0 (no max discount),
 *  free delivery has no value; empty limits = no limit; a scope needs something picked;
 *  the last day is not before the start day.
 */
function tidyRules(out: Record<string, any>, merged: Record<string, any>) {
    const type = merged.discountType || 'percentage';
    const value = Number(merged.discountValue);
    if (type === 'percentage') {
        if (!Number.isFinite(value) || value < 1 || value > 100) throw new AppError(400, 'A percentage coupon needs a value from 1 to 100');
        const max = limitOf(merged.maxDiscount);
        if ('maxDiscount' in out || merged.maxDiscount !== max) out.maxDiscount = max;
    } else if (type === 'fixed') {
        if (!Number.isFinite(value) || value <= 0) throw new AppError(400, 'A fixed coupon needs an amount above 0');
        if (merged.maxDiscount !== null && merged.maxDiscount !== undefined) out.maxDiscount = null;
    } else {
        // Free delivery: takes off the delivery charge only.
        if (value !== 0) out.discountValue = 0;
        if (merged.maxDiscount !== null && merged.maxDiscount !== undefined) out.maxDiscount = null;
    }
    if ('minOrderAmount' in out) out.minOrderAmount = Math.max(0, Number(out.minOrderAmount) || 0);
    if ('usageLimit' in out) out.usageLimit = limitOf(out.usageLimit);
    if ('perUserLimit' in out) out.perUserLimit = limitOf(out.perUserLimit);

    const scope = merged.applicableTo || 'all';
    const len = (k: string) => (Array.isArray(merged[k]) ? merged[k].length : 0);
    if (scope === 'specific_products' && !len('specificSlugs') && !len('specificProducts')) {
        throw new AppError(400, 'Pick at least one product for this coupon');
    }
    if (scope === 'specific_categories' && !len('specificDivisions') && !len('specificCategories')) {
        throw new AppError(400, 'Pick at least one division or category for this coupon');
    }
    // Lists of another scope are cleared, so the saved coupon says exactly what it covers.
    if ('applicableTo' in out) {
        if (scope !== 'specific_products') { out.specificSlugs = []; out.specificProducts = []; }
        if (scope !== 'specific_categories') { out.specificDivisions = []; out.specificCategories = []; }
    }
    if ('specificSlugs' in out) out.specificSlugs = Array.from(new Set((out.specificSlugs || []).map((x: any) => String(x).trim()).filter(Boolean)));

    if (!merged.expiresAt) throw new AppError(400, 'Pick the last day of the coupon');
    if (merged.startDate && new Date(merged.startDate) > new Date(merged.expiresAt)) {
        throw new AppError(400, 'The last day cannot be before the start date');
    }
}

// ─────────────────────────────────────────────────────────────────────────────

const CouponService = {
    async getAll() {
        return await Coupon.find().sort({ createdAt: -1 });
    },

    /**
     * The cart's and checkout's check. Works signed in or as a guest: a signed-in customer's
     * own orders count toward the per-customer limit, a guest's by the phone they typed.
     * The order itself is checked again, by the same rules, when it is placed.
     */
    async validate(
        code: string,
        opts: {
            orderAmount?: number;
            items?: { product: string; price: number; quantity: number; division?: string }[];
            userId?: string;
            phone?: string;
            /** The other coupons already on the cart: at most one discount coupon per order. */
            otherCodes?: string[];
        } = {},
    ) {
        const coupon = await findUsableCoupon(code);
        const rawItems = opts.items || [];

        // One discount coupon per order; a free-delivery coupon may go with it.
        const others = Array.from(new Set((opts.otherCodes || []).map((c) => String(c || '').toUpperCase().trim())))
            .filter((c) => c && c !== coupon.code);
        if (others.length) {
            const otherCoupons: any[] = await Coupon.find({ code: { $in: others } }).select('code discountType').lean();
            const otherDiscount = otherCoupons.find((c) => !isFreeShippingOnly(c));
            if (!isFreeShippingOnly(coupon) && otherDiscount) {
                throw new AppError(400, `Only one discount coupon can be used on an order. Remove ${otherDiscount.code} to use ${coupon.code} (a free-delivery coupon can go with it).`);
            }
            if (isFreeShippingOnly(coupon) && otherCoupons.some((c) => isFreeShippingOnly(c))) {
                throw new AppError(400, 'A free-delivery coupon is already applied');
            }
        }

        // Lines from the products collection get their category from it; catalogue lines
        // (mattress, foam, pillows…) are known by slug and division.
        const ids = rawItems.map((i) => i.product).filter(isObjectId);
        const products = ids.length ? await Product.find({ _id: { $in: ids } }).select('category slug').lean() : [];
        const byId = new Map(products.map((p: any) => [String(p._id), p]));
        // The division is never taken from the request: a catalogue line's comes from the
        // website's own catalogue (by slug), a products-collection line has none (it is
        // matched by its product and category). Asked only when the coupon is scoped by division.
        const byDivision = coupon.applicableTo === 'specific_categories' && (coupon.specificDivisions || []).length > 0;
        const catalogue = rawItems.filter((i) => !isProductId(i.product));
        const quotes = byDivision && catalogue.length
            ? await quoteCatalogueLines(catalogue.map((i) => ({ slug: String(i.product || ''), division: i.division })))
            : [];
        const lineItems: CouponLineItem[] = rawItems.map((i) => {
            const p: any = isObjectId(i.product) ? byId.get(String(i.product)) : null;
            const q = isProductId(i.product) ? undefined : quotes[catalogue.indexOf(i)];
            return {
                productId: isObjectId(i.product) ? String(i.product) : null,
                slug: p ? p.slug || '' : String(i.product || ''),
                categoryId: p?.category ? String(p.category) : null,
                division: q?.division ? divisionOf(q.division) : '',
                lineTotal: (i.price || 0) * (i.quantity || 0),
            };
        });

        const orderAmount = typeof opts.orderAmount === 'number'
            ? opts.orderAmount
            : lineItems.reduce((s, i) => s + i.lineTotal, 0);

        // A signed-in customer is also known by their account's phone.
        let phone = String(opts.phone || '').replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
        if (!/^01\d{9}$/.test(phone)) phone = '';
        if (!phone && opts.userId && isObjectId(opts.userId)) {
            const { User } = require('../user/user.model');
            const u: any = await User.findById(opts.userId).select('phone').lean();
            const p = String(u?.phone || '').replace(/[\s-]/g, '');
            if (/^01\d{9}$/.test(p)) phone = p;
        }

        const { discount, freeShipping, eligibleAmount } = await checkCoupon(coupon, {
            subtotal: orderAmount, lines: lineItems, userId: opts.userId, phone,
        });
        // Only what the cart needs to show — not the coupon's scope lists or its use count.
        return {
            coupon: { code: coupon.code, description: coupon.description, discountType: coupon.discountType, discountValue: coupon.discountValue },
            discount, freeShipping, eligibleAmount,
        };
    },

    async create(payload: any) {
        const data = { ...(payload || {}) };
        delete data.usedCount;
        data.code = cleanCode(data.code);
        normaliseDates(data);
        if (!('startDate' in data)) data.startDate = null;
        tidyRules(data, data);
        const exists = await Coupon.findOne({ code: data.code }).select('_id').lean();
        if (exists) throw new AppError(400, `Coupon code ${data.code} already exists. Pick another code`);
        try {
            return await Coupon.create(data);
        } catch (e: any) {
            if (e?.code === 11000) throw new AppError(400, `Coupon code ${data.code} already exists. Pick another code`);
            throw e;
        }
    },

    async update(id: string, payload: any) {
        if (!isObjectId(id)) throw new AppError(404, 'Coupon not found');
        const current: any = await Coupon.findById(id).lean();
        if (!current) throw new AppError(404, 'Coupon not found');
        // The use count moves only with orders, never from the form.
        const rest = { ...(payload || {}) };
        delete rest.usedCount;
        delete rest._id;
        delete rest.createdAt;
        delete rest.updatedAt;
        if ('code' in rest) {
            rest.code = cleanCode(rest.code);
            if (rest.code !== current.code) {
                // Orders remember their coupon by its code (per-customer limit, giving a use back
                // on cancel): a code already on orders stays as it is.
                const onOrders = (current.usedCount || 0) > 0 || (await Order.exists({ couponCodes: current.code }));
                if (onOrders) throw new AppError(400, `Coupon ${current.code} is already on orders, so its code cannot be changed. Make a new coupon instead`);
                const taken = await Coupon.findOne({ code: rest.code, _id: { $ne: current._id } }).select('_id').lean();
                if (taken) throw new AppError(400, `Coupon code ${rest.code} already exists. Pick another code`);
            } else {
                delete rest.code;
            }
        }
        normaliseDates(rest);
        // The rules are checked on the coupon as it will be after the edit.
        tidyRules(rest, { ...current, ...rest });
        try {
            const coupon = await Coupon.findByIdAndUpdate(id, rest, { new: true, runValidators: true });
            if (!coupon) throw new AppError(404, 'Coupon not found');
            return coupon;
        } catch (e: any) {
            if (e?.code === 11000) throw new AppError(400, `Coupon code ${rest.code} already exists. Pick another code`);
            throw e;
        }
    },

    async delete(id: string) {
        if (!isObjectId(id)) throw new AppError(404, 'Coupon not found');
        const coupon = await Coupon.findByIdAndDelete(id);
        if (!coupon) throw new AppError(404, 'Coupon not found');
        return coupon;
    },
};

export default CouponService;
