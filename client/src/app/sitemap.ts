import type { MetadataRoute } from 'next';
import { API_URL, API_CONFIGURED } from '@/config/api';
import { SITE_URL } from '@/config/site';
import { getContourFoamSlugs, getFoamProductSlugs } from '@/components/karmo/product/foamProductDetailData';
import { getMattressPageSlugs } from '@/components/karmo/product/productDetailData';
import { getPillowProductSlugs } from '@/components/karmo/product/pillow/pillowDetailData';
import { getComforterProductSlugs } from '@/components/karmo/product/comforter/comforterDetailData';
import { blogIndex } from '@/data/blog';
// Content pictures of each page, written by scripts/collect-page-images.mjs.
import pageImages from '@/data/seo/pageImages.json';
const API_BASE = API_URL;

// Revalidate the sitemap hourly so new products/categories show up.
export const revalidate = 3600;

const DIVISIONS = ['/foam', '/mattress', '/hometex', '/chemicals'];
const SECTIONS = [
    '/foam/furniture', '/foam/bed-automotive', '/foam/footwear',
    '/hometex/comforter', '/hometex/pillow', '/hometex/bed-sheet', '/hometex/quilts', '/hometex/mosquito-net', '/hometex/towels',
    '/chemicals/polyurethane', '/chemicals/specialized', '/chemicals/karmo-adhesive', '/chemicals/evergain', '/chemicals/sodium-silicate',
];
const COMPANY = ['/about', '/contact', '/price-list', '/bulk-order', '/portfolio', '/career', '/media/news', '/media/ads', '/media/memory', '/privacy', '/terms', '/refund'];
const cataloguePaths = [
    ...[...getFoamProductSlugs(), ...getContourFoamSlugs()].map((s: string) => `/foam/${s}`),
    ...getMattressPageSlugs().map((s: string) => `/mattress/${s}`),
    ...getPillowProductSlugs().map((s: string) => `/hometex/pillow/${s}`),
    ...getComforterProductSlugs().map((s: string) => `/hometex/comforter/${s}`),
];

/** Next writes picture addresses into the XML as they are, so spaces and & must already be safe. */
const xmlSafe = (src: string) => encodeURI(src).replace(/&/g, '&amp;');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const now = new Date();
    const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
        url: path === '/' ? SITE_URL : `${SITE_URL}${path}`,
        changeFrequency: 'weekly',
        priority,
        images: (pageImages as Record<string, string[]>)[path]?.map((src) => `${SITE_URL}${xmlSafe(src)}`),
    });

    // ── Static routes (always present) ──────────────────────────────
    const staticRoutes: MetadataRoute.Sitemap = [
        page('/', 1),
        ...DIVISIONS.map((path) => page(path, 0.9)),
        ...SECTIONS.map((path) => page(path, 0.8)),
        ...cataloguePaths.map((path) => page(path, 0.8)),
        ...COMPANY.map((path) => page(path, 0.5)),
        ...blogIndex.map((p) => ({ ...page(p.href, 0.6), lastModified: new Date(p.date) })),
    ];

    const dynamicRoutes: MetadataRoute.Sitemap = [];

    // No API means no products and no categories to list. Returning early is
    // not just tidiness: with an empty base the fetches below become relative
    // URLs, and a relative fetch on the server does not fail fast — it hangs,
    // which failed the production build outright (three 60-second attempts,
    // then exit 1). The old localhost fallback masked this by refusing the
    // connection immediately.
    if (!API_CONFIGURED) return staticRoutes;

    // ── Products ─────────────────────────────────────────────────────
    try {
        const res = await fetch(`${API_BASE}/products?limit=200`, { next: { revalidate } });
        if (res.ok) {
            const json = await res.json();
            const products: any[] = Array.isArray(json?.data) ? json.data : [];
            for (const p of products) {
                if (p?.slug) {
                    dynamicRoutes.push({
                        url: `${SITE_URL}/product/${p.slug}`,
                        lastModified: p?.updatedAt ? new Date(p.updatedAt) : now,
                        changeFrequency: 'weekly',
                        priority: 0.8,
                    });
                }
            }
        }
    } catch {
        // Network/API failure — fall through with static routes only.
    }

    // ── Categories ───────────────────────────────────────────────────
    try {
        const res = await fetch(`${API_BASE}/categories`, { next: { revalidate } });
        if (res.ok) {
            const json = await res.json();
            const categories: any[] = Array.isArray(json?.data) ? json.data : [];
            for (const c of categories) {
                if (c?.slug) {
                    dynamicRoutes.push({
                        url: `${SITE_URL}/category/${c.slug}`,
                        lastModified: c?.updatedAt ? new Date(c.updatedAt) : now,
                        changeFrequency: 'weekly',
                        priority: 0.7,
                    });
                }
            }
        }
    } catch {
        // Network/API failure — fall through with static routes only.
    }

    return [...staticRoutes, ...dynamicRoutes];
}
