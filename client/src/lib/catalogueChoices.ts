/**
 * Karmo's own website products (mattress, foam, pillows, comforters), as the cart sends
 * them to the order server: by slug, not by a products-collection id. Used by the coupon
 * form so a coupon can be limited to some of them, or to whole divisions.
 */
import { getMattressProductSlugs, getMattressProductDetail } from '@/components/karmo/product/productDetailData';
import { getFoamProductSlugs, getContourFoamSlugs, getFoamProductDetail } from '@/components/karmo/product/foamProductDetailData';
import { getPillowProductSlugs, getPillowProductDetail } from '@/components/karmo/product/pillow/pillowDetailData';
import { getComforterProductSlugs, getComforterProductDetail } from '@/components/karmo/product/comforter/comforterDetailData';

export type CatalogueChoice = { _id: string; name: string; division: string };

/** The divisions a coupon can be limited to (same keys as the order lines and the challans). */
export const COUPON_DIVISIONS: { _id: string; name: string }[] = [
    { _id: 'mattress', name: 'Mattress' },
    { _id: 'foam', name: 'Foam' },
    { _id: 'fiber_pillow', name: 'Fiber Pillow' },
    { _id: 'hometex', name: 'HomeTex (bedsheets, comforters…)' },
    { _id: 'chemicals', name: 'Chemicals' },
];

const LABEL: Record<string, string> = { mattress: 'Mattress', foam: 'Foam', fiber_pillow: 'Pillow', pillow: 'Pillow', hometex: 'HomeTex' };

let cache: CatalogueChoice[] | null = null;

/** Every website product, "Mattress · Karmo King" style, each slug once. */
export function catalogueChoices(): CatalogueChoice[] {
    if (cache) return cache;
    const out = new Map<string, CatalogueChoice>();
    const add = (slug: string, detail: { division?: string; name?: string } | null, fallbackDivision: string) => {
        if (!slug || out.has(slug)) return;
        const division = String(detail?.division || fallbackDivision);
        out.set(slug, { _id: slug, division, name: `${LABEL[division] || division} · ${detail?.name || slug}` });
    };
    for (const s of getMattressProductSlugs()) add(s, getMattressProductDetail(s), 'mattress');
    for (const s of [...getFoamProductSlugs(), ...getContourFoamSlugs()]) add(s, getFoamProductDetail(s), 'foam');
    for (const s of getPillowProductSlugs()) add(s, getPillowProductDetail(s), 'fiber_pillow');
    for (const s of getComforterProductSlugs()) add(s, getComforterProductDetail(s), 'hometex');
    cache = [...out.values()];
    return cache;
}
