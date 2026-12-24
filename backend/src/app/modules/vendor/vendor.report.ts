import { Order } from '../order/order.model';
import { placeMatch, thanaMatch } from '../order/order.service';
import { Vendor, VendorCampaign, VendorPrice } from './vendor.model';
import { figuresOf } from './vendor.service';
import { endedAs, idsOf, periodOf } from './vendor.performance';
import { DAY, dueOf, isSoldOf, receivedOf, ymd } from '../report/sales';
import AccountsService from '../accounts/accounts.service';

/**
 * Vendors › Report: what was sold through vendors, by day, vendor, product, campaign and place,
 * for any mix of filters. The money is nobody's own sum: every line comes from vendor.service
 * figuresOf, the same figures as Performance, Vendor accounts, Analytics and the challan.
 *
 * A product or a campaign picks LINES of an order: the money is then for those lines only, and an
 * order counts when it has one of them. What the customer paid belongs to a whole order, so
 * received / due are null then.
 */

type Q = Record<string, unknown>;
const n0 = (v: unknown) => Number(v) || 0;
const keyOf = (name: unknown) => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');

type Sum = { placed: number; orders: number; pieces: number; sale: number; commission: number; karmoGets: number };
const zero = (): Sum => ({ placed: 0, orders: 0, pieces: 0, sale: 0, commission: 0, karmoGets: 0 });
type Line = { product: string; name: string; division: string; pieces: number; mrpOff: number; sale: number; commission: number; karmoGets: number; campaign: string; campaignName: string };

/** The terms a line was sold on: a campaign, the vendor's own price row, or neither (default commission). */
const termsOf = (l: any): string => (l.campaign ? String(l.campaign) : l.terms === 'row' || (!l.terms && l.priceRow) ? 'price-list' : 'none');

const FIELDS = 'orderId vendor vendorName items createdAt status paymentStatus paymentMethod total advancePaid courierCollected courierOutcome returnedAmount shippingAddress.city shippingAddress.area +vendorSnapshot';

/** Orders of the dates with their lines, before the product / campaign filter. */
async function load(q: Q, dates: { from: unknown; to: unknown }) {
    const p = periodOf(dates as Q);
    const picked = idsOf(q.vendor);
    const and = [placeMatch(q.places, true), thanaMatch(q.thana)].filter(Boolean) as Record<string, any>[];
    const orders: any[] = await Order.find({
        vendor: picked.length ? { $in: picked } : { $ne: null },
        ...(p.createdAt ? { createdAt: p.createdAt } : {}), ...(and.length ? { $and: and } : {}),
    }).select(FIELDS).sort({ createdAt: 1 }).lean();
    const ids = [...new Set([...orders.map((o) => String(o.vendor)), ...picked.map(String)])];
    const [vendors, rows, campaigns]: any[][] = await Promise.all([
        Vendor.find(picked.length ? { _id: { $in: picked } } : { $or: [{ isDeleted: { $ne: true } }, { _id: { $in: ids } }] }).sort({ name: 1 }).lean(),
        VendorPrice.find({ vendor: { $in: ids } }).lean(),
        VendorCampaign.find(picked.length ? { vendor: { $in: picked } } : {}).lean(),
    ]);
    const vendorOf = new Map(vendors.map((v) => [String(v._id), v]));
    const out: { o: any; vendor: string; lines: Line[] }[] = [];
    for (const o of orders) {
        const v = vendorOf.get(String(o.vendor));
        const f: any = v ? await figuresOf(o, v, rows, campaigns) : null;
        if (!f) continue;
        out.push({
            o, vendor: String(o.vendor),
            lines: (f.lines || []).map((l: any, i: number): Line => ({
                product: keyOf(l.name), name: String(l.name || ''), division: String(o.items?.[i]?.division || ''),
                pieces: n0(l.quantity), mrpOff: Math.round(n0(l.discount)) * n0(l.quantity),
                sale: Math.round(n0(l.saleTotal)), commission: Math.round(n0(l.commission)), karmoGets: Math.round(n0(l.payable)),
                campaign: termsOf(l), campaignName: String(l.campaignName || ''),
            })),
        });
    }
    return { p, orders: out, vendors, campaigns };
}

const linesFor = (q: Q) => {
    const product = q.product && q.product !== 'all' ? keyOf(q.product) : '';
    const campaign = q.campaign && q.campaign !== 'all' ? String(q.campaign) : '';
    return {
        narrowed: !!(product || campaign),
        keep: (l: Line) => (!product || l.product === product) && (!campaign || l.campaign === campaign),
    };
};

function totalsOf(orders: { o: any; lines: Line[] }[], narrowed: boolean) {
    const t = { ...zero(), mrpOff: 0, received: 0, due: 0, cancelled: 0, returned: 0, pending: 0, hold: 0 };
    for (const { o, lines } of orders) {
        t.placed += 1;
        const ended = endedAs(o);
        if (ended) t[ended as 'cancelled' | 'returned' | 'pending' | 'hold'] += 1;
        if (!isSoldOf(o)) continue;
        t.orders += 1;
        t.received += Math.round(receivedOf(o)); t.due += Math.round(dueOf(o));
        for (const l of lines) { t.pieces += l.pieces; t.mrpOff += l.mrpOff; t.sale += l.sale; t.commission += l.commission; t.karmoGets += l.karmoGets; }
    }
    return {
        ...t,
        received: narrowed ? null : t.received, due: narrowed ? null : t.due,
        average: t.orders ? Math.round(t.sale / t.orders) : 0,
        commissionRate: t.sale ? Math.round((t.commission / t.sale) * 1000) / 10 : 0,
        cancelRate: t.placed ? Math.round(((t.cancelled + t.returned) / t.placed) * 1000) / 10 : 0,
    };
}

export async function vendorReport(q: Q, withLedger: boolean) {
    const { p, orders: loaded, vendors, campaigns } = await load(q, { from: q.from, to: q.to });
    const { narrowed, keep } = linesFor(q);
    const orders = loaded.map((x) => ({ ...x, lines: x.lines.filter(keep) })).filter((x) => !narrowed || x.lines.length);

    const groups = () => {
        const m = new Map<string, any>();
        return {
            m,
            /** Adds lines to a row; the order counts once in it. */
            add(key: string, first: () => object, lines: Line[], sold: boolean) {
                const r = m.get(key) || { ...zero(), ...first() };
                r.placed += 1;
                if (sold) {
                    r.orders += 1;
                    for (const l of lines) { r.pieces += l.pieces; r.sale += l.sale; r.commission += l.commission; r.karmoGets += l.karmoGets; }
                }
                m.set(key, r);
            },
        };
    };
    const [days, byVendor, byProduct, byCampaign, byPlace] = [groups(), groups(), groups(), groups(), groups()];

    // Campaigns that ran in these dates are listed even when nothing was sold in them.
    const start = p.createdAt?.$gte?.getTime() ?? -Infinity;
    const end = p.createdAt?.$lte?.getTime() ?? Infinity;
    const wanted = q.campaign && q.campaign !== 'all' ? String(q.campaign) : '';
    const campaignRow = (c: any) => ({ name: c.name, vendor: String(c.vendor), discountPct: n0(c.discountPct), commissionType: c.commissionType, commissionValue: n0(c.commissionValue), validFrom: c.validFrom, validTo: c.validTo || null });
    for (const c of campaigns) {
        const [a, b] = [new Date(c.validFrom).getTime(), c.validTo ? new Date(c.validTo).getTime() : Infinity];
        if (a <= end && b >= start && (!wanted || wanted === String(c._id))) byCampaign.m.set(String(c._id), { ...zero(), ...campaignRow(c) });
    }

    for (const { o, vendor, lines } of orders) {
        const sold = isSoldOf(o);
        days.add(ymd(o.createdAt), () => ({}), lines, sold);
        byVendor.add(vendor, () => ({}), lines, sold);
        const place = { city: String(o.shippingAddress?.city || '').trim(), area: String(o.shippingAddress?.area || '').trim() };
        byPlace.add(`${place.city}|${place.area}`, () => place, lines, sold);
        for (const key of new Set(lines.map((l) => l.product))) {
            const own = lines.filter((l) => l.product === key);
            byProduct.add(key, () => ({ name: own[0].name, division: own[0].division }), own, sold);
        }
        for (const key of new Set(lines.map((l) => l.campaign))) {
            const own = lines.filter((l) => l.campaign === key);
            const c = campaigns.find((x) => String(x._id) === key);
            byCampaign.add(key, () => (c ? campaignRow(c) : { name: key === 'price-list' ? 'Own price list' : key === 'none' ? 'No campaign' : own[0].campaignName || 'Deleted campaign', vendor: key === 'price-list' || key === 'none' ? '' : vendor }), own, sold);
        }
    }

    // One row for every day of the dates, so the chart has no holes.
    const today = ymd(Date.now());
    const firstDay = p.from || (loaded[0] ? ymd(loaded[0].o.createdAt) : today);
    const lastDay = [p.to || today, firstDay].sort()[1];
    const daily: any[] = [];
    for (let t = Date.parse(`${firstDay}T00:00:00Z`); t <= Date.parse(`${lastDay}T00:00:00Z`) && daily.length < 4000; t += DAY) {
        const date = new Date(t).toISOString().slice(0, 10);
        daily.push({ date, ...(days.m.get(date) || zero()) });
    }

    // What each vendor still owes after payments: Accounts' own figure, for the super admin, whole vendors only.
    let owes: Map<string, number> | null = null;
    const whole = !narrowed && !q.places && !q.thana;
    if (withLedger && whole) {
        const picked = idsOf(q.vendor);
        const list: any[] = await AccountsService.vendors({ from: p.from || 'all', to: p.to || undefined, ...(picked.length ? { vendor: picked.join(',') } : {}), withCourier: '0', withGateway: '0' });
        owes = new Map(list.map((x) => [String(x.vendor), n0(x.closing)]));
    }

    let previous: ReturnType<typeof totalsOf> | null = null;
    if (q.beforeFrom && q.beforeTo) {
        const old = await load(q, { from: q.beforeFrom, to: q.beforeTo });
        previous = totalsOf(old.orders.map((x) => ({ ...x, lines: x.lines.filter(keep) })).filter((x) => !narrowed || x.lines.length), narrowed);
    }

    const bySale = (a: any, b: any) => b.sale - a.sale || b.placed - a.placed;
    const list = (g: ReturnType<typeof groups>) => [...g.m.entries()].map(([key, r]) => ({ key, ...r })).sort(bySale);
    const names = new Map<string, string>();
    for (const x of loaded) for (const l of x.lines) if (!names.has(l.product)) names.set(l.product, l.name);
    return {
        from: firstDay, to: lastDay,
        totals: totalsOf(orders, narrowed), previous, daily,
        vendors: vendors.map((v) => ({
            key: String(v._id), name: v.name, color: v.color || '#4F46E5', deleted: !!v.isDeleted, ...(byVendor.m.get(String(v._id)) || zero()),
            owes: owes ? owes.get(String(v._id)) || 0 : null,
        })).filter((v) => !v.deleted || v.placed).sort(bySale),
        products: list(byProduct), campaigns: list(byCampaign), places: list(byPlace),
        /** For the filters: every product and campaign of these vendors, dates and places. */
        options: {
            products: [...names.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
            campaigns: campaigns.map((c) => ({ value: String(c._id), label: c.name, vendor: String(c.vendor) })),
        },
    };
}
