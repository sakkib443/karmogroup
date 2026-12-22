/**
 * Server-side: the tracking IDs and verification codes from Digital marketing, for the
 * storefront layouts. Cached for a minute, so a change in the admin panel shows on the
 * site within about a minute, with no redeploy. If the API cannot be reached, the page
 * simply loads with no trackers.
 */
import type { Metadata } from 'next';
import { API_URL } from '@/config/api';
import { cleanMarketingIds, type MarketingIds } from '@/lib/marketing';

export async function getMarketingIds(): Promise<MarketingIds> {
    if (!API_URL) return {};
    try {
        const res = await fetch(`${API_URL}/site-content`, {
            next: { revalidate: 60, tags: ['marketing'] },
            signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) return {};
        const json = await res.json();
        const ids = cleanMarketingIds(json?.data?.marketing);
        return ids.ga4Id && (await ga4FromServer()) ? { ...ids, ga4Server: true } : ids;
    } catch {
        return {};
    }
}

/** Whether our server sends GA4's purchases itself (a yes or no, nothing secret). */
async function ga4FromServer(): Promise<boolean> {
    try {
        const res = await fetch(`${API_URL}/shop-signal/setup`, { next: { revalidate: 60, tags: ['marketing'] }, signal: AbortSignal.timeout(3000) });
        if (!res.ok) return false;
        return (await res.json())?.ga4Server === true;
    } catch {
        return false;
    }
}

/** The search-engine and Meta domain verification tags, as Next.js metadata. */
export async function marketingMetadata(): Promise<Metadata> {
    const { googleVerification, bingVerification, metaDomainVerification } = await getMarketingIds();
    const other: Record<string, string> = {};
    if (bingVerification) other['msvalidate.01'] = bingVerification;
    if (metaDomainVerification) other['facebook-domain-verification'] = metaDomainVerification;
    if (!googleVerification && !Object.keys(other).length) return {};
    return { verification: { ...(googleVerification ? { google: googleVerification } : {}), ...(Object.keys(other).length ? { other } : {}) } };
}
