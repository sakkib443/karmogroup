/**
 * The website's own products (mattress, foam, pillow, comforter) for the Reviews page's
 * product picker and filters — by slug, the same key the cart sends with an order, so a
 * review and an order line point at the same product.
 */
import { getMattressProductSlugs, getMattressProductDetail } from '@/components/karmo/product/productDetailData';
import { getFoamProductSlugs, getContourFoamSlugs, getFoamProductDetail } from '@/components/karmo/product/foamProductDetailData';
import { getPillowProductSlugs, getPillowProductDetail } from '@/components/karmo/product/pillow/pillowDetailData';
import { getComforterProductSlugs, getComforterProductDetail } from '@/components/karmo/product/comforter/comforterDetailData';

export type ReviewProduct = { slug: string; name: string; division: string; divisionLabel: string; image: string };

/** Division keys as order lines and challans use them. */
export const REVIEW_DIVISIONS: { value: string; label: string }[] = [
    { value: 'mattress', label: 'Mattress' },
    { value: 'foam', label: 'Foam' },
    { value: 'fiber_pillow', label: 'Pillow' },
    { value: 'hometex', label: 'HomeTex' },
];
const LABEL: Record<string, string> = Object.fromEntries(REVIEW_DIVISIONS.map((d) => [d.value, d.label]));
export const divisionLabel = (d?: string) => (d && LABEL[d]) || d || '—';

let cache: ReviewProduct[] | null = null;

export function reviewProducts(): ReviewProduct[] {
    if (cache) return cache;
    const out = new Map<string, ReviewProduct>();
    type Detail = { name?: string; cover?: string; image?: string } | null;
    const add = (slug: string, detail: Detail, division: string) => {
        if (!slug || out.has(slug)) return;
        out.set(slug, {
            slug,
            name: detail?.name || slug,
            division,
            divisionLabel: LABEL[division] || division,
            image: detail?.cover || detail?.image || '',
        });
    };
    for (const s of getMattressProductSlugs() as string[]) add(s, getMattressProductDetail(s) as Detail, 'mattress');
    for (const s of [...(getFoamProductSlugs() as string[]), ...(getContourFoamSlugs() as string[])]) add(s, getFoamProductDetail(s) as Detail, 'foam');
    for (const s of getPillowProductSlugs() as string[]) add(s, getPillowProductDetail(s) as Detail, 'fiber_pillow');
    for (const s of getComforterProductSlugs() as string[]) add(s, getComforterProductDetail(s) as Detail, 'hometex');
    cache = [...out.values()];
    return cache;
}

export const findReviewProduct = (slug?: string) => (slug ? reviewProducts().find((p) => p.slug === slug) : undefined);
