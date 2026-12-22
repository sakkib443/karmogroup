/**
 * Which channel a website order came from, for the Tracking report: Facebook, Instagram,
 * Messenger, WhatsApp, YouTube, TikTok, Google, other sites, or direct. Read in this order:
 *   1. the UTM tags the ad or link carried (utm_source=ig, facebook, youtube…),
 *   2. an ad network's click ID (fbclid, gclid, ttclid),
 *   3. the app whose built-in browser opened the shop (Instagram, Facebook, TikTok…),
 *   4. the other website the visit came from (its host only),
 *   5. none of these: direct (typed, a bookmark, or a link from WhatsApp or SMS, which
 *      usually send no referrer).
 * `paid` says whether it was an ad: a paid UTM medium, or a Google/TikTok click ID.
 */

export interface ChannelInput {
    utmSource?: string; utmMedium?: string;
    fbclid?: boolean; gclid?: boolean; ttclid?: boolean;
    referrer?: string; inApp?: string;
}
export interface Channel { channel: string; paid: boolean }

/** Every channel the report can show, in the order its filter lists them. */
export const CHANNELS = [
    'Facebook', 'Instagram', 'Messenger', 'WhatsApp', 'YouTube', 'TikTok', 'Google', 'Bing',
    'X (Twitter)', 'LinkedIn', 'Pinterest', 'Telegram', 'Email', 'SMS', 'Other website', 'Direct',
] as const;

/** utm_source spellings → channel. Meta's {{site_source_name}} gives fb, ig, msg and an. */
const SOURCE: [RegExp, string][] = [
    [/^(ig|instagram|insta|(l\.)?instagram\.com)$/, 'Instagram'],
    [/^(msg|messenger|m\.me)$/, 'Messenger'],
    [/^(fb|facebook|([lm]|lm|www)\.facebook\.com|facebook\.com|meta|an|audience_network)$/, 'Facebook'],
    [/^(wa|whatsapp|wa\.me)$/, 'WhatsApp'],
    [/^(yt|youtube|youtube\.com)$/, 'YouTube'],
    [/^(tt|tiktok|tiktok\.com)$/, 'TikTok'],
    [/^(google|google\.com|adwords|gads|google_ads)$/, 'Google'],
    [/^(bing|microsoft)$/, 'Bing'],
    [/^(x|twitter|t\.co)$/, 'X (Twitter)'],
    [/^(linkedin|lnkd)$/, 'LinkedIn'],
    [/^(pinterest)$/, 'Pinterest'],
    [/^(telegram|tg)$/, 'Telegram'],
    [/^(email|e-mail|newsletter|mail|mailchimp)$/, 'Email'],
    [/^(sms|text)$/, 'SMS'],
];
/** Referring hosts → channel. */
const HOST: [RegExp, string][] = [
    [/(^|\.)(mail\.google\.com|outlook\.live\.com|mail\.yahoo\.com)$/, 'Email'],
    [/(^|\.)instagram\.com$/, 'Instagram'],
    [/(^|\.)(messenger\.com|m\.me)$/, 'Messenger'],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me|fb\.watch)$/, 'Facebook'],
    [/(^|\.)(whatsapp\.com|whatsapp\.net|wa\.me)$/, 'WhatsApp'],
    [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
    [/(^|\.)tiktok\.com$/, 'TikTok'],
    [/(^|\.)google(\.[a-z]{2,3}){1,2}$/, 'Google'],
    [/(^|\.)googleadservices\.com$/, 'Google'],
    [/(^|\.)bing\.com$/, 'Bing'],
    [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X (Twitter)'],
    [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
    [/(^|\.)pinterest\.[a-z.]+$/, 'Pinterest'],
    [/(^|\.)(t\.me|telegram\.org)$/, 'Telegram'],
];
const APP: Record<string, string> = {
    instagram: 'Instagram', facebook: 'Facebook', messenger: 'Messenger', tiktok: 'TikTok', whatsapp: 'WhatsApp',
    linkedin: 'LinkedIn', snapchat: 'Other website', line: 'Other website', telegram: 'Telegram', youtube: 'YouTube',
};
const PAID_MEDIUM = /(^|[_\s-])(cpc|ppc|cpm|cpv|paid|ads?|paidsocial|paid_social|sponsored|boost(ed)?)($|[_\s-])/i;

/**
 * A Facebook click still counts as where the visitor came from: the _fbc cookie
 * ("fb.1.<ms>.<fbclid>") lives 13 months, but a click older than 28 days (the same window
 * as the UTM tags and the other click IDs) says nothing about today's visit.
 */
export const CLICK_WINDOW_MS = 28 * 86400_000;
export function freshFbClick(fbc?: string, now = Date.now()): boolean {
    const ms = Number(String(fbc || '').split('.')[2]);
    return Number.isFinite(ms) && ms > 0 && now - ms <= CLICK_WINDOW_MS && ms <= now + 86400_000;
}

export function channelOf(t: ChannelInput): Channel {
    const src = (t.utmSource || '').trim().toLowerCase();
    const paidMedium = PAID_MEDIUM.test(t.utmMedium || '');
    if (src) {
        const hit = SOURCE.find(([re]) => re.test(src));
        // An unknown utm_source still names a website or campaign partner.
        return { channel: hit ? hit[1] : 'Other website', paid: paidMedium || !!t.gclid || !!t.ttclid };
    }
    if (t.gclid) return { channel: 'Google', paid: true };
    if (t.ttclid) return { channel: 'TikTok', paid: true };
    // fbclid comes with ad clicks and with plain shared links alike, so it alone is not "paid".
    const app = t.inApp ? APP[t.inApp] : undefined;
    if (t.fbclid) return { channel: app === 'Instagram' || /instagram/.test(t.referrer || '') ? 'Instagram' : app === 'Messenger' ? 'Messenger' : 'Facebook', paid: false };
    if (app) return { channel: app, paid: false };
    if (t.referrer) {
        const hit = HOST.find(([re]) => re.test(t.referrer as string));
        return { channel: hit ? hit[1] : 'Other website', paid: false };
    }
    return { channel: 'Direct', paid: false };
}

/** The three ad platforms the shop's sales are sent to, and the channels each covers. */
export const GROUPS = ['meta', 'google', 'tiktok'] as const;
export type Group = typeof GROUPS[number];
const GROUP_OF: Record<string, Group> = {
    Facebook: 'meta', Instagram: 'meta', Messenger: 'meta', WhatsApp: 'meta',
    Google: 'google', YouTube: 'google',
    TikTok: 'tiktok',
};
export const groupOf = (channel: string): Group | undefined => GROUP_OF[channel];
