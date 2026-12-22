import config from '../../config';

/**
 * Where a visitor came from, as the browser sends it with an order or an event: the ad
 * networks' own cookies (Meta _fbp/_fbc, TikTok _ttp, Google Analytics _ga), the click
 * IDs from the ad's link (fbclid, gclid, ttclid) and the UTM tags.
 *
 * All of it comes from the visitor's browser, so it is untrusted: every field must match
 * its expected shape or it is dropped. Nothing here is personal: these are random IDs the
 * ad networks set, not names or numbers.
 */

export interface Attribution {
    fbp?: string;
    fbc?: string;
    ttp?: string;
    ttclid?: string;
    gclid?: string;
    gaClientId?: string;
    gaSessionId?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmContent?: string;
    utmTerm?: string;
    /** The page the visit started on (path and query, no host). */
    landingPath?: string;
    /** The page the event happened on, for event_source_url. */
    pageUrl?: string;
    /** The other website the visit came from: its host only ("l.instagram.com"), never the path. */
    referrer?: string;
    /** The app whose built-in browser opened the shop (instagram, facebook, messenger, tiktok…). */
    inApp?: string;
    /** The browser's random visitor ID (no name, no phone): the same one its pixels are given. */
    vid?: string;
}

// Meta: "fb.1.<ms>.<random>" and "fb.1.<ms>.<fbclid>" (subdomain index 0–2).
// Meta's Parameter Builder may add a short appendix (".AQ…") to either.
const FBP = /^fb\.[0-2]\.\d{10,14}\.\d{5,25}(\.[A-Za-z0-9_-]{1,20})?$/;
const FBC = /^fb\.[0-2]\.\d{10,14}\.[A-Za-z0-9_-]{10,500}(\.[A-Za-z0-9_-]{1,20})?$/;
const CLICK_ID = /^[A-Za-z0-9_-]{10,500}$/;
// TikTok's click IDs can contain dots (E.C.P.…).
const TT_CLICK = /^[A-Za-z0-9_.-]{10,500}$/;
const TTP = /^[A-Za-z0-9_.-]{10,100}$/;
// GA4 client_id is "<random>.<seconds>"; session_id is a number.
const GA_CLIENT = /^\d{1,12}\.\d{9,12}$/;
const GA_SESSION = /^\d{8,12}$/;
// \p{M}: Bangla vowel signs are marks, so তোষক needs it.
const UTM = /^[\p{L}\p{M}\p{N} _.+\-|:/(),&%]{1,120}$/u;
const PATH = /^\/[^\s<>"'`]{0,500}$/;

const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
export const IN_APPS = ['instagram', 'facebook', 'messenger', 'tiktok', 'whatsapp', 'linkedin', 'snapchat', 'line', 'telegram', 'youtube'] as const;

const pick = (v: unknown, re: RegExp, max = 500) => {
    if (typeof v !== 'string') return undefined;
    const s = v.trim().slice(0, max);
    return s && re.test(s) ? s : undefined;
};

/** Our own shop's pages only: an event cannot claim to come from someone else's site. */
function ownPageUrl(v: unknown, allowedHosts: string[]): string | undefined {
    if (typeof v !== 'string' || v.length > 1000) return undefined;
    try {
        const u = new URL(v);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
        const host = u.hostname.toLowerCase();
        if (!allowedHosts.some((h) => host === h || host.endsWith(`.${h}`))) return undefined;
        // No fragment; the query stays, since it carries the ad's parameters.
        return `${u.origin}${u.pathname}${u.search}`.slice(0, 1000);
    } catch {
        return undefined;
    }
}

/** A host name that is not the shop's own (a visit from our own pages is no source). */
function otherHost(v: unknown, own: string[]): string | undefined {
    if (typeof v !== 'string') return undefined;
    const host = v.trim().toLowerCase().slice(0, 253);
    if (!HOST.test(host) || own.some((h) => host === h || host.endsWith(`.${h}`))) return undefined;
    return host;
}

/** The shop's own hosts: FRONTEND_URL (and SITE_HOSTS, comma separated), plus the Karmo domains. */
export function shopHosts(): string[] {
    const hosts = new Set(['karmo.info', 'karmogroup.com']);
    if (process.env.NODE_ENV !== 'production') hosts.add('localhost');
    for (const raw of [config.frontend_url, process.env.SITE_HOSTS]) {
        for (const part of String(raw || '').split(',')) {
            const p = part.trim();
            if (!p) continue;
            try { hosts.add(new URL(p.includes('://') ? p : `https://${p}`).hostname.toLowerCase()); } catch { /* skip */ }
        }
    }
    return [...hosts];
}

export function cleanAttribution(raw: unknown): Attribution {
    if (!raw || typeof raw !== 'object') return {};
    const r = raw as Record<string, unknown>;
    const out: Attribution = {
        fbp: pick(r.fbp, FBP),
        fbc: pick(r.fbc, FBC),
        ttp: pick(r.ttp, TTP),
        ttclid: pick(r.ttclid, TT_CLICK),
        gclid: pick(r.gclid, CLICK_ID),
        gaClientId: pick(r.gaClientId, GA_CLIENT),
        gaSessionId: pick(r.gaSessionId, GA_SESSION),
        utmSource: pick(r.utmSource, UTM, 120),
        utmMedium: pick(r.utmMedium, UTM, 120),
        utmCampaign: pick(r.utmCampaign, UTM, 120),
        utmContent: pick(r.utmContent, UTM, 120),
        utmTerm: pick(r.utmTerm, UTM, 120),
        landingPath: pick(r.landingPath, PATH, 500),
        pageUrl: ownPageUrl(r.pageUrl, shopHosts()),
        referrer: otherHost(r.referrer, shopHosts()),
        inApp: typeof r.inApp === 'string' && (IN_APPS as readonly string[]).includes(r.inApp) ? r.inApp : undefined,
        vid: typeof r.vid === 'string' && /^[a-z0-9]{12,40}$/.test(r.vid) ? r.vid : undefined,
    };
    for (const k of Object.keys(out) as (keyof Attribution)[]) if (out[k] === undefined) delete out[k];
    return out;
}
