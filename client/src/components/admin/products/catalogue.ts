/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * What the website sells, read straight from the website's own catalogue files — the same
 * files and the same price functions the product pages and /api/catalogue-quote use. Nothing
 * here keeps a second copy of a name, picture or price, so the admin pages always show what
 * a shopper sees. Edits saved in Admin → Products → edit (the `overrides` map, from
 * /api/products/content) are laid over them with the same applyProductOverride() the website uses.
 *
 *   Mattress   data/divisions/mattress.js + product/mattressPricing.js   (order division: mattress)
 *   Foam       data/divisions/foamFurniture.js, foamContour.js, foamFootwear.js, foamComingSoon.js
 *              + product/foamPricing.js, catalogueQuote.js                (foam)
 *   Pillow     product/pillow/pillowDetailData.js                         (fiber_pillow)
 *   HomeTex    product/comforter/comforterDetailData.js                   (hometex)
 *   Chemicals  header/navMenu.js (the range, sold on quote) + data/divisions/chemicals.js (cards)
 */
import { nav } from '@/components/karmo/header/navMenu';
import { getMattressProductDetail, getMattressProductSlugs } from '@/components/karmo/product/productDetailData';
import { getPricingRule, sftRateOf } from '@/components/karmo/product/mattressPricing';
import { getFoamPricingRule } from '@/components/karmo/product/foamPricing';
import { getFoamProductDetail, getFoamProductSlugs } from '@/components/karmo/product/foamProductDetailData';
import {
    FOAM_PIECES, FOAM_PIECE_PRICE, OFFER_PCT, foamWeightKg, hasFoamParts, quoteFoamPiece, quoteFoamUnit, quoteMattressUnit,
} from '@/components/karmo/product/catalogueQuote';
import { getPillowProductDetail, getPillowProductSlugs, pillowWeightKg, quotePillowUnit, PILLOW_FEELS } from '@/components/karmo/product/pillow/pillowDetailData';
import { COMFORTER_WEIGHT_KG, comforterCatalogue, getComforterProductDetail, quoteComforterUnit } from '@/components/karmo/product/comforter/comforterDetailData';
import { contourGroups } from '@/data/divisions/foamContour';
import { footwearContent } from '@/data/divisions/foamFootwear';
import { comingSoonFoams } from '@/data/divisions/foamComingSoon';
import chemicals from '@/data/divisions/chemicals';
import { applyProductOverride, overrideFor } from '@/components/karmo/product/productOverrides';

/** Saved product edits: "<category>/<slug>" → edit (see productOverrides.js). */
export type Overrides = Record<string, any>;

/** The editor for one product (Admin → Products → edit). Category: mattress, foam, pillow, comforter, chemicals; slug "all" = the category's shared bands. */
export const editHref = (category: string, slug: string) => `/dashboard/admin/products/edit/${category}/${slug}`;

export type CatKey = 'mattress' | 'foam' | 'pillow' | 'hometex' | 'chemicals';

/** How a product can be bought on the website today. */
export type Availability = 'on_sale' | 'price_on_call' | 'on_quote' | 'coming_soon' | 'placeholder';

export const AVAILABILITY: Record<Availability, { label: string; tone: 'green' | 'amber' | 'blue' | 'gray' | 'red'; hint: string }> = {
    on_sale: { label: 'On sale', tone: 'green', hint: 'Can be ordered on the website' },
    price_on_call: { label: 'Price on call', tone: 'amber', hint: 'No price yet; Order Now sends a request to the desk' },
    on_quote: { label: 'On quote', tone: 'blue', hint: 'Shown on the website, no online price; buyers ask for a quote' },
    coming_soon: { label: 'Coming soon', tone: 'gray', hint: 'Page says Coming Soon' },
    placeholder: { label: 'Placeholder', tone: 'red', hint: 'Sample card with a made-up price; waiting for the real catalogue' },
};

export type CatalogueRow = {
    key: string;
    cat: CatKey;
    /** Part of the category (Furniture, Contour, Head pillow…). */
    group: string;
    slug: string;
    name: string;
    image?: string;
    /** The page on the website. */
    href?: string;
    sku?: string;
    /** Price the website shows now (the opening size for sized products); 0 = none. */
    price: number;
    /** The crossed-out price; equal to price when there is none. */
    mrp: number;
    /** What the price is for, e.g. "Queen 69×81×4″" or "fixed". */
    priceFor: string;
    availability: Availability;
    /** The division an order line carries; '' when it cannot be ordered. */
    division: string;
    facts: string[];
    /** The editor that changes this row on the website (Admin → Products → edit). */
    edit?: { category: string; slug: string };
};

export const CATEGORIES: { key: CatKey; name: string; href: string; site: string; divisions: string[]; about: string }[] = [
    { key: 'mattress', name: 'Mattress', href: '/dashboard/admin/products/mattress', site: '/mattress', divisions: ['mattress'], about: 'Priced by size: length × width (× height) from the sales calculator.' },
    { key: 'foam', name: 'Foam', href: '/dashboard/admin/products/foam', site: '/foam/furniture', divisions: ['foam'], about: 'Furniture grades cut to size by CFT; contour sets, footwear foams and coming-soon pages.' },
    { key: 'pillow', name: 'Pillow', href: '/dashboard/admin/products/pillow', site: '/hometex/pillow', divisions: ['fiber_pillow'], about: 'Fixed prices per size or offer pack.' },
    { key: 'hometex', name: 'HomeTex', href: '/dashboard/admin/products/hometex', site: '/hometex/comforter', divisions: ['hometex'], about: 'Comforters: one size, one price, 18 prints.' },
    { key: 'chemicals', name: 'Chemicals', href: '/dashboard/admin/products/chemicals', site: '/chemicals', divisions: [], about: 'Sold on quote; not ordered through the website cart.' },
];

export const catName = (k: string) => CATEGORIES.find((c) => c.key === k)?.name || k;

const pct = (price: number, mrp: number) => (mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0);
export const discountOf = (r: { price: number; mrp: number }) => pct(r.price, r.mrp);
const inch = (n: number) => `${n}″`;

/* ─── Sizes and heights ──────────────────────────────────── */

export type SizePreset = { id: string; label: string; note: string; w: number; l: number; h: number };

/** The heights a rule allows: fixed, a short list, or every inch from min to max. */
export function heightsOf(rule: any, fallback: number): number[] {
    if (!rule) return [fallback];
    if (rule.heightFixed != null) return [rule.heightFixed];
    if (rule.heightOptions?.length) return rule.heightOptions;
    if (rule.heightMin != null && rule.heightMax != null) {
        const out: number[] = [];
        for (let h = rule.heightMin; h <= rule.heightMax; h += 1) out.push(h);
        return out;
    }
    return [fallback];
}

export type Quote = { ok: boolean; total: number; base: number };

/* ─── Mattress ───────────────────────────────────────────── */

export type MattressProduct = CatalogueRow & {
    detail: any;
    rule: any;
    heights: number[];
    sizes: SizePreset[];
    /** Price at width × length × height, exactly as the buy box and the order check work it out. */
    quote: (d: { width: number; length: number; height: number }) => Quote;
};

export function mattressProducts(overrides?: Overrides): MattressProduct[] {
    return (getMattressProductSlugs() as string[]).map((slug) => {
        const detail: any = applyProductOverride(getMattressProductDetail(slug), overrideFor(overrides, 'mattress', slug));
        const rule = getPricingRule(slug, detail.pricing);
        const sizes: SizePreset[] = (detail.sizes || []).filter((s: SizePreset) => s.id !== 'custom');
        const ref = sizes.find((s) => s.id === 'queen') || sizes[0];
        const quote = (d: { width: number; length: number; height: number }) => quoteMattressUnit(detail, d) as Quote;
        const q = ref ? quote({ width: ref.w, length: ref.l, height: ref.h }) : { ok: false, total: 0, base: 0 };
        return {
            key: `mattress:${slug}`,
            cat: 'mattress',
            group: 'Mattress',
            slug,
            name: detail.name,
            image: detail.cover,
            href: detail.href,
            sku: detail.sku,
            price: q.ok ? q.total : 0,
            mrp: q.ok ? q.base || q.total : 0,
            priceFor: rule && ref ? `${ref.note} ${ref.w}×${ref.l}×${inch(ref.h)}` : 'one price, any size',
            availability: q.ok ? 'on_sale' : 'price_on_call',
            division: 'mattress',
            facts: [detail.firmness, ...(detail.specs || [])].filter(Boolean),
            edit: { category: 'mattress', slug },
            detail,
            rule,
            heights: heightsOf(rule, detail.defaultHeight),
            sizes,
            quote,
        };
    });
}

/* ─── Foam ───────────────────────────────────────────────── */

export type FoamProduct = CatalogueRow & {
    detail: any;
    rule: any;
    heights: number[];
    sizes: SizePreset[];
    quote: (d: { width: number; length: number; height: number }) => Quote;
    /** Sit and back sold one piece at a time. */
    pieces: { id: string; label: string; size: string; price: number }[];
    /** Sit / back has no price yet for this grade (FOAM_PIECE_PRICE): "Price on call" on the page. */
    piecePlaceholder: boolean;
    weightKg: number;
};

function foamProduct(slug: string, group: string, overrides?: Overrides): FoamProduct {
    const detail: any = applyProductOverride(getFoamProductDetail(slug), overrideFor(overrides, 'foam', slug));
    const rule = getFoamPricingRule(slug, detail.pricing);
    const sizes: SizePreset[] = (detail.sizes || []).filter((s: SizePreset) => s.id !== 'custom');
    const ref = sizes.find((s) => s.id === 'queen') || sizes[0];
    const quote = (d: { width: number; length: number; height: number }) => quoteFoamUnit(detail, d) as Quote;
    const q: Quote = detail.askPrice ? { ok: false, total: 0, base: 0 } : quote(ref ? { width: ref.w, length: ref.l, height: ref.h } : { width: 0, length: 0, height: 0 });
    const parts = hasFoamParts(detail);
    const pieces = parts
        ? Object.entries(FOAM_PIECES as Record<string, any>).map(([id, p]) => ({
            id, label: p.label, size: `${p.length}×${p.width}×${inch(p.height)}`, price: (quoteFoamPiece(detail, id) as Quote).total,
        }))
        : [];
    const ownPiecePrice = Object.hasOwn(FOAM_PIECE_PRICE as Record<string, unknown>, slug) || Object.keys(detail.piecePrices || {}).length > 0;
    const tech = detail.catalogue?.technical || [];
    return {
        key: `foam:${slug}`,
        cat: 'foam',
        group,
        slug,
        name: detail.offers?.set?.title || detail.name,
        image: detail.offers?.set?.cover || detail.cover,
        href: `/foam/${slug}`,
        sku: detail.sku,
        price: q.ok ? q.total : 0,
        mrp: q.ok ? q.base || q.total : 0,
        priceFor: rule && ref ? `${ref.note} ${ref.l}×${ref.w}×${inch(ref.h)}` : detail.askPrice ? '—' : 'one price',
        availability: q.ok ? 'on_sale' : 'price_on_call',
        division: 'foam',
        edit: { category: 'foam', slug },
        facts: [
            tech.find((t: any) => t.label === 'Density')?.value,
            detail.catalogue?.color || detail.contour?.colour,
            detail.catalogue?.grade,
        ].filter(Boolean),
        detail,
        rule,
        heights: heightsOf(rule, detail.defaultHeight),
        sizes,
        quote,
        pieces,
        piecePlaceholder: parts && !ownPiecePrice,
        weightKg: ref ? foamWeightKg(detail, { width: ref.w, length: ref.l, height: ref.h }) : foamWeightKg(detail, {}),
    };
}

/** The seven furniture grades (Furniture & Upholstery menu), in the menu's order. */
export const furnitureFoams = (overrides?: Overrides): FoamProduct[] => (getFoamProductSlugs() as string[]).map((s) => foamProduct(s, 'Furniture & Upholstery', overrides));

/** Contour design foams, by design (Bed & Automotive menu). */
export const contourFoamGroups = (overrides?: Overrides) => (contourGroups as any[]).map((g) => ({
    id: g.id as string,
    name: g.name as string,
    items: (g.items as any[]).map((i) => foamProduct(i.id, `Contour – ${g.name} design`, overrides)),
}));

export type FootwearFoam = CatalogueRow;
/** The footwear page's content (foams, grades, sizes) with its saved edit ("foam/footwear"). */
export const footwearPage = (overrides?: Overrides): any => applyProductOverride(footwearContent, overrideFor(overrides, 'foam', 'footwear'));
export const footwearFoams = (overrides?: Overrides): FootwearFoam[] => (footwearPage(overrides).range as any[]).map((f) => ({
    key: `foam:${f.id}`,
    cat: 'foam',
    group: 'Footwear',
    slug: f.id,
    name: f.name,
    image: f.image,
    href: `/foam/footwear#${f.id}`,
    price: 0,
    mrp: 0,
    priceFor: '—',
    availability: 'on_quote',
    division: '',
    facts: [],
    edit: { category: 'foam', slug: 'footwear' },
}));
export type FootwearGrade = { code: string; grade: string; density: number; hardness: number; range: string; colour: string; chart: string };
export const footwearGrades = (overrides?: Overrides) => footwearPage(overrides).densityRows as FootwearGrade[];
export const footwearSizes = (overrides?: Overrides) => footwearPage(overrides).densitySizes as { widths: [string, string][]; thickness: number[] };

export const comingSoon = (overrides?: Overrides): CatalogueRow[] => (comingSoonFoams as any[]).map((code) => applyProductOverride(code, overrideFor(overrides, 'foam', code.slug))).map((f: any) => ({
    key: `foam:${f.slug}`,
    cat: 'foam',
    group: 'Coming soon',
    slug: f.slug,
    name: (f.name as string[]).join(' '),
    image: f.image,
    href: `/foam/${f.slug}`,
    price: 0,
    mrp: 0,
    priceFor: '—',
    availability: 'coming_soon',
    division: '',
    facts: [f.description],
    edit: { category: 'foam', slug: f.slug },
}));

/* ─── Pillow ─────────────────────────────────────────────── */

const FAMILY_LABEL: Record<string, string> = {
    'plush-head': 'Plush head pillow', 'relaxtime-head': 'RelaxTime head pillow', 'plush-combo': 'Plush combo',
    'relax-combo': 'RelaxTime combo', side: 'Side pillow', cushion: 'Cushion', 'cushion-offer': 'Cushion set',
    'plush-combo-2060': 'Plush 2-pillow offer', 'relax-combo-999': 'RelaxTime 2-pillow offer',
};
export const familyName = (f: string) => FAMILY_LABEL[f] || f;
const FEEL = Object.fromEntries((PILLOW_FEELS as any[]).map((f) => [f.id, f.label]));

export type PillowProduct = CatalogueRow & { detail: any; family: string; size: string; pieces: number; feel: string; line: string; weightKg: number };

export function pillowProducts(overrides?: Overrides): PillowProduct[] {
    return (getPillowProductSlugs() as string[]).map((slug) => {
        const p: any = applyProductOverride(getPillowProductDetail(slug), overrideFor(overrides, 'pillow', slug));
        const q: any = quotePillowUnit(p);
        return {
            key: `pillow:${slug}`,
            cat: 'pillow',
            group: familyName(p.family),
            slug,
            name: p.name,
            image: p.image,
            href: `/hometex/pillow/${slug}`,
            price: q.ok ? q.total : 0,
            mrp: q.ok ? q.base : 0,
            priceFor: 'fixed',
            availability: q.ok ? 'on_sale' : 'price_on_call',
            division: 'fiber_pillow',
            edit: { category: 'pillow', slug },
            facts: [p.size, FEEL[p.feel], p.line === 'Plush' ? 'Microfibre' : 'Hollow fibre'].filter(Boolean),
            detail: p,
            family: p.family,
            size: p.size,
            pieces: p.pieces || 1,
            feel: FEEL[p.feel] || p.feel || '',
            line: p.line,
            weightKg: pillowWeightKg(p),
        };
    });
}

/* ─── HomeTex (comforters) ───────────────────────────────── */

export type ComforterProduct = CatalogueRow & { detail: any; print: string; look: string; gallery: string[]; weightKg: number };

export function comforterProducts(overrides?: Overrides): ComforterProduct[] {
    return (comforterCatalogue as any[]).map((code) => {
        const detail: any = applyProductOverride(getComforterProductDetail(code.slug), overrideFor(overrides, 'comforter', code.slug));
        const c = detail;
        const q: any = quoteComforterUnit(detail);
        return {
            key: `hometex:${c.slug}`,
            cat: 'hometex',
            group: 'Comforter',
            slug: c.slug,
            name: c.name,
            image: c.image,
            href: `/hometex/comforter/${c.slug}`,
            price: q.ok ? q.total : 0,
            mrp: q.ok ? q.base : 0,
            priceFor: c.size,
            availability: q.ok ? 'on_sale' : 'price_on_call',
            division: 'hometex',
            facts: [c.size, 'Microfiber', 'All season'],
            edit: { category: 'comforter', slug: c.slug },
            detail,
            print: c.print,
            look: c.look,
            gallery: detail?.gallery || [c.image],
            weightKg: COMFORTER_WEIGHT_KG,
        };
    });
}

/** HomeTex menu rows that do not have products of their own yet (they open the comforter page). */
export const hometexMenuWithoutProducts = (): string[] => {
    const menu: any = (nav as any[]).find((m) => m.match === '/hometex');
    const col = menu?.columns?.find((c: any) => c.label === 'HomeTex');
    return (col?.items || []).map((i: any) => i.name).filter((n: string) => n !== 'Comforter');
};

/* ─── Chemicals ──────────────────────────────────────────── */

export type ChemicalSection = { label: string; href: string; slug: string; items: CatalogueRow[] };

/** The range as the Chemicals menu lists it: five sections (each one page, edited in Admin → Products), every product on quote. */
export function chemicalSections(): ChemicalSection[] {
    const menu: any = (nav as any[]).find((m) => m.href === '/chemicals');
    return (menu?.columns || []).map((c: any) => ({
        label: c.label,
        href: c.href,
        slug: String(c.href || '').split('/').pop() || '',
        items: (c.items || []).map((i: any) => ({
            key: `chemicals:${c.href}:${i.name}`,
            cat: 'chemicals' as CatKey,
            group: c.label,
            slug: String(i.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            name: i.name,
            image: i.icon,
            href: i.href,
            price: 0,
            mrp: 0,
            priceFor: '—',
            availability: 'on_quote' as Availability,
            division: '',
            facts: [],
            edit: { category: 'chemicals', slug: String(c.href || '').split('/').pop() || '' },
        })),
    }));
}

/** The cards lower on /chemicals: sample names and prices from the page scaffold, with their saved edit ("chemicals/offers"). */
export function chemicalPlaceholderCards(overrides?: Overrides): CatalogueRow[] {
    const offers: any = applyProductOverride({ slug: 'offers', ...(chemicals as any).products }, overrideFor(overrides, 'chemicals', 'offers'));
    return (offers?.items || []).map((i: any) => {
        const price = Number(String(i.now || '').replace(/[^\d]/g, '')) || 0;
        const mrp = Number(String(i.was || '').replace(/[^\d]/g, '')) || price;
        return {
            key: `chemicals:card:${i.id}`,
            cat: 'chemicals' as CatKey,
            group: 'Cards on /chemicals',
            slug: i.id,
            name: i.name,
            image: i.image,
            href: '/chemicals#chemicals-offers',
            price,
            mrp,
            priceFor: i.category,
            availability: 'placeholder' as Availability,
            division: '',
            facts: [i.category],
            edit: { category: 'chemicals', slug: 'offers' },
        };
    });
}

/* ─── Everything ─────────────────────────────────────────── */

export function allProducts(overrides?: Overrides): CatalogueRow[] {
    return [
        ...mattressProducts(overrides),
        ...furnitureFoams(overrides),
        ...contourFoamGroups(overrides).flatMap((g) => g.items),
        ...footwearFoams(overrides),
        ...comingSoon(overrides),
        ...pillowProducts(overrides),
        ...comforterProducts(overrides),
        ...chemicalSections().flatMap((s) => s.items),
        ...chemicalPlaceholderCards(overrides),
    ];
}

export { OFFER_PCT };

/** Strip the heavy fields for the overview table. */
export const plain = (r: CatalogueRow): CatalogueRow => ({
    key: r.key, cat: r.cat, group: r.group, slug: r.slug, name: r.name, image: r.image, href: r.href, sku: r.sku,
    price: r.price, mrp: r.mrp, priceFor: r.priceFor, availability: r.availability, division: r.division, facts: r.facts, edit: r.edit,
});

/** "৳875 / CFT", "৳1,500 · ৳1,350 / SFT" — the rate a sizing rule charges. */
export function rateText(rule: any, heights: number[]): string {
    if (!rule) return 'Fixed price';
    const tk = (n: number) => `৳${Number(n).toLocaleString('en-IN')}`;
    if (rule.mode === 'cft') return `${tk(rule.cftRate)} / CFT`;
    if (rule.mode === 'sft') {
        const rates = [...new Set(heights.flatMap((h) => [sftRateOf(rule, 36, 75, h), sftRateOf(rule, 72, 80, h)]))];
        return `${rates.map(tk).join(' · ')} / SFT`;
    }
    return rule.mode || '';
}

/** "Fixed 12″", "8″ or 10″", "4–12″". */
export function heightText(rule: any, fallback: number): string {
    if (!rule) return `${fallback}″`;
    if (rule.heightFixed != null) return `Fixed ${rule.heightFixed}″`;
    if (rule.heightOptions?.length) return rule.heightOptions.map((h: number) => `${h}″`).join(' or ');
    if (rule.heightMin != null) return `${rule.heightMin}–${rule.heightMax}″`;
    return '';
}
