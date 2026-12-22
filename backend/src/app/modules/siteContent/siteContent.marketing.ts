import AppError from '../../utils/AppError';

/**
 * The tracking IDs and verification codes the super admin sets under Digital marketing.
 * The storefront writes them into inline <script> and <meta> tags, so only an exact ID
 * may be saved. Same shapes as client/src/lib/marketing.ts (MARKETING_PATTERNS).
 */
export const MARKETING_PATTERNS = {
    gtmId: /^GTM-[A-Z0-9]{4,12}$/,
    ga4Id: /^G-[A-Z0-9]{4,15}$/,
    metaPixelId: /^\d{8,20}$/,
    tiktokPixelId: /^[A-Z0-9]{10,32}$/,
    googleVerification: /^[A-Za-z0-9_-]{8,120}$/,
    bingVerification: /^[A-Za-z0-9_-]{8,120}$/,
    metaDomainVerification: /^[A-Za-z0-9_-]{8,120}$/,
} as const;

const LABEL: Record<keyof typeof MARKETING_PATTERNS, string> = {
    gtmId: 'Tag Manager container ID',
    ga4Id: 'GA4 measurement ID',
    metaPixelId: 'Meta Pixel ID',
    tiktokPixelId: 'TikTok Pixel ID',
    googleVerification: 'Google verification code',
    bingVerification: 'Bing verification code',
    metaDomainVerification: 'Meta domain verification code',
};

/**
 * The `$set` for the fields that were sent. Empty switches a tracker off; anything that is
 * not an exact ID is refused, and unknown keys are ignored.
 */
export function marketingUpdate(body: unknown): Record<string, string> {
    const set: Record<string, string> = {};
    if (!body || typeof body !== 'object') return set;
    for (const key of Object.keys(MARKETING_PATTERNS) as (keyof typeof MARKETING_PATTERNS)[]) {
        const raw = (body as Record<string, unknown>)[key];
        if (raw === undefined) continue;
        if (raw === null) { set[`marketing.${key}`] = ''; continue; } // null = off, like empty
        if (typeof raw !== 'string') throw new AppError(400, `${LABEL[key]} must be text`);
        const v = raw.trim();
        if (v && !MARKETING_PATTERNS[key].test(v)) throw new AppError(400, `${LABEL[key]} does not look right`);
        set[`marketing.${key}`] = v;
    }
    return set;
}
