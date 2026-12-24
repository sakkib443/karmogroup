import { Types } from 'mongoose';
import { Order } from '../order/order.model';
import { placeMatch } from '../order/order.service';
import { dhakaDayStart, actorOf, type Viewer } from '../order/order.desk';
import AppError from '../../utils/AppError';
import config from '../../config';
import SteadfastService from './steadfast.service';
import { CourierPayout } from './payout.model';
import { AccountsSettings } from '../accounts/accounts.model';
import { toCollectOf } from '../report/sales';

/**
 * Courier money: what went out with the couriers, what they collected, what they charged,
 * what they paid and what they still owe. One order is one parcel. Super admin and admin.
 */

const DAY = 864e5;
const PARCEL_FIELDS = 'orderId status total returnedAmount advancePaid shippingCost paymentMethod paymentStatus carrier consignmentId trackingNumber courierStatus courierFee courierReturnFee courierCod courierCollected courierCodCharge courierOutcome courierBookedAt courierPayout courierPaidAt returnedByCustomer shippingAddress.fullName shippingAddress.phone shippingAddress.city';

/**
 * The courier's cash-collection (COD) charge, % of the cash it collected, used until the
 * courier reports the real figure (order.courierCodCharge). Set in Accounts → Settings
 * (codChargePct). Until someone saves it there: the server's own setting, else Pathao 1%,
 * Steadfast 0%.
 */
const envPct = (v: string | undefined, fallback: number) => (v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : fallback);
export const defaultCodPct = () => ({
    pathao: envPct(process.env.PATHAO_COD_CHARGE_PERCENT, 1),
    steadfast: envPct(process.env.STEADFAST_COD_CHARGE_PERCENT, 0),
});
let codPct = defaultCodPct();
/** Reads the saved rates. Every page of courier money (Payouts, Accounts) calls it before it works anything out. */
export async function loadCodPct() {
    const s: any = await AccountsSettings.findOne({ key: 'main' }).select('codChargePct').lean();
    const d = defaultCodPct();
    const ok = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 20;
    codPct = { pathao: ok(s?.codChargePct?.pathao) ? s.codChargePct.pathao : d.pathao, steadfast: ok(s?.codChargePct?.steadfast) ? s.codChargePct.steadfast : d.steadfast };
    return codPct;
}
const codChargePct = (o: { carrier?: string }) => (/pathao/i.test(o.carrier || '') ? codPct.pathao : /steadfast/i.test(o.carrier || '') ? codPct.steadfast : 0);

type Q = Record<string, unknown>;
type Parcel = any;

/** "2026-10-24" in Dhaka → that day's start. */
const dhakaDate = (ymd: string) => new Date(`${ymd}T00:00:00+06:00`);

/**
 * A time from Steadfast. "2026-10-24 15:30:00" (no zone) is Dhaka time, not the server's;
 * a time that names its zone (Z, +06:00) is kept as is. null when it cannot be read.
 */
export function dhakaTime(raw: unknown): Date | null {
    if (raw === undefined || raw === null || raw === '') return null;
    const v = String(raw).trim();
    const m = v.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?$/);
    const d = m ? new Date(`${m[1]}T${m[2] ? (m[2].length === 5 ? `${m[2]}:00` : m[2]) : '00:00:00'}+06:00`) : new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
}

const carrierRx = (c: unknown) => (c === 'pathao' ? /pathao/i : c === 'steadfast' ? /steadfast/i : null);

/** Booked parcels matching the page's filters. */
function parcelFilter(q: Q, withDates: boolean) {
    const and: Record<string, any>[] = [{ consignmentId: { $nin: ['', null] } }];
    const rx = carrierRx(q.carrier);
    if (rx) and.push({ carrier: rx });
    if (q.pay === 'cod') and.push({ paymentMethod: 'cod' });
    if (q.pay === 'prepaid') and.push({ paymentMethod: { $ne: 'cod' } });
    const place = placeMatch(q.places, true);
    if (place) and.push(place);
    if (q.search) {
        const s = new RegExp(String(q.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        and.push({ $or: [{ orderId: s }, { 'shippingAddress.fullName': s }, { 'shippingAddress.phone': s }, { consignmentId: s }, { trackingNumber: s }] });
    }
    if (withDates) {
        const when: Record<string, Date> = {};
        if (q.from) when.$gte = dhakaDate(String(q.from));
        if (q.to) when.$lt = new Date(dhakaDate(String(q.to)).getTime() + DAY);
        if (Object.keys(when).length) and.push({ courierBookedAt: when });
    }
    return { $and: and };
}

/** Cash the courier was asked to collect (older parcels: worked out from the order). */
const codOf = (o: Parcel) => (typeof o.courierCod === 'number' ? o.courierCod : toCollectOf(o as any));

/** Courier words for a parcel the courier never picked up. */
const PRE_PICKUP = /^(|pending|in_review|order.?created|assigned.?for.?pickup|pickup[ _-]?(requested|pending|failed|cancel\w*))$/i;
/**
 * Cancelled before the courier picked it up (Pathao "Pickup Cancelled", or an order cancelled
 * while the courier still had it as not picked up): no delivery, no return, no charge. Not a
 * return — unless the courier reported a return charge on it.
 */
const pickupCancelled = (o: Parcel) => {
    const cs = String(o.courierStatus || '').trim();
    // The courier's own word: never picked up. (A delivery fee it echoes back is not a return charge.)
    if (/pickup[ _-]?cancel/i.test(cs)) return true;
    if (typeof o.courierReturnFee === 'number' && o.courierReturnFee > 0) return false;
    return o.status === 'cancelled' && PRE_PICKUP.test(cs);
};

/**
 * The courier delivered the parcel and the customer sent the goods back AFTERWARDS: for the
 * courier it is a delivery. It collected the cash, took its delivery charge and pays it out;
 * giving the money back is Karmo's own step. Known by: the order stood delivered when it was
 * returned or refunded (order.returnedByCustomer, set by order.service moveOrder — the same from
 * Returns and from the status menu), the courier's own word (courierOutcome 'delivered'), or
 * cash the courier reports having collected. Never when the courier's status speaks of a
 * return or a cancel: then the courier brought it back.
 */
const deliveredFirst = (o: Parcel) => ['returned', 'refunded', 'cancelled'].includes(o.status)
    && !/cancel|return/i.test(String(o.courierStatus || ''))
    && (o.returnedByCustomer === true || o.courierOutcome === 'delivered' || (Number(o.courierCollected) || 0) > 0);

/** Where a booked parcel ended up, for the courier. */
function outcome(o: Parcel): 'delivered' | 'partial' | 'returned' | 'cancelled' | 'progress' {
    const cs = String(o.courierStatus || '').toLowerCase();
    if (o.courierOutcome === 'partial' || /^partial[ _]?deliver/.test(cs)) return 'partial';
    if (o.status === 'delivered') return 'delivered';
    if (pickupCancelled(o)) return 'cancelled';
    if (deliveredFirst(o)) return 'delivered';
    if (['returned', 'refunded', 'cancelled'].includes(o.status) || /cancel|return/.test(cs)) return 'returned';
    return 'progress';
}
const inReview = (o: Parcel) => outcome(o) === 'progress' && /^(|pending|in_review|pickup.*|.*approval_pending|order.?created|assigned.?for.?pickup)$/i.test(o.courierStatus || '');
const settled = (o: Parcel) => !!o.courierPayout;
const delivered = (o: Parcel) => ['delivered', 'partial'].includes(outcome(o));
/** Ended with money in it: delivered (fully or partly) or returned. A pickup-cancelled parcel carries none. */
const finished = (o: Parcel) => !['progress', 'cancelled'].includes(outcome(o));

/**
 * Cash the courier collected on a parcel: what it reported (courierCollected), else on a
 * full delivery the COD sent at booking. null = not known (on the way, or a partial
 * delivery whose amount the courier has not reported yet).
 */
function collectedOf(o: Parcel): number | null {
    const out = outcome(o);
    if (out === 'returned' || out === 'cancelled') return 0;
    if (out === 'progress') return null;
    if (typeof o.courierCollected === 'number') return o.courierCollected;
    return out === 'partial' ? null : codOf(o);
}
/** The courier's COD charge: as reported, else its % of the cash collected. */
const codChargeOf = (o: Parcel) => (typeof o.courierCodCharge === 'number' ? o.courierCodCharge : Math.round(((collectedOf(o) || 0) * codChargePct(o)) / 100));
/**
 * The return charge the courier reported; null = not known. The order schema stores 0 by
 * default, so a 0 counts as reported only when a courier payout from the API settled the
 * parcel (its 0 is then the courier's own figure); otherwise 0 means "not reported yet".
 */
function reportedReturnFee(o: Parcel): number | null {
    const v = o.courierReturnFee;
    if (typeof v !== 'number') return null;
    return v > 0 || o._apiSettled ? v : null;
}
/** The return charge: as reported (0 included), else estimated as the delivery charge. */
const returnFeeOf = (o: Parcel) => reportedReturnFee(o) ?? (o.courierFee || 0);
const returnFeeEstimated = (o: Parcel) => reportedReturnFee(o) === null;
/** Everything the courier takes off this parcel: delivery charge + COD charge, or the return charge on a return. */
function chargesOf(o: Parcel): number {
    const out = outcome(o);
    if (out === 'returned') return returnFeeOf(o);
    if (out === 'progress' || out === 'cancelled') return 0;
    return (o.courierFee || 0) + codChargeOf(o);
}
/** What the courier will pay for this parcel (less than 0 on a return: it is taken off a payout). */
const netOf = (o: Parcel) => (collectedOf(o) ?? 0) - chargesOf(o);

const sum = (list: Parcel[], f: (o: Parcel) => number) => list.reduce((a, o) => a + (f(o) || 0), 0);

const parcelRow = (o: Parcel) => ({
    orderId: String(o._id), orderNo: o.orderId, customer: o.shippingAddress?.fullName || '', phone: o.shippingAddress?.phone || '',
    consignmentId: o.consignmentId, trackingNumber: o.trackingNumber, carrier: o.carrier, bookedAt: o.courierBookedAt,
    cod: codOf(o), collected: collectedOf(o), status: o.status, courierStatus: o.courierStatus || '', outcome: outcome(o), paid: settled(o),
});

/** Payouts that are a second entry of money already entered are left out of every total (older syncs). */
const counted = (p: any) => !p.duplicateOf;
/** A hand-written payout whose every parcel a synced (API) payout settled again: that money is counted there. */
const fullySuperseded = (p: any) => (p.parcels || []).length > 0 && (p.parcels || []).every((r: any) => !!r.supersededBy);
/**
 * What a payout adds to "paid": all of it, less the net of parcels a synced API payout took
 * over (the API payout is the courier's own record and counts them), 0 when every parcel was
 * taken over. So each parcel's money is counted once.
 */
const countedAmount = (p: any) => (!counted(p) || fullySuperseded(p) ? 0 : Math.max(0, (p.amount || 0) - (p.supersededNet || 0)));
/** Payouts that still add money. */
const live = (p: any) => counted(p) && !fullySuperseded(p);
/**
 * A hand-written payout with no parcel numbers settles no parcel, so nobody can say which
 * parcels it paid for. It is money from the courier "on account": taken off what the courier
 * still owes as a whole, so the same money is never in the bank AND still to come.
 */
const onAccount = (p: any) => live(p) && p.source === 'manual' && !(p.parcels || []).length;
/** Net of one payout row: cash less every charge on it. */
const rowNet = (r: any) => (r.cod || 0) - (r.charge || 0) - (r.codCharge || 0) - (r.returnCharge || 0);
/** Lets the return-charge rule know which parcels an API payout settled. */
const markApi = (list: Parcel[], apiIds: Set<string>) => {
    for (const o of list) o._apiSettled = !!o.courierPayout && apiIds.has(String(o.courierPayout));
    return list;
};

const setup = () => ({
    steadfast: !!(config.steadfast.api_key && config.steadfast.secret_key),
    pathao: !!(config.pathao.client_id && config.pathao.client_secret && config.pathao.username && config.pathao.password && config.pathao.store_id),
});

const PayoutService = {
    /** Everything on the Payouts & accounts page. */
    async overview(q: Q) {
        await loadCodPct();
        const today = dhakaDayStart();
        const since30 = new Date(today.getTime() - 29 * DAY);
        const rx = carrierRx(q.carrier);
        const carrierOnly = rx ? { consignmentId: { $nin: ['', null] }, carrier: rx } : { consignmentId: { $nin: ['', null] } };

        const [all, period, payouts, periodPayouts] = await Promise.all([
            Order.find(carrierOnly).select(PARCEL_FIELDS).lean(),
            Order.find(parcelFilter(q, true)).select(PARCEL_FIELDS).lean(),
            CourierPayout.find(rx ? { carrier: q.carrier } : {}).sort({ paidAt: -1 }).lean(),
            CourierPayout.find({
                ...(rx ? { carrier: q.carrier } : {}),
                ...((q.from || q.to) ? {
                    paidAt: {
                        ...(q.from ? { $gte: dhakaDate(String(q.from)) } : {}),
                        ...(q.to ? { $lt: new Date(dhakaDate(String(q.to)).getTime() + DAY) } : {}),
                    },
                } : {}),
            }).lean(),
        ]);
        // Which parcels an API payout settled (their reported return charge of 0 is real).
        const apiIds = new Set<string>((await CourierPayout.find({ source: 'api' }).select('_id').lean()).map((p: any) => String(p._id)));
        markApi(all, apiIds);
        markApi(period, apiIds);

        // ── Right now ──
        const unpaidDelivered = all.filter((o) => delivered(o) && !settled(o));
        // Owed = on every finished parcel not paid out yet: cash collected − delivery and COD charges,
        // and − the return charge on parcels that came back (the courier takes those off a payout too).
        const owedOf = (list: Parcel[]) => sum(list.filter((o) => finished(o) && !settled(o)), netOf);
        const unknownCollected = (list: Parcel[]) => list.filter((o) => delivered(o) && collectedOf(o) === null).length;
        const rightNow = {
            inReview: all.filter(inReview).length,
            processing: all.filter((o) => outcome(o) === 'progress' && !inReview(o)).length,
            codProcessing: { n: unpaidDelivered.length, value: sum(unpaidDelivered, (o) => collectedOf(o) ?? 0) },
            returns30: all.filter((o) => outcome(o) === 'returned' && o.courierBookedAt >= since30).length,
        };
        const countedPayouts = payouts.filter(live);
        const paidOnAccount = payouts.filter(onAccount);
        const countedPeriodPayouts = periodPayouts.filter(live);
        // Hand-written payouts whose parcels a synced payout settled again (the overlap is counted once).
        const overlapOf = (list: any[]) => {
            const hit = list.filter((p) => counted(p) && (p.parcels || []).some((r: any) => r.supersededBy));
            return {
                payouts: hit.length,
                parcels: sum(hit, (p) => (p.parcels || []).filter((r: any) => r.supersededBy).length),
                leftOut: sum(hit, (p) => (p.amount || 0) - countedAmount(p)),
            };
        };

        // ── Last 30 days ──
        const last30 = all.filter((o) => o.courierBookedAt >= since30);
        // Success rate: of parcels that reached a delivery attempt (pickup-cancelled ones never did).
        const finished30 = last30.filter(finished);
        const delivered30 = finished30.filter(delivered).length;
        const daily = Array.from({ length: 30 }, (_, i) => {
            const start = new Date(since30.getTime() + i * DAY);
            const end = new Date(start.getTime() + DAY);
            const day = last30.filter((o) => o.courierBookedAt >= start && o.courierBookedAt < end);
            return {
                date: new Date(start.getTime() + 6 * 3600e3).toISOString().slice(0, 10),
                delivered: day.filter((o) => outcome(o) === 'delivered').length,
                progress: day.filter((o) => outcome(o) === 'progress').length,
                partial: day.filter((o) => outcome(o) === 'partial').length,
                returned: day.filter((o) => outcome(o) === 'returned').length,
                cancelled: day.filter((o) => outcome(o) === 'cancelled').length,
            };
        });
        const ended = {
            total: last30.length,
            delivered: last30.filter((o) => outcome(o) === 'delivered').length,
            progress: last30.filter((o) => outcome(o) === 'progress').length,
            partial: last30.filter((o) => outcome(o) === 'partial').length,
            returned: last30.filter((o) => outcome(o) === 'returned').length,
            cancelled: last30.filter((o) => outcome(o) === 'cancelled').length,
        };
        const yesterday = new Date(today.getTime() - DAY);

        // ── Accounts for the chosen dates and filters ──
        const pDelivered = period.filter(delivered);
        const pReturned = period.filter((o) => outcome(o) === 'returned');
        const pProgress = period.filter((o) => outcome(o) === 'progress');
        const pCancelled = period.filter((o) => outcome(o) === 'cancelled');
        // Delivery charges on delivered parcels, COD charges on the cash, return charges on returns — each counted once.
        const courierCharges = sum(pDelivered, (o) => o.courierFee);
        const codCharges = sum(pDelivered, codChargeOf);
        const codChargesEstimated = pDelivered.filter((o) => typeof o.courierCodCharge !== 'number' && (collectedOf(o) || 0) > 0).length;
        const returnCharges = sum(pReturned, chargesOf);
        // What buyers paid for delivery: only on parcels that reached them (fully or partly).
        const buyersPaid = sum(pDelivered, (o) => o.shippingCost);
        const mismatchOf = (list: any[]) => ({
            value: sum(list, (p) => p.mismatchTotal || 0),
            shortfall: sum(list, (p) => p.shortfall || 0),
            payouts: list.filter((p) => (p.mismatchTotal || 0) !== 0 || (p.shortfall || 0) !== 0 || (p.conflicts || []).length).length,
            duplicates: payouts.filter((p) => !counted(p)).length,
        });

        return {
            setup: setup(),
            rightNow,
            last30: {
                bookedToday: all.filter((o) => o.courierBookedAt >= today).length,
                bookedYesterday: all.filter((o) => o.courierBookedAt >= yesterday && o.courierBookedAt < today).length,
                booked: last30.length,
                success: { pct: finished30.length ? Math.round((delivered30 / finished30.length) * 1000) / 10 : 0, delivered: delivered30, finished: finished30.length },
                notPaid: {
                    n: unpaidDelivered.length, value: sum(unpaidDelivered, (o) => collectedOf(o) ?? 0),
                    afterCharges: sum(unpaidDelivered, netOf), collectedUnknown: unknownCollected(unpaidDelivered),
                },
            },
            daily,
            ended,
            latest: [...all].sort((a, b) => +new Date(b.courierBookedAt || 0) - +new Date(a.courierBookedAt || 0)).slice(0, 8).map(parcelRow),
            lastPayout: countedPayouts[0] || null,
            paidAllTime: { value: sum(countedPayouts, countedAmount), n: countedPayouts.length, overlap: overlapOf(payouts) },
            stillToCome: {
                // Less what the courier paid without parcel numbers: that money is in already.
                value: owedOf(all) - sum(paidOnAccount, countedAmount), n: all.filter((o) => finished(o) && !settled(o)).length,
                onAccount: { value: sum(paidOnAccount, countedAmount), n: paidOnAccount.length },
                returnsToDeduct: sum(all.filter((o) => outcome(o) === 'returned' && !settled(o)), chargesOf),
                collectedUnknown: unknownCollected(all.filter((o) => !settled(o))),
            },
            mismatch: mismatchOf(countedPayouts),
            accounts: {
                owes: owedOf(period),
                chargesUnknown: period.filter((o) => finished(o) && !settled(o) && (outcome(o) === 'returned' ? returnFeeEstimated(o) : !o.courierFee)).length,
                collectedUnknown: unknownCollected(period.filter((o) => !settled(o))),
                paid: { value: sum(countedPeriodPayouts, countedAmount), n: countedPeriodPayouts.length, overlap: overlapOf(periodPayouts) },
                mismatch: mismatchOf(countedPeriodPayouts),
                sent: { n: period.length, delivered: pDelivered.length - period.filter((o) => outcome(o) === 'partial').length, partial: period.filter((o) => outcome(o) === 'partial').length, returned: pReturned.length, cancelled: pCancelled.length, onTheWay: pProgress.length },
                codAsked: sum(period, codOf),
                codCollected: sum(pDelivered, (o) => collectedOf(o) ?? 0),
                stillWithCourier: sum(pProgress, codOf),
                courierCharges: { value: courierCharges, unknown: pDelivered.filter((o) => !o.courierFee).length },
                codCharges: { value: codCharges, estimated: codChargesEstimated },
                returnCharges: { value: returnCharges, returned: pReturned.length, estimated: pReturned.filter(returnFeeEstimated).length },
                buyersPaid,
                deliveryDiff: buyersPaid - courierCharges - codCharges - returnCharges,
            },
        };
    },

    /** The payouts list, newest first. */
    async list(q: Q) {
        const page = Math.max(1, Number(q.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(q.limit) || 20));
        const filter: Record<string, any> = {};
        if (q.carrier === 'pathao' || q.carrier === 'steadfast') filter.carrier = q.carrier;
        if (q.from || q.to) {
            filter.paidAt = {
                ...(q.from ? { $gte: dhakaDate(String(q.from)) } : {}),
                ...(q.to ? { $lt: new Date(dhakaDate(String(q.to)).getTime() + DAY) } : {}),
            };
        }
        const [rows, total] = await Promise.all([
            CourierPayout.find(filter).sort({ paidAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            CourierPayout.countDocuments(filter),
        ]);
        return { data: rows, meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    },

    /**
     * A payout written in by hand (Pathao, or anything the API missed). `parcels` lists the
     * consignment ids or order numbers it settled; each is marked paid.
     */
    async addManual(v: Viewer, body: Q) {
        await loadCodPct();
        const carrier = body.carrier === 'steadfast' ? 'steadfast' : body.carrier === 'pathao' ? 'pathao' : null;
        if (!carrier) throw new AppError(400, 'Choose the courier: Pathao or Steadfast');
        const amount = Number(body.amount);
        if (!(amount > 0)) throw new AppError(400, 'Write the amount the courier paid');
        const paidAt = body.paidAt ? dhakaDate(String(body.paidAt).slice(0, 10)) : new Date();
        if (Number.isNaN(paidAt.getTime())) throw new AppError(400, 'The payout date is not valid');

        const codes = String(body.parcels || '').split(/[\s,]+/).map((x) => x.trim()).filter(Boolean).slice(0, 500);
        // Steadfast's payouts come by "Sync payouts", each with its parcels. One typed in without
        // parcel numbers could not be matched to the synced one, and the money would count twice.
        if (!codes.length && carrier === 'steadfast' && setup().steadfast) {
            throw new AppError(400, 'Steadfast payouts come with "Sync payouts". To write one in by hand, give the parcel numbers it paid for.');
        }
        const orders: any[] = codes.length
            ? await Order.find({ carrier: carrierRx(carrier)!, $or: [{ consignmentId: { $in: codes } }, { trackingNumber: { $in: codes } }, { orderId: { $in: codes } }] })
            : [];
        const already = orders.filter((o) => o.courierPayout);
        if (already.length) throw new AppError(400, `Already settled by another payout: ${already.map((o) => o.orderId).join(', ')}`);
        const missing = codes.filter((c) => !orders.some((o) => [o.consignmentId, o.trackingNumber, o.orderId].includes(c)));
        if (missing.length) throw new AppError(400, `No ${carrier === 'pathao' ? 'Pathao' : 'Steadfast'} parcel with: ${missing.slice(0, 10).join(', ')}`);
        // A courier pays for finished parcels only: delivered (fully or partly), or a return whose charge it takes off.
        const cancelled = orders.filter((o) => outcome(o) === 'cancelled');
        if (cancelled.length) throw new AppError(400, `Cancelled before the courier picked it up, so there is nothing to pay for: ${cancelled.map((o) => o.orderId).join(', ')}`);
        const onTheWay = orders.filter((o) => !finished(o));
        if (onTheWay.length) throw new AppError(400, `Not delivered yet, so the courier cannot have paid for: ${onTheWay.map((o) => o.orderId).join(', ')}`);
        const noAmount = orders.filter((o) => delivered(o) && collectedOf(o) === null);
        if (noAmount.length) throw new AppError(400, `Partly delivered, and what the courier collected is not known: ${noAmount.map((o) => o.orderId).join(', ')}. Refresh the courier status first.`);

        const rows = orders.map((o) => {
            const collected = collectedOf(o) ?? 0;
            const back = outcome(o) === 'returned';
            return {
                order: o._id, orderNo: o.orderId, consignmentId: o.consignmentId, cod: collected, expected: collected, mismatch: 0,
                charge: back ? 0 : o.courierFee || 0, codCharge: back ? 0 : codChargeOf(o), returnCharge: back ? chargesOf(o) : 0, status: o.status,
            };
        });
        const codTotal = sum(rows, (r) => r.cod);
        const chargeTotal = sum(rows, (r) => r.charge + r.codCharge + r.returnCharge);
        const payout = await CourierPayout.create({
            carrier, source: 'manual', reference: String(body.reference || '').trim(), paidAt, amount,
            codTotal, chargeTotal, expectedTotal: codTotal, mismatchTotal: 0,
            // More than 0: less money came than these parcels add up to (after the charges we know of).
            shortfall: rows.length ? codTotal - chargeTotal - amount : 0,
            parcels: rows,
            note: String(body.note || '').trim(), createdBy: actorOf(v),
        });
        // Claim the parcels in one step, only those still unpaid: if another payout took one meanwhile, undo.
        const ids = orders.map((o) => o._id);
        const r = await Order.updateMany({ _id: { $in: ids }, courierPayout: null }, { $set: { courierPayout: payout._id, courierPaidAt: paidAt } });
        if (r.modifiedCount !== ids.length) {
            await Order.updateMany({ _id: { $in: ids }, courierPayout: payout._id }, { $unset: { courierPayout: 1, courierPaidAt: 1 } });
            await payout.deleteOne();
            throw new AppError(409, 'Another payout settled some of these parcels just now. Refresh and try again.');
        }
        return payout;
    },

    /** Remove a payout; its parcels count as unpaid again. */
    async remove(id: string) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Payout not found');
        const payout = await CourierPayout.findById(id);
        if (!payout) throw new AppError(404, 'Payout not found');
        // A synced payout that took parcels over from hand-written ones: those go back to them, and count there again.
        const gaveUp: any[] = await CourierPayout.find({ 'parcels.supersededBy': payout._id }).lean();
        for (const m of gaveUp) {
            const rows = (m.parcels || []).filter((r: any) => String(r.supersededBy) === String(payout._id));
            const ids = rows.map((r: any) => r.order).filter(Boolean);
            if (ids.length) await Order.updateMany({ _id: { $in: ids }, courierPayout: payout._id }, { $set: { courierPayout: m._id, courierPaidAt: m.paidAt } });
            await CourierPayout.updateOne(
                { _id: m._id },
                { $inc: { supersededNet: -sum(rows, rowNet) }, $unset: { 'parcels.$[p].supersededBy': 1 }, $pull: { supersededBy: payout._id } },
                { arrayFilters: [{ 'p.supersededBy': payout._id }] },
            );
        }
        await Order.updateMany({ courierPayout: payout._id }, { $unset: { courierPayout: 1, courierPaidAt: 1 } });
        await payout.deleteOne();
        // A synced payout that was left out as a copy of this one now counts, and settles its parcels.
        const copies: any[] = await CourierPayout.find({ duplicateOf: payout._id });
        for (const c of copies) {
            const ids = (c.parcels || []).map((x: any) => x.order).filter(Boolean);
            if (ids.length) await Order.updateMany({ _id: { $in: ids }, courierPayout: null }, { $set: { courierPayout: c._id, courierPaidAt: c.paidAt } });
            await CourierPayout.updateOne({ _id: c._id }, { $unset: { duplicateOf: 1 }, $set: { conflicts: [], 'parcels.$[].conflict': false } });
        }
        return { removed: true };
    },

    /**
     * Pull new payouts from Steadfast, with each parcel's charge. Every page of Steadfast's list
     * is read until a page holds only payouts already here (newest-first lists) or the list
     * ends, so a newer payout is never missed. New ones are added oldest first, at most
     * SYNC_MAX per run (the rest come next run). A parcel a hand-written payout had settled is
     * taken over by the Steadfast payout (the courier's own record): the hand-written payout
     * stops counting that parcel's money, and both stay visible with the overlap shown.
     */
    async syncSteadfast(v: Viewer) {
        await loadCodPct();
        if (!setup().steadfast) throw new AppError(503, 'Steadfast is not connected — add its API key and secret key to the server first');
        const SYNC_PAGES = 50;
        const SYNC_MAX = 100;
        const refOf = (p: any) => String(p?.id ?? p?.payment_id ?? '');
        const whenOf = (p: any) => dhakaTime(p?.created_at ?? p?.date ?? p?.payment_date);
        const fresh: any[] = [];
        const seen = new Set<string>();
        let checked = 0;
        let firstOfPrev = '';
        for (let page = 1; page <= SYNC_PAGES; page++) {
            const { list, hasMore } = await SteadfastService.getPaymentsPage(page);
            // The same page again: the API took no notice of ?page — there is nothing more.
            if (page > 1 && list.length && refOf(list[0]) === firstOfPrev) break;
            firstOfPrev = list.length ? refOf(list[0]) : '';
            const refs = list.map(refOf).filter((r) => r && !seen.has(r));
            const known = new Set<string>(refs.length
                ? (await CourierPayout.find({ carrier: 'steadfast', source: 'api', reference: { $in: refs } }).select('reference').lean()).map((x: any) => x.reference)
                : []);
            let newOnPage = 0;
            for (const p of list) {
                const ref = refOf(p);
                if (!ref || seen.has(ref)) continue;
                seen.add(ref);
                checked += 1;
                if (known.has(ref)) continue;
                fresh.push(p);
                newOnPage += 1;
            }
            if (!hasMore) break;
            // Newest first and this whole page is already here: everything older is too.
            const t0 = whenOf(list[0])?.getTime() ?? 0;
            const t1 = whenOf(list[list.length - 1])?.getTime() ?? 0;
            if (newOnPage === 0 && t0 >= t1) break;
        }
        fresh.sort((a, b) => (whenOf(a)?.getTime() ?? 0) - (whenOf(b)?.getTime() ?? 0));

        let added = 0;
        let parcels = 0;
        let takenOver = 0;
        let conflicted = 0;
        const num = (x: unknown) => Number(x ?? 0) || 0;
        for (const p of fresh.slice(0, SYNC_MAX)) {
            const ref = refOf(p);
            // Quick skip; the real guard is the upsert below (unique carrier + source + reference).
            if (await CourierPayout.exists({ carrier: 'steadfast', source: 'api', reference: ref })) continue;
            const { consignments } = await SteadfastService.getPayment(ref);
            const cids = consignments.map((c: any) => String(c.consignment_id ?? c.cid ?? c.id ?? '')).filter(Boolean);
            const orders: any[] = cids.length ? await Order.find({ consignmentId: { $in: cids }, carrier: /steadfast/i }).lean() : [];
            const rows = consignments.map((c: any) => {
                const cid = String(c.consignment_id ?? c.cid ?? c.id ?? '');
                const o = orders.find((x) => x.consignmentId === cid);
                const status = String(c.delivery_status ?? c.status ?? '');
                const back = /return|cancel/i.test(status);
                const fee = num(c.delivery_charge ?? c.delivery_fee ?? c.charge);
                // On a return Steadfast's delivery charge IS the return charge — counted once, not twice.
                const hasReturnField = c.return_charge !== undefined && c.return_charge !== null && c.return_charge !== '';
                const returnCharge = hasReturnField ? num(c.return_charge) : back ? fee : 0;
                const charge = back && !hasReturnField ? 0 : fee;
                const codCharge = num(c.cod_charge);
                const cod = back ? 0 : num(c.cod_amount ?? c.collected_amount);
                // What Karmo expected: what the courier reported before (partial), else the COD sent at booking.
                const expected = !o ? cod : back ? 0 : typeof o.courierCollected === 'number' ? o.courierCollected : codOf(o);
                return {
                    o, back,
                    row: {
                        order: o?._id, orderNo: o?.orderId || String(c.invoice || ''), consignmentId: cid, cod, expected, mismatch: expected - cod,
                        charge, codCharge, returnCharge, status, conflict: false,
                    },
                };
            });
            // Steadfast writes its times without a zone; they are Dhaka time.
            const paidAt = whenOf(p) || new Date();
            const amount = num(p.amount ?? p.total_amount ?? p.paid_amount ?? p.net_amount);
            const codTotal = sum(rows, (r) => r.row.cod);
            const chargeTotal = sum(rows, (r) => r.row.charge + r.row.codCharge + r.row.returnCharge);

            // Atomic: two syncs at once insert it once; the loser sees it already there.
            let res: any;
            try {
                res = await CourierPayout.findOneAndUpdate(
                    { carrier: 'steadfast', source: 'api', reference: ref },
                    {
                        $setOnInsert: {
                            carrier: 'steadfast', source: 'api', reference: ref, paidAt, amount,
                            codTotal, chargeTotal, expectedTotal: sum(rows, (r) => r.row.expected),
                            mismatchTotal: sum(rows, (r) => r.row.mismatch), shortfall: codTotal - chargeTotal - amount,
                            parcels: rows.map((r) => r.row), createdBy: actorOf(v),
                        },
                    },
                    { upsert: true, new: true, includeResultMetadata: true },
                );
            } catch (e: any) {
                if (e?.code === 11000) continue;
                throw e;
            }
            if (res?.lastErrorObject?.updatedExisting) continue;
            const payout: any = res.value;

            // Mark each parcel paid. One a hand-written payout settled moves to this payout;
            // one another synced payout settled is left there and flagged.
            const conflicts: string[] = [];
            const took = new Map<string, { payout: any; reference: string; orderNos: string[]; net: number }>();
            for (const { o, row, back } of rows) {
                if (!o) continue;
                const set: Record<string, any> = { courierPayout: payout._id, courierPaidAt: payout.paidAt };
                if (back) set.courierReturnFee = row.returnCharge;
                else {
                    set.courierFee = row.charge;
                    set.courierCollected = row.cod;
                    if (row.codCharge) set.courierCodCharge = row.codCharge;
                }
                const u = await Order.updateOne({ _id: o._id, courierPayout: null }, { $set: set });
                if (u.modifiedCount) { parcels += 1; continue; }
                const cur: any = await Order.findById(o._id).select('courierPayout').lean();
                const otherId = cur?.courierPayout;
                const other: any = otherId ? await CourierPayout.findById(otherId).select('source reference parcels').lean() : null;
                const mine = other?.source === 'manual' ? (other.parcels || []).find((r: any) => String(r.order) === String(o._id) && !r.supersededBy) : null;
                if (mine && (await Order.updateOne({ _id: o._id, courierPayout: otherId }, { $set: set })).modifiedCount) {
                    const net = rowNet(mine);
                    await CourierPayout.updateOne(
                        { _id: otherId },
                        { $set: { 'parcels.$[p].supersededBy': payout._id }, $inc: { supersededNet: net }, $addToSet: { supersededBy: payout._id } },
                        { arrayFilters: [{ 'p.order': o._id, 'p.supersededBy': null }] },
                    );
                    const t = took.get(String(otherId)) || { payout: otherId, reference: other.reference || '', orderNos: [], net: 0 };
                    t.orderNos.push(o.orderId);
                    t.net += net;
                    took.set(String(otherId), t);
                    parcels += 1;
                    continue;
                }
                conflicts.push(o.orderId);
            }
            const update: Record<string, any> = {};
            if (took.size) {
                takenOver += 1;
                update.takenOver = [...took.values()];
            }
            if (conflicts.length) {
                conflicted += 1;
                update.conflicts = conflicts;
                update['parcels.$[p].conflict'] = true;
            }
            if (Object.keys(update).length) {
                await CourierPayout.updateOne(
                    { _id: payout._id },
                    { $set: update },
                    conflicts.length ? { arrayFilters: [{ 'p.orderNo': { $in: conflicts } }] } : {},
                );
            }
            added += 1;
        }
        return { added, parcels, takenOver, duplicates: 0, conflicted, checked, remaining: Math.max(0, fresh.length - SYNC_MAX) };
    },
};

export default PayoutService;

/** The parcel rules above, read only, for the Accounts cashbook and profit (modules/accounts). */
export const ParcelMath = { PARCEL_FIELDS, outcome, collectedOf, chargesOf, codChargeOf, codChargePct, codOf, netOf, finished, settled, delivered, countedAmount, live, onAccount, markApi, returnFeeEstimated, loadCodPct };
