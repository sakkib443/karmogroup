/**
 * Where this visitor came from, for server-side tracking: the ad's click IDs and UTM tags
 * from the address they landed on (kept 28 days in this browser, the newest ad click
 * winning), and the ad networks' own cookies (_fbp, _fbc, _ttp, _ga). Sent with an order
 * and with each shop event, so our server can tell Meta, GA4 and TikTok which ad it was.
 *
 * Nothing personal is read or kept here: only IDs the ad networks set.
 */

const KEY = 'karmo_attr';
const KEEP_MS = 28 * 24 * 3600e3;

interface Stored {
    at: number;          // when the click (or first visit) happened, ms
    fbclid?: string;
    gclid?: string;
    ttclid?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmContent?: string;
    utmTerm?: string;
    landingPath?: string;
    /** The other website the visit came from: host only, e.g. "l.instagram.com". */
    referrer?: string;
    /** The app whose built-in browser opened the shop. */
    inApp?: string;
}

const CLICK = /^[A-Za-z0-9_-]{10,500}$/;
// TikTok's click IDs can contain dots; Bangla vowel signs are marks (\p{M}).
const TT_CLICK = /^[A-Za-z0-9_.-]{10,500}$/;
const UTM = /^[\p{L}\p{M}\p{N} _.+\-|:/(),&%]{1,120}$/u;

/** The app whose built-in browser this is, from its user agent; none in a normal browser. */
function inAppBrowser(): string | undefined {
    const ua = navigator.userAgent || '';
    if (/Instagram/i.test(ua)) return 'instagram';
    if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/.test(ua)) return /MESSENGER|Orca-Android/i.test(ua) ? 'messenger' : 'facebook';
    if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'tiktok';
    if (/WhatsApp/i.test(ua)) return 'whatsapp';
    if (/LinkedInApp/i.test(ua)) return 'linkedin';
    if (/Snapchat/i.test(ua)) return 'snapchat';
    if (/\bLine\//.test(ua)) return 'line';
    if (/Telegram/i.test(ua)) return 'telegram';
    return undefined;
}

/** The other website this visit came from: its host only, and none for our own pages. */
function referrerHost(): string | undefined {
    try {
        if (!document.referrer) return undefined;
        const host = new URL(document.referrer).hostname.toLowerCase();
        return host && host !== window.location.hostname ? host.slice(0, 253) : undefined;
    } catch {
        return undefined;
    }
}

function readStored(): Stored | null {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (!s || typeof s.at !== 'number' || Date.now() - s.at > KEEP_MS) return null;
        return s;
    } catch {
        return null;
    }
}

/** Call on every page view: keeps the ad parameters of the address, if it has any. */
export function captureLanding() {
    if (typeof window === 'undefined') return;
    try {
        const q = new URLSearchParams(window.location.search);
        const get = (k: string, re: RegExp) => { const v = (q.get(k) || '').trim(); return v && re.test(v) ? v : undefined; };
        const next: Stored = {
            at: Date.now(),
            fbclid: get('fbclid', CLICK),
            gclid: get('gclid', CLICK),
            ttclid: get('ttclid', TT_CLICK),
            utmSource: get('utm_source', UTM),
            utmMedium: get('utm_medium', UTM),
            utmCampaign: get('utm_campaign', UTM),
            utmContent: get('utm_content', UTM),
            utmTerm: get('utm_term', UTM),
            referrer: referrerHost(),
            inApp: inAppBrowser(),
        };
        const fromAd = next.fbclid || next.gclid || next.ttclid || next.utmSource;
        const old = readStored();
        const oldAd = old && (old.fbclid || old.gclid || old.ttclid || old.utmSource);
        // A new ad visit replaces the old one. A visit from another site or app replaces only
        // a plain record; a plain visit only starts a record if there is none.
        if (!fromAd && old && (oldAd || !(next.referrer || next.inApp))) return;
        // The same visit going on (document.referrer stays put while moving between pages,
        // an in-app browser stays in its app): keep the page it started on.
        if (!fromAd && old && old.referrer === next.referrer && old.inApp === next.inApp) return;
        next.landingPath = `${window.location.pathname}${window.location.search}`.slice(0, 500);
        for (const k of Object.keys(next) as (keyof Stored)[]) if (next[k] === undefined) delete next[k];
        localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
        // private mode: nothing kept, tracking still works without it
    }
}

function cookie(name: string): string | undefined {
    try {
        const m = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`));
        return m ? decodeURIComponent(m[1]) : undefined;
    } catch {
        return undefined;
    }
}

/** "GA1.1.123456789.1700000000" → "123456789.1700000000". */
function gaClientId(): string | undefined {
    const v = cookie('_ga');
    const m = v?.match(/^GA\d\.\d\.(\d+\.\d+)$/);
    return m?.[1];
}

/** The session number from the GA4 stream cookie (_ga_XXXX), old "GS1.1.<id>." or new "GS2.1.s<id>$". */
function gaSessionId(ga4Id?: string): string | undefined {
    if (!ga4Id) return undefined;
    const v = cookie(`_ga_${ga4Id.replace(/^G-/, '')}`);
    if (!v) return undefined;
    const m = v.match(/^GS1\.\d\.(\d+)\./) || v.match(/^GS2\.\d\.s(\d+)/);
    return m?.[1];
}

/** Everything the server needs to tie an order or an event to its ad. */
export function collectAttribution(ga4Id?: string): Record<string, string> {
    if (typeof window === 'undefined') return {};
    const s = readStored();
    const out: Record<string, string | undefined> = {
        fbp: cookie('_fbp'),
        // Meta's pixel writes _fbc from fbclid; when the pixel is blocked we make it the same way.
        fbc: cookie('_fbc') || (s?.fbclid ? `fb.1.${s.at}.${s.fbclid}` : undefined),
        ttp: cookie('_ttp'),
        ttclid: s?.ttclid,
        gclid: s?.gclid,
        gaClientId: gaClientId(),
        gaSessionId: gaSessionId(ga4Id),
        utmSource: s?.utmSource,
        utmMedium: s?.utmMedium,
        utmCampaign: s?.utmCampaign,
        utmContent: s?.utmContent,
        utmTerm: s?.utmTerm,
        landingPath: s?.landingPath,
        referrer: s?.referrer,
        inApp: s?.inApp || inAppBrowser(),
        pageUrl: window.location.href.split('#')[0].slice(0, 1000),
        vid: visitorId(),
    };
    for (const k of Object.keys(out)) if (!out[k]) delete out[k];
    return out as Record<string, string>;
}

/**
 * A random ID this browser keeps, only so the Tracking report can count different visitors
 * (not page views). It says nothing about who the visitor is.
 */
const VID_KEY = 'karmo_vid';
export function visitorId(): string | undefined {
    try {
        let v = localStorage.getItem(VID_KEY) || '';
        if (!/^[a-z0-9]{12,40}$/.test(v)) {
            v = (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 24);
            localStorage.setItem(VID_KEY, v);
        }
        return v;
    } catch {
        return undefined;
    }
}
