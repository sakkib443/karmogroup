/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * What Admin → Products → edit offers for each kind of product: the sections of its details
 * page and the fields in each, by their place in the product object the page renders
 * (productDetailData.js, foamProductDetailData.js, pillowDetailData.js, comforterDetailData.js).
 *
 * The editor starts from the product as the code builds it plus the page's own built-in
 * content (description panel, story band, price rule…) — the "original". Only what differs
 * from that original is saved (the override), and the website lays it over the code's product
 * with applyProductOverride(). Empty override = the page exactly as it is today.
 */
import { getMattressProductDetail, getMattressProductSlugs } from '@/components/karmo/product/productDetailData';
import { getFoamProductDetail, getFoamProductSlugs, getContourFoamSlugs } from '@/components/karmo/product/foamProductDetailData';
import { getPillowProductDetail, getPillowProductSlugs, PILLOW_FEELS } from '@/components/karmo/product/pillow/pillowDetailData';
import { getComforterProductDetail, getComforterProductSlugs } from '@/components/karmo/product/comforter/comforterDetailData';
import { getComingSoonFoam } from '@/data/divisions/foamComingSoon';
import { getPricingRule } from '@/components/karmo/product/mattressPricing';
import { getFoamPricingRule } from '@/components/karmo/product/foamPricing';
import { FOAM_PIECES, FOAM_PIECE_PRICE, hasFoamParts } from '@/components/karmo/product/catalogueQuote';
import { comforterDescription, foamDescription, mattressDescription, pillowDescription } from '@/components/karmo/product/productDescriptions';
import { photosOf as pillowPhotosOf, storyOf as pillowStoryOf } from '@/components/karmo/product/pillow/PillowProductDetailPage';
import { comforterDesignOf } from '@/components/karmo/product/comforter/ComforterProductDetailPage';
import { isPlainObject } from '@/cms/core';

export type FieldDef = {
    type: 'text' | 'textarea' | 'number' | 'numbers' | 'toggle' | 'select' | 'image' | 'video' | 'group' | 'list' | 'strings' | 'images' | 'videos';
    path: string;
    label: string;
    help?: string;
    placeholder?: string;
    rows?: number;
    unit?: string;
    prefix?: string;
    step?: number;
    options?: { value: string; label: string }[];
    fields?: FieldDef[];
    itemLabel?: (item: any, i: number) => string;
    thumb?: string;
    addLabel?: string;
    newItem?: any;
    readOnly?: boolean;
    /** Shown only for products where this returns true. */
    when?: (product: any) => boolean;
};
export type SectionDef = { key: string; label: string; description?: string; fields: FieldDef[] };
export type EditorCategory = 'mattress' | 'foam' | 'pillow' | 'comforter';
export const EDITOR_CATEGORIES: EditorCategory[] = ['mattress', 'foam', 'pillow', 'comforter'];

/* ─── Paths ──────────────────────────────────────────────── */

export function getAt(obj: any, path: string): any {
    if (!path) return obj;
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/** A copy of `obj` with `value` at `path`; arrays stay arrays ("name.0"). */
export function setAt(obj: any, path: string, value: any): any {
    if (!path) return value;
    const [head, ...rest] = path.split('.');
    const base = obj ?? (/^\d+$/.test(head) ? [] : {});
    const next: any = Array.isArray(base) ? [...base] : { ...base };
    const child = rest.length ? setAt(base?.[head], rest.join('.'), value) : value;
    if (child === undefined && !Array.isArray(next)) delete next[head];
    else next[head] = child;
    return next;
}

/** Fields saved whole: the page uses them as one block, so a partial one would lose the rest. */
const WHOLE = new Set(['descriptionPanel']);

/** What `draft` changed from `original`, as small as it can be: objects key by key, lists whole. */
export function diffProduct(original: any, draft: any): Record<string, any> {
    const walk = (a: any, b: any, top: boolean): any => {
        if (JSON.stringify(a ?? null) === JSON.stringify(b ?? null)) return undefined;
        if (!isPlainObject(a) || !isPlainObject(b)) return b === undefined ? null : b;
        const out: Record<string, any> = {};
        for (const k of Object.keys(b)) {
            if (top && WHOLE.has(k)) {
                if (JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null)) out[k] = b[k];
                continue;
            }
            const d = walk(a[k], b[k], false);
            if (d !== undefined) out[k] = d;
        }
        return Object.keys(out).length ? out : undefined;
    };
    return walk(original, draft, true) || {};
}

/* ─── Shared field sets ─────────────────────────────────── */

const descriptionPanel: SectionDef = {
    key: 'description',
    label: 'Description panel',
    description: 'The “Description” box under the buy box',
    fields: [
        { type: 'text', path: 'descriptionPanel.title', label: 'Title' },
        { type: 'textarea', path: 'descriptionPanel.intro', label: 'Intro text', rows: 4 },
        {
            type: 'list', path: 'descriptionPanel.sections', label: 'Sections', addLabel: 'section', newItem: { heading: '', items: [] },
            fields: [
                { type: 'text', path: 'heading', label: 'Heading' },
                { type: 'list', path: 'items', label: 'Lines', addLabel: 'line', newItem: { label: '', text: '' }, itemLabel: (it) => [it.label, it.text].filter(Boolean).join(' — ') || 'New line',
                    fields: [{ type: 'text', path: 'label', label: 'Label (optional)' }, { type: 'textarea', path: 'text', label: 'Text', rows: 2 }] },
            ],
        },
    ],
};

const sizesField: FieldDef = {
    type: 'list', path: 'sizes', label: 'Size buttons', addLabel: 'size',
    help: 'The size chips in the buy box. “queen” is the size the catalogue price is quoted at; “custom” opens the inch boxes.',
    itemLabel: (s) => `${s.note || s.id} · ${s.label || ''}`,
    newItem: { id: '', label: '', note: '', w: 0, l: 0, h: 0 },
    fields: [
        { type: 'text', path: 'id', label: 'Id (single, double, queen, king, custom…)' },
        { type: 'text', path: 'label', label: 'Button text (e.g. 69×81)' },
        { type: 'text', path: 'note', label: 'Small text (e.g. Queen)' },
        { type: 'number', path: 'w', label: 'Width', unit: 'inch' },
        { type: 'number', path: 'l', label: 'Length', unit: 'inch' },
        { type: 'number', path: 'h', label: 'Height', unit: 'inch' },
    ],
};

const buyboxIcons: FieldDef = {
    type: 'list', path: 'buyboxIcons', label: 'Buy box icons', addLabel: 'icon', thumb: 'src', newItem: { src: '', label: '' },
    fields: [{ type: 'image', path: 'src', label: 'Icon' }, { type: 'text', path: 'label', label: 'Text' }],
};

const clip = (path: string, label: string): FieldDef => ({
    type: 'list', path, label, addLabel: 'clip', newItem: { title: '', body: '', video: '', poster: '' },
    fields: [
        { type: 'text', path: 'title', label: 'Title' },
        { type: 'textarea', path: 'body', label: 'Text' },
        { type: 'video', path: 'video', label: 'Video' },
        { type: 'image', path: 'poster', label: 'Poster (still shown before it plays)' },
    ],
});

const photo = (path: string, label: string, extra: FieldDef[] = []): FieldDef => ({
    type: 'list', path, label, addLabel: 'picture', thumb: 'src', newItem: { src: '', alt: '' }, itemLabel: (p) => p.label || p.alt || p.src,
    fields: [{ type: 'image', path: 'src', label: 'Picture' }, { type: 'text', path: 'alt', label: 'Alt text (for Google and screen readers)' }, ...extra],
});

const seo = (title: string, description: string): SectionDef => ({
    key: 'seo',
    label: 'Google (SEO)',
    description: 'The title and description search engines show. Empty = the current wording.',
    fields: [
        { type: 'text', path: title, label: 'Page title', help: 'About 50–60 characters.' },
        { type: 'textarea', path: description, label: 'Meta description', help: 'About 140–160 characters.' },
    ],
});

/* ─── Mattress ──────────────────────────────────────────── */

const mattressPrice = (rule: any): FieldDef[] => {
    const out: FieldDef[] = [
        { type: 'number', path: 'mrp', label: 'MRP at the Queen size', prefix: '৳', help: 'The crossed-out price. Other sizes scale from it by the formula below.' },
        { type: 'number', path: 'price', label: 'Offer price at the Queen size', prefix: '৳', help: 'What the buy box and the card charge at Queen. The discount follows from MRP − offer.' },
    ];
    if (!rule) return out;
    if (rule.mode === 'cft') out.push({ type: 'number', path: 'pricing.cftRate', label: 'CFT rate', prefix: '৳', unit: '/ CFT', help: 'With an MRP set, this only shapes how prices change between sizes.' });
    if (rule.sftTiers) {
        out.push({ type: 'number', path: 'pricing.sftTiers.small', label: 'SFT rate up to 78×48 inch', prefix: '৳', unit: '/ SFT' });
        out.push({ type: 'number', path: 'pricing.sftTiers.large', label: 'SFT rate above 78×48 inch', prefix: '৳', unit: '/ SFT' });
    }
    if (rule.heightRates) {
        for (const h of Object.keys(rule.heightRates)) out.push({ type: 'number', path: `pricing.heightRates.${h}`, label: `SFT rate at ${h} inch height`, prefix: '৳', unit: '/ SFT' });
        out.push({ type: 'numbers', path: 'pricing.heightOptions', label: 'Heights offered (inch)', help: 'Comma separated, e.g. 8, 10.' });
    }
    if (rule.heightFixed != null) out.push({ type: 'number', path: 'pricing.heightFixed', label: 'Fixed height', unit: 'inch' });
    if (rule.heightMin != null) {
        out.push({ type: 'number', path: 'pricing.heightMin', label: 'Smallest height', unit: 'inch' });
        out.push({ type: 'number', path: 'pricing.heightMax', label: 'Largest height', unit: 'inch' });
    }
    return out;
};

function ruleFields(rule: any) {
    if (!rule) return undefined;
    const out: any = {};
    for (const k of ['cftRate', 'heightFixed', 'heightMin', 'heightMax', 'heightOptions']) if (rule[k] != null) out[k] = rule[k];
    if (rule.sftTiers) out.sftTiers = { ...rule.sftTiers };
    if (rule.heightRates) out.heightRates = { ...rule.heightRates };
    return out;
}

const mattressSections = (rule: any): SectionDef[] => [
    {
        key: 'basics', label: 'Name & text', description: 'Title, tagline and the short text at the top',
        fields: [
            { type: 'text', path: 'name', label: 'Product name (page title)', help: 'The big heading on the page and the name on cards, cart and orders.' },
            { type: 'text', path: 'shortName', label: 'Short name' },
            { type: 'text', path: 'line', label: 'Tagline' },
            { type: 'textarea', path: 'description', label: 'Short description', rows: 3 },
            { type: 'text', path: 'firmness', label: 'Firmness', help: 'Also marks the spot on the firmness scale (e.g. Medium Firm).' },
            { type: 'text', path: 'brand', label: 'Brand' },
            { type: 'text', path: 'unitNote', label: 'Note under the price' },
            { type: 'strings', path: 'specs', label: 'Specs (chips)', addLabel: 'spec' },
        ],
    },
    { key: 'price', label: 'Price & sizes', description: 'MRP, offer price, rates, heights and size buttons', fields: [...mattressPrice(rule), sizesField] },
    {
        key: 'gallery', label: 'Pictures', description: 'Main picture, the gallery row and the K-A-R-M-O strip',
        fields: [
            { type: 'image', path: 'cover', label: 'Main picture (opens first; also the card picture)' },
            { type: 'text', path: 'imageAlt', label: 'Main picture alt text' },
            { type: 'images', path: 'realGallery', label: 'Gallery row', addLabel: 'picture' },
            { type: 'images', path: 'letterGallery', label: 'K-A-R-M-O strip', addLabel: 'picture' },
        ],
    },
    {
        key: 'fabrics', label: 'Cover fabrics', description: 'The fabric swatches and the bedroom photo each one shows',
        fields: [
            { type: 'text', path: 'fabricTitle', label: 'Heading over the swatches', placeholder: 'Fabric' },
            { type: 'list', path: 'fabrics', label: 'Fabrics', addLabel: 'fabric', thumb: 'image', newItem: { id: '', label: '', pattern: '', image: '', scene: '' },
                fields: [
                    { type: 'text', path: 'label', label: 'Name' },
                    { type: 'text', path: 'pattern', label: 'Pattern (for alt text)' },
                    { type: 'image', path: 'image', label: 'Swatch' },
                    { type: 'image', path: 'scene', label: 'Bedroom photo shown when clicked' },
                    { type: 'text', path: 'id', label: 'Id (letters and dashes)' },
                ] },
        ],
    },
    {
        key: 'film', label: 'Product film', description: 'The full-width film band',
        fields: [
            { type: 'video', path: 'film.src', label: 'Film' },
            { type: 'image', path: 'film.poster', label: 'Poster (still)' },
            { type: 'text', path: 'film.heading', label: 'Heading over the film' },
        ],
    },
    {
        key: 'inside', label: 'Inside the mattress', description: 'The layers (Description → What’s Inside) and the three clips band',
        fields: [
            { type: 'list', path: 'build.layers', label: 'Layers', addLabel: 'layer', newItem: { title: '', body: '' }, fields: [{ type: 'text', path: 'title', label: 'Layer' }, { type: 'text', path: 'body', label: 'What it does' }] },
            { type: 'video', path: 'insideClips.pan.src', label: 'Clip 1 (cover close-up)' },
            { type: 'text', path: 'insideClips.pan.label', label: 'Clip 1 caption' },
            { type: 'video', path: 'insideClips.press.src', label: 'Clip 2 (hand press)' },
            { type: 'text', path: 'insideClips.press.label', label: 'Clip 2 caption' },
            { type: 'video', path: 'insideClips.feet.src', label: 'Clip 3 (comfort underfoot)' },
            { type: 'text', path: 'insideClips.feet.label', label: 'Clip 3 caption' },
        ],
    },
    {
        key: 'features', label: 'Feature videos', description: 'Test clips and feature bands',
        fields: [clip('features', 'Test clips (build band)'), clip('featureBands', 'Feature bands'), buyboxIcons],
    },
    descriptionPanel,
    seo('seo.title', 'seo.description'),
];

/* ─── Foam ──────────────────────────────────────────────── */

const hasOffers = (p: any) => Boolean(p?.offers);
const foamSections = (rule: any, product: any): SectionDef[] => [
    {
        key: 'basics', label: 'Name & text', description: 'Titles, tagline, badge and rating',
        fields: [
            { type: 'text', path: 'offers.set.title', label: 'Page title (Set Foam)', when: hasOffers, help: 'The heading of /foam/<grade>.' },
            { type: 'text', path: 'offers.combo.title', label: 'Page title (Combo offer, ?offer=combo)', when: hasOffers },
            { type: 'text', path: 'name', label: 'Product name', help: 'Name in the description, cart and orders.' },
            { type: 'text', path: 'line', label: 'Tagline' },
            { type: 'textarea', path: 'description', label: 'Short description' },
            { type: 'text', path: 'brand', label: 'Brand' },
            { type: 'text', path: 'badge', label: 'Badge (e.g. Best Seller)' },
            { type: 'number', path: 'rating', label: 'Rating', step: 0.1, unit: 'of 5' },
            { type: 'number', path: 'reviews', label: 'Reviews count' },
            { type: 'text', path: 'pack', label: 'Pack (e.g. 1 set)' },
            { type: 'text', path: 'density', label: 'Density' },
            { type: 'toggle', path: 'askPrice', label: 'Price on request (hide the price, buyers ask)' },
        ],
    },
    {
        key: 'price', label: 'Price & sizes', description: 'MRP, offer price, CFT rate, heights, sizes, single pieces',
        fields: [
            { type: 'number', path: 'mrp', label: rule ? 'MRP at the sofa-set size' : 'MRP', prefix: '৳' },
            { type: 'number', path: 'price', label: rule ? 'Offer price at the sofa-set size' : 'Offer price', prefix: '৳' },
            ...(rule ? [
                { type: 'number', path: 'pricing.cftRate', label: 'CFT rate', prefix: '৳', unit: '/ CFT', help: 'With an MRP set, this only shapes how prices change between sizes.' },
                { type: 'number', path: 'pricing.heightMin', label: 'Smallest height', unit: 'inch' },
                { type: 'number', path: 'pricing.heightMax', label: 'Largest height', unit: 'inch' },
                sizesField,
            ] as FieldDef[] : []),
            ...(hasFoamParts(product) ? [
                { type: 'number', path: 'piecePrices.sit_pc', label: `Single sit piece (${FOAM_PIECES.sit_pc.length}×${FOAM_PIECES.sit_pc.width}×${FOAM_PIECES.sit_pc.height}″)`, prefix: '৳' },
                { type: 'number', path: 'piecePrices.back_pc', label: `Single back piece (${FOAM_PIECES.back_pc.length}×${FOAM_PIECES.back_pc.width}×${FOAM_PIECES.back_pc.height}″)`, prefix: '৳' },
            ] as FieldDef[] : []),
        ],
    },
    {
        key: 'gallery', label: 'Pictures', description: 'Main pictures, gallery and the K-A-R-M-O strip',
        fields: [
            { type: 'image', path: 'offers.set.cover', label: 'Main picture (Set Foam)', when: hasOffers },
            { type: 'text', path: 'offers.set.alt', label: 'Its alt text', when: hasOffers },
            { type: 'image', path: 'offers.combo.cover', label: 'Main picture (Combo offer)', when: hasOffers },
            { type: 'text', path: 'offers.combo.alt', label: 'Its alt text', when: hasOffers },
            { type: 'image', path: 'cover', label: 'Main picture', when: (p) => !hasOffers(p) },
            { type: 'text', path: 'imageAlt', label: 'Main picture alt text', when: (p) => !hasOffers(p) },
            { type: 'images', path: 'realGallery', label: 'Gallery row', addLabel: 'picture', when: (p) => !hasOffers(p) },
            { type: 'images', path: 'letterGallery', label: 'K-A-R-M-O strip', addLabel: 'picture' },
            { type: 'image', path: 'textureSrc', label: 'Foam texture (buy box background)' },
        ],
    },
    {
        key: 'specs', label: 'Specs & data sheet', description: 'Spec chips and the catalogue sheet',
        fields: [
            { type: 'strings', path: 'specs', label: 'Spec chips', addLabel: 'spec' },
            { type: 'strings', path: 'specLabels', label: 'Spec chip labels (same order)', addLabel: 'label' },
            { type: 'text', path: 'catalogue.grade', label: 'Grade' },
            { type: 'text', path: 'catalogue.color', label: 'Colour' },
            { type: 'text', path: 'catalogue.piece', label: 'Piece size' },
            { type: 'textarea', path: 'catalogue.use', label: 'Uses' },
            { type: 'textarea', path: 'catalogue.note', label: 'Note' },
            { type: 'list', path: 'catalogue.technical', label: 'Technical data', addLabel: 'row', newItem: { label: '', value: '' }, itemLabel: (r) => `${r.label}: ${r.value}`,
                fields: [{ type: 'text', path: 'label', label: 'Property' }, { type: 'text', path: 'value', label: 'Value' }], help: 'The first row (density) also sets the shipping weight.' },
            { type: 'strings', path: 'catalogue.features', label: 'Features', addLabel: 'feature' },
            { type: 'strings', path: 'catalogue.setSizes', label: 'Set sizes', addLabel: 'size' },
            { type: 'strings', path: 'catalogue.bedSizes', label: 'Sheet sizes', addLabel: 'size' },
        ],
    },
    { key: 'features', label: 'Feature videos & icons', fields: [clip('features', 'Feature clips'), buyboxIcons] },
    descriptionPanel,
    seo('seo.title', 'seo.description'),
];

const comingSoonSections: SectionDef[] = [
    {
        key: 'basics', label: 'Coming soon page', description: 'Banner, name and text',
        fields: [
            { type: 'text', path: 'name.0', label: 'Name, first word (e.g. Acoustic)' },
            { type: 'text', path: 'name.1', label: 'Name, second word (e.g. Foam)' },
            { type: 'image', path: 'image', label: 'Banner picture' },
            { type: 'text', path: 'alt', label: 'Banner alt text' },
            { type: 'textarea', path: 'description', label: 'Description (also for Google)' },
        ],
    },
    seo('seo.title', 'seo.description'),
];

/* ─── Pillow & comforter ────────────────────────────────── */

const pillowSections: SectionDef[] = [
    {
        key: 'basics', label: 'Name, price & text',
        fields: [
            { type: 'text', path: 'name', label: 'Product name', help: 'Name on the card, cart and orders.' },
            { type: 'number', path: 'price', label: 'Price', prefix: '৳' },
            { type: 'text', path: 'size', label: 'Size (e.g. 18″ × 24″)' },
            { type: 'text', path: 'line', label: 'Line (Plush / RelaxTime)' },
            { type: 'textarea', path: 'summary', label: 'Summary (description intro)' },
        ],
    },
    {
        key: 'gallery', label: 'Pictures', description: 'Card pictures and the gallery',
        fields: [
            { type: 'image', path: 'image', label: 'Card picture' },
            { type: 'text', path: 'alt', label: 'Its alt text' },
            { type: 'image', path: 'hover', label: 'Pack picture (card hover)' },
            { type: 'text', path: 'hoverAlt', label: 'Its alt text' },
            photo('photos', 'Gallery (buy box)', [{ type: 'text', path: 'label', label: 'Caption' }]),
        ],
    },
    {
        key: 'story', label: 'Story band', description: 'The big banner and the pictures under the description',
        fields: [
            { type: 'text', path: 'story.eyebrow', label: 'Small heading' },
            { type: 'text', path: 'story.line1', label: 'Heading, line 1' },
            { type: 'text', path: 'story.line2', label: 'Heading, line 2' },
            { type: 'text', path: 'story.tagline', label: 'Tagline' },
            { type: 'textarea', path: 'story.body', label: 'Text' },
            { type: 'image', path: 'story.banner.src', label: 'Banner picture' },
            { type: 'text', path: 'story.banner.alt', label: 'Banner alt text' },
            photo('story.three', 'Three pictures', [{ type: 'text', path: 'label', label: 'Caption' }]),
            photo('story.pair', 'Picture pair', [{ type: 'text', path: 'label', label: 'Caption' }]),
            photo('story.sides', 'Side pictures', [{ type: 'text', path: 'label', label: 'Caption' }]),
        ],
    },
    descriptionPanel,
    seo('seo.title', 'seo.description'),
];

const comforterSections: SectionDef[] = [
    {
        key: 'basics', label: 'Name, price & text',
        fields: [
            { type: 'text', path: 'print', label: 'Print name (page title and card)' },
            { type: 'text', path: 'name', label: 'Product name (cart and orders)' },
            { type: 'text', path: 'look', label: 'Look (for alt text)' },
            { type: 'text', path: 'line', label: 'Line' },
            { type: 'number', path: 'mrp', label: 'MRP', prefix: '৳' },
            { type: 'number', path: 'price', label: 'Offer price', prefix: '৳' },
            { type: 'textarea', path: 'summary', label: 'Summary' },
        ],
    },
    {
        key: 'gallery', label: 'Pictures', description: 'Card picture, gallery, banner and picture pair',
        fields: [
            { type: 'image', path: 'image', label: 'Card picture' },
            { type: 'text', path: 'alt', label: 'Its alt text' },
            photo('photos', 'Gallery (buy box)'),
            { type: 'image', path: 'banner.src', label: 'Wide banner' },
            { type: 'text', path: 'banner.alt', label: 'Banner alt text' },
            photo('pair', 'Picture pair'),
        ],
    },
    descriptionPanel,
    seo('seoTitle', 'seoDescription'),
];

/* ─── One product, ready for the editor ─────────────────── */

export type EditorProduct = {
    category: EditorCategory;
    slug: string;
    /** The product as the code builds it — what the override is laid over. */
    base: any;
    /** base + the page's own built-in content: what "original" means in the form. */
    original: any;
    sections: SectionDef[];
    /** The page on the website. */
    path: string;
    title: string;
    kind: 'mattress' | 'foam' | 'contour' | 'soon' | 'pillow' | 'comforter';
};

const FEEL = Object.fromEntries((PILLOW_FEELS as any[]).map((f) => [f.id, f.label]));

export function editorProduct(category: string, slug: string): EditorProduct | null {
    if (category === 'mattress') {
        const base: any = getMattressProductDetail(slug);
        if (!base) return null;
        const rule = getPricingRule(slug);
        return {
            category, slug, base, kind: 'mattress', path: base.href, title: base.name,
            original: { ...base, pricing: ruleFields(rule), descriptionPanel: mattressDescription(base), seo: { title: '', description: '' } },
            sections: mattressSections(rule).filter((s) => s.key !== 'film' || base.film),
        };
    }
    if (category === 'foam') {
        const soon: any = getComingSoonFoam(slug);
        if (soon) return { category, slug, base: soon, kind: 'soon', path: `/foam/${slug}`, title: soon.name.join(' '), original: { ...soon, seo: { title: '', description: '' } }, sections: comingSoonSections };
        const base: any = getFoamProductDetail(slug);
        if (!base) return null;
        const rule = getFoamPricingRule(slug);
        const pieces = hasFoamParts(base) ? { ...((FOAM_PIECE_PRICE as any)[slug] || FOAM_PIECE_PRICE.default) } : undefined;
        return {
            category, slug, base, kind: base.contour ? 'contour' : 'foam', path: `/foam/${slug}`, title: base.offers?.set?.title || base.title || base.name,
            original: { ...base, pricing: ruleFields(rule), piecePrices: pieces, descriptionPanel: foamDescription(base), seo: { title: '', description: '' } },
            sections: foamSections(rule, base),
        };
    }
    if (category === 'pillow') {
        const base: any = getPillowProductDetail(slug);
        if (!base) return null;
        const feel = FEEL[base.feel] || 'Medium';
        return {
            category, slug, base, kind: 'pillow', path: `/hometex/pillow/${slug}`, title: base.name,
            original: { ...base, photos: pillowPhotosOf(base), story: pillowStoryOf(base), descriptionPanel: pillowDescription(base, feel), seo: { title: base.seo?.title || '', description: base.seo?.description || '' } },
            sections: pillowSections,
        };
    }
    if (category === 'comforter') {
        const base: any = getComforterProductDetail(slug);
        if (!base) return null;
        const design = comforterDesignOf(base);
        return {
            category, slug, base, kind: 'comforter', path: `/hometex/comforter/${slug}`, title: base.print,
            original: { ...base, photos: design.photos, banner: design.banner, pair: design.pair, descriptionPanel: comforterDescription(base) },
            sections: comforterSections,
        };
    }
    return null;
}

/** Every product the editor knows, for its "next / previous" and for checks. */
export function editorSlugs(category: EditorCategory): string[] {
    if (category === 'mattress') return getMattressProductSlugs() as string[];
    if (category === 'foam') return [...(getFoamProductSlugs() as string[]), ...(getContourFoamSlugs() as string[])];
    if (category === 'pillow') return getPillowProductSlugs() as string[];
    return getComforterProductSlugs() as string[];
}

/* ─── Checks before saving (the server checks the same) ─── */

const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;

export function problemsOf(override: Record<string, any>, draft: any): string[] {
    const out: string[] = [];
    const need = (label: string, v: unknown) => { if (!positive(v)) out.push(`${label} must be a number above 0`); };
    if ('price' in override) need('Offer price', override.price);
    if ('mrp' in override) need('MRP', override.mrp);
    if (positive(draft?.price) && positive(draft?.mrp) && draft.mrp < draft.price) out.push('MRP cannot be lower than the offer price');
    const p = override.pricing;
    if (p) {
        for (const k of ['cftRate', 'heightFixed', 'heightMin', 'heightMax']) if (k in p) need(`Price rule: ${k}`, p[k]);
        for (const [k, v] of Object.entries(p.sftTiers || {})) need(`SFT rate (${k})`, v);
        for (const [h, v] of Object.entries(p.heightRates || {})) need(`Rate at ${h} inch`, v);
        if ('heightOptions' in p && (!Array.isArray(p.heightOptions) || !p.heightOptions.length || !p.heightOptions.every(positive))) out.push('Heights must be numbers above 0');
        const lo = draft?.pricing?.heightMin;
        const hi = draft?.pricing?.heightMax;
        if (positive(lo) && positive(hi) && hi < lo) out.push('Largest height cannot be below the smallest');
    }
    for (const [k, v] of Object.entries(override.piecePrices || {})) need(`Piece price (${k === 'sit_pc' ? 'sit' : 'back'})`, v);
    if ('sizes' in override) {
        if (!Array.isArray(override.sizes) || !override.sizes.length) out.push('Keep at least one size');
        else override.sizes.forEach((s: any, i: number) => {
            if (!String(s?.label || '').trim() || !String(s?.id || '').trim()) out.push(`Size ${i + 1} needs an id and a button text`);
            else for (const k of ['w', 'l', 'h']) if (!positive(s[k])) out.push(`Size “${s.label}”: ${k === 'w' ? 'width' : k === 'l' ? 'length' : 'height'} must be above 0`);
        });
    }
    return out;
}
