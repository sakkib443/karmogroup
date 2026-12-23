/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Digital marketing: the tracking IDs a super admin sets under Digital marketing,
 * and the shop events sent to whichever of GTM, GA4, Meta Pixel and TikTok is on.
 *
 * The IDs are placed inside <script> tags on every storefront page. The server only
 * accepts them in these shapes (siteContent.marketing.ts on the API); they are
 * checked again here and anything else is dropped rather than rendered.
 */

import { API_URL } from '@/config/api';
import { collectAttribution, visitorId } from '@/lib/attribution';

export const MARKETING_PATTERNS = {
    gtmId: /^GTM-[A-Z0-9]{4,12}$/,
    ga4Id: /^G-[A-Z0-9]{4,15}$/,
    metaPixelId: /^\d{8,20}$/,
    tiktokPixelId: /^[A-Z0-9]{10,32}$/,
    googleVerification: /^[A-Za-z0-9_-]{8,120}$/,
    bingVerification: /^[A-Za-z0-9_-]{8,120}$/,
    metaDomainVerification: /^[A-Za-z0-9_-]{8,120}$/,
} as const;

export type MarketingKey = keyof typeof MARKETING_PATTERNS;
export type MarketingIds = Partial<Record<MarketingKey, string>> & {
    /** Our server sends the GA4 purchase itself (server-side GA4 is on): the browser then does not. */
    ga4Server?: boolean;
};

/** Only the IDs that match their pattern; everything else is left out. */
export function cleanMarketingIds(raw: unknown): MarketingIds {
    const out: MarketingIds = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const key of Object.keys(MARKETING_PATTERNS) as MarketingKey[]) {
        const v = (raw as Record<string, unknown>)[key];
        if (typeof v === 'string' && MARKETING_PATTERNS[key].test(v.trim())) out[key] = v.trim();
    }
    return out;
}

/* ─── Events ──────────────────────────────────────────────────────────── */

const CURRENCY = 'BDT';

export interface TrackItem {
    id: string;
    name: string;
    price: number;
    quantity?: number;
    category?: string;
}

/**
 * `order_placed`: a cash on delivery or "send money" order. Not a sale yet: our server
 * sends Purchase when staff confirm it, so a fake or cancelled order never counts.
 */
type EventName = 'view_item' | 'add_to_cart' | 'begin_checkout' | 'order_placed' | 'purchase';

/** GA4 names are the source; Meta and TikTok use their own standard names. */
const META_EVENT: Record<EventName, string> = {
    view_item: 'ViewContent',
    add_to_cart: 'AddToCart',
    begin_checkout: 'InitiateCheckout',
    order_placed: 'OrderPlaced',   // our own event (trackCustom)
    purchase: 'Purchase',
};
const TIKTOK_EVENT: Record<EventName, string> = {
    view_item: 'ViewContent',
    add_to_cart: 'AddToCart',
    begin_checkout: 'InitiateCheckout',
    order_placed: 'PlaceAnOrder',
    purchase: 'CompletePayment',
};

const w = (): any => (typeof window === 'undefined' ? null : window);

/**
 * One ID per event, given to the Pixel (eventID), TikTok (event_id) and our server alike,
 * so Meta and TikTok keep one copy when both the browser and the server report it.
 * A purchase's ID is fixed by its order number, because the server sends it on its own.
 */
export const newEventId = (prefix: string) =>
    `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
export const purchaseEventId = (orderNo: string) => `purchase_${orderNo}`;

/**
 * Our server's copy of a browser event. It counts the visitor steps for the admin's Tracking
 * report (anonymous: a random visitor ID, no name or phone), and, when a Meta or TikTok
 * pixel is set up, the server passes it on to them (server-side tracking), so it still
 * counts when an ad blocker stops the pixel. Orders are sent by the server itself from the
 * saved order, so never from here. Test browsers (navigator.webdriver) are left out.
 */
function toServer(name: string, eventId: string, items: TrackItem[], value?: number, contactMethod?: string) {
    const win = w();
    if (!win || !API_URL || win.navigator?.webdriver) return;
    try {
        fetch(`${API_URL}/shop-signal`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name, eventId, value, contactMethod, vid: visitorId(),
                items: items.map((i) => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity ?? 1, category: i.category })),
                attribution: collectAttribution(win.__karmoTrack?.ga4Id),
            }),
            keepalive: true,
            credentials: 'omit',
        }).catch(() => { /* tracking never breaks shopping */ });
    } catch {
        // never break the page
    }
}

/**
 * One shop event to every tracker that is on. Each call is guarded: a tracker that
 * is not configured (or blocked by an ad blocker) is skipped, and nothing here can
 * throw into the page that called it.
 */
function send(event: EventName, items: TrackItem[], value: number, extra: Record<string, unknown> = {}, eventId = newEventId(event)) {
    const win = w();
    if (!win) return;
    const round = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
    const gaItems = items.map((i) => ({
        item_id: i.id,
        item_name: i.name,
        price: round(i.price),
        quantity: i.quantity ?? 1,
        ...(i.category ? { item_category: i.category } : {}),
    }));
    const total = round(value);

    try {
        // GTM: GA4-style ecommerce on the data layer. Clear the previous object first,
        // as Google recommends, so fields from the last event cannot leak into this one.
        if (Array.isArray(win.dataLayer)) {
            win.dataLayer.push({ ecommerce: null });
            // server_sent: our server already sends this purchase to GA4, so a GA4 tag in GTM
            // should skip it (Google Ads and other tags still use it).
            win.dataLayer.push({ event, event_id: eventId, ...(event === 'purchase' && win.__karmoTrack?.ga4Server ? { server_sent: true } : {}), ecommerce: { currency: CURRENCY, value: total, items: gaItems, ...extra } });
        }
        // GA4 loaded directly (not through GTM). A paid purchase only when our server is not
        // sending it already: GA4 can count two copies of one purchase as two.
        if (typeof win.gtag === 'function' && !(event === 'purchase' && win.__karmoTrack?.ga4Server)) {
            win.gtag('event', event, { currency: CURRENCY, value: total, items: gaItems, ...extra });
        }
        // Meta Pixel.
        if (typeof win.fbq === 'function') {
            win.fbq(event === 'order_placed' ? 'trackCustom' : 'track', META_EVENT[event], {
                content_ids: items.map((i) => i.id),
                content_type: 'product',
                contents: items.map((i) => ({ id: i.id, quantity: i.quantity ?? 1 })),
                num_items: items.reduce((s, i) => s + (i.quantity ?? 1), 0),
                value: total,
                currency: CURRENCY,
                ...(extra.transaction_id ? { order_id: extra.transaction_id } : {}),
            }, { eventID: eventId });
        }
        // TikTok Pixel.
        if (win.ttq && typeof win.ttq.track === 'function') {
            win.ttq.track(TIKTOK_EVENT[event], {
                contents: items.map((i) => ({ content_id: i.id, content_name: i.name, quantity: i.quantity ?? 1, price: round(i.price) })),
                content_type: 'product',
                value: total,
                currency: CURRENCY,
                ...(extra.transaction_id ? { order_id: extra.transaction_id } : {}),
            }, { event_id: eventId });
        }
    } catch {
        // Tracking must never break shopping.
    }
    // The server reports orders itself, from the saved order.
    if (event !== 'purchase' && event !== 'order_placed') toServer(META_EVENT[event], eventId, items, total);
}

export const trackViewItem = (item: TrackItem) => send('view_item', [item], item.price);

export const trackAddToCart = (item: TrackItem) => send('add_to_cart', [item], item.price * (item.quantity ?? 1));

export const trackBeginCheckout = (items: TrackItem[], value: number) => send('begin_checkout', items, value);

/**
 * An order was placed: Purchase when it is paid online, OrderPlaced for cash on delivery
 * and "send money" (the server sends their Purchase once staff confirm). Sent once per order even if the page re-renders or the
 * customer reloads it: the order number is remembered for the session.
 */
export function trackPurchase(order: { id: string; value: number; shipping?: number }, items: TrackItem[], kind: 'purchase' | 'order_placed' = 'purchase') {
    const win = w();
    if (!win || !order.id) return;
    const key = `sk_tracked_${kind}_${order.id}`;
    try {
        if (win.sessionStorage.getItem(key)) return;
        win.sessionStorage.setItem(key, '1');
    } catch {
        // No session storage (private mode): send anyway rather than never.
    }
    send(kind, items, order.value, { transaction_id: order.id, ...(order.shipping ? { shipping: order.shipping } : {}) },
        kind === 'purchase' ? purchaseEventId(order.id) : `placed_${order.id}`);
}

/**
 * A phone or WhatsApp button was pressed: many Karmo customers order by phone, so this is
 * the closest thing to a sale the site can see for them. At most once every few seconds,
 * so a double tap is one contact.
 */
const lastContact: Record<string, number> = {};
export function trackContact(method: 'phone' | 'whatsapp') {
    const win = w();
    if (!win) return;
    const now = Date.now();
    if (now - (lastContact[method] || 0) < 3000) return;
    lastContact[method] = now;
    const eventId = newEventId('contact');
    try {
        if (Array.isArray(win.dataLayer)) win.dataLayer.push({ event: 'contact', event_id: eventId, contact_method: method });
        if (typeof win.gtag === 'function') win.gtag('event', 'contact', { method });
        if (typeof win.fbq === 'function') win.fbq('track', 'Contact', { content_category: method }, { eventID: eventId });
        if (win.ttq && typeof win.ttq.track === 'function') win.ttq.track('Contact', { description: method }, { event_id: eventId });
    } catch {
        // never break the call
    }
    toServer('Contact', eventId, [], undefined, method);
}

/**
 * A client-side page change. GA4 already follows browser history on its own, so
 * only GTM, Meta and TikTok are told here.
 */
/** Counts a page view on our server (every page, the first one too), for the visitor steps. */
export function countPageView() {
    toServer('PageView', newEventId('pv'), []);
}

export function trackPageView(path: string) {
    const win = w();
    if (!win) return;
    try {
        if (Array.isArray(win.dataLayer)) win.dataLayer.push({ event: 'page_view', page_path: path });
        if (typeof win.fbq === 'function') win.fbq('track', 'PageView');
        if (win.ttq && typeof win.ttq.page === 'function') win.ttq.page();
    } catch {
        // never break navigation
    }
}
