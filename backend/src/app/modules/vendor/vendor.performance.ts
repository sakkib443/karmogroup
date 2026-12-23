import { Types } from 'mongoose';
import AppError from '../../utils/AppError';
import { Order } from '../order/order.model';
import { Vendor, VendorPrice } from './vendor.model';
import { figuresOf, dayStart, dayEnd } from './vendor.service';
import { SOLD_MATCH, receivedOf, dueOf, isSoldOf } from '../report/sales';
import { vendorCollectsOf } from '../accounts/accounts.rules';
import AccountsService from '../accounts/accounts.service';

/**
 * Vendors › Performance and Vendors › Vendor orders.
 *
 * Every money figure is the one Accounts › Vendor accounts and the vendor challan print:
 *   - sold orders = report/sales.ts SOLD_MATCH (confirmed onwards, not cancelled / returned /
 *     refunded / on hold, money not given back), placed on Dhaka days from..to;
 *   - sale value, MRP discount, commission and "Karmo gets" = vendor.service figuresOf (the
 *     figures saved on the order, else worked out from the price list — as the challan);
 *   - received / still to come = report/sales receivedOf / dueOf of the order (the customer's money).
 * The vendor's ledger balance (what it still owes Karmo after payments) is Accounts data: it is
 * added only for the super admin, straight from AccountsService.vendors.
 */

type Q = Record<string, unknown>;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isId = (v: unknown) => typeof v === 'string' && Types.ObjectId.isValid(v);
const n0 = (v: unknown) => Number(v) || 0;
const r0 = (v: unknown) => Math.round(Number(v) || 0);
const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** from / to Dhaka days ('' = open end). */
function periodOf(q: Q) {
    const day = (v: unknown, what: string) => {
        const s = String(v ?? '').trim();
        if (!s || s === 'all') return '';
        if (!DAY.test(s)) throw new AppError(400, `${what}: pick a date`);
        return s;
    };
    const from = day(q.from, 'From');
    const to = day(q.to, 'To');
    if (from && to && from > to) throw new AppError(400, 'The start date is after the end date');
    const createdAt: Record<string, Date> = {};
    if (from) createdAt.$gte = dayStart(from);
    if (to) createdAt.$lte = dayEnd(to);
    return { from, to, createdAt: Object.keys(createdAt).length ? createdAt : null };
}

const idsOf = (v: unknown) => String(v || '').split(',').map((s) => s.trim()).filter(isId).map((s) => new Types.ObjectId(s));

/** Closed without a sale, by how it ended. */
const endedAs = (o: any) => (o.status === 'cancelled' ? 'cancelled'
    : o.status === 'returned' || o.status === 'refunded' || o.paymentStatus === 'refunded' ? 'returned'
        : o.status === 'hold' ? 'hold' : o.status === 'pending' ? 'pending' : '');

type Row = {
    vendor: string; name: string; color: string; isActive: boolean; isDeleted: boolean; defaultCommission: number;
    placed: number; orders: number; pieces: number; mrpTotal: number; mrpDiscount: number; saleTotal: number; commission: number; karmoGets: number;
    received: number; due: number; cancelled: number; returned: number; pending: number; hold: number;
    cancelRate: number; avgOrder: number; commissionRate: number; vendorCollectedOrders: number; karmoCollectedOrders: number; unsaved: number; flagged: number;
    topProducts: { name: string; pieces: number; saleTotal: number }[];
    ledger?: { owedByVendor: number; owedToVendor: number; receivedFromVendor: number; paidToVendor: number; periodBalance: number; opening: number; closing: number };
};

const VendorPerformance = {
    /**
     * GET /vendors/performance?from=&to=&vendor=<id,id> — every vendor side by side for the days.
     * withLedger: the caller is the super admin (Accounts' vendor balances added).
     */
    async performance(q: Q, withLedger: boolean) {
        const p = periodOf(q);
        const picked = idsOf(q.vendor);
        const vendors: any[] = await Vendor.find(picked.length ? { _id: { $in: picked } } : {}).sort({ isDeleted: 1, name: 1 }).lean();
        const vids = vendors.map((v) => v._id);
        const base: any = { vendor: { $in: vids } };
        if (p.createdAt) base.createdAt = p.createdAt;
        const [orders, rows] = await Promise.all([
            Order.find(base).select('orderId vendor vendorName items createdAt status paymentStatus paymentMethod total advancePaid courierCollected courierOutcome consignmentId transactionId paymentDetails.transactionId vendorCollects +vendorSnapshot').lean() as Promise<any[]>,
            VendorPrice.find({ vendor: { $in: vids } }).lean() as Promise<any[]>,
        ]);
        const rowsOf = new Map<string, any[]>();
        for (const r of rows) { const k = String(r.vendor); if (!rowsOf.has(k)) rowsOf.set(k, []); rowsOf.get(k)!.push(r); }

        const out = new Map<string, Row & { _products: Map<string, { name: string; pieces: number; saleTotal: number }> }>();
        for (const v of vendors) {
            out.set(String(v._id), {
                vendor: String(v._id), name: v.name, color: v.color || '#4F46E5', isActive: v.isActive !== false, isDeleted: !!v.isDeleted, defaultCommission: n0(v.defaultCommission),
                placed: 0, orders: 0, pieces: 0, mrpTotal: 0, mrpDiscount: 0, saleTotal: 0, commission: 0, karmoGets: 0, received: 0, due: 0,
                cancelled: 0, returned: 0, pending: 0, hold: 0, cancelRate: 0, avgOrder: 0, commissionRate: 0, vendorCollectedOrders: 0, karmoCollectedOrders: 0,
                unsaved: 0, flagged: 0, topProducts: [], _products: new Map(),
            });
        }
        for (const o of orders) {
            const r = out.get(String(o.vendor));
            if (!r) continue;
            r.placed += 1;
            const ended = endedAs(o);
            if (ended === 'cancelled') r.cancelled += 1;
            else if (ended === 'returned') r.returned += 1;
            else if (ended === 'hold') r.hold += 1;
            else if (ended === 'pending') r.pending += 1;
            // The same test as SOLD_MATCH, in code.
            if (!isSoldOf(o)) continue;
            const v = vendors.find((x) => String(x._id) === String(o.vendor));
            const f: any = await figuresOf(o, v, rowsOf.get(String(o.vendor)) || []);
            if (!f) continue;
            r.orders += 1;
            for (const l of f.lines || []) {
                const qty = n0(l.quantity);
                r.pieces += qty;
                r.mrpTotal += r0(l.mrp) * qty;
                r.mrpDiscount += r0(l.discount) * qty;
                const key = String(l.name || '').trim().toLowerCase();
                const pr = r._products.get(key) || { name: String(l.name || ''), pieces: 0, saleTotal: 0 };
                pr.pieces += qty; pr.saleTotal += r0(l.saleTotal);
                r._products.set(key, pr);
            }
            r.saleTotal += r0(f.saleTotal);
            r.commission += r0(f.commissionTotal);
            r.karmoGets += r0(f.payableTotal);
            r.received += r0(receivedOf(o));
            r.due += r0(dueOf(o));
            if (vendorCollectsOf(o)) r.vendorCollectedOrders += 1; else r.karmoCollectedOrders += 1;
            if (f.source !== 'saved') r.unsaved += 1;
            if ((f.flags || []).some((k: string) => k !== 'price_differs') || f.source === 'stale') r.flagged += 1;
        }

        let ledger: Map<string, any> | null = null;
        if (withLedger) {
            const list: any[] = await AccountsService.vendors({ from: p.from || 'all', to: p.to || undefined, ...(picked.length ? { vendor: picked.join(',') } : {}), withCourier: '0', withGateway: '0' });
            ledger = new Map(list.map((x) => [String(x.vendor), x]));
        }

        const list: Row[] = [...out.values()]
            // A removed vendor shows only when it has orders in these days.
            .filter((r) => !r.isDeleted || r.placed > 0)
            .map(({ _products, ...r }) => {
                const closedUnsold = r.cancelled + r.returned;
                const row: Row = {
                    ...r,
                    cancelRate: r.placed ? Math.round((closedUnsold / r.placed) * 1000) / 10 : 0,
                    avgOrder: r.orders ? Math.round(r.saleTotal / r.orders) : 0,
                    commissionRate: r.saleTotal ? Math.round((r.commission / r.saleTotal) * 1000) / 10 : 0,
                    topProducts: [..._products.values()].sort((a, b) => b.pieces - a.pieces || b.saleTotal - a.saleTotal).slice(0, 5),
                };
                if (ledger) {
                    const l = ledger.get(r.vendor);
                    row.ledger = {
                        owedByVendor: n0(l?.owedByVendor), owedToVendor: n0(l?.owedToVendor), receivedFromVendor: n0(l?.receivedFromVendor),
                        paidToVendor: n0(l?.paidToVendor), periodBalance: n0(l?.periodBalance), opening: n0(l?.opening), closing: n0(l?.closing),
                    };
                }
                return row;
            });

        const sum = (k: keyof Row) => list.reduce((a, r) => a + n0(r[k]), 0);
        const totals = {
            placed: sum('placed'), orders: sum('orders'), pieces: sum('pieces'), mrpTotal: sum('mrpTotal'), mrpDiscount: sum('mrpDiscount'),
            saleTotal: sum('saleTotal'), commission: sum('commission'), karmoGets: sum('karmoGets'), received: sum('received'), due: sum('due'),
            cancelled: sum('cancelled'), returned: sum('returned'), pending: sum('pending'), hold: sum('hold'),
            cancelRate: 0, avgOrder: 0, commissionRate: 0,
            ledger: ledger ? {
                owedByVendor: list.reduce((a, r) => a + n0(r.ledger?.owedByVendor), 0),
                owedToVendor: list.reduce((a, r) => a + n0(r.ledger?.owedToVendor), 0),
                receivedFromVendor: list.reduce((a, r) => a + n0(r.ledger?.receivedFromVendor), 0),
                paidToVendor: list.reduce((a, r) => a + n0(r.ledger?.paidToVendor), 0),
                closing: list.reduce((a, r) => a + n0(r.ledger?.closing), 0),
            } : undefined,
        };
        totals.cancelRate = totals.placed ? Math.round(((totals.cancelled + totals.returned) / totals.placed) * 1000) / 10 : 0;
        totals.avgOrder = totals.orders ? Math.round(totals.saleTotal / totals.orders) : 0;
        totals.commissionRate = totals.saleTotal ? Math.round((totals.commission / totals.saleTotal) * 1000) / 10 : 0;
        return { from: p.from, to: p.to, withLedger: !!ledger, vendors: list, totals };
    },

    /**
     * GET /vendors/orders — every order sold through a vendor, newest first, with its vendor
     * figures. ?vendor=<id,id> &status=<status | sold | closed> &from=&to= &search= (order no,
     * vendor order id, phone, name) &page=&limit=. counts = orders per vendor for the tabs
     * (the same filters, every vendor).
     */
    async orders(q: Q) {
        const p = periodOf(q);
        const where: any = { vendor: { $ne: null } };
        if (p.createdAt) where.createdAt = p.createdAt;
        const status = String(q.status || '').trim();
        if (status === 'sold') Object.assign(where, SOLD_MATCH);
        else if (status === 'closed') where.$or = [{ status: { $in: ['cancelled', 'returned', 'refunded'] } }, { paymentStatus: 'refunded' }];
        else if (status && status !== 'all') {
            if (!/^[a-z_]{2,30}$/.test(status)) throw new AppError(400, 'Unknown status');
            where.status = status;
        }
        const term = String(q.search || '').trim().slice(0, 60);
        if (term) {
            const rx = new RegExp(escapeRx(term), 'i');
            where.$and = [{ $or: [{ orderId: rx }, { vendorOrderId: rx }, { 'shippingAddress.phone': rx }, { 'shippingAddress.fullName': rx }] }];
        }
        const counted = await Order.aggregate([{ $match: where }, { $group: { _id: '$vendor', n: { $sum: 1 } } }]);
        const counts: Record<string, number> = { all: 0 };
        for (const c of counted) { counts[String(c._id)] = c.n; counts.all += c.n; }

        const picked = idsOf(q.vendor);
        const list: any = { ...where, ...(picked.length ? { vendor: { $in: picked } } : {}) };
        const limit = Math.min(100, Math.max(1, Math.floor(n0(q.limit)) || 25));
        const total = await Order.countDocuments(list);
        const pages = Math.max(1, Math.ceil(total / limit));
        const page = Math.min(pages, Math.max(1, Math.floor(n0(q.page)) || 1));
        const orders: any[] = await Order.find(list)
            .select('orderId vendor vendorName vendorOrderId items createdAt status paymentStatus paymentMethod total advancePaid courierCollected courierOutcome consignmentId transactionId paymentDetails.transactionId vendorCollects shippingAddress.fullName shippingAddress.phone +vendorSnapshot')
            .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean();

        const vids = [...new Set(orders.map((o) => String(o.vendor)))];
        const [vendors, rows] = await Promise.all([
            Vendor.find({ _id: { $in: vids } }).lean() as Promise<any[]>,
            VendorPrice.find({ vendor: { $in: vids } }).lean() as Promise<any[]>,
        ]);
        const out = [];
        for (const o of orders) {
            const v = vendors.find((x) => String(x._id) === String(o.vendor));
            const f: any = v ? await figuresOf(o, v, rows.filter((r) => String(r.vendor) === String(v._id))) : null;
            out.push({
                _id: String(o._id), orderId: o.orderId, vendor: String(o.vendor), vendorName: f?.vendorName || o.vendorName || v?.name || '',
                color: v?.color || '#4F46E5', vendorOrderId: o.vendorOrderId || '', createdAt: o.createdAt,
                customer: { name: o.shippingAddress?.fullName || '', phone: o.shippingAddress?.phone || '' },
                items: (o.items || []).length, pieces: (o.items || []).reduce((a: number, it: any) => a + n0(it.quantity), 0),
                itemNames: (o.items || []).map((it: any) => `${it.name || ''}${it.size ? ` (${it.size})` : ''} × ${n0(it.quantity)}`),
                saleTotal: r0(f?.saleTotal), commission: r0(f?.commissionTotal), karmoGets: r0(f?.payableTotal),
                figures: f?.source || 'missing', sold: isSoldOf(o),
                orderTotal: r0(o.total), received: r0(receivedOf(o)), due: r0(dueOf(o)),
                status: o.status, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod,
                collectedBy: vendorCollectsOf(o) ? 'vendor' : 'karmo',
            });
        }
        return { from: p.from, to: p.to, orders: out, counts, total, page, pages, limit };
    },
};

export default VendorPerformance;
