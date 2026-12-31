import { Types } from 'mongoose';
import AppError from '../../utils/AppError';
import { Order } from '../order/order.model';
import { Vendor, VendorPrice } from '../vendor/vendor.model';
import { figuresOf, vendorChallan } from '../vendor/vendor.service';
import { CourierPayout } from '../courier/payout.model';
import { ParcelMath as P } from '../courier/payout.service';
import { rangeOf } from '../report/report.service';
import { PLACED_MATCH, SOLD_MATCH, NOT_SOLD, DAY, saleOf, receivedOf, dueOf, isPartialOf, cameInOf, givenBackOf, heldOf, ymd, dhakaDay, vendorLedgerOf } from '../report/sales';
import { divisionOf } from '../../constants/roles';
import { ADVANCE_METHODS, hasOnlineTransaction, vendorCollectsOf } from './accounts.rules';
import { AccountsSettings, VendorPayment, BalanceCheck, MoneyEntry, CASHBOOK_ACCOUNTS, MONEY_ACCOUNTS, ACCOUNT_LABEL } from './accounts.model';
import { SALARY_RX } from './accounts.validation';

/**
 * Accounts (super admin): what each sale made after the MRP discount, the coupon, the
 * courier, the payment gateway, the vendor's commission and the cost of goods; what each
 * vendor owes or is owed; and a cashbook of where the money is.
 *
 * Everything is worked out from the orders, so nobody keeps a separate book:
 *   - "sold", the period and Dhaka days are those of Analytics (report/sales.ts and
 *     report.service rangeOf), so netSale + deliveryCharged = Analytics sales;
 *   - vendor figures come from vendor.service figuresOf / vendorChallan (the printed challan);
 *   - courier money comes from the rules of courier/payout.service (ParcelMath).
 * Money is whole taka: order amounts are shared over lines on the running sum, so the
 * shares add up to the order amount exactly.
 */

type Q = Record<string, unknown>;
type Actor = { id?: unknown; name?: string; role?: string };
type Settings = {
    gatewayRates: { sslcommerz: number; bkash: number; nagad: number; rocket: number };
    openingDate: string;
    openingBalances: { bank: number; bkash: number; nagad: number; rocket: number; cash: number };
    gatewaySettlesTo: 'bank' | 'gateway';
    /** The couriers' cash-collection (COD) charge, % of the cash collected (payout.service codChargePct). */
    codChargePct: { pathao: number; steadfast: number };
};

export const DEFAULT_SETTINGS: Settings = {
    gatewayRates: { sslcommerz: 2.5, bkash: 1.5, nagad: 1.5, rocket: 1.5 },
    openingDate: '',
    openingBalances: { bank: 0, bkash: 0, nagad: 0, rocket: 0, cash: 0 },
    gatewaySettlesTo: 'bank',
    codChargePct: { pathao: 1, steadfast: 0 },
};

const ONLINE = ['sslcommerz', 'bkash', 'nagad', 'rocket'] as const;
/** Cashbook accounts whose opening is worked out from the movements, never typed in. */
const DERIVED_ACCOUNTS = ['courier', 'gateway'] as const;
const DAY_RX = /^\d{4}-\d{2}-\d{2}$/;
const dayStart = (d: string) => new Date(`${d}T00:00:00+06:00`);
const n0 = (v: unknown) => Number(v) || 0;
const r0 = (v: unknown) => Math.round(Number(v) || 0);
const isId = (v: unknown) => typeof v === 'string' && Types.ObjectId.isValid(v);
const flag = (q: Q, k: string, dflt: '1' | '0') => String(q[k] ?? dflt) !== '0';

/** Shares `amount` over `weights` in proportion, rounded on the running sum so the shares add up to it exactly. */
export function spread(amount: number, weights: number[]): number[] {
    if (!weights.length) return [];
    const total = weights.reduce((a, b) => a + b, 0);
    if (!total) return weights.map((_, i) => (i === 0 ? amount : 0));
    let cum = 0;
    let prev = 0;
    return weights.map((w) => {
        cum += w;
        const upTo = Math.round((amount * cum) / total);
        const s = upTo - prev;
        prev = upTo;
        return s;
    });
}

/** MongoDB's $round: half to even (what Analytics' aggregation uses for the coupon shares). */
export function roundEven(x: number): number {
    const f = Math.floor(x);
    const d = x - f;
    if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
}

/**
 * The order discount over the lines exactly as Analytics shares it (report.service lineStages):
 * weights = item.total (else price × quantity), running sum rounded half to even, nothing when
 * the lines add up to 0.
 */
export function spreadLikeAnalytics(amount: number, weights: number[]): number[] {
    const total = weights.reduce((a, b) => a + b, 0);
    let cum = 0;
    let prev = 0;
    return weights.map((w) => {
        cum += w;
        const upTo = total > 0 ? roundEven((amount * cum) / total) : 0;
        const s = upTo - prev;
        prev = upTo;
        return s;
    });
}

/** Analytics' LINE_VALUE: item.total when stored, else price × quantity. */
const lineValueOf = (it: any) => (it.total === undefined || it.total === null ? n0(it.price) * n0(it.quantity) : n0(it.total));

/* ─── Settings ──────────────────────────────────────────────────────────── */

async function settingsOf(): Promise<Settings> {
    // The couriers' COD rates: read here so every Accounts figure uses the saved ones.
    const [s, codChargePct]: [any, Settings['codChargePct']] = await Promise.all([AccountsSettings.findOne({ key: 'main' }).lean(), P.loadCodPct()]);
    if (!s) return { ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), codChargePct };
    const pick = (o: any, d: any) => Object.fromEntries(Object.keys(d).map((k) => [k, typeof o?.[k] === 'number' ? o[k] : d[k]]));
    return {
        gatewayRates: pick(s.gatewayRates, DEFAULT_SETTINGS.gatewayRates) as Settings['gatewayRates'],
        openingDate: DAY_RX.test(String(s.openingDate || '')) ? s.openingDate : '',
        openingBalances: pick(s.openingBalances, DEFAULT_SETTINGS.openingBalances) as Settings['openingBalances'],
        gatewaySettlesTo: s.gatewaySettlesTo === 'gateway' ? 'gateway' : 'bank',
        codChargePct,
    };
}

/* ─── The period (Analytics' own) ───────────────────────────────────────── */

/** Like Analytics: from/to Dhaka days; no from (or from=all) starts at the first order, as Analytics' from=all. */
async function periodOf(q: Q) {
    if (q.from && q.from !== 'all') return rangeOf(q);
    const first = await Order.findOne().sort({ createdAt: 1 }).select('createdAt').lean<{ createdAt: Date }>();
    return rangeOf({ ...q, from: first ? ymd(first.createdAt) : undefined }, 7300);
}
const periodOut = (p: { from: Date; end: Date }) => ({ from: ymd(p.from), to: ymd(p.end.getTime() - DAY) });

/* ─── One order's money ─────────────────────────────────────────────────── */

const ORDER_FIELDS = 'orderId createdAt updatedAt status paymentStatus paymentMethod total subtotal discount shippingCost advancePaid courierCollected courierOutcome returnedAmount items vendor vendorName vendorOrderId demoPayment paidAt consignmentId carrier courierStatus courierFee courierReturnFee courierCod courierCodCharge courierPayout courierPaidAt courierBookedAt transactionId paymentDetails.transactionId vendorCollects advanceMethod returnedByCustomer courierCodBefore';

/** The timeline fields the money trail reads (report/sales.ts givenBackOf, lastTl). */
const TRAIL_FIELDS = 'timeline.status timeline.note timeline.amount timeline.createdAt';

/** What the courier cost on a sold order: as reported, else an estimate (flagged). Not sent by courier → 0. */
function courierCostOf(o: any): { cost: number; estimated: boolean } {
    if (!o.consignmentId) return { cost: 0, estimated: false };
    const out = P.outcome(o);
    if (out === 'cancelled') return { cost: 0, estimated: false };
    if (out === 'returned') return { cost: P.chargesOf(o), estimated: P.returnFeeEstimated(o) };
    if (out === 'progress') {
        // Still on the way: the delivery charge quoted at booking + the COD charge on the cash to collect.
        return { cost: n0(o.courierFee) + Math.round((P.codOf(o) * P.codChargePct(o)) / 100), estimated: true };
    }
    const collected = P.collectedOf(o);
    const codEstimated = typeof o.courierCodCharge !== 'number' && P.codChargePct(o) > 0 && (collected || 0) > 0;
    return { cost: P.chargesOf(o), estimated: !o.courierFee || codEstimated || collected === null };
}

/** Cash the courier collected on the order (0 when it was not sent by courier or nothing is known). */
const courierPartOf = (o: any) => (o.consignmentId ? Math.max(0, P.collectedOf(o) ?? 0) : 0);

/** Money that came in on an order, whether or not it was given back later (report/sales.ts), in whole taka. */
const cameIn0 = (o: any) => r0(cameInOf(o));

/** One piece of money that reached Karmo without a courier, and the account it went to. */
type DirectPart = { amount: number; account: string; kind: 'advance' | 'gateway' | 'wallet' | 'cash'; method: string; fee: number; at: Date; note: string };

/**
 * Money that came in NOT through the courier: an online payment, a verified send-money, an
 * advance, or cash at the desk; where it went; and the gateway's fee on it. Two parts at most:
 *   the advance — to the account of its advanceMethod when recorded (fee only for an online way
 *                 with a rate), else by the order's payment method (COD → cash), on the day the
 *                 advance was taken;
 *   the rest    — by the order's payment method (online → that wallet / the gateway, else cash),
 *                 on the day it was paid.
 * So ৳5,000 by bKash in advance and ৳20,000 in cash later are ৳5,000 in bKash and ৳20,000 in cash.
 * A vendor-collected marketplace order (accounts.rules) brought Karmo nothing directly: the
 * marketplace has the money, and the vendor pays Karmo the payable (vendor payments).
 */
function directMoneyOf(o: any, settings: Settings, cameIn = cameIn0(o)) {
    const demo = !!o.demoPayment;
    if (vendorCollectsOf(o)) return { direct: 0, parts: [] as DirectPart[], method: '', fee: 0, demo, vendorCollected: true };
    // Marked paid by hand while the parcel was out (order.service keeps courierCodBefore): that
    // money came on its own, whatever the courier collects afterwards. Cash the courier took all
    // the same is a second payment: it is in the book too, and the orders check names the order.
    const paidApart = typeof o.courierCodBefore === 'number';
    let direct = Math.max(0, cameIn - (paidApart ? 0 : courierPartOf(o)));
    // The courier was asked to collect cash: only the advance came another way. (Not after a
    // partial delivery that was paid in full later: that rest did come another way.)
    const viaCourier = !!o.consignmentId && n0(o.courierCod) > 0 && P.outcome(o) !== 'partial';
    if (viaCourier) direct = Math.min(direct, r0(o.advancePaid));
    const isOnline = (m: string) => (ONLINE as readonly string[]).includes(m);
    // A fee only on real online money: an advance recorded with its online way, or a real
    // gateway / send-money transaction id (accounts.rules hasOnlineTransaction — not the id
    // staff's "mark paid" makes up), so the same order is charged the same however it got paid.
    const feeOn = (amount: number, method: string, proven: boolean) => {
        const rate = isOnline(method) && proven ? n0((settings.gatewayRates as any)[method]) : 0;
        return rate && !demo ? Math.round((amount * rate) / 100) : 0;
    };
    const pay = String(o.paymentMethod || 'cod');
    const parts: DirectPart[] = [];

    const advance = Math.min(direct, Math.max(0, r0(o.advancePaid)));
    if (advance > 0) {
        const am = (ADVANCE_METHODS as readonly string[]).includes(o.advanceMethod) ? String(o.advanceMethod) : '';
        const method = am || pay;
        parts.push({
            amount: advance, kind: 'advance', method: isOnline(method) ? method : am,
            account: method === 'sslcommerz' ? 'gateway' : isOnline(method) || am ? method : 'cash',
            fee: feeOn(advance, method, am ? true : hasOnlineTransaction(o)),
            at: lastTl(o, ['payment_advance']) || new Date(o.createdAt),
            note: isOnline(method) || am ? `Advance by ${method}` : 'Advance (way not recorded)',
        });
    }
    const rest = direct - advance;
    if (rest > 0) {
        const online = isOnline(pay);
        const paid = o.paymentStatus === 'paid' || o.paymentStatus === 'refunded';
        parts.push({
            amount: rest, kind: pay === 'sslcommerz' ? 'gateway' : online ? 'wallet' : 'cash', method: online ? pay : '',
            account: pay === 'sslcommerz' ? 'gateway' : online ? pay : pay === 'bank' ? 'bank' : 'cash',
            fee: feeOn(rest, pay, hasOnlineTransaction(o)),
            at: paid && o.paidAt ? new Date(o.paidAt) : lastTl(o, ['payment_paid']) || new Date(o.paidAt || o.createdAt),
            note: online ? `Paid by ${pay}` : pay === 'bank' ? 'Bank transfer' : 'Cash',
        });
    }
    const charged = parts.find((p) => p.fee > 0);
    return { direct, parts, method: charged ? charged.method : '', fee: parts.reduce((a, p) => a + p.fee, 0), demo, vendorCollected: false };
}

type LineRow = {
    orderId: string; orderNo: string; date: string; createdAt: Date; status: string; source: 'own' | 'vendor'; vendor: string; vendorName: string;
    product: string; division: string; size: string; qty: number; mrp: number; unitPrice: number; mrpDiscount: number; lineSale: number;
    couponShare: number; netSale: number; deliveryShare: number; courierShare: number; courierEstimated: boolean;
    gatewayShare: number; gatewayEstimated: boolean; gatewayMethod: string; commission: number; goodsCost: number; costMissing: boolean; profit: number; flags: string[];
    /** Order-level money shared to the line, for received / due: (netSale + deliveryShare) / sale. */
    _share: number;
    /** The line's sales as Analytics counts a product's (report.service NET_VALUE). */
    _an: number;
};
type OrderCalc = {
    o: any; sale: number; received: number; due: number; delivery: number; courier: number; courierEstimated: boolean; gateway: number;
    gatewayMethod: string; vendorFig: any | null; lines: LineRow[];
    /** Every line of the order passed the filters. */
    whole: boolean;
    /** With a division / product filter: the received money shared to the kept lines, as Analytics (unrounded). */
    receivedPart?: number;
};

type Ctx = {
    settings: Settings; vendors: Map<string, any>; priceRows: Map<string, any[]>; flags: { withCourier: boolean; withGateway: boolean; withCost: boolean };
    /** A division / product filter is on: sales are the lines' money without delivery, like Analytics. */
    filtered: boolean;
};

async function contextFor(orders: any[], q: Q): Promise<Ctx> {
    const ids = [...new Set(orders.filter((o) => o.vendor).map((o) => String(o.vendor)))];
    const [settings, vendors, rows, apiIds] = await Promise.all([
        settingsOf(),
        ids.length ? Vendor.find({ _id: { $in: ids } }).lean() : Promise.resolve([]),
        ids.length ? VendorPrice.find({ vendor: { $in: ids } }).lean() : Promise.resolve([]),
        CourierPayout.find({ source: 'api' }).select('_id').lean(),
    ]);
    P.markApi(orders, new Set(apiIds.map((p: any) => String(p._id))));
    const priceRows = new Map<string, any[]>();
    for (const r of rows as any[]) {
        const k = String(r.vendor);
        if (!priceRows.has(k)) priceRows.set(k, []);
        priceRows.get(k)!.push(r);
    }
    return {
        settings,
        vendors: new Map((vendors as any[]).map((v) => [String(v._id), v])),
        priceRows,
        flags: { withCourier: flag(q, 'withCourier', '1'), withGateway: flag(q, 'withGateway', '1'), withCost: flag(q, 'withCost', '0') },
        filtered: lineFilterOn(q),
    };
}

function profitOf(l: LineRow, f: Ctx['flags']) {
    return l.netSale + l.deliveryShare - (f.withCourier ? l.courierShare : 0) - (f.withGateway ? l.gatewayShare : 0) - l.commission - (f.withCost ? l.goodsCost : 0);
}

/** One sold order: its lines with every share of money. */
async function calcOrder(o: any, ctx: Ctx): Promise<OrderCalc> {
    const items: any[] = o.items || [];
    const lineSale = items.map((i) => r0(n0(i.price) * n0(i.quantity)));
    const lineValue = items.map(lineValueOf);
    const coupon = spreadLikeAnalytics(n0(o.discount), lineValue);
    const pre = lineSale.map((s, i) => s - coupon[i]);
    const sale = saleOf(o);
    const partial = isPartialOf(o);
    const part = partial ? (n0(o.total) > 0 ? sale / n0(o.total) : 0) : 1;
    const delivery = Math.round(n0(o.shippingCost) * part);
    const orderNet = sale - delivery;
    // A product's sales exactly as Analytics counts them (report.service NET_VALUE): the line's
    // money after its part of the discount; pieces that came back leave THEIR line once their
    // money is given back (order.returnedAmount), not every line; a partial delivery counts for
    // the same part of each line as of the whole order.
    const backPaid = n0(o.returnedAmount) > 0;
    const keptTotal = Math.max(0, n0(o.total) - n0(o.returnedAmount));
    const goodsScale = partial && keptTotal > 0 ? sale / keptTotal : 1;
    const likeAnalytics = items.map((it, i) => {
        const v = lineValue[i] - coupon[i];
        const q = n0(it.quantity);
        return roundEven((backPaid ? (v * Math.max(0, q - n0(it.returnedQty))) / Math.max(1, q) : v) * goodsScale);
    });
    // The lines must add up to the order's sale without delivery, to the taka.
    const base = backPaid || partial ? likeAnalytics : pre;
    const preSum = base.reduce((a, b) => a + b, 0);
    const net = preSum === orderNet ? base : spread(orderNet, base.map((x) => Math.max(0, x)));
    const deliveryShare = spread(delivery, lineSale);
    const { cost: courier, estimated: courierEstimated } = courierCostOf(o);
    const courierShare = spread(courier, lineSale);
    const dm = directMoneyOf(o, ctx.settings, r0(receivedOf(o)));
    const gatewayShare = spread(dm.fee, lineSale);

    let vendorFig: any = null;
    if (o.vendor) {
        const v = ctx.vendors.get(String(o.vendor));
        vendorFig = v ? await figuresOf(o, v, ctx.priceRows.get(String(o.vendor)) || []) : null;
    }
    const orderFlags: string[] = [];
    if (partial) orderFlags.push('partial');
    else if (backPaid || preSum !== orderNet) orderFlags.push('adjusted');
    if (courierEstimated) orderFlags.push('courierEstimated');
    if (dm.fee > 0) orderFlags.push('gatewayEstimated');
    if (dm.demo) orderFlags.push('demoPayment');
    if (o.vendor && !vendorFig) orderFlags.push('vendorMissing');
    if (vendorFig && vendorFig.source !== 'saved') orderFlags.push(`vendorFigures_${vendorFig.source}`);

    const date = ymd(o.createdAt);
    const lines: LineRow[] = items.map((it, i) => {
        const qty = n0(it.quantity);
        const unitPrice = n0(it.price);
        const vl = vendorFig?.lines?.[i];
        const mrp = vl ? r0(vl.mrp) : Math.max(r0(it.originalPrice), r0(unitPrice));
        const mrpDiscount = vl ? Math.max(0, r0(vl.discount) * n0(vl.quantity)) : Math.max(0, r0((mrp - unitPrice) * qty));
        // Pieces that came back are on the shelf again: they cost nothing on this sale.
        const goodsCost = r0(n0(it.cost) * Math.max(0, qty - n0(it.returnedQty)));
        const flags = [...orderFlags, ...((vl?.flags as string[]) || [])];
        const costMissing = !(n0(it.cost) > 0);
        if (costMissing) flags.push('costMissing');
        const row: LineRow = {
            orderId: String(o._id), orderNo: o.orderId || '', date, createdAt: o.createdAt, status: o.status,
            source: o.vendor ? 'vendor' : 'own', vendor: o.vendor ? String(o.vendor) : '', vendorName: o.vendor ? (vendorFig?.vendorName || o.vendorName || '') : '',
            product: String(it.name || ''), division: divisionOf(it.division), size: String(it.size || ''), qty, mrp, unitPrice, mrpDiscount,
            lineSale: lineSale[i], couponShare: coupon[i], netSale: net[i], deliveryShare: deliveryShare[i],
            courierShare: courierShare[i], courierEstimated, gatewayShare: gatewayShare[i], gatewayEstimated: gatewayShare[i] > 0, gatewayMethod: dm.fee > 0 ? dm.method : '',
            commission: vl ? r0(vl.commission) : 0, goodsCost, costMissing, profit: 0, flags,
            _share: sale > 0 ? (net[i] + deliveryShare[i]) / sale : 0,
            _an: likeAnalytics[i],
        };
        row.profit = profitOf(row, ctx.flags);
        return row;
    });
    return {
        o, sale, received: receivedOf(o), due: dueOf(o), delivery, courier, courierEstimated, gateway: dm.fee, gatewayMethod: dm.method,
        vendorFig, lines, whole: true,
    };
}

/** Sold orders of the period with the filters that the database can do (source, vendor, product name). */
/** The filters the database can do on an order: sold by (own / vendor), the vendors, the product name. */
function orderFilters(q: Q) {
    const and: Record<string, any>[] = [];
    if (q.source === 'own') and.push({ vendor: null });
    if (q.source === 'vendor') and.push({ vendor: { $ne: null } });
    const vids = String(q.vendor || '').split(',').map((s) => s.trim()).filter(isId);
    if (vids.length) and.push({ vendor: { $in: vids.map((s) => new Types.ObjectId(s)) } });
    const name = String(q.q || '').trim();
    if (name) and.push({ 'items.name': new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
    return and;
}
async function soldOrders(q: Q, p: { from: Date; end: Date }) {
    const match: Record<string, any> = { createdAt: { $gte: p.from, $lt: p.end }, ...SOLD_MATCH };
    const and = orderFilters(q);
    if (and.length) match.$and = and;
    return Order.find(match).select(`${ORDER_FIELDS} +vendorSnapshot`).sort({ createdAt: -1 }).lean();
}

/**
 * Courier charges on parcels of the period that are NOT sales: the courier brought the parcel
 * back (its return charge), or it was delivered and the customer sent the goods back later (the
 * delivery and COD charge were paid all the same). The cash book has them (courier charges);
 * here they stand beside the courier cost of the sales, so both pages name the same courier
 * money. By order date, like everything else on the sales pages. With a division / product
 * filter a parcel counts for the part of its lines the filter keeps.
 */
async function unsoldCourier(q: Q, p: { from: Date; end: Date }) {
    const [orders, apiIds] = await Promise.all([
        Order.find({
            createdAt: { $gte: p.from, $lt: p.end }, consignmentId: { $nin: ['', null] },
            $and: [{ $or: [{ status: { $in: NOT_SOLD } }, { paymentStatus: 'refunded' }] }, ...orderFilters(q)],
        }).select(ORDER_FIELDS).lean(),
        CourierPayout.find({ source: 'api' }).select('_id').lean(),
    ]);
    P.markApi(orders as any[], new Set(apiIds.map((x: any) => String(x._id))));
    const division = q.division && q.division !== 'all' ? divisionOf(q.division) : '';
    const name = String(q.q || '').trim().toLowerCase();
    const rows: { at: Date; cost: number; estimated: boolean }[] = [];
    for (const o of orders as any[]) {
        if (!P.finished(o)) continue;
        let cost = P.chargesOf(o);
        if (division || name) {
            const items: any[] = o.items || [];
            const w = items.map((i) => r0(n0(i.price) * n0(i.quantity)));
            const kept = items.map((i) => (!division || divisionOf(i.division) === division) && (!name || String(i.name || '').toLowerCase().includes(name)));
            cost = spread(cost, w).reduce((a, x, i) => a + (kept[i] ? x : 0), 0);
        }
        if (!cost) continue;
        const estimated = P.outcome(o) === 'returned' ? P.returnFeeEstimated(o) : !o.courierFee || typeof o.courierCodCharge !== 'number';
        rows.push({ at: o.createdAt, cost, estimated });
    }
    return rows;
}

/** Lines the filters keep: division and product name (the order filters are already applied). */
function lineFilter(q: Q) {
    const division = q.division && q.division !== 'all' ? divisionOf(q.division) : '';
    const name = String(q.q || '').trim().toLowerCase();
    return (l: LineRow) => (!division || l.division === division) && (!name || l.product.toLowerCase().includes(name));
}
const lineFilterOn = (q: Q) => !!(q.division && q.division !== 'all') || !!String(q.q || '').trim();

/**
 * A division / product filter keeps only some lines of an order. Then, exactly as Analytics
 * with a product picked (report.service lineStages): the order counts for its kept lines' own
 * sales (NET_VALUE: after their discount share, less their own pieces that came back, a partial
 * delivery scaled), WITHOUT delivery; received is shared by that part of the order's sale.
 */
function keepLinesLikeAnalytics(c: OrderCalc, f: Ctx['flags']) {
    const amount = c.lines.reduce((a, l) => a + l._an, 0);
    c.lines.forEach((l) => {
        l.netSale = l._an;
        l.deliveryShare = 0;
        l.profit = profitOf(l, f);
    });
    c.receivedPart = c.sale > 0 ? (receivedOf(c.o) * amount) / c.sale : 0;
}

async function computeLines(q: Q, p: { from: Date; end: Date }) {
    const orders: any[] = await soldOrders(q, p);
    const ctx = await contextFor(orders, q);
    const keep = lineFilter(q);
    const calcs: OrderCalc[] = [];
    for (const o of orders) {
        const c = await calcOrder(o, ctx);
        const kept = c.lines.filter(keep);
        c.whole = kept.length === c.lines.length;
        c.lines = kept;
        if (!c.lines.length) continue;
        if (ctx.filtered) keepLinesLikeAnalytics(c, ctx.flags);
        calcs.push(c);
    }
    return { calcs, ctx };
}

/* ─── By order: the owner's order sheet (31 Dec 2026) ───────────────────── */

/**
 * One row per order, the way the owner's sheet reads:
 *   1. the products, MRP → the sale price (and the percent off) → the total;
 *   2. the delivery charge the customer paid (or free) and what the courier charges;
 *   3. a vendor's commission on the sale price;
 *   4. Karmo's own orders only: how the money comes (advance and the rest, or all at once),
 *      by which way, and each way's charge at its flat rate — each part's and the total.
 * Charges are in taka and paisa at the rates of Accounts › Settings; the courier's own COD
 * charge is used once the courier reports it.
 */
const r2 = (x: number) => Math.round(x * 100) / 100;
const pctOff = (mrp: number, price: number) => (mrp > 0 && price < mrp ? r2(((mrp - price) / mrp) * 100) : 0);
type PayPart = { kind: 'advance' | 'full' | 'due'; amount: number; method: string; status: 'received' | 'due'; rate: number; fee: number; feeActual: boolean };

function payPartsOf(o: any, settings: Settings): PayPart[] {
    const total = r0(o.total);
    const pay = String(o.paymentMethod || 'cod');
    const paidAll = o.paymentStatus === 'paid' || o.paymentStatus === 'refunded';
    const codPct = /steadfast/i.test(o.carrier || '') ? n0(settings.codChargePct?.steadfast) : n0(settings.codChargePct?.pathao);
    const rateOf = (m: string) => (m === 'cod' ? codPct : n0((settings.gatewayRates as any)[m]));
    const part = (kind: PayPart['kind'], amount: number, method: string, status: PayPart['status']): PayPart => {
        const rate = rateOf(method);
        if (method === 'cod' && typeof o.courierCodCharge === 'number') return { kind, amount, method, status, rate, fee: o.courierCodCharge, feeActual: true };
        return { kind, amount, method, status, rate, fee: o.demoPayment && method !== 'cod' ? 0 : r2((amount * rate) / 100), feeActual: false };
    };
    const parts: PayPart[] = [];
    const advance = Math.min(total, Math.max(0, r0(o.advancePaid)));
    if (advance > 0) parts.push(part('advance', advance, String(o.advanceMethod || (pay === 'cod' ? 'cash' : pay)), 'received'));
    const rest = total - advance;
    if (rest > 0) parts.push(part(advance > 0 ? 'due' : 'full', rest, pay, paidAll ? 'received' : 'due'));
    return parts;
}

async function orderSheet(q: Q) {
    // The Orders page asks for the rows it shows: ?ids=a,b,c (any status, no period).
    const idList = String(q.ids || '').split(',').filter(isId).slice(0, 200);
    if (idList.length) return sheetRows(idList.map((x) => new Types.ObjectId(x)));
    const p = await periodOf(q);
    const match: Record<string, any> = { createdAt: { $gte: p.from, $lt: p.end }, ...PLACED_MATCH };
    const status = String(q.status || '').trim();
    if (status && status !== 'all') match.status = status;
    const and = orderFilters(q);
    const term = String(q.order || '').trim();
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (term) and.push({ $or: [{ orderId: new RegExp(esc, 'i') }, { 'shippingAddress.fullName': new RegExp(esc, 'i') }] });
    if (and.length) match.$and = and;
    const limit = Math.min(100, Math.max(1, Number(q.limit) || 25));
    const total = await Order.countDocuments(match);
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(q.page) || 1));
    const orders: any[] = await Order.find(match).select(SHEET_FIELDS).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean();
    const { rows, settings } = await sheetOf(orders, q);
    return { ...periodOut(p), rows, total, page, pages, limit, gatewayRates: settings.gatewayRates, codChargePct: settings.codChargePct };
}

const SHEET_FIELDS = `${ORDER_FIELDS} +vendorSnapshot shippingAddress.fullName shippingAddress.phone shippingFreeReason couponCode vendorPaidAt vendorPaidBy`;

async function sheetRows(ids: Types.ObjectId[]) {
    const orders: any[] = await Order.find({ _id: { $in: ids } }).select(SHEET_FIELDS).lean();
    const { rows, settings } = await sheetOf(orders, {});
    return { rows, total: rows.length, page: 1, pages: 1, limit: rows.length, gatewayRates: settings.gatewayRates, codChargePct: settings.codChargePct };
}

async function sheetOf(orders: any[], q: Q) {
    const ctx = await contextFor(orders, q);
    const rows = [];
    for (const o of orders) {
        const c = await calcOrder(o, ctx);
        const v = c.vendorFig;
        const lines = c.lines.map((l) => ({
            product: l.product, size: l.size, qty: l.qty, mrp: l.mrp, price: l.unitPrice, offPct: pctOff(l.mrp, l.unitPrice),
            mrpTotal: l.mrp * l.qty, total: l.lineSale, commission: l.commission,
        }));
        const goods = lines.reduce((a, l) => a + l.total, 0);
        const mrpTotal = lines.reduce((a, l) => a + l.mrpTotal, 0);
        const karmoTakes = !o.vendor || !vendorCollectsOf(o);
        const parts = karmoTakes ? payPartsOf(o, ctx.settings) : [];
        const feeOf = (k: PayPart['kind'][]) => r2(parts.filter((x) => k.includes(x.kind)).reduce((a, x) => a + x.fee, 0));
        let vendor = null;
        if (o.vendor) {
            const sale = r0(v?.saleTotal ?? goods);
            const commission = r0(v?.commissionTotal ?? 0);
            const types = new Set((v?.lines || []).map((x: any) => `${x.commissionType}:${x.commissionValue}`));
            const one: any = types.size === 1 ? v.lines[0] : null;
            vendor = {
                name: v?.vendorName || o.vendorName || '', sale, commission, payable: r0(v?.payableTotal ?? sale - commission),
                pct: one && one.commissionType !== 'fixed' ? n0(one.commissionValue) : sale > 0 ? r2((commission / sale) * 100) : 0,
                fixed: !!one && one.commissionType === 'fixed', collectedBy: vendorCollectsOf(o) ? 'vendor' : 'karmo',
                paid: !!o.vendorPaidAt, paidAt: o.vendorPaidAt || null, paidBy: o.vendorPaidBy?.name || '',
            };
        }
        rows.push({
            id: String(o._id), orderNo: o.orderId || '', date: ymd(o.createdAt), createdAt: o.createdAt, status: o.status, paymentStatus: o.paymentStatus,
            customer: o.shippingAddress?.fullName || '', phone: o.shippingAddress?.phone || '',
            source: o.vendor ? 'vendor' : 'own', vendorOrderId: o.vendorOrderId || '',
            lines, mrpTotal, goods, offTotal: Math.max(0, mrpTotal - goods), coupon: r0(o.discount), couponCode: o.couponCode || '',
            delivery: { charged: r0(o.shippingCost), free: !(r0(o.shippingCost) > 0), freeReason: o.shippingFreeReason || '' },
            total: r0(o.total),
            courier: { carrier: o.carrier || '', booked: !!o.consignmentId, fee: r0(o.courierFee) },
            payment: karmoTakes ? { plan: parts.some((x) => x.kind === 'advance') ? 'advance' : parts[0]?.method === 'cod' ? 'cod' : 'full', parts, advanceFee: feeOf(['advance']), dueFee: feeOf(['due', 'full']), feeTotal: feeOf(['advance', 'due', 'full']) } : null,
            vendor,
        });
    }
    return { rows, settings: ctx.settings };
}

/* ─── Totals ────────────────────────────────────────────────────────────── */

const MONEY_KEYS = ['mrpTotal', 'mrpDiscount', 'saleTotal', 'couponDiscount', 'netSale', 'deliveryCharged', 'courier', 'gateway', 'commission', 'goodsCost', 'profit'] as const;
type Tot = Record<(typeof MONEY_KEYS)[number], number> & { orders: number; pieces: number; received: number; due: number; courierEstimatedCount: number; costMissingCount: number };
const emptyTot = (): Tot => ({ orders: 0, pieces: 0, mrpTotal: 0, mrpDiscount: 0, saleTotal: 0, couponDiscount: 0, netSale: 0, deliveryCharged: 0, courier: 0, courierEstimatedCount: 0, gateway: 0, commission: 0, goodsCost: 0, costMissingCount: 0, profit: 0, received: 0, due: 0 });

/** The money received on an order that counts for its kept lines (whole taka unless a filter shares it). */
function receivedRaw(c: OrderCalc): number {
    if (c.receivedPart !== undefined) return c.receivedPart;
    if (c.whole) return c.received;
    const share = c.lines.reduce((a, l) => a + l._share, 0);
    return c.received * Math.min(1, share);
}

/** receivedRaw shared over the kept lines (by netSale + delivery): whole taka when the order's figure is. */
function lineReceived(c: OrderCalc): number[] {
    const raw = receivedRaw(c);
    const w = c.lines.map((l) => Math.max(0, l.netSale + l.deliveryShare));
    if (Number.isInteger(raw)) return spread(raw, w);
    const tw = w.reduce((a, b) => a + b, 0);
    return w.map((x, i) => (tw ? (raw * x) / tw : i === 0 ? raw : 0));
}

/** Whole taka for each part, rounded on the running sum, the last one closing on `total` exactly. */
function roundRunning(vals: number[], total: number): number[] {
    let cum = 0;
    let prev = 0;
    return vals.map((v, i) => {
        cum += v;
        const upTo = i === vals.length - 1 ? total : Math.round(cum);
        const s = upTo - prev;
        prev = upTo;
        return s;
    });
}

function addOrder(t: Tot, c: OrderCalc, f: Ctx['flags']) {
    t.orders += 1;
    for (const l of c.lines) {
        t.pieces += l.qty;
        t.mrpTotal += l.mrp * l.qty;
        t.mrpDiscount += l.mrpDiscount;
        t.saleTotal += l.lineSale;
        t.couponDiscount += l.couponShare;
        t.netSale += l.netSale;
        t.deliveryCharged += l.deliveryShare;
        t.courier += f.withCourier ? l.courierShare : 0;
        t.gateway += f.withGateway ? l.gatewayShare : 0;
        t.commission += l.commission;
        t.goodsCost += f.withCost ? l.goodsCost : 0;
        t.profit += l.profit;
        if (l.costMissing) t.costMissingCount += 1;
    }
    if (c.courierEstimated && c.lines.some((l) => l.courierShare)) t.courierEstimatedCount += 1;
    t.received += receivedRaw(c);
}
/** Shares of received money can leave paisa: whole taka, with received + due = netSale + delivery (like Analytics). */
function closeTot(t: Tot) {
    t.received = Math.round(t.received);
    t.due = t.netSale + t.deliveryCharged - t.received;
    return t;
}

/* ─── Vendor ledger ─────────────────────────────────────────────────────── */

/**
 * One vendor order in the ledger (who collected: accounts.rules vendorCollectsOf).
 *   Vendor collected → the vendor owes Karmo the order's sale (goods + delivery − discount) less its commission.
 *   Karmo collected  → Karmo owes the vendor its commission, on the money actually received
 *                      (receivedOf / sale of the order); the rest is pendingCommission, owed
 *                      neither way until the money comes in.
 */
function ledgerOf(fig: any, o: any) {
    // The one rule (report/sales.ts vendorLedgerOf), on the figures for the part still sold.
    const l = vendorLedgerOf(o, { sale: r0(fig.saleTotal), commission: r0(fig.commissionTotal), karmoGets: r0(fig.payableTotal) }, vendorCollectsOf(o));
    return { ...l, collectedAuto: typeof o.vendorCollects !== 'boolean' };
}

const activePayments = (where: Record<string, any>) => VendorPayment.find({ ...where, deletedAt: null }).sort({ date: 1, createdAt: 1 }).lean();

/* ─── Cashbook ──────────────────────────────────────────────────────────── */

/** Customer money in the book: cash the courier collected, online and wallet payments, advances, cash, and refunds (out). */
const CUSTOMER_KINDS = new Set(['cod', 'gateway', 'wallet', 'advance', 'cash', 'refund']);

type Move = { at: Date; account: string; kind: string; ref: string; note: string; in: number; out: number; category?: string; entryId?: string };

const lastTl = (o: any, statuses: string[]): Date | null => {
    const hits = (o.timeline || []).filter((t: any) => statuses.includes(t.status) && t.createdAt);
    return hits.length ? new Date(hits[hits.length - 1].createdAt) : null;
};

async function allMoves(settings: Settings) {
    const moves: Move[] = [];
    const push = (m: Omit<Move, 'in' | 'out'> & { in?: number; out?: number }) => {
        const i = r0(m.in);
        const o = r0(m.out);
        if (i || o) moves.push({ ...m, in: i, out: o } as Move);
    };
    const [orders, payouts, payments, apiIds, entries] = await Promise.all([
        Order.find({
            $or: [{ consignmentId: { $nin: ['', null] } }, { paymentStatus: { $in: ['paid', 'refunded'] } }, { advancePaid: { $gt: 0 } }, { status: 'refunded' }],
        }).select(`${ORDER_FIELDS} ${TRAIL_FIELDS}`).lean(),
        CourierPayout.find({}).lean(),
        activePayments({}),
        CourierPayout.find({ source: 'api' }).select('_id').lean(),
        MoneyEntry.find({ deletedAt: null }).sort({ date: 1, createdAt: 1 }).lean(),
    ]);
    P.markApi(orders as any[], new Set(apiIds.map((p: any) => String(p._id))));
    const vendorNames = new Map<string, string>(
        (await Vendor.find({ _id: { $in: [...new Set(payments.map((p: any) => String(p.vendor)))] } }).select('name').lean()).map((v: any) => [String(v._id), v.name]),
    );
    let demoSkipped = 0;
    const settledNet = new Map<string, number>();
    // The order's own figures against what the book took in for it (balance: orders).
    const orderCheck = { held: 0, inBook: 0, rows: [] as { orderId: string; orderNo: string; held: number; inBook: number }[] };

    for (const o of orders as any[]) {
        const ref = o.orderId || String(o._id);
        const firstMove = moves.length;
        // ── With the courier: cash collected in, its charges out (payout.service rules) ──
        if (o.consignmentId && P.finished(o)) {
            const out = P.outcome(o);
            const at = (out === 'returned' ? lastTl(o, ['returned']) : lastTl(o, ['delivered'])) || o.courierPaidAt || o.courierBookedAt || o.updatedAt;
            const collected = P.collectedOf(o) ?? 0;
            const charges = P.chargesOf(o);
            push({ at, account: 'courier', kind: 'cod', ref, note: `${o.carrier || 'Courier'} collected`, in: collected });
            push({ at, account: 'courier', kind: 'courier_charges', ref, note: out === 'returned' ? 'Return charge' : 'Delivery + COD charge', out: charges });
        }
        if (o.consignmentId && P.settled(o)) {
            const k = String(o.courierPayout);
            settledNet.set(k, (settledNet.get(k) || 0) + P.netOf(o));
        }
        // ── Not through the courier: online payment, send-money, advance, cash at the desk ──
        const cameIn = cameIn0(o);
        const dm = directMoneyOf(o, settings, cameIn);
        const bankFor = (account: string) => (account === 'gateway' && settings.gatewaySettlesTo === 'bank' ? 'bank' : account);
        if (dm.direct > 0 && dm.demo) demoSkipped += 1;
        // A demo payment is not real money: it is left out of the book, and so is giving it back.
        const inBook = dm.demo ? [] : dm.parts;
        for (const p of inBook) {
            push({ at: p.at, account: p.account, kind: p.kind, ref, note: p.note, in: p.amount });
            push({ at: p.at, account: p.account, kind: 'gateway_fee', ref, note: `${p.method} fee (estimated)`, out: p.fee });
            if (p.account === 'gateway' && settings.gatewaySettlesTo === 'bank') {
                push({ at: p.at, account: 'gateway', kind: 'settlement', ref, note: 'Settled to the bank', out: p.amount - p.fee });
                push({ at: p.at, account: 'bank', kind: 'settlement', ref, note: 'From the online gateway', in: p.amount - p.fee });
            }
        }
        // ── Money given back (report/sales.ts givenBackOf): each time on its own day, for the
        // amount that really went back — a whole return gives back the goods, not the delivery
        // charge. Out of the account it came in, the last money in first; what the courier
        // brought is in the bank. Never more than the book took in on this order. ──
        const pool = inBook.map((p) => ({ account: bankFor(p.account), left: p.amount, at: p.at.getTime(), courier: false }));
        const courierCash = courierPartOf(o);
        if (courierCash > 0) pool.push({ account: 'bank', left: courierCash, at: (lastTl(o, ['delivered']) || new Date(o.updatedAt)).getTime(), courier: true });
        pool.sort((a, b) => b.at - a.at);
        for (const g of givenBackOf(o)) {
            const at = g.at || new Date(o.updatedAt);
            const note = g.whole ? 'Refund to the customer' : 'Part refund to the customer';
            let need = g.amount;
            for (const p of pool) {
                const take = Math.min(need, p.left);
                if (take <= 0) continue;
                push({ at, account: p.account, kind: 'refund', ref, note: p.courier ? `${note} (courier money)` : note, out: take });
                p.left -= take;
                need -= take;
            }
        }
        // ── The check: what the order itself says Karmo holds (came in − given back, by the one
        // money rule) against the customer money the book has for it. A demo payment and a
        // vendor-collected order bring no money into the book, so they are not compared. ──
        if (!dm.demo && !dm.vendorCollected) {
            const held = r0(heldOf(o));
            const inBook = moves.slice(firstMove).reduce((a, m) => a + (CUSTOMER_KINDS.has(m.kind) ? m.in - m.out : 0), 0);
            orderCheck.held += held;
            orderCheck.inBook += inBook;
            if (held !== inBook) orderCheck.rows.push({ orderId: String(o._id), orderNo: ref, held, inBook });
        }
    }

    // ── Courier payouts: counted amounts only (payout.service countedAmount) ──
    const payoutIds = new Set<string>();
    for (const p of payouts as any[]) {
        payoutIds.add(String(p._id));
        const amount = P.countedAmount(p);
        const ref = `${p.carrier}${p.reference ? ` ${p.reference}` : ''}`;
        push({ at: new Date(p.paidAt), account: 'courier', kind: 'payout', ref, note: 'Paid to Karmo', out: amount });
        push({ at: new Date(p.paidAt), account: 'bank', kind: 'payout', ref, note: `${p.carrier} payout`, in: amount });
        // What the payout paid against what its parcels add up to: the courier's book closes on what is still owed.
        // A hand-written payout with no parcel numbers is money on account (payout.service onAccount):
        // it simply lowers what the courier still owes, so it is not also "more than its parcels".
        const diff = P.onAccount(p) ? 0 : amount - (settledNet.get(String(p._id)) || 0);
        if (diff) push({ at: new Date(p.paidAt), account: 'courier', kind: 'payout_difference', ref, note: diff > 0 ? 'The courier paid more than its parcels add up to' : 'The courier paid less than its parcels add up to', in: diff > 0 ? diff : 0, out: diff < 0 ? -diff : 0 });
    }
    // Parcels marked settled by a payout that is no longer there: not owed any more, per the payouts page.
    for (const [k, net] of settledNet) {
        if (!payoutIds.has(k) && net) push({ at: new Date(), account: 'courier', kind: 'payout_missing', ref: k, note: 'Settled by a payout that was removed', in: net < 0 ? -net : 0, out: net > 0 ? net : 0 });
    }

    // ── Vendor payments ──
    for (const v of payments as any[]) {
        const name = vendorNames.get(String(v.vendor)) || 'Vendor';
        push({ at: new Date(v.date), account: v.account, kind: v.direction === 'in' ? 'vendor_in' : 'vendor_out', ref: name, note: v.note || '', in: v.direction === 'in' ? v.amount : 0, out: v.direction === 'out' ? v.amount : 0 });
    }

    // ── Money entries (expenses, owner withdrawals, transfers, other income) ──
    for (const e of entries as any[]) {
        const base = { at: new Date(e.date), ref: e.category || ENTRY_LABEL[e.kind], note: e.note || '', category: e.category || '', entryId: String(e._id) };
        if (e.kind === 'expense') push({ ...base, account: e.from, kind: 'expense', out: e.amount });
        else if (e.kind === 'withdrawal') push({ ...base, account: e.from, kind: 'withdrawal', out: e.amount });
        else if (e.kind === 'income') push({ ...base, account: e.to, kind: 'income', in: e.amount });
        else if (e.kind === 'transfer') {
            push({ ...base, account: e.from, kind: 'transfer_out', ref: `To ${ACCOUNT_LABEL[e.to] || e.to}`, out: e.amount });
            push({ ...base, account: e.to, kind: 'transfer_in', ref: `From ${ACCOUNT_LABEL[e.from] || e.from}`, in: e.amount });
        }
    }

    // Stable: same moment keeps the order pushed (a transfer's out before its in).
    moves.sort((a, b) => a.at.getTime() - b.at.getTime());
    return { moves, demoSkipped, orderCheck };
}

const ENTRY_LABEL: Record<string, string> = { expense: 'Expense', withdrawal: 'Owner withdrawal', transfer: 'Transfer', income: 'Other income' };

/**
 * Every cashbook movement from the opening date on, the openings first (kind 'opening' on the
 * opening day). bank / bKash / Nagad / Rocket / cash open on the balances typed in Settings;
 * courier and gateway are never typed, their opening is worked out — the money that came into
 * them before the opening date less what left (COD collected − charges − payouts; gateway in −
 * fees − settlements), so the courier's closing is always the Payouts page's "still to come".
 */
async function bookOf(settings: Settings) {
    const { moves: raw, demoSkipped, orderCheck } = await allMoves(settings);
    const openAt = settings.openingDate ? dayStart(settings.openingDate) : new Date(0);
    const openings: Move[] = MONEY_ACCOUNTS.map((k) => n0((settings.openingBalances as any)[k]))
        .map((v, i) => ({ at: settings.openingDate ? openAt : (raw[0]?.at || dhakaDay()), account: MONEY_ACCOUNTS[i], kind: 'opening', ref: settings.openingDate || '', note: 'Opening balance', in: v > 0 ? v : 0, out: v < 0 ? -v : 0 }))
        .filter((m) => m.in || m.out);
    if (settings.openingDate) {
        for (const k of DERIVED_ACCOUNTS) {
            const v = raw.filter((m) => m.account === k && m.at < openAt).reduce((a, m) => a + m.in - m.out, 0);
            if (v) openings.push({ at: openAt, account: k, kind: 'opening', ref: settings.openingDate, note: 'Opening (worked out: money in before the opening date − money out)', in: v > 0 ? v : 0, out: v < 0 ? -v : 0 });
        }
    }
    return { moves: [...openings, ...raw.filter((m) => m.at >= openAt)], demoSkipped, openAt, orderCheck };
}

/** Money moving between Karmo's own accounts: it changes where the money is, not how much there is. */
const INTERNAL_KINDS = new Set(['settlement', 'payout', 'transfer_in', 'transfer_out']);

const KIND_LABEL: Record<string, string> = {
    cod: 'COD collected by couriers', gateway: 'Paid online (gateway)', wallet: 'Send-money', advance: 'Advance', cash: 'Cash sales',
    vendor_in: 'Vendor payments in', income: 'Other income', payout_difference: 'Courier paid more than its parcels', payout_missing: 'Settled by a removed payout',
    courier_charges: 'Courier charges', gateway_fee: 'Gateway / wallet fees (estimated)', refund: 'Refunds', vendor_out: 'Vendor payments out',
    expense: 'Expense', withdrawal: 'Owner withdrawals',
};
const KIND_LABEL_OUT: Record<string, string> = { payout_difference: 'Courier paid less than its parcels', payout_missing: 'Settled by a removed payout' };
/** Kinds the full account shows per account (wallet:bkash) or per category (expense:rent). */
const BY_ACCOUNT = new Set(['wallet', 'advance', 'gateway_fee', 'refund']);
const BY_CATEGORY = new Set(['expense', 'income']);

type ProductRow = {
    product: string; size: string; source: 'own' | 'vendor'; vendor: string; vendorName: string; qty: number; orders: number; mrpTotal: number; mrpDiscount: number; saleTotal: number;
    couponShare: number; netSale: number; deliveryShare: number; courierShare: number; gatewayShare: number; commission: number; profit: number; received: number; due: number;
    _orders: Set<string>; _received: number;
};

/**
 * Lines grouped by product + size + who sold it (Karmo / the vendor). received is unrounded until
 * the end. courierShare / gatewayShare follow the checkboxes like summary (0 when off), so Σ rows = summary.
 */
function productRows(calcs: OrderCalc[], f: Ctx['flags']) {
    const out = new Map<string, ProductRow>();
    for (const c of calcs) {
        const rec = lineReceived(c);
        c.lines.forEach((l, i) => {
            const k = [l.product.trim().toLowerCase(), l.size.trim().toLowerCase(), l.source, l.vendor].join('|');
            let r = out.get(k);
            if (!r) {
                r = { product: l.product, size: l.size, source: l.source, vendor: l.vendor, vendorName: l.vendorName, qty: 0, orders: 0, mrpTotal: 0, mrpDiscount: 0, saleTotal: 0, couponShare: 0, netSale: 0, deliveryShare: 0, courierShare: 0, gatewayShare: 0, commission: 0, profit: 0, received: 0, due: 0, _orders: new Set(), _received: 0 };
                out.set(k, r);
            }
            r._orders.add(l.orderId);
            r.qty += l.qty;
            r.mrpTotal += l.mrp * l.qty;
            r.mrpDiscount += l.mrpDiscount;
            r.saleTotal += l.lineSale;
            r.couponShare += l.couponShare;
            r.netSale += l.netSale;
            r.deliveryShare += l.deliveryShare;
            r.courierShare += f.withCourier ? l.courierShare : 0;
            r.gatewayShare += f.withGateway ? l.gatewayShare : 0;
            r.commission += l.commission;
            r.profit += l.profit;
            r._received += rec[i];
        });
    }
    return [...out.values()];
}
const PRODUCT_SORT = new Set(['product', 'size', 'source', 'vendorName', 'qty', 'orders', 'mrpTotal', 'mrpDiscount', 'saleTotal', 'couponShare', 'netSale', 'deliveryShare', 'courierShare', 'gatewayShare', 'commission', 'profit', 'received', 'due']);
const PRODUCT_MONEY = ['qty', 'mrpTotal', 'mrpDiscount', 'saleTotal', 'couponShare', 'netSale', 'deliveryShare', 'courierShare', 'gatewayShare', 'commission', 'profit', 'received', 'due'] as const;

/** Rounds received (running sum, closing on `total`) and works out due; drops the helpers. */
function finishProducts(rows: ProductRow[], total: number) {
    const rec = roundRunning(rows.map((r) => r._received), total);
    return rows.map((r, i) => {
        const { _orders, _received, ...rest } = r;
        void _received;
        return { ...rest, orders: _orders.size, received: rec[i], due: r.netSale + r.deliveryShare - rec[i] };
    });
}

const PERIOD_KEYS = ['mrpTotal', 'mrpDiscount', 'saleTotal', 'couponDiscount', 'netSale', 'deliveryCharged', 'courier', 'gateway', 'commission', 'profit', 'received', 'due'] as const;
const pickTot = (t: Tot) => Object.fromEntries(PERIOD_KEYS.map((k) => [k, t[k]])) as Record<(typeof PERIOD_KEYS)[number], number>;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const periodLabel = (key: string) => {
    const [y, m, d] = key.split('-');
    return d ? `${Number(d)} ${MONTHS[Number(m) - 1].slice(0, 3)} ${y}` : `${MONTHS[Number(m) - 1]} ${y}`;
};

/* ─── The service ───────────────────────────────────────────────────────── */

const SORTABLE = new Set(['date', 'orderNo', 'product', 'qty', 'source', 'vendorName', 'status', 'size', 'mrp', 'unitPrice', 'mrpDiscount', 'lineSale', 'couponShare', 'netSale', 'deliveryShare', 'courierShare', 'gatewayShare', 'commission', 'goodsCost', 'profit']);
/** What a column sorts by: the value it shows (MRP column = MRP × qty; source = Karmo / vendor name). */
const sortValue = (key: string, l: LineRow): string | number => {
    if (key === 'date') return new Date(l.createdAt).getTime();
    if (key === 'mrp') return l.mrp * l.qty;
    if (key === 'source') return l.source === 'vendor' ? `vendor|${(l.vendorName || '').toLowerCase()}` : 'own|';
    const v = (l as any)[key];
    return typeof v === 'number' ? v : String(v ?? '').toLowerCase();
};
const LINE_MONEY = ['mrpDiscount', 'lineSale', 'couponShare', 'netSale', 'deliveryShare', 'courierShare', 'gatewayShare', 'commission', 'goodsCost', 'profit'] as const;

function presentLine(l: LineRow) {
    const { _share, _an, createdAt, division, ...rest } = l;
    void _share; void _an; void createdAt;
    return { ...rest, division };
}

const AccountsService = {
    DEFAULT_SETTINGS,

    async summary(q: Q) {
        const p = await periodOf(q);
        const { calcs, ctx } = await computeLines(q, p);
        const all = emptyTot();
        const own = emptyTot();
        const vendor = emptyTot();
        const months = new Map<string, { month: string; netSale: number; courier: number; gateway: number; commission: number; profit: number }>();
        for (const c of calcs) {
            addOrder(all, c, ctx.flags);
            addOrder(c.o.vendor ? vendor : own, c, ctx.flags);
            const month = ymd(c.o.createdAt).slice(0, 7);
            if (!months.has(month)) months.set(month, { month, netSale: 0, courier: 0, gateway: 0, commission: 0, profit: 0 });
            const m = months.get(month)!;
            for (const l of c.lines) {
                m.netSale += l.netSale;
                m.courier += ctx.flags.withCourier ? l.courierShare : 0;
                m.gateway += ctx.flags.withGateway ? l.gatewayShare : 0;
                m.commission += l.commission;
                m.profit += l.profit;
            }
        }
        const back = await unsoldCourier(q, p);
        const backCost = back.reduce((a, r) => a + r.cost, 0);
        return {
            ...periodOut(p), ...closeTot(all), own: closeTot(own), vendor: closeTot(vendor),
            // Courier charges on parcels that are not sales (returns), and the profit once they are off.
            courierReturned: { amount: backCost, count: back.length, estimatedCount: back.filter((r) => r.estimated).length },
            profitAfterReturned: all.profit - (ctx.flags.withCourier ? backCost : 0),
            monthly: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
            flags: ctx.flags, gatewayRates: ctx.settings.gatewayRates, deliveryLeftOut: ctx.filtered,
        };
    },

    /** Accounts › Sales › By order: one row per order, as the owner's order sheet. */
    orders: (q: Q) => orderSheet(q),

    /** A marketplace order: the vendor's payment for it received (or not). */
    async setVendorPaid(id: string, paid: boolean, by: Actor) {
        if (!isId(id)) throw new AppError(404, 'Order not found');
        const o: any = await Order.findById(id).select('vendor orderId').lean();
        if (!o) throw new AppError(404, 'Order not found');
        if (!o.vendor) throw new AppError(400, 'Only a vendor\'s order has a vendor payment');
        await Order.updateOne({ _id: id }, paid ? { $set: { vendorPaidAt: new Date(), vendorPaidBy: { id: by.id, name: by.name || '', role: by.role || '' } } } : { $unset: { vendorPaidAt: 1, vendorPaidBy: 1 } });
        return { id, paid };
    },

    async lines(q: Q, all = false) {
        const p = await periodOf(q);
        const { calcs, ctx } = await computeLines(q, p);
        let rows = calcs.flatMap((c) => c.lines);
        const sortRaw = String(q.sort || '-date');
        const desc = sortRaw.startsWith('-');
        const key = SORTABLE.has(sortRaw.replace(/^-/, '')) ? sortRaw.replace(/^-/, '') : 'date';
        rows = [...rows].sort((a, b) => {
            const x = sortValue(key, a);
            const y = sortValue(key, b);
            let c = typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : x - y;
            if (!c) c = a.createdAt.getTime() - b.createdAt.getTime();   // ties: by date, so pages never shuffle
            return desc ? -c : c;
        });
        const totals: Record<string, number> = { qty: 0, mrp: 0, mrpTotal: 0 };
        for (const k of LINE_MONEY) totals[k] = 0;
        for (const l of rows) {
            totals.qty += l.qty;
            totals.mrp += l.mrp * l.qty;
            totals.mrpTotal += l.mrp * l.qty;
            for (const k of LINE_MONEY) totals[k] += (l as any)[k];
        }
        // Totals are the real sums; whether each is taken off the profit is in `flags`
        // (the page greys a total whose checkbox is off: "not in profit").
        const total = rows.length;
        const limit = all ? Math.max(1, total) : Math.min(200, Math.max(1, Number(q.limit) || 50));
        const pages = Math.max(1, Math.ceil(total / limit));
        const page = all ? 1 : Math.min(pages, Math.max(1, Number(q.page) || 1));
        return {
            ...periodOut(p),
            rows: rows.slice((page - 1) * limit, page * limit).map(presentLine),
            totals, total, page, pages, limit, flags: ctx.flags, deliveryLeftOut: ctx.filtered,
        };
    },

    async vendors(q: Q) {
        const p = await periodOf(q);
        const vendorList: any[] = await Vendor.find({}).sort({ isDeleted: 1, name: 1 }).lean();
        const { calcs, ctx } = await computeLines({ ...q, source: 'vendor', division: undefined, q: undefined }, p);
        const vids = String(q.vendor || '').split(',').map((s) => s.trim()).filter(isId);
        const vendorWhere = vids.length ? { $in: vids.map((s) => new Types.ObjectId(s)) } : { $ne: null };
        const payWhere: Record<string, any> = { date: { $gte: p.from, $lt: p.end }, ...(vids.length ? { vendor: vendorWhere } : {}) };
        const [payments, paymentsBefore, ordersBefore] = await Promise.all([
            activePayments(payWhere) as Promise<any[]>,
            activePayments({ date: { $lt: p.from }, ...(vids.length ? { vendor: vendorWhere } : {}) }) as Promise<any[]>,
            Order.find({ vendor: vendorWhere, ...SOLD_MATCH, createdAt: { $lt: p.from } }).select('+vendorSnapshot').lean() as Promise<any[]>,
        ]);
        const out = new Map<string, any>();
        const row = (id: string) => {
            if (!out.has(id)) {
                const v = vendorList.find((x) => String(x._id) === id);
                out.set(id, {
                    vendor: id, name: v?.name || '', isDeleted: !!v?.isDeleted, orders: 0, pieces: 0, mrpTotal: 0, vendorDiscount: 0, saleTotal: 0,
                    commission: 0, payableToKarmo: 0, courier: 0, gateway: 0, karmoNet: 0, karmoCollected: 0, owedToVendor: 0, owedByVendor: 0,
                    pendingCommission: 0, vendorCollectedOrders: 0, karmoCollectedOrders: 0, paidToVendor: 0, receivedFromVendor: 0,
                    opening: 0, periodBalance: 0, closing: 0, balance: 0,
                });
            }
            return out.get(id);
        };
        for (const v of vendorList) if (!v.isDeleted && (!vids.length || vids.includes(String(v._id)))) row(String(v._id));

        // The opening, worked out the way the statement does (statement()): every sold order and
        // payment before the period, so the list's closing = the statement's closing for any period.
        const before = new Map<string, number>();
        const add = (id: string, d: number) => before.set(id, (before.get(id) || 0) + d);
        const priceOf = new Map<string, any[]>();
        const beforeIds = [...new Set(ordersBefore.map((o) => String(o.vendor)))];
        if (beforeIds.length) {
            for (const r of (await VendorPrice.find({ vendor: { $in: beforeIds } }).lean()) as any[]) {
                const k = String(r.vendor);
                if (!priceOf.has(k)) priceOf.set(k, []);
                priceOf.get(k)!.push(r);
            }
        }
        for (const o of ordersBefore) {
            const k = String(o.vendor);
            const v = vendorList.find((x) => String(x._id) === k);
            if (!v) continue;
            const fig = await figuresOf(o, v, priceOf.get(k) || []);
            if (!fig) continue;
            const l = ledgerOf(fig, o);
            add(k, l.owedByVendor - l.owedToVendor);
        }
        for (const pm of paymentsBefore) add(String(pm.vendor), pm.direction === 'out' ? pm.amount : -pm.amount);
        for (const [k, d] of before) if (d) row(k).opening = d;
        for (const c of calcs) {
            if (!c.vendorFig) continue;
            const r = row(String(c.o.vendor));
            const led = ledgerOf(c.vendorFig, c.o);
            r.orders += 1;
            for (const l of c.vendorFig.lines || []) {
                r.pieces += n0(l.quantity);
                r.mrpTotal += r0(l.mrp) * n0(l.quantity);
                r.vendorDiscount += r0(l.discount) * n0(l.quantity);
            }
            r.saleTotal += led.saleTotal;
            r.commission += led.commission;
            r.payableToKarmo += led.payable;
            r.courier += ctx.flags.withCourier ? c.courier : 0;
            r.gateway += ctx.flags.withGateway ? c.gateway : 0;
            r.karmoCollected += led.karmoCollected;
            r.owedToVendor += led.owedToVendor;
            r.owedByVendor += led.owedByVendor;
            r.pendingCommission += led.pendingCommission;
            if (led.collectedBy === 'vendor') r.vendorCollectedOrders += 1; else r.karmoCollectedOrders += 1;
        }
        for (const pm of payments) {
            const r = row(String(pm.vendor));
            if (pm.direction === 'in') r.receivedFromVendor += pm.amount;
            else r.paidToVendor += pm.amount;
        }
        const list = [...out.values()].map((r) => {
            const periodBalance = r.owedByVendor - r.receivedFromVendor - (r.owedToVendor - r.paidToVendor);
            const closing = r.opening + periodBalance;
            // balance = closing (all time up to `to`), the statement's closing.
            return { ...r, karmoNet: r.payableToKarmo - r.courier - r.gateway, periodBalance, closing, balance: closing };
        });
        return list;
    },

    async statement(id: string, q: Q) {
        if (!isId(id)) throw new AppError(404, 'Vendor not found');
        const vendor: any = await Vendor.findById(id).lean();
        if (!vendor) throw new AppError(404, 'Vendor not found');
        const p = await periodOf(q);
        const orders: any[] = await Order.find({ vendor: vendor._id, ...SOLD_MATCH, createdAt: { $lt: p.end } })
            .select('+vendorSnapshot').sort({ createdAt: 1 }).lean();
        const payments: any[] = await activePayments({ vendor: vendor._id, date: { $lt: p.end } });
        const rows: any[] = [];
        const rowsBefore: { at: Date; delta: number }[] = [];
        const priceRows: any[] = await VendorPrice.find({ vendor: vendor._id }).lean();

        for (const o of orders) {
            if (o.createdAt < p.from) {
                const fig = await figuresOf(o, vendor, priceRows);
                if (fig) { const l = ledgerOf(fig, o); rowsBefore.push({ at: o.createdAt, delta: l.owedByVendor - l.owedToVendor }); }
                continue;
            }
            const ch: any = await vendorChallan(o);
            const fig = { saleTotal: ch.totals.sales, commissionTotal: ch.totals.commission, payableTotal: ch.totals.payable };
            const l = ledgerOf(fig, o);
            rows.push({
                at: o.createdAt, date: ymd(o.createdAt), type: 'order', orderId: String(o._id), orderNo: o.orderId, vendorOrderId: o.vendorOrderId || '',
                lines: ch.lines, figures: ch.figures, notes: ch.notes,
                saleTotal: l.saleTotal, commission: l.commission, payable: l.payable, karmoCollected: l.karmoCollected,
                collectedBy: l.collectedBy, collectedAuto: l.collectedAuto, pendingCommission: l.pendingCommission,
                owedByVendor: l.owedByVendor, owedToVendor: l.owedToVendor, paymentIn: 0, paymentOut: 0,
            });
        }
        for (const pm of payments) {
            const delta = pm.direction === 'out' ? pm.amount : -pm.amount;
            if (pm.date < p.from) { rowsBefore.push({ at: pm.date, delta }); continue; }
            rows.push({
                at: pm.date, date: ymd(pm.date), type: 'payment', paymentId: String(pm._id), direction: pm.direction, account: pm.account, note: pm.note || '',
                orderNo: '', vendorOrderId: '', lines: [], saleTotal: 0, commission: 0, payable: 0, karmoCollected: 0, collectedBy: '', collectedAuto: false, pendingCommission: 0, owedByVendor: 0, owedToVendor: 0,
                paymentIn: pm.direction === 'in' ? pm.amount : 0, paymentOut: pm.direction === 'out' ? pm.amount : 0,
            });
        }
        const opening = rowsBefore.reduce((a, r) => a + r.delta, 0);
        rows.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
        let bal = opening;
        for (const r of rows) {
            bal += r.owedByVendor - r.owedToVendor - r.paymentIn + r.paymentOut;
            r.balance = bal;
            delete r.at;
        }
        return {
            vendor: { _id: String(vendor._id), name: vendor.name, contactPerson: vendor.contactPerson, phone: vendor.phone, address: vendor.address, isDeleted: !!vendor.isDeleted },
            ...periodOut(p), opening, rows, closing: bal,
            pendingCommission: rows.reduce((a, r) => a + (r.pendingCommission || 0), 0),
        };
    },

    /* ─── Vendor payments ─── */

    async addPayment(body: any, by: Actor) {
        const vendor = await Vendor.findById(body.vendor).select('_id').lean();
        if (!vendor) throw new AppError(404, 'Vendor not found');
        return VendorPayment.create({
            vendor: body.vendor, direction: body.direction, amount: Math.round(Number(body.amount)), date: dayStart(body.date),
            account: body.account, note: String(body.note || '').trim(), by,
        });
    },

    async payments(q: Q) {
        const where: Record<string, any> = {};
        if (isId(q.vendor)) where.vendor = q.vendor;
        if (q.from || q.to) {
            where.date = {};
            if (DAY_RX.test(String(q.from || ''))) where.date.$gte = dayStart(String(q.from));
            if (DAY_RX.test(String(q.to || ''))) where.date.$lt = new Date(dayStart(String(q.to)).getTime() + DAY);
        }
        const rows: any[] = await VendorPayment.find({ ...where, deletedAt: null }).sort({ date: -1, createdAt: -1 }).populate('vendor', 'name').lean();
        return rows.map((r) => ({ ...r, vendorName: r.vendor?.name || '', vendor: r.vendor?._id ? String(r.vendor._id) : String(r.vendor), day: ymd(r.date) }));
    },

    /** Removed payments stay on record with who removed them, and leave every total. */
    async removePayment(id: string, by: Actor) {
        if (!isId(id)) throw new AppError(404, 'Payment not found');
        const r = await VendorPayment.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: { deletedAt: new Date(), deletedBy: by } }, { new: true });
        if (!r) throw new AppError(404, 'Payment not found');
        return { removed: true };
    },

    /* ─── Cashbook ─── */

    async cashbook(q: Q) {
        const settings = await settingsOf();
        const { moves, demoSkipped } = await bookOf(settings);
        const today = ymd(dhakaDay());
        const first = moves.length ? ymd(moves[0].at) : today;
        const fromDay = DAY_RX.test(String(q.from || '')) ? String(q.from) : (settings.openingDate || first);
        const toDay = DAY_RX.test(String(q.to || '')) ? String(q.to) : today;
        const from = dayStart(fromDay);
        const end = new Date(dayStart(toDay).getTime() + DAY);

        const bal: Record<string, number> = Object.fromEntries(CASHBOOK_ACCOUNTS.map((k) => [k, 0]));
        const acc = Object.fromEntries(CASHBOOK_ACCOUNTS.map((k) => [k, { key: k, label: ACCOUNT_LABEL[k], opening: 0, in: 0, out: 0, closing: 0 }]));
        const inRange: (Move & { balance: number })[] = [];
        let openingTaken = false;
        const takeOpening = () => { for (const k of CASHBOOK_ACCOUNTS) acc[k].opening = bal[k]; openingTaken = true; };
        for (const m of moves) {
            if (m.at >= end) break;
            if (!openingTaken && m.at >= from) takeOpening();
            bal[m.account] = (bal[m.account] || 0) + m.in - m.out;
            if (m.at >= from) {
                acc[m.account].in += m.in;
                acc[m.account].out += m.out;
                inRange.push({ ...m, balance: bal[m.account] });
            }
        }
        if (!openingTaken) takeOpening();
        for (const k of CASHBOOK_ACCOUNTS) acc[k].closing = acc[k].opening + acc[k].in - acc[k].out;

        const only = (CASHBOOK_ACCOUNTS as readonly string[]).includes(String(q.account)) ? String(q.account) : '';
        const ofAccount = only ? inRange.filter((m) => m.account === only) : inRange;
        const kinds = [...new Set(ofAccount.map((m) => m.kind))];
        const kind = q.kind && q.kind !== 'all' ? String(q.kind) : '';
        const list = kind ? ofAccount.filter((m) => m.kind === kind) : ofAccount;
        const limit = Math.min(1000, Math.max(1, Number(q.limit) || 500));
        const total = list.length;
        const pages = Math.max(1, Math.ceil(total / limit));
        const page = Math.min(pages, Math.max(1, Number(q.page) || 1));
        // Over every movement the filters match, not only this page.
        const sums = { count: total, in: list.reduce((a, m) => a + m.in, 0), out: list.reduce((a, m) => a + m.out, 0) };
        // Newest first; balance = the account's balance after that movement.
        const newest = [...list].reverse().slice((page - 1) * limit, page * limit)
            .map((m) => ({ date: ymd(m.at), at: m.at, account: m.account, kind: m.kind, ref: m.ref, note: m.note, in: m.in, out: m.out, balance: m.balance, ...(m.entryId ? { entryId: m.entryId, category: m.category || '' } : {}) }));

        // What the book says an account held at the end of a Dhaka day: its opening and every
        // movement up to then (all of them, whatever the page or the dates shown).
        const expectedOn = (account: string, day: string) => {
            const upTo = new Date(dayStart(day).getTime() + DAY);
            return moves.filter((m) => m.account === account && m.at < upTo).reduce((a, m) => a + m.in - m.out, 0);
        };
        // The last balance staff typed in, against what the book says at the end of that day.
        const c: any = await BalanceCheck.findOne(only ? { account: only } : {}).sort({ createdAt: -1 }).lean();
        let check: any = null;
        if (c) {
            const expected = expectedOn(c.account, c.date);
            check = { account: c.account, actual: c.actual, actualDate: c.date, expected, difference: c.actual - expected, by: c.by?.name || '', at: c.createdAt };
        }
        // The balance the bank check asks about (?checkAccount=&checkDate=): the server's own figure.
        const ca = (CASHBOOK_ACCOUNTS as readonly string[]).includes(String(q.checkAccount)) ? String(q.checkAccount) : '';
        const cd = DAY_RX.test(String(q.checkDate || '')) ? String(q.checkDate) : '';
        const expectedAt = ca && cd ? { account: ca, date: cd, expected: expectedOn(ca, cd) } : null;
        return {
            from: fromDay, to: toDay, openingDate: settings.openingDate,
            accounts: CASHBOOK_ACCOUNTS.map((k) => acc[k]),
            movements: newest, total, page, pages, limit, sums, kinds, check, expectedAt, demoSkipped,
        };
    },

    async check(body: any, by: Actor) {
        await BalanceCheck.create({ account: body.account, actual: Math.round(Number(body.actual)), date: body.date, by });
        return AccountsService.cashbook({ account: body.account });
    },

    /* ─── Daily / monthly sales (Part 2 A) ─── */

    /**
     * Per Dhaka day (or month): the orders, the products sold and what came in and went out of
     * the accounts. Default today. Σ periods totals = summary() for the same range and filters:
     * the same lines; received rounded on the running sum over the periods, closing on summary's.
     * money = cashbook movements dated in the period (openings left out).
     */
    async daily(q: Q) {
        const today = ymd(dhakaDay());
        // No from = the To day only (Day by day opens on today); allTime=1 = from the first order.
        const qq: Q = q.from || q.allTime === '1' || q.allTime === 'true' ? q : { ...q, from: DAY_RX.test(String(q.to || '')) ? String(q.to) : today, to: q.to || today };
        const p = await periodOf(qq);
        const group = q.group === 'month' ? 'month' : 'day';
        const keyOf = (d: Date) => (group === 'month' ? ymd(d).slice(0, 7) : ymd(d));
        const [{ calcs, ctx }, settings] = await Promise.all([computeLines(qq, p), settingsOf()]);
        const { moves } = await bookOf(settings);
        const per = new Map<string, { calcs: OrderCalc[]; moves: Move[] }>();
        const get = (k: string) => { if (!per.has(k)) per.set(k, { calcs: [], moves: [] }); return per.get(k)!; };
        const all = emptyTot();
        for (const c of calcs) { get(keyOf(c.o.createdAt)).calcs.push(c); addOrder(all, c, ctx.flags); }
        for (const m of moves) if (m.kind !== 'opening' && m.at >= p.from && m.at < p.end) get(keyOf(m.at)).moves.push(m);
        closeTot(all);
        // Courier charges on returned parcels, on the day they were ordered (summary's courierReturned).
        const backBy = new Map<string, number>();
        for (const r of await unsoldCourier(qq, p)) { const k = keyOf(r.at); get(k); backBy.set(k, (backBy.get(k) || 0) + r.cost); }
        const backCost = [...backBy.values()].reduce((a, b) => a + b, 0);

        const keys = [...per.keys()].sort();
        const tots = new Map<string, Tot>();
        for (const k of keys) { const t = emptyTot(); for (const c of per.get(k)!.calcs) addOrder(t, c, ctx.flags); tots.set(k, t); }
        const withSales = keys.filter((k) => per.get(k)!.calcs.length);
        const rec = roundRunning(withSales.map((k) => tots.get(k)!.received), all.received);
        withSales.forEach((k, i) => { tots.get(k)!.received = rec[i]; });
        let moneyIn = 0;
        let moneyOut = 0;
        const periods = keys.reverse().map((k) => {
            const t = tots.get(k)!;
            if (!per.get(k)!.calcs.length) t.received = 0;
            t.due = t.netSale + t.deliveryCharged - t.received;
            const rows = productRows(per.get(k)!.calcs, ctx.flags).sort((a, b) => b.netSale - a.netSale || b.saleTotal - a.saleTotal || a.product.localeCompare(b.product));
            const ms = per.get(k)!.moves;
            const byAccount = CASHBOOK_ACCOUNTS.map((a) => ({ account: a, label: ACCOUNT_LABEL[a], in: 0, out: 0 }));
            for (const m of ms) { const b = byAccount.find((x) => x.account === m.account)!; b.in += m.in; b.out += m.out; }
            // Money that came in and went out for real. Moves between Karmo's own accounts (a courier
            // payout into the bank, the gateway settling, a transfer) are not new money: one payment
            // of ৳1,000 is ৳1,000 in, not ৳1,975. They are shown on their own (`moved`) and stay in
            // each account's own in and out.
            const real = ms.filter((m) => !INTERNAL_KINDS.has(m.kind));
            const money = {
                in: real.reduce((a, m) => a + m.in, 0), out: real.reduce((a, m) => a + m.out, 0),
                moved: ms.reduce((a, m) => a + (INTERNAL_KINDS.has(m.kind) ? m.in : 0), 0),
                count: ms.length, byAccount: byAccount.filter((b) => b.in || b.out),
            };
            moneyIn += money.in;
            moneyOut += money.out;
            return {
                key: k, label: periodLabel(k), orders: t.orders, pieces: t.pieces, totals: pickTot(t),
                products: finishProducts(rows, t.received),
                courierReturned: backBy.get(k) || 0,
                money,
            };
        });
        return {
            ...periodOut(p), group, periods, totals: { orders: all.orders, pieces: all.pieces, ...pickTot(all) }, money: { in: moneyIn, out: moneyOut },
            courierReturned: backCost, profitAfterReturned: all.profit - (ctx.flags.withCourier ? backCost : 0),
            flags: ctx.flags, deliveryLeftOut: ctx.filtered,
        };
    },

    /* ─── By product (Part 2 B) ─── */

    async products(q: Q) {
        const p = await periodOf(q);
        const { calcs, ctx } = await computeLines(q, p);
        const all = emptyTot();
        for (const c of calcs) addOrder(all, c, ctx.flags);
        closeTot(all);
        const sortRaw = String(q.sort || '-netSale');
        const key = PRODUCT_SORT.has(sortRaw.replace(/^-/, '')) ? sortRaw.replace(/^-/, '') : 'netSale';
        const desc = PRODUCT_SORT.has(sortRaw.replace(/^-/, '')) ? sortRaw.startsWith('-') : true;
        // received / due are known only once rounded: sort by netSale first, round, then sort as asked.
        const rows = finishProducts(productRows(calcs, ctx.flags).sort((a, b) => b.netSale - a.netSale || b.saleTotal - a.saleTotal || a.product.localeCompare(b.product)), all.received);
        const val = (r: any) => (key === 'source' ? (r.source === 'vendor' ? `vendor|${(r.vendorName || '').toLowerCase()}` : 'own|') : r[key]);
        rows.sort((a, b) => {
            const x = val(a);
            const y = val(b);
            const c = typeof x === 'string' || typeof y === 'string' ? String(x ?? '').toLowerCase().localeCompare(String(y ?? '').toLowerCase()) : x - y;
            return (desc ? -c : c) || b.netSale - a.netSale || a.product.localeCompare(b.product);
        });
        const totals: Record<string, number> = { orders: all.orders, pieces: all.pieces };
        for (const k of PRODUCT_MONEY) totals[k] = rows.reduce((a, r: any) => a + r[k], 0);
        return { ...periodOut(p), rows, totals, total: rows.length, flags: ctx.flags, deliveryLeftOut: ctx.filtered };
    },

    /* ─── Money entries (Part 2 C) ─── */

    async addEntry(body: any, by: Actor) {
        const kind = String(body.kind);
        const from = String(body.from || '');
        const to = String(body.to || '');
        const isAcc = (a: string) => (MONEY_ACCOUNTS as readonly string[]).includes(a);
        if (!['expense', 'withdrawal', 'transfer', 'income'].includes(kind)) throw new AppError(400, 'Pick what kind of entry it is');
        // Money kept in the online gateway's account (Settings: "stays in the gateway account") can
        // be moved to one of Karmo's accounts when the gateway pays it out — nothing else leaves it.
        const fromGateway = kind === 'transfer' && from === 'gateway';
        if (fromGateway) {
            const settings = await settingsOf();
            if (settings.gatewaySettlesTo !== 'gateway') throw new AppError(400, 'Online payments go straight to the bank (Settings), so there is nothing in the gateway account to move');
            const held = (await bookOf(settings)).moves.reduce((a, m) => a + (m.account === 'gateway' ? m.in - m.out : 0), 0);
            if (Math.round(Number(body.amount)) > held) throw new AppError(400, `Only ৳${Math.max(0, held).toLocaleString('en-IN')} is in the gateway account`);
        }
        if (['expense', 'withdrawal', 'transfer'].includes(kind) && !isAcc(from) && !fromGateway) throw new AppError(400, 'Pick the account the money left');
        if (['transfer', 'income'].includes(kind) && !isAcc(to)) throw new AppError(400, 'Pick the account the money went to');
        if (kind === 'transfer' && from === to) throw new AppError(400, 'Pick two different accounts');
        if (SALARY_RX.test(String(body.category || ''))) throw new AppError(400, 'Salary is not kept in Accounts');
        const amount = Math.round(Number(body.amount));
        if (!(amount > 0)) throw new AppError(400, 'Enter the amount');
        const note = String(body.note || '').trim();
        if (note.length < 3) throw new AppError(400, 'Write what it was for');
        if (!DAY_RX.test(String(body.date || ''))) throw new AppError(400, 'Pick a date');
        return MoneyEntry.create({
            kind, amount, date: dayStart(body.date), note, by,
            from: ['expense', 'withdrawal', 'transfer'].includes(kind) ? from : '',
            to: ['transfer', 'income'].includes(kind) ? to : '',
            category: String(body.category || '').trim(),
        });
    },

    async entries(q: Q) {
        const where: Record<string, any> = { deletedAt: null };
        if (DAY_RX.test(String(q.from || '')) || DAY_RX.test(String(q.to || ''))) {
            where.date = {};
            if (DAY_RX.test(String(q.from || ''))) where.date.$gte = dayStart(String(q.from));
            if (DAY_RX.test(String(q.to || ''))) where.date.$lt = new Date(dayStart(String(q.to)).getTime() + DAY);
        }
        if (['expense', 'withdrawal', 'transfer', 'income'].includes(String(q.kind))) where.kind = String(q.kind);
        if ((MONEY_ACCOUNTS as readonly string[]).includes(String(q.account))) where.$or = [{ from: String(q.account) }, { to: String(q.account) }];
        const rows: any[] = await MoneyEntry.find(where).sort({ date: -1, createdAt: -1 }).lean();
        return rows.map((r) => ({ ...r, _id: String(r._id), day: ymd(r.date) }));
    },

    /** Removed entries stay on record with who removed them, and leave every total. */
    async removeEntry(id: string, by: Actor) {
        if (!isId(id)) throw new AppError(404, 'Entry not found');
        const r = await MoneyEntry.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: { deletedAt: new Date(), deletedBy: by } }, { new: true });
        if (!r) throw new AppError(404, 'Entry not found');
        return { removed: true };
    },

    /* ─── Full account / balance check (Part 2 D) ─── */

    /**
     * Two sides that must be equal. Left: where every taka came from — the openings, the money
     * that came in (customers, vendors, other income) less what went out (courier charges, fees,
     * refunds, vendor payments, expenses, owner withdrawals). Right: where it is now — each
     * account's cashbook balance plus what is still with couriers / the gateway. Money moving
     * between Karmo's own accounts (payouts, settlements, transfers) is on neither side.
     */
    async balance(q: Q) {
        const today = ymd(dhakaDay());
        const date = DAY_RX.test(String(q.date || '')) ? String(q.date) : today;
        const end = new Date(dayStart(date).getTime() + DAY);
        const settings = await settingsOf();
        const { moves, orderCheck } = await bookOf(settings);
        const upTo = moves.filter((m) => m.at < end);

        let opening = 0;
        let internal = 0;
        const bal: Record<string, number> = Object.fromEntries(CASHBOOK_ACCOUNTS.map((k) => [k, 0]));
        const lines = new Map<string, any>();
        const less = new Map<string, any>();
        const add = (side: Map<string, any>, m: Move, amount: number, out: boolean) => {
            let key = m.kind;
            let label = (out && KIND_LABEL_OUT[m.kind]) || KIND_LABEL[m.kind] || m.kind;
            const row: any = { kind: m.kind };
            if (BY_ACCOUNT.has(m.kind)) { key = `${m.kind}:${m.account}`; label = `${label} — ${ACCOUNT_LABEL[m.account] || m.account}`; row.account = m.account; }
            if (BY_CATEGORY.has(m.kind)) {
                const cat = (m.category || '').trim();
                key = `${m.kind}:${cat.toLowerCase() || 'other'}`;
                label = `${label} — ${cat || 'Other'}`;
                row.category = cat;
            }
            if (!side.has(key)) side.set(key, { key, ...row, label, amount: 0, count: 0 });
            const r = side.get(key);
            r.amount += amount;
            r.count += 1;
        };
        for (const m of upTo) {
            bal[m.account] = (bal[m.account] || 0) + m.in - m.out;
            if (m.kind === 'opening') { opening += m.in - m.out; continue; }
            if (INTERNAL_KINDS.has(m.kind)) { internal += m.in - m.out; continue; }
            if (m.in) add(lines, m, m.in, false);
            if (m.out) add(less, m, m.out, true);
        }
        // Moves between own accounts add up to 0; should one ever not, it is shown, not hidden.
        if (internal > 0) lines.set('internal_unpaired', { key: 'internal_unpaired', kind: 'internal', label: 'Between accounts, not matched', amount: internal, count: 1 });
        if (internal < 0) less.set('internal_unpaired', { key: 'internal_unpaired', kind: 'internal', label: 'Between accounts, not matched', amount: -internal, count: 1 });
        const ORDER_IN = ['cod', 'gateway', 'wallet', 'advance', 'cash', 'vendor_in', 'income', 'payout_difference', 'payout_missing', 'internal'];
        const ORDER_OUT = ['courier_charges', 'gateway_fee', 'refund', 'vendor_out', 'expense', 'withdrawal', 'payout_difference', 'payout_missing', 'internal'];
        const sorted = (m: Map<string, any>, order: string[]) => [...m.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.amount - a.amount || a.key.localeCompare(b.key));
        const leftLines = sorted(lines, ORDER_IN);
        const leftLess = sorted(less, ORDER_OUT);
        const leftTotal = opening + leftLines.reduce((a, l) => a + l.amount, 0) - leftLess.reduce((a, l) => a + l.amount, 0);

        const expectedOn = (account: string, day: string) => {
            const t = new Date(dayStart(day).getTime() + DAY);
            return moves.filter((m) => m.account === account && m.at < t).reduce((a, m) => a + m.in - m.out, 0);
        };
        const accounts = await Promise.all(MONEY_ACCOUNTS.map(async (account) => {
            const c: any = await BalanceCheck.findOne({ account, date: { $lte: date } }).sort({ date: -1, createdAt: -1 }).lean();
            const system = bal[account];
            // The typed balance against what the book said at the end of THAT day, so an older
            // check is not flagged just because money moved since.
            const onDate = c ? expectedOn(account, c.date) : null;
            return {
                account, label: ACCOUNT_LABEL[account], system,
                actual: c ? c.actual : null, actualDate: c ? c.date : null, systemOnActualDate: onDate,
                difference: c ? c.actual - (onDate as number) : null, by: c?.by?.name || '',
            };
        }));
        const pending = DERIVED_ACCOUNTS.map((k) => ({ key: k, label: k === 'courier' ? 'Still with couriers' : 'Still with the online gateway', amount: bal[k] }));
        const rightTotal = accounts.reduce((a, x) => a + x.system, 0) + pending.reduce((a, x) => a + x.amount, 0);

        const [vendors, sum] = await Promise.all([AccountsService.vendors({ from: 'all', to: date }), AccountsService.summary({ from: 'all', to: date })]);
        return {
            date, openingDate: settings.openingDate,
            left: { opening, lines: leftLines, less: leftLess, total: leftTotal },
            right: { accounts, pending, total: rightTotal },
            balanced: leftTotal === rightTotal,
            // The real cross-check (the two sides above come from the same book, so they always
            // agree): every order's own figures — money that came in less money given back, by the
            // one money rule — against the customer money the book holds for that order. All
            // orders, whatever the date or the opening date. `rows` = the orders that differ.
            orders: {
                held: orderCheck.held, inBook: orderCheck.inBook, difference: orderCheck.inBook - orderCheck.held,
                match: orderCheck.rows.length === 0, count: orderCheck.rows.length,
                rows: [...orderCheck.rows].sort((a, b) => Math.abs(b.inBook - b.held) - Math.abs(a.inBook - a.held)).slice(0, 50),
            },
            difference: accounts.reduce((a, x) => a + (x.difference ?? 0), 0),
            unchecked: accounts.filter((x) => x.actual === null).map((x) => x.account),
            notInCash: { vendorOwes: vendors.reduce((a: number, v: any) => a + v.closing, 0), stillToCollect: sum.due },
        };
    },

    /** Several typed balances at once (end of `date`); returns the full account for that day. */
    async checks(body: any, by: Actor) {
        const date = String(body.date || '');
        if (!DAY_RX.test(date)) throw new AppError(400, 'Pick a date');
        const b = body.balances || {};
        const given = MONEY_ACCOUNTS.filter((k) => typeof b[k] === 'number' && Number.isFinite(b[k]));
        if (!given.length) throw new AppError(400, 'Type at least one balance');
        await BalanceCheck.create(given.map((account) => ({ account, actual: Math.round(b[account]), date, by })));
        return AccountsService.balance({ date });
    },

    /* ─── Settings ─── */

    getSettings: settingsOf,

    async updateSettings(body: any, by: Actor) {
        const cur = await settingsOf();
        const next: Settings = {
            gatewayRates: { ...cur.gatewayRates, ...(body.gatewayRates || {}) },
            openingDate: body.openingDate !== undefined ? String(body.openingDate || '') : cur.openingDate,
            openingBalances: { ...cur.openingBalances, ...(body.openingBalances || {}) },
            gatewaySettlesTo: body.gatewaySettlesTo || cur.gatewaySettlesTo,
            codChargePct: { ...cur.codChargePct, ...(body.codChargePct || {}) },
        };
        for (const k of MONEY_ACCOUNTS) next.openingBalances[k] = Math.round(n0(next.openingBalances[k]));
        // An opening balance is the money in the account on ONE day. Without that day it would be
        // added on top of every movement since the first order, and the book would show it twice.
        // Money already moved out of the gateway's own account by hand would be settled to the bank a second time.
        if (next.gatewaySettlesTo === 'bank' && cur.gatewaySettlesTo === 'gateway' && await MoneyEntry.exists({ from: 'gateway', deletedAt: null })) {
            throw new AppError(400, 'Money was moved out of the gateway account by hand (Cash & bank entries). Delete those transfers before sending online payments straight to the bank');
        }
        if (!next.openingDate && MONEY_ACCOUNTS.some((k) => next.openingBalances[k] !== 0)) {
            throw new AppError(400, 'Choose the opening date: the day these opening balances were in the accounts');
        }
        await AccountsSettings.updateOne({ key: 'main' }, { $set: { ...next, updatedBy: by } }, { upsert: true });
        return settingsOf();
    },
};

export default AccountsService;
