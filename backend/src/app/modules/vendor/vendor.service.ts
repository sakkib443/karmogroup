import { Types } from 'mongoose';
import AppError from '../../utils/AppError';
import { Vendor, VendorPrice, priceMath } from './vendor.model';
import { Order } from '../order/order.model';
import { receivedOf, dueOf, SOLD_MATCH } from '../report/sales';

/** Orders that count as sold: SOLD_MATCH of report/sales.ts (confirmed onwards, not cancelled, returned, refunded or on hold, money not given back). */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A calendar day in Dhaka → its first or last moment. */
export const dayStart = (d: string) => new Date(`${d}T00:00:00.000+06:00`);
export const dayEnd = (d: string) => new Date(`${d}T23:59:59.999+06:00`);
const asDay = (v: unknown, what: string) => {
    const s = String(v ?? '').slice(0, 10);
    if (!DAY.test(s)) throw new AppError(400, `${what}: pick a date`);
    return s;
};
/** A Dhaka calendar day of a stored moment, YYYY-MM-DD. */
const toDay = (d: Date | string | number) => new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10);

const isId = (v: unknown) => typeof v === 'string' && Types.ObjectId.isValid(v);
const norm = (s: unknown) => String(s ?? '').trim().toLowerCase();
const money = (v: unknown) => Math.round(Number(v) || 0);
const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ─── Matching an order line to a price row ─────────────────────────────── */

/**
 * A size as one comparable string: lower case, one kind of "x" (× ✕ * X), no inch marks
 * ("inch", "in", ", ″) and no spaces — "81 × 69 × 4 inch" and "81x69x4" are the same size.
 */
export function normSize(s: unknown) {
    return String(s ?? '')
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[×✕✖✗*]/g, 'x')
        .replace(/(\d)\s*(?:inches|inch|in)\b/g, '$1')
        .replace(/["“”″′'`]/g, '')
        .replace(/\s+/g, '');
}

/** The ways an order line's size can be named: all of it, or one of its "·" parts (size · fabric). */
const sizeKeys = (size: unknown) => {
    const parts = String(size ?? '').split(/[·|,]/).map(normSize);
    return [...new Set([normSize(size), ...parts])].filter(Boolean);
};

/** Is this row for the order line's product? A linked row by its key, a typed row by its name. */
const sameProduct = (row: any, item: any) => {
    const key = String(item.slug || item.product?._id || item.product || '');
    return row.productKey ? row.productKey === key : norm(row.productName) === norm(item.name);
};

const runningAt = (r: any, at: Date) => new Date(r.validFrom) <= at && (!r.validTo || new Date(r.validTo) >= at);

/**
 * The price row for one order line on one day. A row naming exactly this size wins; a row
 * with no size (every size) is used only when there is none. Size is matched exactly,
 * never as a part of a longer size.
 */
function pickRow(rows: any[], item: any, at: Date) {
    const running = rows.filter((r) => runningAt(r, at) && sameProduct(r, item));
    const want = sizeKeys(item.size);
    const exact = running.filter((r) => normSize(r.size) && want.includes(normSize(r.size)));
    const general = running.filter((r) => !normSize(r.size));
    const pool = (exact.length ? exact : general).sort((a, b) => new Date(b.validFrom).getTime() - new Date(a.validFrom).getTime());
    return { row: pool[0] || null, exactSize: exact.length > 0, many: pool.length > 1 };
}

/* ─── The money of a vendor order ───────────────────────────────────────── */

/** Why a line or an order needs a second look; the challan and the vendor page print these. */
export const FLAG_TEXT: Record<string, string> = {
    no_price_row: 'No price row for this date — the vendor’s default commission was used on the order price',
    price_differs: 'The order price is not the vendor’s price on the price row — commission is on the vendor’s price',
    commission_capped: 'The fixed commission was more than the price — it was cut down to the price',
    two_rows: 'Two price rows were running that day — the newest one was used',
    order_discount: 'A discount was given on Karmo’s order — it is not taken off the vendor’s payable',
    live: 'This order has no saved vendor figures — worked out from the price list as it is today',
    stale: 'The saved vendor figures no longer match the order’s lines — worked out from the price list as it is today',
};

/**
 * One line's figures, in whole taka. Commission is on the vendor's selling price from the
 * price row × quantity; the order line's own price is used only when no row covers the day
 * (then at the vendor's default commission, and flagged). A fixed commission is never more
 * than the price, so the payable is never negative.
 */
function lineFigures(item: any, rows: any[], vendor: any, at: Date) {
    const { row, many } = pickRow(rows, item, at);
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const linePrice = money(item.price);
    const flags: string[] = [];
    let mrp: number, salePrice: number, commissionType: string, commissionValue: number, commission: number;
    if (row) {
        mrp = money(row.mrp);
        salePrice = money(row.salePrice);
        commissionType = row.commissionType === 'fixed' ? 'fixed' : 'percent';
        commissionValue = Number(row.commissionValue) || 0;
        if (commissionType === 'fixed') {
            // A fixed commission is per piece.
            const raw = money(commissionValue);
            if (raw > salePrice) flags.push('commission_capped');
            commission = Math.max(0, Math.min(raw, salePrice)) * qty;
        } else {
            // A percent is on the line total (price × quantity), rounded once to whole taka.
            commission = Math.max(0, Math.min(Math.round((salePrice * qty * commissionValue) / 100), salePrice * qty));
        }
        if (linePrice !== salePrice) flags.push('price_differs');
        if (many) flags.push('two_rows');
    } else {
        salePrice = linePrice;
        mrp = Math.max(money(item.originalPrice), linePrice);
        commissionType = 'default';
        commissionValue = Math.min(100, Math.max(0, Number(vendor?.defaultCommission) || 0));
        commission = Math.round((salePrice * qty * commissionValue) / 100);
        flags.push('no_price_row');
    }
    const saleTotal = salePrice * qty;
    // Per piece is for showing only; the line's commission above is the one that counts.
    const per = qty ? Math.round((commission / qty) * 100) / 100 : 0;
    return {
        itemId: item._id || undefined,
        name: String(item.name || ''),
        size: String(item.size || ''),
        sku: row?.sku || '',
        quantity: qty,
        priceRow: row?._id || null,
        rowSize: row?.size || '',
        mrp,
        salePrice,
        linePrice,
        discount: Math.max(0, mrp - salePrice),
        commissionType,
        commissionValue,
        commissionPerPiece: per,
        commission,
        saleTotal,
        payable: saleTotal - commission,
        flags,
    };
}

/** Every line of a vendor order and its totals, from the price rows running on the order's day. */
function computeFigures(order: any, vendor: any, rows: any[]) {
    const at = new Date(order.createdAt || Date.now());
    const own = rows.filter((r) => String(r.vendor) === String(vendor._id));
    const lines = (order.items || []).map((item: any) => lineFigures(item, own, vendor, at));
    const sum = (k: 'saleTotal' | 'commission' | 'payable') => lines.reduce((n: number, l: any) => n + l[k], 0);
    return {
        vendor: vendor._id,
        vendorName: order.vendorName || vendor.name,
        priceDate: toDay(at),
        defaultCommission: Number(vendor.defaultCommission) || 0,
        lines,
        saleTotal: sum('saleTotal'),
        commissionTotal: sum('commission'),
        payableTotal: sum('payable'),
        flags: [...new Set<string>(lines.flatMap((l: any) => l.flags))],
    };
}

/**
 * What to save on the order as order.vendorSnapshot: each line's price row, MRP, vendor
 * price, discount, commission and payable, and the totals — so later changes to the price
 * list or the default commission never change this order. undefined = not a vendor order.
 * Call it when a vendor order is placed, when it is confirmed without one, and when its
 * vendor changes.
 */
export async function snapshotVendorLines(order: any) {
    if (!order?.vendor) return undefined;
    const vendor: any = await Vendor.findById(order.vendor).lean();
    if (!vendor) return undefined;
    const rows: any[] = await VendorPrice.find({ vendor: vendor._id }).lean();
    return { ...computeFigures(order, vendor, rows), takenAt: new Date() };
}

/** Saves a snapshot on an order that has a vendor but none yet (e.g. at confirm). Sets it on the doc; the caller saves. */
export async function ensureVendorSnapshot(order: any) {
    if (!order?.vendor) return;
    const has = await Order.exists({ _id: order._id, 'vendorSnapshot.vendor': order.vendor });
    if (!has) order.vendorSnapshot = await snapshotVendorLines(order);
}

/** The order's saved snapshot (the field is not loaded by default). */
async function withSnapshot(order: any) {
    if (!order || order.vendorSnapshot !== undefined || !order._id) return order;
    const s: any = await Order.findById(order._id).select('vendorSnapshot').lean();
    return { ...order, vendorSnapshot: s?.vendorSnapshot };
}

/**
 * The vendor figures of an order: the saved snapshot when it still fits the order (same
 * vendor, same number of lines); otherwise worked out now from the price list (old orders).
 */
export async function figuresOf(order: any, vendor?: any, rows?: any[]) {
    const s = order.vendorSnapshot;
    if (s && String(s.vendor) === String(order.vendor) && (s.lines || []).length === (order.items || []).length) {
        return { ...s, source: 'saved' as const };
    }
    const v = vendor || await Vendor.findById(order.vendor).lean();
    if (!v) return null;
    const r = rows || await VendorPrice.find({ vendor: v._id }).lean();
    return { ...computeFigures(order, v, r), source: (s ? 'stale' : 'live') as 'stale' | 'live' };
}

const ruleText = (l: any) => (l.commissionType === 'fixed' ? `৳${l.commissionValue} each`
    : l.commissionType === 'default' ? `${l.commissionValue}% (default)` : `${l.commissionValue}%`);

/** A line for screens and the challan; the older names (unitPrice, total, karmoGets) kept. */
const presentLine = (l: any) => ({
    ...l,
    unitPrice: l.salePrice,
    total: l.saleTotal,
    karmoGets: l.payable,
    commissionRule: ruleText(l),
    notes: (l.flags || []).map((f: string) => FLAG_TEXT[f] || f),
});

/**
 * Every line of a vendor order with its money (saved figures first). Kept for callers that
 * sum total / commission / karmoGets.
 */
export async function vendorLines(order: any, vendor: any, rows?: any[]) {
    const f = await figuresOf(await withSnapshot(order), vendor, rows);
    return (f?.lines || []).map(presentLine);
}

/**
 * The vendor challan of one order. Money:
 *  - Total sale = the vendor's price × quantity of each line (from the price row of the day);
 *  - Vendor commission = on that sale price; a fixed one is never more than the price;
 *  - Vendor pays Karmo = sale − commission (never negative).
 * Then the customer side of Karmo's order: products at the order's prices, the order
 * discount, delivery, order total, advance (or full payment) received and due at delivery.
 * The order discount and delivery are Karmo's: they do not change the vendor's payable.
 */
export async function vendorChallan(orderIn: any) {
    const order = await withSnapshot(typeof orderIn?.toObject === 'function' ? orderIn.toObject() : orderIn);
    if (!order?.vendor) throw new AppError(400, 'This order was not sold through a vendor');
    const vendor: any = await Vendor.findById(order.vendor).lean();
    if (!vendor) throw new AppError(404, 'The vendor of this order is gone');
    const f: any = await figuresOf(order, vendor);
    const total = money(order.total);
    // The one rule of report/sales.ts: paid = the whole total; else advance + cash the courier
    // collected; refunded = nothing kept and nothing due.
    const received = money(receivedOf(order));
    const due = money(dueOf(order));
    const discount = money(order.discount);
    const flags = [...(f.flags || [])];
    if (discount > 0) flags.push('order_discount');
    if (f.source !== 'saved') flags.push(f.source);
    return {
        orderId: order.orderId,
        orderDate: order.createdAt,
        priceDate: f.priceDate,
        vendor: { name: f.vendorName || order.vendorName || vendor.name, contactPerson: vendor.contactPerson, phone: vendor.phone, address: vendor.address, deleted: !!vendor.isDeleted },
        vendorOrderId: order.vendorOrderId || '',
        customer: order.shippingAddress,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        advancePaid: received,
        figures: f.source,                 // saved | live | stale
        savedAt: f.takenAt || null,
        lines: f.lines.map(presentLine),
        totals: { sales: f.saleTotal, commission: f.commissionTotal, payable: f.payableTotal },
        customerSide: {
            itemsTotal: money(order.subtotal) || (order.items || []).reduce((n: number, it: any) => n + money(it.total), 0),
            discount,
            shipping: money(order.shippingCost),
            orderTotal: total,
            received,
            due,
        },
        flags,
        notes: [...new Set(flags)].map((k) => FLAG_TEXT[k] || k),
    };
}

/** Sold orders, money and commission of each vendor between two days (saved figures first). */
async function totals(vendorIds: any[], from?: string, to?: string) {
    const match: any = { vendor: { $in: vendorIds }, ...SOLD_MATCH };
    if (from || to) {
        match.createdAt = {};
        if (from) match.createdAt.$gte = dayStart(from);
        if (to) match.createdAt.$lte = dayEnd(to);
    }
    const orders: any[] = await Order.find(match).select('orderId vendor vendorName items createdAt total vendorSnapshot').lean();
    const vendors: any[] = await Vendor.find({ _id: { $in: vendorIds } }).lean();
    const rows: any[] = await VendorPrice.find({ vendor: { $in: vendorIds } }).lean();
    type T = { orders: number; pieces: number; sales: number; commission: number; karmoGets: number; unsaved: number; flagged: number; flaggedOrders: { _id: string; orderId: string; notes: string[] }[] };
    const out: Record<string, T> = {};
    for (const v of vendors) out[String(v._id)] = { orders: 0, pieces: 0, sales: 0, commission: 0, karmoGets: 0, unsaved: 0, flagged: 0, flaggedOrders: [] };
    for (const o of orders) {
        const v = vendors.find((x) => String(x._id) === String(o.vendor));
        if (!v) continue;
        const f: any = await figuresOf(o, v, rows);
        if (!f) continue;
        const t = out[String(v._id)];
        t.orders += 1;
        for (const l of f.lines) t.pieces += l.quantity;
        t.sales += f.saleTotal; t.commission += f.commissionTotal; t.karmoGets += f.payableTotal;
        if (f.source !== 'saved') t.unsaved += 1;
        const bad = (f.flags || []).filter((k: string) => k !== 'price_differs');
        if (f.source === 'stale') bad.push('stale');
        if (bad.length) {
            t.flagged += 1;
            if (t.flaggedOrders.length < 50) t.flaggedOrders.push({ _id: String(o._id), orderId: o.orderId, notes: bad.map((k: string) => FLAG_TEXT[k] || k) });
        }
    }
    return out;
}

const cleanVendor = (b: any) => {
    const v: any = {};
    for (const k of ['name', 'color', 'contactPerson', 'phone', 'email', 'address', 'note']) if (b[k] !== undefined) v[k] = String(b[k] ?? '').trim();
    if (b.defaultCommission !== undefined) {
        const n = Number(b.defaultCommission);
        if (!(n >= 0 && n <= 100)) throw new AppError(400, 'Default commission must be between 0 and 100%');
        v.defaultCommission = n;
    }
    if (b.isActive !== undefined) v.isActive = !!b.isActive;
    return v;
};

/** Running, upcoming or ended — on today's date. */
const rowState = (r: any) => {
    const now = Date.now();
    if (new Date(r.validFrom).getTime() > now) return 'upcoming';
    if (r.validTo && new Date(r.validTo).getTime() < now) return 'ended';
    return 'running';
};
const presentRow = (r: any) => ({ ...r, ...priceMath(r), state: rowState(r) });

/** Two rows for the same product and the same size (after normalising), any dates. */
const sameTerms = (a: any, b: any) => {
    const product = a.productKey && b.productKey ? a.productKey === b.productKey : norm(a.productName) === norm(b.productName);
    return product && normSize(a.size) === normSize(b.size);
};
/** Do two rows run on at least one common Dhaka day? (open end = for ever) */
const overlaps = (a: any, b: any) => {
    const far = 8.64e15;
    const aTo = a.validTo ? new Date(a.validTo).getTime() : far;
    const bTo = b.validTo ? new Date(b.validTo).getTime() : far;
    return new Date(a.validFrom).getTime() <= bTo && new Date(b.validFrom).getTime() <= aTo;
};
const clashText = (r: any) => `This product${r.size ? ` (${r.size})` : ''} already has a price from ${toDay(r.validFrom)}${r.validTo ? ` to ${toDay(r.validTo)}` : ' with no end date'} — two prices cannot run on the same day. Change the dates or edit that one.`;

const VendorService = {
    /** Every vendor, with what it sold (all time, or between two days). ?withDeleted=true adds the removed ones (isDeleted). */
    async list(query: Record<string, unknown>) {
        const where: any = query.withDeleted === 'true' ? {} : { isDeleted: false };
        if (query.active === 'true') { where.isActive = true; where.isDeleted = false; }
        const vendors: any[] = await Vendor.find(where).sort({ isDeleted: 1, name: 1 }).lean();
        const from = query.from ? asDay(query.from, 'From') : undefined;
        const to = query.to ? asDay(query.to, 'To') : undefined;
        const t = await totals(vendors.map((v) => v._id), from, to);
        const counts = await VendorPrice.aggregate([
            { $match: { vendor: { $in: vendors.map((v) => v._id) } } },
            { $group: { _id: '$vendor', rows: { $sum: 1 }, products: { $addToSet: { $concat: ['$productKey', '|', '$productName'] } } } },
        ]);
        return vendors.map((v) => {
            const c = counts.find((x: any) => String(x._id) === String(v._id));
            const { flaggedOrders, ...stats } = t[String(v._id)] || ({} as any);
            void flaggedOrders;
            return { ...v, stats, priceRows: c?.rows || 0, products: c?.products?.length || 0 };
        });
    },

    async get(id: string, query: Record<string, unknown> = {}) {
        if (!isId(id)) throw new AppError(404, 'Vendor not found');
        const vendor: any = await Vendor.findOne({ _id: id, isDeleted: false }).lean();
        if (!vendor) throw new AppError(404, 'Vendor not found');
        const from = query.from ? asDay(query.from, 'From') : undefined;
        const to = query.to ? asDay(query.to, 'To') : undefined;
        const t = await totals([vendor._id], from, to);
        return { ...vendor, stats: t[String(vendor._id)] };
    },

    async create(body: any) {
        const v = cleanVendor(body);
        if (!v.name) throw new AppError(400, 'Give the vendor a name');
        if (await Vendor.exists({ isDeleted: false, name: new RegExp(`^${escapeRx(v.name)}$`, 'i') })) {
            throw new AppError(400, `${v.name} is already a vendor`);
        }
        return Vendor.create(v);
    },

    /** Changes the vendor only: orders keep the vendor name they were sold under. */
    async update(id: string, body: any) {
        if (!isId(id)) throw new AppError(404, 'Vendor not found');
        const v = cleanVendor(body);
        if (v.name === '') throw new AppError(400, 'Give the vendor a name');
        if (v.name && await Vendor.exists({ _id: { $ne: id }, isDeleted: false, name: new RegExp(`^${escapeRx(v.name)}$`, 'i') })) {
            throw new AppError(400, `${v.name} is already a vendor`);
        }
        const vendor = await Vendor.findOneAndUpdate({ _id: id, isDeleted: false }, v, { new: true });
        if (!vendor) throw new AppError(404, 'Vendor not found');
        return vendor;
    },

    /** Removed for real only when no order names it; otherwise hidden, so old orders keep it. */
    async remove(id: string) {
        if (!isId(id)) throw new AppError(404, 'Vendor not found');
        const used = await Order.exists({ vendor: id });
        if (used) {
            await Vendor.updateOne({ _id: id }, { isDeleted: true, isActive: false });
            return { hidden: true };
        }
        await VendorPrice.deleteMany({ vendor: id });
        await Vendor.deleteOne({ _id: id });
        return { hidden: false };
    },

    /**
     * The vendor staff picked for an order. A removed (hidden) vendor is allowed only on an
     * order that already has it, so its old orders can still be corrected. On such an order
     * the name is the one it was sold under, not the vendor's new name. null = not allowed.
     */
    async vendorForOrder(vendorId: unknown, orderId?: unknown) {
        if (!isId(vendorId)) return null;
        const v: any = await Vendor.findById(vendorId).lean();
        if (!v) return null;
        const o: any = isId(orderId) ? await Order.findOne({ _id: orderId, vendor: v._id }).select('vendorName').lean() : null;
        if (v.isDeleted && !o) return null;
        return o?.vendorName ? { ...v, name: o.vendorName } : v;
    },

    /* ─── Price list, date by date ─── */

    async prices(vendorId: string, query: Record<string, unknown>) {
        if (!isId(vendorId)) throw new AppError(404, 'Vendor not found');
        const where: any = { vendor: vendorId };
        // Rows that were running at any time between the two days.
        if (query.from) where.$or = [{ validTo: null }, { validTo: { $gte: dayStart(asDay(query.from, 'From')) } }];
        if (query.to) where.validFrom = { $lte: dayEnd(asDay(query.to, 'To')) };
        const q = norm(query.search);
        const rows: any[] = await VendorPrice.find(where).sort({ productName: 1, validFrom: -1 }).lean();
        const out = rows.map(presentRow);
        const state = String(query.state || '');
        return out.filter((r) => (!q || norm(r.productName).includes(q) || norm(r.sku).includes(q)) && (!state || state === 'all' || r.state === state));
    },

    /**
     * The vendor's price for one product (and size) on one day, as an order would find it:
     * GET /vendors/:id/price?product=<slug or product id>&name=&size=&date=YYYY-MM-DD (default today).
     */
    async priceFor(vendorId: string, query: Record<string, unknown>) {
        if (!isId(vendorId) || !(await Vendor.exists({ _id: vendorId }))) throw new AppError(404, 'Vendor not found');
        const day = query.date ? asDay(query.date, 'Date') : toDay(new Date());
        const rows: any[] = await VendorPrice.find({ vendor: vendorId }).lean();
        const item = { slug: String(query.product ?? '').trim(), name: String(query.name ?? '').trim(), size: String(query.size ?? '') };
        const { row, exactSize, many } = pickRow(rows, item, dayStart(day));
        return { date: day, row: row ? presentRow(row) : null, exactSize, many };
    },

    async addPrice(vendorId: string, body: any) {
        if (!isId(vendorId) || !(await Vendor.exists({ _id: vendorId, isDeleted: false }))) throw new AppError(404, 'Vendor not found');
        const row: any = cleanRow(body);
        const from = row.validFrom as Date;
        const others: any[] = (await VendorPrice.find({ vendor: vendorId })).filter((r: any) => sameTerms(r, row));
        if (others.some((r) => new Date(r.validFrom).getTime() === from.getTime())) {
            throw new AppError(400, 'This product already has a price starting that day — edit that one instead');
        }
        // The row before it for the same product (and size) ends the day before this one starts;
        // a later row already planned makes this one stop the day before it.
        const before: any = others.filter((r) => r.validFrom < from).sort((a, b) => b.validFrom - a.validFrom)[0];
        const after: any = others.filter((r) => r.validFrom > from).sort((a, b) => a.validFrom - b.validFrom)[0];
        const trimBefore = before && (!before.validTo || before.validTo >= from);
        if (after && (!row.validTo || row.validTo >= after.validFrom)) row.validTo = new Date(after.validFrom.getTime() - 1);
        // Nothing else may still run on any of its days.
        const clash = others.find((r) => r !== before && overlaps(r, row));
        if (clash) throw new AppError(400, clashText(clash));
        // Added inside a longer earlier row: that row is split, not cut short. It ends the day
        // before the new one, and a copy of it carries on from the day after the new one ends
        // to its own old end (or until the next planned row), so no day is left without a price.
        let rest: any = null;
        if (trimBefore && row.validTo) {
            const restFrom = new Date(row.validTo.getTime() + 1);
            const oldEnd: Date | null = before.validTo || null;
            const stop: Date | null = after ? new Date(after.validFrom.getTime() - 1) : null;
            const restTo = oldEnd && stop ? (oldEnd < stop ? oldEnd : stop) : (oldEnd || stop);
            if (!restTo || restTo >= restFrom) {
                const { _id, createdAt, updatedAt, __v, ...terms } = before.toObject();
                void _id; void createdAt; void updatedAt; void __v;
                rest = { ...terms, validFrom: restFrom, validTo: restTo };
                const clash2 = others.find((r) => r !== before && overlaps(r, rest));
                if (clash2) throw new AppError(400, clashText(clash2));
            }
        }
        if (trimBefore) {
            before.validTo = new Date(from.getTime() - 1);
            await before.save();
        }
        const created = await VendorPrice.create({ ...row, vendor: vendorId });
        if (rest) await VendorPrice.create(rest);
        return presentRow(created.toObject());
    },

    /** Same rule as adding: no two rows of the same product and size run on the same Dhaka day. */
    async updatePrice(vendorId: string, rowId: string, body: any) {
        if (!isId(rowId)) throw new AppError(404, 'Price not found');
        const current: any = await VendorPrice.findOne({ _id: rowId, vendor: vendorId });
        if (!current) throw new AppError(404, 'Price not found');
        const row = cleanRow({ ...current.toObject(), ...body, validFrom: body.validFrom ?? toDay(current.validFrom), validTo: body.validTo !== undefined ? body.validTo : (current.validTo ? toDay(current.validTo) : '') });
        const others: any[] = await VendorPrice.find({ vendor: vendorId, _id: { $ne: current._id } }).lean();
        const clash = others.find((r) => sameTerms(r, row) && overlaps(r, row));
        if (clash) throw new AppError(400, clashText(clash));
        Object.assign(current, row);
        await current.save();
        return presentRow(current.toObject());
    },

    async removePrice(vendorId: string, rowId: string) {
        if (!isId(rowId)) throw new AppError(404, 'Price not found');
        const r = await VendorPrice.findOneAndDelete({ _id: rowId, vendor: vendorId });
        if (!r) throw new AppError(404, 'Price not found');
    },

    /**
     * Is this vendor order ID already on another order of the same vendor? Compared without
     * case and spaces ("AB 12" = "ab12"); cancelled orders do not count.
     */
    async findVendorOrderId(vendor: unknown, vendorOrderId: unknown, exceptOrder?: unknown) {
        const key = String(vendorOrderId ?? '').normalize('NFKC').replace(/\s+/g, '');
        if (!isId(vendor) || !key) return null;
        const rx = new RegExp(`^\\s*${[...key].map(escapeRx).join('\\s*')}\\s*$`, 'i');
        const where: any = { vendor, vendorOrderId: rx, status: { $ne: 'cancelled' } };
        if (isId(exceptOrder)) where._id = { $ne: exceptOrder };
        return Order.findOne(where).select('_id orderId status').lean();
    },

    /** Admin: throw away an order's saved vendor figures and save them again from today's price list. */
    async recalculate(orderId: string, actor: { id?: unknown; name?: string; role?: string }) {
        if (!isId(orderId)) throw new AppError(404, 'Order not found');
        const order: any = await Order.findById(orderId).lean();
        if (!order) throw new AppError(404, 'Order not found');
        if (!order.vendor) throw new AppError(400, 'This order was not sold through a vendor');
        const snap = await snapshotVendorLines(order);
        if (!snap) throw new AppError(404, 'The vendor of this order is gone');
        await Order.updateOne({ _id: order._id }, {
            $set: { vendorSnapshot: snap },
            $push: { timeline: { status: 'admin_note', note: `Vendor figures re-calculated from the current price list: sale ৳${snap.saleTotal}, commission ৳${snap.commissionTotal}, vendor pays ৳${snap.payableTotal}`, by: actor, createdAt: new Date() } },
        });
        return vendorChallan({ ...order, vendorSnapshot: snap });
    },

    vendorLines,
    vendorChallan,
    snapshotVendorLines,
    ensureVendorSnapshot,
};

function cleanRow(b: any) {
    const productName = String(b.productName ?? '').trim();
    if (!productName) throw new AppError(400, 'Pick or type the product');
    const mrp = Number(b.mrp);
    const salePrice = Number(b.salePrice);
    const regularPrice = b.regularPrice === '' || b.regularPrice === undefined || b.regularPrice === null ? 0 : Number(b.regularPrice);
    if (!(mrp > 0)) throw new AppError(400, 'Enter the MRP');
    if (!(salePrice > 0)) throw new AppError(400, 'Enter the price the vendor sells at');
    if (salePrice > mrp) throw new AppError(400, 'The vendor’s selling price cannot be above the MRP');
    if (!(regularPrice >= 0)) throw new AppError(400, 'Karmo’s own price must be a number');
    if (regularPrice > mrp) throw new AppError(400, 'Karmo’s own price cannot be above the MRP');
    const commissionType = b.commissionType === 'fixed' ? 'fixed' : 'percent';
    const commissionValue = Number(b.commissionValue ?? 0);
    if (!Number.isFinite(commissionValue)) throw new AppError(400, 'Commission must be a number');
    if (commissionValue < 0) throw new AppError(400, 'Commission cannot be negative');
    if (commissionType === 'percent' && commissionValue > 100) throw new AppError(400, 'Commission must be between 0 and 100%');
    if (commissionType === 'fixed' && commissionValue > salePrice) throw new AppError(400, 'Commission cannot be above the selling price');
    const validFrom = dayStart(asDay(b.validFrom, 'From'));
    const toRaw = String(b.validTo ?? '').trim();
    const validTo = toRaw ? dayEnd(asDay(toRaw, 'To')) : null;
    if (validTo && validTo < validFrom) throw new AppError(400, 'The end date is before the start date');
    return {
        productKey: String(b.productKey ?? '').trim(),
        productName,
        division: String(b.division ?? '').trim(),
        size: String(b.size ?? '').trim(),
        sku: String(b.sku ?? '').trim(),
        mrp: Math.round(mrp),
        regularPrice: Math.round(regularPrice),
        salePrice: Math.round(salePrice),
        commissionType,
        commissionValue,
        validFrom,
        validTo,
        note: String(b.note ?? '').trim(),
    };
}

export default VendorService;
