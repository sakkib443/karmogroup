import express, { Request, Response } from 'express';
import { Schema, model } from 'mongoose';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import AppError from '../../utils/AppError';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';
import { ActivityLogService } from '../activityLog/activityLog.service';

/**
 * Product edits (Admin → Products → edit). The website's products live in the client's code
 * (data/divisions/…, product/*DetailData.js); this keeps ONLY what staff changed on a product
 * — its "override" — keyed by category + slug. The client lays it over the code's product on
 * the product page, the category cards and /api/catalogue-quote (the price the order is checked
 * against), so all three always agree. No document = the product exactly as written in code.
 *
 * Slug "all" = the bands every details page of the category shares (only `bands`, no prices).
 * Chemicals: a section page (polyurethane…) or "offers" (the cards on /chemicals); foam/footwear = the footwear page.
 *
 * Mounted under /api/products (product.routes.ts), before '/:id':
 *   GET    /api/products/content                    every saved edit { "<cat>/<slug>": edit }  (public)
 *   GET    /api/products/content/admin/list         which products are edited, by whom        (super admin, admin, manager)
 *   GET    /api/products/content/:category/:slug    one product's edit + history               (super admin, admin, manager)
 *   PUT    /api/products/content/:category/:slug    save the edit { override }                 (super admin, admin)
 *   DELETE /api/products/content/:category/:slug    reset to the original (drops the edit)     (super admin, admin)
 *
 * Pictures and videos uploaded in the editor go to the media library (/api/media, GridFS) and
 * are saved here as "/api/media/<id>".
 */

export const PRODUCT_CONTENT_CATEGORIES = ['mattress', 'foam', 'pillow', 'comforter', 'chemicals'] as const;
/** "<category>/all": the bands every details page of the category shares — words and pictures only. */
export const ALL_PAGES = 'all';
const KEEP_VERSIONS = 10;
const MAX_BYTES = 512 * 1024;

const actorSchema = new Schema({
    id: { type: String },
    name: { type: String, default: '' },
    role: { type: String, default: '' },
}, { _id: false });

const versionSchema = new Schema({
    at: { type: Date, default: Date.now },
    by: { type: actorSchema },
    override: { type: Schema.Types.Mixed, default: {} },
}, { _id: false, minimize: false });

const productContentSchema = new Schema({
    category: { type: String, required: true, enum: PRODUCT_CONTENT_CATEGORIES },
    slug: { type: String, required: true, trim: true },
    override: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: actorSchema },
    versions: { type: [versionSchema], default: [] },
}, { timestamps: true, minimize: false });
productContentSchema.index({ category: 1, slug: 1 }, { unique: true });

export const ProductContent = model('ProductContent', productContentSchema);

/* ─── Checks ─────────────────────────────────────────────── */

const categoryOf = (v: string) => {
    const c = String(v || '').toLowerCase();
    if (!(PRODUCT_CONTENT_CATEGORIES as readonly string[]).includes(c)) throw new AppError(400, 'Unknown product category');
    return c;
};
const slugOf = (v: string) => {
    const s = String(v || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(s)) throw new AppError(400, 'Unknown product');
    return s;
};

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/**
 * Prices must be numbers above 0 and sizes must be complete, or the page and the checkout
 * could show ৳0. Returns the problems in plain words (empty = fine).
 */
export function priceProblems(o: Record<string, any>): string[] {
    const out: string[] = [];
    const need = (label: string, v: unknown) => { if (!positive(v)) out.push(`${label} must be a number above 0`); };
    if ('price' in o) need('Offer price', o.price);
    if ('mrp' in o) need('MRP', o.mrp);
    if (positive(o.price) && positive(o.mrp) && o.mrp < o.price) out.push('MRP cannot be lower than the offer price');
    if ('offerPct' in o && !(typeof o.offerPct === 'number' && o.offerPct >= 0 && o.offerPct < 100)) out.push('Discount must be 0–99%');
    if ('pricing' in o) {
        const p = o.pricing;
        if (!isObj(p)) out.push('Price rule is not valid');
        else {
            for (const k of ['cftRate', 'heightFixed', 'heightMin', 'heightMax']) if (k in p) need(`Price rule: ${k}`, p[k]);
            if ('sftTiers' in p) {
                if (!isObj(p.sftTiers)) out.push('SFT rates are not valid');
                else for (const k of Object.keys(p.sftTiers)) need(`SFT rate (${k})`, p.sftTiers[k]);
            }
            if ('heightRates' in p) {
                if (!isObj(p.heightRates)) out.push('Rates by height are not valid');
                else for (const [h, r] of Object.entries(p.heightRates)) need(`Rate for ${h} inch`, r);
            }
            if ('heightOptions' in p && (!Array.isArray(p.heightOptions) || !p.heightOptions.length || !p.heightOptions.every(positive))) out.push('Heights must be numbers above 0');
            if (positive(p.heightMin) && positive(p.heightMax) && p.heightMax < p.heightMin) out.push('Largest height cannot be below the smallest');
        }
    }
    if ('piecePrices' in o) {
        if (!isObj(o.piecePrices)) out.push('Piece prices are not valid');
        else for (const [k, v] of Object.entries(o.piecePrices)) need(`Piece price (${k})`, v);
    }
    if ('sizes' in o) {
        if (!Array.isArray(o.sizes) || !o.sizes.length) out.push('Keep at least one size');
        else o.sizes.forEach((s: any, i: number) => {
            if (!isObj(s) || !String(s.label || '').trim() || !String(s.id || '').trim()) out.push(`Size ${i + 1} needs a name`);
            else for (const k of ['w', 'l', 'h']) if (!positive(s[k])) out.push(`Size “${s.label}”: ${k === 'w' ? 'width' : k === 'l' ? 'length' : 'height'} must be above 0`);
        });
    }
    return out;
}

/** A category-wide edit ("<category>/all") may only hold the shared bands — never a price or a name. */
export function allPagesProblems(o: Record<string, any>): string[] {
    const extra = Object.keys(o).filter((k) => k !== 'bands');
    if (extra.length) return [`Shared page bands only (not ${extra.slice(0, 3).join(', ')})`];
    if ('bands' in o && !isObj(o.bands)) return ['Bands are not valid'];
    return [];
}

const overrideOf = (body: any, slug: string) => {
    const o = body?.override;
    if (!isObj(o)) throw new AppError(400, 'Send the product edit');
    if (JSON.stringify(o).length > MAX_BYTES) throw new AppError(413, 'This edit is too large to save');
    if (slug === ALL_PAGES) {
        const bad = allPagesProblems(o);
        if (bad.length) throw new AppError(400, bad.join('; '));
    }
    const problems = priceProblems(o);
    if (problems.length) throw new AppError(400, problems.slice(0, 5).join('; '));
    return o;
};

const actor = (req: Request) => ({ id: req.user?.userId, name: req.user?.name || '', role: req.user?.role || '' });

const forEditor = (doc: any, category: string, slug: string) => ({
    category,
    slug,
    override: doc?.override || {},
    updatedAt: doc?.updatedAt || null,
    updatedBy: doc?.updatedBy || null,
    versions: (doc?.versions || []).map((v: any, index: number) => ({ index, at: v.at, by: v.by })),
});

/* ─── Routes ─────────────────────────────────────────────── */

const viewers = [authMiddleware, authorizeRoles(...R.ops)];
const editors = [authMiddleware, authorizeRoles(...R.admin)];
const router = express.Router();

router.get('/', catchAsync(async (_req: Request, res: Response) => {
    const docs: any[] = await ProductContent.find({}, { category: 1, slug: 1, override: 1 }).lean();
    const map: Record<string, unknown> = {};
    for (const d of docs) if (isObj(d.override) && Object.keys(d.override).length) map[`${d.category}/${d.slug}`] = d.override;
    res.setHeader('Cache-Control', 'no-store');
    sendResponse(res, { statusCode: 200, success: true, message: 'Product edits', data: map });
}));

router.get('/admin/list', ...viewers, catchAsync(async (_req: Request, res: Response) => {
    const docs: any[] = await ProductContent.find({}, { category: 1, slug: 1, override: 1, updatedAt: 1, updatedBy: 1 }).lean();
    const data = docs
        .filter((d) => isObj(d.override) && Object.keys(d.override).length)
        .map((d) => ({ category: d.category, slug: d.slug, fields: Object.keys(d.override), updatedAt: d.updatedAt, updatedBy: d.updatedBy }));
    sendResponse(res, { statusCode: 200, success: true, message: 'Edited products', data });
}));

router.get('/:category/:slug', ...viewers, catchAsync(async (req: Request, res: Response) => {
    const category = categoryOf(req.params.category);
    const slug = slugOf(req.params.slug);
    const doc = await ProductContent.findOne({ category, slug }).lean();
    sendResponse(res, { statusCode: 200, success: true, message: 'Product edit', data: forEditor(doc, category, slug) });
}));

router.put('/:category/:slug', ...editors, catchAsync(async (req: Request, res: Response) => {
    const category = categoryOf(req.params.category);
    const slug = slugOf(req.params.slug);
    const override = overrideOf(req.body, slug);
    const doc: any = (await ProductContent.findOne({ category, slug })) || new ProductContent({ category, slug, override: {} });
    if (doc.updatedAt && isObj(doc.override) && Object.keys(doc.override).length) {
        doc.versions.unshift({ at: doc.updatedAt, by: doc.updatedBy, override: doc.override });
        doc.versions = doc.versions.slice(0, KEEP_VERSIONS);
    }
    const fields = Object.keys(override);
    doc.override = override;
    doc.updatedBy = actor(req);
    doc.markModified('override');
    await doc.save();
    ActivityLogService.logActivity({
        actor: req.user?.userId, actorName: req.user?.name || '', action: 'product_content.save',
        target: `${category}/${slug}`, meta: { fields },
    });
    sendResponse(res, { statusCode: 200, success: true, message: 'Saved — the website shows it now', data: forEditor(doc, category, slug) });
}));

router.delete('/:category/:slug', ...editors, catchAsync(async (req: Request, res: Response) => {
    const category = categoryOf(req.params.category);
    const slug = slugOf(req.params.slug);
    const doc: any = await ProductContent.findOne({ category, slug });
    if (doc && isObj(doc.override) && Object.keys(doc.override).length) {
        doc.versions.unshift({ at: doc.updatedAt, by: doc.updatedBy, override: doc.override });
        doc.versions = doc.versions.slice(0, KEEP_VERSIONS);
        doc.override = {};
        doc.updatedBy = actor(req);
        doc.markModified('override');
        await doc.save();
        ActivityLogService.logActivity({
            actor: req.user?.userId, actorName: req.user?.name || '', action: 'product_content.reset',
            target: `${category}/${slug}`, meta: {},
        });
    }
    sendResponse(res, { statusCode: 200, success: true, message: 'Back to the original product', data: forEditor(doc, category, slug) });
}));

export const ProductContentRoutes = router;
