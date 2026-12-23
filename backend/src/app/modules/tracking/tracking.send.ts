import crypto from 'crypto';
import { SiteContent } from '../siteContent/siteContent.model';
import TrackingService from './tracking.service';
import config from '../../config';

/** The shop's address, for an event whose page is not known (an order confirmed by staff). */
const shopUrl = () => `${String(config.frontend_url || 'https://karmo.info').replace(/\/+$/, '')}/`;

/**
 * The three senders: Meta Conversions API, GA4 Measurement Protocol and TikTok Events API.
 * Each takes one ready event, sends it with the saved key, and says what happened. They
 * never throw: a failing ad platform is reported, not raised.
 *
 * A platform is used only when its ID is set under Digital marketing AND its server-side
 * switch is on with a key (TrackingService.secrets()).
 */

// Meta Graph API version. Versions stay usable for about two years; raise it now and then.
export const META_GRAPH = 'v23.0';
const TIMEOUT_MS = 8000;

export type SendResult = { status: 'sent' | 'failed' | 'skipped'; error?: string };

/* ─── Settings, cached briefly so a busy minute does not read them per event ─── */

export interface Config {
    metaPixelId?: string;
    ga4Id?: string;
    tiktokPixelId?: string;
    secrets: Awaited<ReturnType<typeof TrackingService.secrets>>;
}
let cached: { at: number; config: Config } | null = null;

/** A platform is on only with both its ID (Digital marketing) and its server key switched on. */
const ID_OF = { meta: 'metaPixelId', ga4: 'ga4Id', tiktok: 'tiktokPixelId' } as const;
export const configured = (cfg: Config, p: 'meta' | 'ga4' | 'tiktok') => Boolean(cfg.secrets[p] && cfg[ID_OF[p]]);

export async function trackingConfig(): Promise<Config> {
    if (cached && Date.now() - cached.at < 30_000) return cached.config;
    const [site, secrets] = await Promise.all([
        SiteContent.findOne({ _key: 'main' }).select('marketing').lean(),
        TrackingService.secrets(),
    ]);
    const m: any = (site as any)?.marketing || {};
    const config: Config = { metaPixelId: m.metaPixelId || undefined, ga4Id: m.ga4Id || undefined, tiktokPixelId: m.tiktokPixelId || undefined, secrets };
    cached = { at: Date.now(), config };
    return config;
}
/** After the settings are saved, so a change is used at once. */
export const forgetTrackingConfig = () => { cached = null; };

/* ─── Customer details, normalised and hashed as each platform asks ─── */

const sha256 = (s: string) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

/** A Bangladeshi mobile as country code + number, digits only: 01712345678 → 8801712345678. */
export function phoneDigits(raw?: string): string | undefined {
    let d = String(raw || '').replace(/\D/g, '');
    if (!d) return undefined;
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('0') && d.length === 11) d = `88${d}`;
    else if (d.length === 10 && d.startsWith('1')) d = `880${d}`;
    return /^8801\d{9}$/.test(d) ? d : undefined;
}

export interface Person {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    city?: string;
    /** Our own customer id (the user's _id). */
    externalId?: string;
    /** The browser's random visitor ID, the same one given to the Pixel and TikTok as external_id. */
    visitorId?: string;
    ip?: string;
    userAgent?: string;
}

/** Splits "Rahim Uddin" into first and last name. */
export function splitName(full?: string): { firstName?: string; lastName?: string } {
    const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return {};
    return { firstName: parts[0], lastName: parts.length > 1 ? parts[parts.length - 1] : undefined };
}

const cleanEmail = (e?: string) => {
    const s = String(e || '').trim().toLowerCase();
    // Guest checkout makes placeholder addresses; those are not the customer's.
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && !/@(guest|placeholder|example)\./.test(s) ? s : undefined;
};
const cleanText = (s?: string) => {
    const v = String(s || '').trim().toLowerCase().replace(/[\s\p{P}]/gu, '');
    return v || undefined;
};
const cleanIp = (ip?: string) => {
    const v = String(ip || '').replace(/^::ffff:/, '').trim();
    if (!v || v === '::1' || v.startsWith('127.') || v.startsWith('10.') || v.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[01])\./.test(v)) return undefined;
    return v;
};

/* ─── One event, in our own shape; each sender turns it into its platform's ─── */

export interface ShopEvent {
    /**
     * Meta's standard names, plus two of our own about an order after the sale:
     * OrderDelivered (Meta and GA4) and Refund (GA4 only; Meta and TikTok have none).
     */
    name: 'Purchase' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Contact' | 'OrderDelivered' | 'Refund';
    /** The same ID the browser used, so each platform keeps only one of the two. */
    eventId: string;
    /** Seconds since 1970, when it happened. */
    time: number;
    pageUrl?: string;
    value?: number;
    shipping?: number;
    orderId?: string;
    items?: { id: string; name: string; price: number; quantity: number; category?: string }[];
    contactMethod?: string;
    /** Where it happened: the website (default), or a sale taken by phone or chat at the desk. */
    actionSource?: 'website' | 'phone_call';
    person: Person;
    attribution: { fbp?: string; fbc?: string; ttp?: string; ttclid?: string; gaClientId?: string; gaSessionId?: string };
}

const TIKTOK_NAME: Partial<Record<ShopEvent['name'], string>> = {
    Purchase: 'CompletePayment', ViewContent: 'ViewContent', AddToCart: 'AddToCart', InitiateCheckout: 'InitiateCheckout', Contact: 'Contact',
};
/** GA4 gets only what it can count once: the sale (by transaction_id), delivery and refund. */
const GA4_NAME: Partial<Record<ShopEvent['name'], string>> = { Purchase: 'purchase', OrderDelivered: 'order_delivered', Refund: 'refund' };

export async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<{ ok: boolean; status: number; text: string }> {
    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const text = await res.text().catch(() => '');
        return { ok: res.ok, status: res.status, text: text.slice(0, 600) };
    } catch (e: any) {
        return { ok: false, status: 0, text: e?.name === 'TimeoutError' ? 'timed out' : String(e?.message || e).slice(0, 300) };
    }
}

/** An error message for the log, with anything that looks like a key cut out. */
export const safeError = (text: string) => text.replace(/[A-Za-z0-9_-]{40,}/g, '[…]').slice(0, 300);

/* ─── Meta Conversions API ─── */

export async function sendMeta(ev: ShopEvent, cfg: Config): Promise<SendResult> {
    const s = cfg.secrets.meta;
    if (!s || !cfg.metaPixelId) return { status: 'skipped', error: 'not set up' };
    if (ev.name === 'Refund') return { status: 'skipped', error: 'Meta has no refund event' };
    const p = ev.person;
    const email = cleanEmail(p.email);
    const phone = phoneDigits(p.phone);
    const fn = cleanText(p.firstName);
    const ln = cleanText(p.lastName);
    const ct = cleanText(p.city);
    const ip = cleanIp(p.ip);
    const user_data: Record<string, unknown> = {
        ...(email ? { em: [sha256(email)] } : {}),
        ...(phone ? { ph: [sha256(phone)] } : {}),
        ...(fn ? { fn: [sha256(fn)] } : {}),
        ...(ln ? { ln: [sha256(ln)] } : {}),
        ...(ct ? { ct: [sha256(ct)] } : {}),
        country: [sha256('bd')],
        ...(p.externalId || p.visitorId ? { external_id: [p.visitorId, p.externalId].filter(Boolean).map((x) => sha256(String(x))) } : {}),
        // Never hashed, as Meta asks.
        ...(ip ? { client_ip_address: ip } : {}),
        ...(p.userAgent ? { client_user_agent: p.userAgent.slice(0, 400) } : {}),
        ...(ev.attribution.fbp ? { fbp: ev.attribution.fbp } : {}),
        ...(ev.attribution.fbc ? { fbc: ev.attribution.fbc } : {}),
    };
    const items = ev.items || [];
    const custom_data: Record<string, unknown> = {
        currency: 'BDT',
        ...(ev.value !== undefined ? { value: Math.round(ev.value * 100) / 100 } : {}),
        ...(items.length ? {
            content_type: 'product',
            content_ids: items.map((i) => i.id),
            contents: items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: i.price })),
            num_items: items.reduce((n, i) => n + i.quantity, 0),
        } : {}),
        ...(ev.orderId ? { order_id: ev.orderId } : {}),
        ...(ev.contactMethod ? { content_category: ev.contactMethod } : {}),
    };
    const body = {
        data: [{
            event_name: ev.name,
            event_time: ev.time,
            event_id: ev.eventId,
            action_source: ev.actionSource || 'website',
            // Meta asks for the page of every website event: the shop's own address when unknown.
            ...(ev.actionSource === 'phone_call' ? {} : { event_source_url: ev.pageUrl || shopUrl() }),
            user_data,
            custom_data,
        }],
        ...(s.testEventCode ? { test_event_code: s.testEventCode } : {}),
        // In the body, not the address, so it never shows in a log of URLs.
        access_token: s.token,
    };
    const r = await post(`https://graph.facebook.com/${META_GRAPH}/${cfg.metaPixelId}/events`, body);
    if (r.ok) return { status: 'sent' };
    let msg = r.text;
    try { msg = JSON.parse(r.text)?.error?.message || r.text; } catch { /* keep text */ }
    return { status: 'failed', error: safeError(`${r.status || 'network'}: ${msg}`) };
}

/* ─── GA4 Measurement Protocol (order events only: GA4 does not merge two copies of others) ─── */

export async function sendGa4(ev: ShopEvent, cfg: Config): Promise<SendResult> {
    const s = cfg.secrets.ga4;
    if (!s || !cfg.ga4Id) return { status: 'skipped', error: 'not set up' };
    const gaName = GA4_NAME[ev.name];
    if (!gaName || !ev.orderId) return { status: 'skipped', error: 'only order events go to GA4 from the server' };
    // GA4 joins the purchase to the visit by the browser's client_id. Without one (no GA
    // cookie: blocked or never loaded), a steady id made from the order still records the sale,
    // the same for its later delivery and refund.
    const h = sha256(ev.orderId);
    const clientId = ev.attribution.gaClientId || `${parseInt(h.slice(0, 8), 16)}.${parseInt(h.slice(8, 16), 16)}`;
    const items = ev.items || [];
    const body = {
        client_id: clientId,
        ...(ev.person.externalId ? { user_id: String(ev.person.externalId) } : {}),
        timestamp_micros: ev.time * 1_000_000,
        events: [{
            name: gaName,
            params: {
                transaction_id: ev.orderId,
                currency: 'BDT',
                value: Math.round((ev.value || 0) * 100) / 100,
                ...(ev.shipping ? { shipping: ev.shipping } : {}),
                items: items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.quantity, ...(i.category ? { item_category: i.category } : {}) })),
                // Only the browser's real session; GA4 asks never to make one up.
                ...(ev.attribution.gaSessionId ? { session_id: ev.attribution.gaSessionId } : {}),
                engagement_time_msec: 1,
            },
        }],
    };
    const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(cfg.ga4Id)}&api_secret=${encodeURIComponent(s.apiSecret)}`;
    const r = await post(url, body);
    // GA4 answers 2xx even for a bad payload; only a network or server error shows here.
    if (r.ok) return { status: 'sent' };
    return { status: 'failed', error: safeError(`${r.status || 'network'}: ${r.text}`) };
}

/* ─── TikTok Events API ─── */

export async function sendTiktok(ev: ShopEvent, cfg: Config): Promise<SendResult> {
    const s = cfg.secrets.tiktok;
    if (!s || !cfg.tiktokPixelId) return { status: 'skipped', error: 'not set up' };
    const ttName = TIKTOK_NAME[ev.name];
    if (!ttName) return { status: 'skipped', error: `no TikTok event for ${ev.name}` };
    const p = ev.person;
    const email = cleanEmail(p.email);
    const phone = phoneDigits(p.phone);
    const ip = cleanIp(p.ip);
    const items = ev.items || [];
    const body = {
        event_source: 'web',
        event_source_id: cfg.tiktokPixelId,
        ...(s.testEventCode ? { test_event_code: s.testEventCode } : {}),
        data: [{
            event: ttName,
            event_time: ev.time,
            event_id: ev.eventId,
            user: {
                ...(email ? { email: sha256(email) } : {}),
                // TikTok wants the number with its + before hashing.
                ...(phone ? { phone: sha256(`+${phone}`) } : {}),
                // The visitor ID first: the TikTok pixel is given the same one.
                ...(p.visitorId || p.externalId ? { external_id: sha256(String(p.visitorId || p.externalId)) } : {}),
                ...(ip ? { ip } : {}),
                ...(p.userAgent ? { user_agent: p.userAgent.slice(0, 400) } : {}),
                ...(ev.attribution.ttp ? { ttp: ev.attribution.ttp } : {}),
                ...(ev.attribution.ttclid ? { ttclid: ev.attribution.ttclid } : {}),
            },
            ...(ev.pageUrl ? { page: { url: ev.pageUrl } } : {}),
            properties: {
                currency: 'BDT',
                ...(ev.value !== undefined ? { value: Math.round(ev.value * 100) / 100 } : {}),
                ...(items.length ? {
                    content_type: 'product',
                    contents: items.map((i) => ({ content_id: i.id, content_name: i.name, quantity: i.quantity, price: i.price })),
                } : {}),
                ...(ev.orderId ? { order_id: ev.orderId } : {}),
                ...(ev.contactMethod ? { description: ev.contactMethod } : {}),
            },
        }],
    };
    const r = await post('https://business-api.tiktok.com/open_api/v1.3/event/track/', body, { 'Access-Token': s.token });
    // TikTok answers 200 with its own code; 0 means accepted.
    if (r.ok) {
        try {
            const j = JSON.parse(r.text);
            if (j?.code === 0) return { status: 'sent' };
            return { status: 'failed', error: safeError(`${j?.code}: ${j?.message || ''}`) };
        } catch {
            return { status: 'failed', error: 'unreadable answer' };
        }
    }
    return { status: 'failed', error: safeError(`${r.status || 'network'}: ${r.text}`) };
}
