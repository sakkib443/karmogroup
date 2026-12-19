import { nav } from '@/components/karmo/header/navMenu';
import { getContourFoamSlugs, getFoamProductDetail, getFoamProductSlugs } from '@/components/karmo/product/foamProductDetailData';

/**
 * Everything that can be ordered, for the product filter in Analytics. Nothing is listed by
 * hand: the divisions and their parts are the columns of the website's menu (navMenu.js), and
 * a division found on an order but not in the menu is added too.
 */
type Part = { key: string; name: string; slugs: string[]; words: string[] };
type Type = { key: string; name: string; parts: Part[] };
type Column = { label: string; href?: string; items?: { name: string }[] };
type Menu = { name: string; href?: string | null; match?: string; columns?: Column[] };

/** What an order line calls it → what the filter shows. */
const NAMES: Record<string, string> = { general: 'Other', chemicals: 'Chemicals' };
const COLORS: Record<string, string> = { mattress: '#d44348', foam: '#f59e0b', fiber_pillow: '#8b5cf6', hometex: '#10b981', chemicals: '#0ea5e9' };
/** Menu pages whose products carry another division on the order. */
const DIVISION_OF_PAGE: Record<string, string> = { pillow: 'fiber_pillow', comforter: 'hometex' };
/** Words that say nothing about which part a product belongs to. */
const PLAIN = /\b(karmo|foam|design|contour|catalogue|chemicals?|and)\b/g;

const last = (href?: string | null) => String(href || '').split('#')[0].split('/').filter(Boolean).pop() || '';
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const words = (c: Column) => [...new Set([...c.label.split(/[&/]/), ...(c.items || []).map((i) => i.name)]
    .map((x) => clean(clean(x).replace(PLAIN, ' '))).filter((x) => x.length > 1))];

const foamSlugs = (part: string) => ([...getFoamProductSlugs(), ...getContourFoamSlugs()] as string[])
    .filter((slug) => getFoamProductDetail(slug)?.category === part);

export const PRODUCT_TYPES: Type[] = (nav as Menu[]).flatMap((m): Type[] => {
    const key = last(m.match || m.href);
    const columns = m.columns || [];
    if (!['foam', 'mattress', 'hometex', 'chemicals'].includes(key)) return [];
    // HomeTex's two columns are separate divisions on an order: Pillow and HomeTex.
    if (key === 'hometex') return columns.map((c) => ({ key: DIVISION_OF_PAGE[last(c.href)] || last(c.href), name: c.label, parts: [] }));
    const parts = columns.length < 2 ? [] : columns.map((c) => ({
        key: last(c.href), name: c.label, slugs: key === 'foam' ? foamSlugs(last(c.href)) : [], words: words(c),
    }));
    return [{ key, name: NAMES[key] || m.name, parts }];
});

const typeOf = (key: string) => PRODUCT_TYPES.find((t) => t.key === key);

export const typeName = (key: string) => typeOf(key)?.name || NAMES[key] || key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const typeColor = (key: string) => COLORS[key] || '#9ca3af';
export const partName = (type: string, part: string) => typeOf(type)?.parts.find((p) => p.key === part)?.name || `Other ${typeName(type).toLowerCase()}`;

/** The filter's rows: each division, its parts under it, then anything else that was ordered. */
export function productOptions(ordered: string[] = []) {
    const extra = ordered.filter((k) => !typeOf(k)).map((key) => ({ value: key, label: typeName(key) }));
    return [
        ...PRODUCT_TYPES.flatMap((t) => [
            { value: t.key, label: t.name },
            ...t.parts.map((p) => ({ value: `${t.key}:${p.key}`, label: `\u00a0\u00a0\u00a0↳ ${p.name}` })),
        ]),
        ...extra,
    ];
}

/** How the server tells which part an order line belongs to. */
export const PART_RULES = JSON.stringify(Object.fromEntries(
    PRODUCT_TYPES.filter((t) => t.parts.length).map((t) => [t.key, t.parts.map(({ key, slugs, words: w }) => ({ key, slugs, words: w }))]),
));
