import { Order } from '../order/order.model';
import { NOT_SOLD } from '../report/sales';
import { TrackingSettings } from './tracking.model';
import { flushSignals } from './tracking.counts';
import { ALERT_AFTER, PLATFORMS, TrackingDay, TrackingLog, TrackingProductDay, TrackingVisitor, dhakaDay } from './tracking.log';
import { configured, trackingConfig } from './tracking.send';
import { CHANNELS, GROUPS, channelOf, freshFbClick, groupOf, type Group } from './tracking.channel';

/**
 * The Tracking report (super admin): what was sent and what failed, platform warnings,
 * cash orders waiting to be confirmed, orders by ad, the visitor steps, and products seen
 * but not bought. Numbers only: no visitor's name, phone or address.
 */

/** Website orders only: the desk's and the marketplaces' did not come from the ads. */
// Sample, test, demo-paid and fake orders are left out, as from what is sent (tracking.events.ts).
const WEBSITE = {
    source: { $ne: 'manual' }, vendor: null,
    orderId: { $not: /^(TEST-|KRM-[BD]\d)/i }, demoPayment: { $ne: true }, 'risk.verdict': { $ne: 'fake' },
};
/** A warning after this many failures in a row. */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A Dhaka day plus n days ("2026-12-01", 3 → "2026-12-04"). */
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86400_000).toISOString().slice(0, 10);
const midnight = (day: string) => new Date(`${day}T00:00:00+06:00`);
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v)) && new Date(Date.parse(v)).toISOString().slice(0, 10) === v;

/**
 * The report's days, first and last included: 1/7/30/180/365 days up to today, `month`
 * (this calendar month in Dhaka), `all` (from the first counted day or website order), or
 * `custom` with from/to as YYYY-MM-DD (at most 10 years, never past today).
 */
async function periodRange(raw: unknown, fromRaw?: unknown, toRaw?: unknown): Promise<{ first: string; last: string; days: number; period: string }> {
    const today = dhakaDay();
    const back = (days: number, period: string) => ({ first: addDays(today, -(days - 1)), last: today, days, period });
    const v = String(raw ?? '');
    if (v === 'custom' && isDay(fromRaw) && isDay(toRaw)) {
        let last = toRaw > today ? today : toRaw;
        let first = fromRaw > last ? last : fromRaw;
        if (first > today) first = last = today;
        let days = Math.round((Date.parse(last) - Date.parse(first)) / 86400_000) + 1;
        if (days > 3650) { first = addDays(last, -3649); days = 3650; }
        return { first, last, days, period: 'custom' };
    }
    if (['1', '7', '30', '180', '365'].includes(v)) return back(Number(v), v);
    if (v === 'month') return back(Number(today.slice(8, 10)), v);
    if (v === 'all') {
        const [firstCount, firstOrder] = await Promise.all([
            TrackingDay.findOne().sort({ _id: 1 }).select('_id').lean(),
            Order.findOne(WEBSITE).sort({ createdAt: 1 }).select('createdAt').lean(),
        ]);
        const starts = [firstCount?._id ? String(firstCount._id) : '', firstOrder?.createdAt ? dhakaDay(new Date(firstOrder.createdAt)) : '']
            .filter(Boolean).sort();
        if (!starts.length) return back(1, v);
        const span = Math.round((Date.parse(today) - Date.parse(starts[0])) / 86400_000) + 1;
        return back(Math.min(3650, Math.max(1, span)), v);
    }
    return back(7, '7');
}

/** The report's platform filter → the platform its sends are logged under. */
const LOG_PLATFORM: Record<Group, string> = { meta: 'meta', google: 'ga4', tiktok: 'tiktok' };
const ORDER_FIELDS = 'orderId status total createdAt paymentMethod tracking.utmSource tracking.utmMedium tracking.utmCampaign tracking.fbc tracking.gclid tracking.ttclid tracking.referrer tracking.inApp';
const isSold = (status: string) => !(NOT_SOLD as readonly string[]).includes(status);

/** Where one order came from: its channel, ad or free, and the platform group (if any). */
function sourceOf(o: any) {
    const t = o.tracking || {};
    const { channel, paid } = channelOf({
        utmSource: t.utmSource, utmMedium: t.utmMedium, fbclid: freshFbClick(t.fbc, new Date(o.createdAt).getTime()), gclid: !!t.gclid, ttclid: !!t.ttclid, referrer: t.referrer, inApp: t.inApp,
    });
    return { channel, paid, group: groupOf(channel), campaign: t.utmCampaign || '', key: { s: t.utmSource || '', m: t.utmMedium || '', c: t.utmCampaign || '', fb: freshFbClick(t.fbc, new Date(o.createdAt).getTime()), g: !!t.gclid, tt: !!t.ttclid, r: t.referrer || '', a: t.inApp || '' } };
}

/**
 * `platform`: all, or one group (meta = Facebook, Instagram, Messenger, WhatsApp;
 * google = Google, YouTube; tiktok = TikTok). With a group, every number is that group's:
 * its visitors and steps (counted per group since the shop sent where a visitor came from),
 * its orders, and its platform's sends.
 */
export async function trackingOverview(daysRaw: unknown, opts: { from?: unknown; to?: unknown; platform?: unknown } = {}) {
    await flushSignals(); // what is still waiting to be written belongs in the numbers
    const P: Group | null = (GROUPS as readonly string[]).includes(String(opts.platform)) ? (String(opts.platform) as Group) : null;
    const { first: firstDay, last: lastDay, days, period } = await periodRange(daysRaw, opts.from, opts.to);
    const since = midnight(firstDay);
    const until = midnight(addDays(lastDay, 1));
    // The chart: at least a week, so "Today" still shows a line.
    const chartDays = Math.max(days, 7);
    const chartFirst = addDays(lastDay, -(chartDays - 1));
    const chartSince = midnight(chartFirst);
    const logMatch = P ? { platform: LOG_PLATFORM[P] } : {};
    const visMatch = P ? { g: P } : {};
    // A group's counters live under g.<group>.<field>.
    const field = (k: string) => (P ? `$g.${P}.${k}` : `$${k}`);

    const [cfg, settings, logs, dayDocs, visitors, products, waitingAll, orders, recentFailed, chartDocs, chartVisitors] = await Promise.all([
        trackingConfig(),
        TrackingSettings.findOne({ _key: 'main' }).select('health').lean(),
        TrackingLog.aggregate([
            { $match: { at: { $gte: since, $lt: until }, ...logMatch } },
            { $group: { _id: { p: '$platform', k: '$kind', s: '$status' }, n: { $sum: 1 } } },
        ]),
        TrackingDay.find({ _id: { $gte: firstDay, $lte: lastDay } }).lean(),
        TrackingVisitor.countDocuments({ day: { $gte: firstDay, $lte: lastDay }, ...visMatch }),
        TrackingProductDay.aggregate([
            { $match: { day: { $gte: firstDay, $lte: lastDay } } },
            { $group: { _id: '$product', name: { $last: '$name' }, views: { $sum: { $ifNull: [field('views'), 0] } }, carts: { $sum: { $ifNull: [field('carts'), 0] } } } },
            { $match: { $or: [{ views: { $gt: 0 } }, { carts: { $gt: 0 } }] } },
            { $sort: { views: -1 } },
            { $limit: 30 },
        ]),
        // Unpaid website orders waiting to be confirmed (any date), oldest first.
        Order.find({ ...WEBSITE, status: 'pending', paymentStatus: { $ne: 'paid' } }).select(ORDER_FIELDS).sort({ createdAt: 1 }).lean(),
        // Every website order of the chart's days (which include the period's), sorted into
        // channels here rather than in the database, so the platform filter can use them.
        Order.find({ ...WEBSITE, createdAt: { $gte: chartSince, $lt: until } }).select(ORDER_FIELDS).lean(),
        TrackingLog.find({ status: { $in: ['failed', 'expired'] }, at: { $gte: since, $lt: until }, ...logMatch })
            .select('at platform kind event orderNo order status error attempts nextTryAt').sort({ at: -1 }).limit(20).lean(),
        TrackingDay.find({ _id: { $gte: chartFirst, $lte: lastDay } }).lean(),
        TrackingVisitor.aggregate([
            { $match: { day: { $gte: chartFirst, $lte: lastDay }, ...visMatch } },
            { $group: { _id: '$day', n: { $sum: 1 } } },
        ]),
    ]);

    // A day's counter, for everyone or for the chosen group.
    const count = (d: any, k: string) => Number(P ? d?.g?.[P]?.[k] : d?.[k]) || 0;
    const sum = (k: string) => dayDocs.reduce((t: number, d: any) => t + count(d, k), 0);
    const total = (k: string) => dayDocs.reduce((t: number, d: any) => t + (Number(d[k]) || 0), 0);
    const health: any = (settings as any)?.health || {};
    const platforms = PLATFORMS.filter((p) => !P || p === LOG_PLATFORM[P]).map((p) => {
        const n = (s: string) => logs.filter((l: any) => l._id.p === p && l._id.s === s).reduce((t: number, l: any) => t + l.n, 0);
        const h = health[p] || {};
        return {
            platform: p,
            on: configured(cfg, p),
            orderEvents: { sent: n('sent'), failed: n('failed'), expired: n('expired') },
            browserEvents: p === 'ga4' ? null : { sent: total(`${p}Sent`), failed: total(`${p}Failed`) },
            failStreak: Number(h.failStreak) || 0,
            lastError: h.lastError || '',
            lastFailAt: h.lastFailAt || null,
            alert: (Number(h.failStreak) || 0) >= ALERT_AFTER,
        };
    });

    const mine = (o: any) => !P || sourceOf(o).group === P;
    const chartOrders = (orders as any[]).filter(mine);
    const periodOrders = chartOrders.filter((o) => new Date(o.createdAt) >= since);
    const waiting = (waitingAll as any[]).filter(mine);

    // One row per Dhaka day, oldest first, zeros where nothing happened.
    const dayMap = new Map<string, any>(chartDocs.map((d: any) => [d._id, d]));
    const visMap = new Map<string, number>(chartVisitors.map((v: any) => [v._id, v.n]));
    const ordMap = new Map<string, { orders: number; confirmed: number }>();
    for (const o of chartOrders) {
        const k = dhakaDay(new Date(o.createdAt));
        const row = ordMap.get(k) || { orders: 0, confirmed: 0 };
        row.orders += 1;
        if (isSold(o.status)) row.confirmed += 1;
        ordMap.set(k, row);
    }
    const daily = Array.from({ length: chartDays }, (_, i) => {
        const date = addDays(chartFirst, i);
        const d = dayMap.get(date);
        const o = ordMap.get(date);
        return {
            date,
            visitors: visMap.get(date) || 0,
            pageViews: count(d, 'pageViews'),
            productViews: count(d, 'productViews'),
            addToCart: count(d, 'addToCart'),
            checkouts: count(d, 'checkouts'),
            orders: o?.orders || 0,
            confirmed: o?.confirmed || 0,
        };
    });
    return {
        days,
        period,
        platform: P || 'all',
        from: firstDay,
        to: lastDay,
        platforms,
        recentFailed,
        waitingCod: {
            count: waiting.length,
            total: waiting.reduce((t, o) => t + (Number(o.total) || 0), 0),
            oldest: waiting.slice(0, 20).map((o) => ({ _id: o._id, orderId: o.orderId, total: o.total, createdAt: o.createdAt, paymentMethod: o.paymentMethod })),
        },
        ...bySource(periodOrders.map((o) => ({
            _id: sourceOf(o).key,
            orders: 1,
            confirmed: isSold(o.status) ? 1 : 0,
            delivered: o.status === 'delivered' ? 1 : 0,
            deliveredValue: o.status === 'delivered' ? Number(o.total) || 0 : 0,
        }))),
        funnel: {
            visitors,
            pageViews: sum('pageViews'),
            productViews: sum('productViews'),
            addToCart: sum('addToCart'),
            checkouts: sum('checkouts'),
            orders: periodOrders.length,
            confirmed: periodOrders.filter((o) => isSold(o.status)).length,
            contacts: sum('contacts'),
            bots: P ? 0 : total('bots'),
        },
        daily,
        products: products.map((p: any) => ({ id: p._id, name: p.name, views: p.views, carts: p.carts })),
    };
}

type SourceGroup = {
    _id: { s: string; m: string; c: string; fb: boolean; g: boolean; tt: boolean; r: string; a: string };
    orders: number; confirmed: number; delivered: number; deliveredValue: number;
};
const zero = () => ({ orders: 0, confirmed: 0, delivered: 0, deliveredValue: 0 });
const add = (to: ReturnType<typeof zero>, g: SourceGroup) => {
    to.orders += g.orders; to.confirmed += g.confirmed; to.delivered += g.delivered; to.deliveredValue += g.deliveredValue;
};

/** `channels`: one row per channel (most orders first); `byAd`: channel × ad or free × campaign rows. */
function bySource(groups: SourceGroup[]) {
    const channels = new Map<string, ReturnType<typeof zero> & { channel: string; paid: number }>();
    const rows = new Map<string, ReturnType<typeof zero> & { channel: string; paid: boolean; campaign: string; source: string }>();
    for (const g of groups) {
        const k = g._id;
        const { channel, paid } = channelOf({ utmSource: k.s, utmMedium: k.m, fbclid: k.fb, gclid: k.g, ttclid: k.tt, referrer: k.r, inApp: k.a });
        const ch = channels.get(channel) || { channel, paid: 0, ...zero() };
        add(ch, g);
        if (paid) ch.paid += g.orders;
        channels.set(channel, ch);
        // Other websites keep their host, so the row says which one.
        const source = channel === 'Other website' ? (k.s || k.r || '') : '';
        const key = `${channel}|${paid}|${k.c}|${source}`;
        const row = rows.get(key) || { channel, paid, campaign: k.c, source, ...zero() };
        add(row, g);
        rows.set(key, row);
    }
    const order = (c: string) => (CHANNELS as readonly string[]).indexOf(c);
    return {
        channels: [...channels.values()].sort((a, b) => b.orders - a.orders || order(a.channel) - order(b.channel)),
        byAd: [...rows.values()].sort((a, b) => b.orders - a.orders).slice(0, 60),
    };
}
