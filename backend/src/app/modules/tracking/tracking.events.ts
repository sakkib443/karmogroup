import { Types } from 'mongoose';
import { Order } from '../order/order.model';
import { User } from '../user/user.model';
import { cleanAttribution } from './tracking.attribution';
import { channelOf, freshFbClick, groupOf, type Group } from './tracking.channel';
import { configured, sendGa4, sendMeta, sendTiktok, splitName, trackingConfig, type Config, type SendResult, type ShopEvent } from './tracking.send';
import { TrackingDay, TrackingLog, TrackingProductDay, TrackingVisitor, dhakaDay, noteHealth, type OrderEventKind, type Platform } from './tracking.log';

/**
 * What the server tells Meta, GA4 and TikTok.
 *
 * 1. Order events, from the saved order, so they count even when the customer's browser
 *    blocked the pixels or closed too early. Website orders only (not the desk's, not a
 *    marketplace's), each event sent once:
 *    - Purchase: a real sale. Paid online → when the order is placed. Cash on delivery or
 *      "send money" (not checked yet) → only when staff confirm it, so a fake or cancelled
 *      order is never counted as a sale. Event ID `purchase_<order number>`: a paid order's
 *      browser Purchase uses the same, so Meta and TikTok keep one.
 *    - OrderDelivered (Meta, GA4): the courier delivered it, to see which ads bring real sales.
 *    - Refund (GA4): cancelled, returned or refunded after its Purchase was sent.
 * 2. sendBrowserEvent: the browser's ViewContent / AddToCart / InitiateCheckout / Contact,
 *    passed on with the visitor's IP and browser, which a blocked pixel cannot send.
 *    Meta and TikTok only: GA4 has no way to merge two copies of those.
 */

export const purchaseEventId = (orderNo: string) => `purchase_${orderNo}`;

/** From "confirmed" on, the order is a sale: the flow's later steps count too, in case one is skipped. */
export const SOLD = ['confirmed', 'factory', 'challan_ready', 'courier_entry', 'shipped', 'processing', 'on_the_way', 'out_for_delivery', 'delivery_attempt', 'delivered'];
// Undone after the sale was reported: GA4 gets a refund so its revenue is right.
export const UNDONE = ['returned', 'refunded', 'cancelled'];
/** The numbers of the sample and test orders kept in the database (modules/demo, TEST-…). */
const SAMPLE_NO = /^(TEST-|KRM-[BD]\d)/i;
const MAX_SALE_AGE_MS = 7 * 24 * 3600_000;

/* ─── 1. Order events ─── */

const CLAIM: Record<OrderEventKind, string> = { purchase: 'tracking.claimedAt', delivered: 'tracking.deliveredClaimedAt', refund: 'tracking.refundClaimedAt' };

/** The order as an event for the senders. */
export async function orderEvent(order: any, kind: OrderEventKind, time: number): Promise<ShopEvent> {
    const a = order.shippingAddress || {};
    const user: any = order.user ? await User.findById(order.user).select('email phone firstName lastName').lean() : null;
    const names = splitName(a.fullName);
    const t = order.tracking || {};
    // A sale taken at the desk: by phone or chat, not on the website. The IP and browser on it
    // would be the staff member's, so they are left out.
    const desk = order.source === 'manual';
    return {
        ...(desk ? { actionSource: 'phone_call' as const } : {}),
        name: kind === 'purchase' ? 'Purchase' : kind === 'delivered' ? 'OrderDelivered' : 'Refund',
        eventId: kind === 'purchase' ? purchaseEventId(order.orderId) : `${kind}_${order.orderId}`,
        time,
        pageUrl: desk ? undefined : t.pageUrl,
        value: Number(order.total) || 0,
        shipping: Number(order.shippingCost) || 0,
        orderId: order.orderId,
        items: (order.items || []).map((i: any) => ({
            // The same ID the shop's pages use: the catalogue slug, or the product's _id.
            id: String(i.slug || i.product || i.name),
            name: String(i.name || ''),
            price: Number(i.price) || 0,
            quantity: Number(i.quantity) || 1,
            ...(i.division ? { category: String(i.division) } : {}),
        })),
        person: {
            email: a.email || user?.email,
            phone: a.phone || user?.phone,
            firstName: names.firstName || user?.firstName,
            lastName: names.lastName || user?.lastName,
            city: a.city,
            externalId: order.user ? String(order.user) : undefined,
            visitorId: desk ? undefined : t.vid,
            ip: desk ? undefined : order.client?.ip,
            userAgent: desk ? undefined : order.client?.userAgent,
        },
        attribution: desk ? {} : { fbp: t.fbp, fbc: t.fbc, ttp: t.ttp, ttclid: t.ttclid, gaClientId: t.gaClientId, gaSessionId: t.gaSessionId },
    };
}

/** A desk sale (phone, Messenger, WhatsApp) goes to Meta alone, and only with the owner's switch on. */
export const deskOn = (cfg: Config) => configured(cfg, 'meta') && !!cfg.secrets.meta?.deskOrders;

/** Sends one order event once, and writes down what each platform answered. */
async function sendOrderEvent(orderId: unknown, kind: OrderEventKind): Promise<void> {
    // Only the live server sends: a developer's computer can point at the live database.
    if (!COUNTING) return;
    if (!Types.ObjectId.isValid(String(orderId))) return;
    const cfg = await trackingConfig();
    if (!configured(cfg, 'meta') && !configured(cfg, 'ga4') && !configured(cfg, 'tiktok')) return; // nothing switched on

    const order: any = await Order.findById(orderId).lean();
    if (!order || !order.orderId) return;
    // A marketplace's sale did not come from our ads. A sale taken at the desk goes to Meta
    // only with the switch "desk orders" on (Meta matches it to its ads by the phone).
    const desk = order.source === 'manual';
    if (order.vendor || (desk && !deskOn(cfg))) return;
    // Sample and test orders kept in the database, and demo payments, are not sales.
    if (SAMPLE_NO.test(order.orderId) || order.demoPayment) return;
    // A fake order is never a sale; but one reported before it was found fake gets its refund.
    if (order.risk?.verdict === 'fake' && kind !== 'refund') return;
    // An order older than a week (from before tracking began, or confirmed very late) is
    // not sent as a new sale: it would show as today's, and Meta refuses events that old.
    if (kind === 'purchase' && Date.now() - new Date(order.createdAt || 0).getTime() > MAX_SALE_AGE_MS) return;
    const sent = order.tracking?.sent || {};
    // Delivery and refund news only about a sale that was reported.
    if (kind !== 'purchase' && !order.tracking?.claimedAt) return;
    if (kind === 'refund' && sent.ga4?.status !== 'sent') return;

    // Sent once: whoever claims the event first sends it; any second call stops here.
    const claim = await Order.collection.updateOne(
        { _id: order._id, [CLAIM[kind]]: { $exists: false } },
        { $set: { [CLAIM[kind]]: new Date() } },
    );
    if (!claim.modifiedCount) return;

    // A paid order's Purchase happened when it was placed; a confirmed cash order's, now.
    const placedPaid = kind === 'purchase' && order.paymentStatus === 'paid' && !SOLD.includes(order.status);
    const time = Math.floor((placedPaid ? new Date(order.createdAt || Date.now()) : new Date()).getTime() / 1000);
    const ev = await orderEvent(order, kind, time);

    const to = desk ? platformsFor(kind, cfg).filter((p) => p === 'meta') : platformsFor(kind, cfg);
    await Promise.all(to.map((p) => deliverOrderEvent(order, kind, p, ev, cfg, 'auto')));
}

/* ─── One order event to one platform, written down ─── */

/** Where each order event's answer is kept on the order (order.tracking.sent.<field>). */
export const SENT_FIELD: Record<OrderEventKind, Partial<Record<Platform, string>>> = {
    purchase: { meta: 'meta', ga4: 'ga4', tiktok: 'tiktok' },
    delivered: { meta: 'metaDelivered', ga4: 'ga4Delivered' },
    refund: { ga4: 'ga4Refund' },
};
const EVENT_NAME: Record<OrderEventKind, Partial<Record<Platform, string>>> = {
    purchase: { meta: 'Purchase', ga4: 'purchase', tiktok: 'CompletePayment' },
    delivered: { meta: 'OrderDelivered', ga4: 'order_delivered' },
    refund: { ga4: 'refund' },
};
const SENDER: Record<Platform, (ev: ShopEvent, cfg: Config) => Promise<SendResult>> = { meta: sendMeta, ga4: sendGa4, tiktok: sendTiktok };
/** How old an event each platform still takes: Meta and TikTok 7 days, GA4 72 hours. */
export const MAX_AGE_S: Record<Platform, number> = { meta: 7 * 86400 - 3600, ga4: 72 * 3600 - 3600, tiktok: 7 * 86400 - 3600 };
/** Waits before each new try of a failed event; after the last, it stays failed. */
const BACKOFF_MIN = [5, 15, 60, 240];

export const platformsFor = (kind: OrderEventKind, cfg: Config) =>
    (Object.keys(SENT_FIELD[kind]) as Platform[]).filter((p) => configured(cfg, p));

/**
 * Sends one order event to one platform, keeps the answer on the order and in the log, and
 * books another try when it failed. `logId`: the log line of an earlier try.
 */
export async function deliverOrderEvent(order: any, kind: OrderEventKind, platform: Platform, ev: ShopEvent, cfg: Config, by: string, logId?: unknown): Promise<SendResult> {
    const r = await SENDER[platform](ev, cfg);
    if (r.status === 'skipped') return r;
    const now = new Date();
    const event = EVENT_NAME[kind][platform] || ev.name;
    await Order.collection.updateOne({ _id: order._id }, {
        $set: { [`tracking.sent.${SENT_FIELD[kind][platform]}`]: { event, status: r.status, at: now, error: r.error || '' } },
    });
    const prev: any = logId ? await TrackingLog.findById(logId).lean() : null;
    const attempts = (prev?.attempts || 0) + 1;
    const wait = BACKOFF_MIN[attempts - 1];
    const line = {
        at: now, platform, kind, event, order: order._id, orderNo: order.orderId, eventTime: ev.time,
        status: r.status, error: r.error || '', attempts, by,
        ...(r.status === 'failed' && wait ? { nextTryAt: new Date(now.getTime() + wait * 60_000) } : {}),
    };
    if (prev) await TrackingLog.replaceOne({ _id: prev._id }, line);
    else await TrackingLog.create(line);
    await noteHealth(platform, r).catch(() => undefined);
    if (r.status === 'failed') console.error(`[tracking] ${platform} ${kind} ${order.orderId}: ${r.error}`);
    return r;
}

/**
 * An order was placed (afterPlaced). Only a paid one is a sale yet; cash and "send money"
 * orders wait for staff to confirm them (onOrderStatus).
 */
export async function sendOrderPurchase(orderId: unknown): Promise<void> {
    if (!Types.ObjectId.isValid(String(orderId))) return;
    const order: any = await Order.findById(orderId).select('paymentStatus').lean();
    if (order?.paymentStatus !== 'paid') return;
    await sendOrderEvent(orderId, 'purchase');
}

/** A saved order moved to a new status (the order model's save hook). */
export async function onOrderStatus(orderId: unknown, status: string): Promise<void> {
    if (SOLD.includes(status)) await sendOrderEvent(orderId, 'purchase');
    if (status === 'delivered') await sendOrderEvent(orderId, 'delivered');
    if (UNDONE.includes(status)) await sendOrderEvent(orderId, 'refund');
}

/* ─── 2. The browser's events, passed on ─── */

// PageView only counts visitors for the Tracking report; it is not passed on.
const NAMES = ['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout', 'Contact'] as const;
type BrowserName = typeof NAMES[number];
const EVENT_ID = /^[A-Za-z0-9_.:-]{8,80}$/;
const VISITOR_ID = /^[a-z0-9]{12,40}$/;
/** Beyond the shop's dearest item and a bulk cart: a browser event above these was forged. */
const MAX_PRICE = 500_000;
const MAX_QTY = 50;

/** Shape-checks what the browser sent; anything odd is refused (null). */
export function cleanBrowserEvent(raw: any): (Omit<ShopEvent, 'person' | 'name'> & { name: BrowserName; visitor?: string; group?: Group }) | null {
    if (!raw || typeof raw !== 'object') return null;
    const name = NAMES.includes(raw.name) ? (raw.name as BrowserName) : null;
    const eventId = typeof raw.eventId === 'string' && EVENT_ID.test(raw.eventId) ? raw.eventId : null;
    if (!name || !eventId) return null;
    const attribution = cleanAttribution(raw.attribution);
    // Which platform group the visitor came from, only to count the report's steps per platform.
    const group = groupOf(channelOf({
        utmSource: attribution.utmSource, utmMedium: attribution.utmMedium, fbclid: freshFbClick(attribution.fbc), gclid: !!attribution.gclid,
        ttclid: !!attribution.ttclid, referrer: attribution.referrer, inApp: attribution.inApp,
    }).channel);
    const items = Array.isArray(raw.items) ? raw.items.slice(0, 30).flatMap((i: any) => {
        const id = typeof i?.id === 'string' ? i.id.trim().slice(0, 100) : '';
        if (!id) return [];
        const price = Number(i.price);
        const quantity = Math.floor(Number(i.quantity) || 1);
        return [{
            id,
            name: typeof i.name === 'string' ? i.name.trim().slice(0, 150) : '',
            price: Number.isFinite(price) && price >= 0 && price <= MAX_PRICE ? price : 0,
            quantity: quantity > 0 && quantity <= MAX_QTY ? quantity : 1,
            ...(typeof i.category === 'string' && i.category.trim() ? { category: i.category.trim().slice(0, 60) } : {}),
        }];
    }) : [];
    const value = Number(raw.value);
    const contactMethod = name === 'Contact' && (raw.contactMethod === 'phone' || raw.contactMethod === 'whatsapp') ? raw.contactMethod : undefined;
    return {
        name,
        eventId,
        // The server's clock, not the browser's: a visitor's clock can be wrong.
        time: Math.floor(Date.now() / 1000),
        pageUrl: attribution.pageUrl,
        ...(Number.isFinite(value) && value >= 0 && value <= MAX_PRICE * MAX_QTY ? { value } : {}),
        items,
        ...(contactMethod ? { contactMethod } : {}),
        // The browser's random visitor ID (lib/attribution.ts), only to count visitors.
        ...(typeof raw.vid === 'string' && VISITOR_ID.test(raw.vid) ? { visitor: raw.vid } : {}),
        ...(group ? { group } : {}),
        attribution: { fbp: attribution.fbp, fbc: attribution.fbc, ttp: attribution.ttp, ttclid: attribution.ttclid },
    };
}

export async function sendBrowserEvent(raw: unknown, client: { ip?: string; userAgent?: string; userId?: string }): Promise<boolean> {
    const clean = cleanBrowserEvent(raw);
    if (!clean) return false;
    const { visitor, group, ...base } = clean;
    await countSignal(base.name, base.items, visitor, group).catch((e) => console.error('[tracking] count:', e?.message || e));
    if (base.name === 'PageView') return true;
    // A developer's computer pointed at the live database passes nothing on either.
    if (!COUNTING) return true;
    const cfg = await trackingConfig();
    if (!cfg.secrets.meta && !cfg.secrets.tiktok) return true; // nothing to pass it on to
    const ev: ShopEvent = { ...base, name: base.name, person: { ip: client.ip, userAgent: client.userAgent, externalId: client.userId, visitorId: visitor } };
    const [meta, tiktok] = await Promise.all([sendMeta(ev, cfg), sendTiktok(ev, cfg)]);
    const inc: Record<string, number> = {};
    for (const [name, r] of [['meta', meta], ['tiktok', tiktok]] as const) {
        if (r.status === 'skipped') continue;
        inc[`${name}${r.status === 'sent' ? 'Sent' : 'Failed'}`] = 1;
        await noteHealth(name, r).catch(() => undefined);
        if (r.status === 'failed') console.error(`[tracking] ${name} ${ev.name}: ${r.error}`);
    }
    if (Object.keys(inc).length) await TrackingDay.updateOne({ _id: dhakaDay() }, { $inc: inc }, { upsert: true });
    return true;
}

/** The visitor steps for the Tracking report: counters per day and per product, numbers only. */
const STEP: Record<BrowserName, string> = { PageView: 'pageViews', ViewContent: 'productViews', AddToCart: 'addToCart', InitiateCheckout: 'checkouts', Contact: 'contacts' };
/**
 * Counted on the live server only: a developer's computer can point at the live database,
 * and their own clicking must not show up in the shop's numbers.
 */
export const COUNTING = process.env.NODE_ENV === 'production' || process.env.TRACKING_COUNT_DEV === '1';
async function countSignal(name: BrowserName, items: ShopEvent['items'], visitor?: string, group?: Group): Promise<void> {
    if (!COUNTING) return;
    const day = dhakaDay();
    const jobs: Promise<unknown>[] = [TrackingDay.updateOne(
        { _id: day }, { $inc: { [STEP[name]]: 1, ...(group ? { [`g.${group}.${STEP[name]}`]: 1 } : {}) } }, { upsert: true },
    )];
    if (visitor) {
        // The day's first known platform sticks to the visitor.
        jobs.push(TrackingVisitor.updateOne({ day, v: visitor }, { $setOnInsert: { day, v: visitor, at: new Date(), ...(group ? { g: group } : {}) } }, { upsert: true })
            .then(() => (group ? TrackingVisitor.updateOne({ day, v: visitor, g: { $exists: false } }, { $set: { g: group } }) : undefined)));
    }
    if (name === 'ViewContent' || name === 'AddToCart') {
        for (const i of (items || []).slice(0, name === 'ViewContent' ? 1 : 10)) {
            jobs.push(TrackingProductDay.updateOne(
                { day, product: i.id },
                { $inc: { [name === 'ViewContent' ? 'views' : 'carts']: 1, ...(group ? { [`g.${group}.${name === 'ViewContent' ? 'views' : 'carts'}`]: 1 } : {}) }, $set: { name: i.name || '' }, $setOnInsert: { at: new Date() } },
                { upsert: true },
            ));
        }
    }
    await Promise.all(jobs);
}

/** Counted in place of an event refused as a bot (the route checks the browser). */
export async function countBot(): Promise<void> {
    if (!COUNTING) return;
    await TrackingDay.updateOne({ _id: dhakaDay() }, { $inc: { bots: 1 } }, { upsert: true });
}
