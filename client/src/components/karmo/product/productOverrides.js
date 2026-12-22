/**
 * Product edits from Admin → Products (the "override"), laid over the website's own product
 * data. Pure and server-safe: the product pages, the product cards, /api/catalogue-quote (the
 * price the order server charges) and the admin editor's preview all use these, so they can
 * never disagree.
 *
 *   - Every product keeps its data in code (data/divisions/…, product/*DetailData.js).
 *   - The database (backend: /api/products/content) keeps ONLY what staff changed, per product:
 *     key "<category>/<slug>" → { name, cover, price, mrp, pricing: { cftRate… }, … }.
 *   - The page shows deepMerge(code product, override). No override = exactly the code's product.
 *
 * Categories: mattress (slug = the product id, e.g. "king"), foam (grade / contour / coming-soon
 * slug, or "footwear" for the footwear page), pillow, comforter, chemicals (a section page, e.g.
 * "polyurethane", or "offers" for the sample cards on /chemicals); "<category>/all" = shared bands.
 *
 * Pictures and videos uploaded in the editor live in the media library (GridFS) and are saved as
 * "/api/media/<id>"; resolveMedia() turns them into full URLs on the API.
 */
import { deepMerge, resolveMedia } from "@/cms/core";

export const PRODUCT_CATEGORIES = ["mattress", "foam", "pillow", "comforter", "chemicals"];

/**
 * "<category>/all": the bands every details page of the category shares (productBands.js),
 * saved from Admin → Products → "All <category> pages". Only `bands` — never a price — so the
 * checkout quote does not need it.
 */
export const ALL_PAGES = "all";

export const overrideKey = (category, slug) => `${category}/${slug}`;

/** Book-keeping fields the backend may send along; never laid over a product. */
const META = new Set(["_id", "category", "slug", "updatedAt", "updatedBy", "createdAt", "__v"]);

const isEmpty = (ov) => !ov || typeof ov !== "object" || Object.keys(ov).filter((k) => !META.has(k)).length === 0;

const takaLabel = (n) => `৳ ${Math.round(Number(n) || 0).toLocaleString("en-US")}`;

/**
 * The product with its admin edit laid over it. Objects merge key by key; lists (gallery,
 * sizes, features…) are replaced whole. Edited prices also refresh the price labels and the
 * product's sales discount (offerPct), so the buy box shows the offer price as typed.
 */
export function applyProductOverride(base, override) {
  if (!base || isEmpty(override)) return base;
  const over = {};
  for (const k of Object.keys(override)) if (!META.has(k)) over[k] = override[k];
  const out = resolveMedia(deepMerge(base, over));

  const priceEdited = Object.hasOwn(over, "price") || Object.hasOwn(over, "mrp");
  if (priceEdited) {
    const price = Number(out.price) || 0;
    const mrp = Number(out.mrp) || price;
    out.price = price;
    out.mrp = mrp;
    if (!Object.hasOwn(over, "offerPct")) out.offerPct = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
    /* The labels the cards and the old carts read. */
    if ("priceLabel" in base) out.priceLabel = takaLabel(price);
    if ("wasLabel" in base) out.wasLabel = takaLabel(mrp);
    if ("now" in base) out.now = takaLabel(price);
    if ("was" in base) out.was = takaLabel(mrp);
  }
  return out;
}

/** The override for one product out of the map of all of them. */
export const overrideFor = (overrides, category, slug) => overrides?.[overrideKey(category, slug)];

/** The category's shared-band edit laid over a product (nothing saved = the same object). */
export function withCategoryBands(product, overrides, category) {
  const bands = overrideFor(overrides, category, ALL_PAGES)?.bands;
  if (!product || !bands || typeof bands !== "object" || !Object.keys(bands).length) return product;
  return applyProductOverride(product, { bands });
}

/** A product as its page shows it: code → the category's shared bands → the product's own edit. */
export function editedPage(base, overrides, category, slug = base?.slug) {
  if (!base) return base;
  return applyProductOverride(withCategoryBands(base, overrides, category), overrideFor(overrides, category, slug));
}

/**
 * A pillow's size chips (its siblings in the same family) carry each sibling's edited price.
 * The page and the editor's live preview both use this, so a price typed in the editor shows
 * on the chip at once. Nothing edited = the same object.
 */
export function withPillowSizePrices(product, overrides) {
  if (!product || !Array.isArray(product.sizes) || !overrides || !Object.keys(overrides).length) return product;
  let changed = false;
  const sizes = product.sizes.map((s) => {
    const p = Number(overrideFor(overrides, "pillow", s.slug)?.price);
    if (p > 0 && p !== s.price) { changed = true; return { ...s, price: p }; }
    return s;
  });
  return changed ? { ...product, sizes } : product;
}

/**
 * A product card (category page, menus) with the product's edit: its name, picture and price.
 * `item` is the card's own shape ({ name, image, alt, now, was }). Only edited fields change.
 */
export function cardWithOverride(item, override, { nameKey = "name" } = {}) {
  if (!item || isEmpty(override)) return item;
  const o = resolveMedia(override);
  const next = { ...item };
  const name = o.cardName || o[nameKey];
  if (typeof name === "string" && name.trim()) next.name = name;
  const image = o.cardImage || o.image || o.cover;
  if (typeof image === "string" && image) next.image = image;
  if (typeof o.imageAlt === "string" && o.imageAlt) next.alt = o.imageAlt;
  else if (typeof o.alt === "string" && o.alt) next.alt = o.alt;
  if (Object.hasOwn(o, "price") && Number(o.price) > 0) next.now = takaLabel(o.price);
  if (Object.hasOwn(o, "mrp") && Number(o.mrp) > 0) next.was = Number(o.mrp) > Number(o.price ?? 0) ? takaLabel(o.mrp) : null;
  if (typeof o.cardLine === "string" && o.cardLine) next.line = o.cardLine;
  return next;
}

/** Every card in a list, each with its own edit. `idOf` gives the product slug of a card. */
export function cardsWithOverrides(items, overrides, category, { idOf = (i) => i.id, nameKey } = {}) {
  if (!overrides || !Object.keys(overrides).length) return items;
  return (items || []).map((item) => cardWithOverride(item, overrideFor(overrides, category, idOf(item)), { nameKey }));
}
