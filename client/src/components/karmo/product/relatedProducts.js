/**
 * "You may also like" links for the Description panel of each product page: other Karmo products
 * a shopper comparing this one would look at next. Plain links (no cards), so the page looks the
 * same; they give Google a path from every product to its closest neighbours.
 * Shape: [{ name, href, price }].
 */
import mattress from "@/data/divisions/mattress";
import { comforterCatalogue } from "@/components/karmo/product/comforter/comforterDetailData";
import { getContourFoamSlugs, getFoamProductDetail, getFoamProductSlugs } from "@/components/karmo/product/foamProductDetailData";
import { pillowShopItems } from "@/components/karmo/product/pillow/pillowDetailData";

const taka = (label) => Number(String(label || "").replace(/[^\d]/g, "")) || 0;
const COUNT = 4;

/** The mattresses closest in price to this one. */
export function relatedMattresses(product) {
  const price = taka(product?.priceLabel) || product?.price || 0;
  return mattress.products.items
    .filter((p) => p.id !== product?.slug && p.href)
    .sort((a, b) => Math.abs(taka(a.now) - price) - Math.abs(taka(b.now) - price))
    .slice(0, COUNT)
    .map((p) => ({ name: p.name, href: p.href, price: p.now }));
}

/**
 * Contour foam: the same design in other grades first, then the same grade in other designs.
 * Set foams: the next grades down and up in price. The price list is a ring, so the dearest grade
 * (Signature) sits next to the cheapest and is linked from other foams too.
 */
export function relatedFoams(product) {
  if (!product) return [];
  const all = [...getFoamProductSlugs(), ...getContourFoamSlugs()]
    .filter((s) => s !== product.slug)
    .map((s) => getFoamProductDetail(s))
    .filter(Boolean);
  const c = product.contour;
  const card = (p) => ({ name: p.title || p.name, href: `/foam/${p.slug}`, price: p.price > 0 ? p.priceLabel || `৳ ${p.price.toLocaleString("en-IN")}` : "Price on call" });
  const ring = c ? [] : [product, ...all.filter((p) => !p.contour && p.category === product.category)].sort((a, b) => (a.price || 0) - (b.price || 0));
  if (ring.length > COUNT) {
    const i = ring.indexOf(product);
    return [-1, 1, -2, 2].map((step) => card(ring[(i + step + ring.length) % ring.length]));
  }
  const price = product.price || 0;
  const score = (p) =>
    c
      ? (p.contour?.design === c.design ? 2 : 0) + (p.contour?.grade === c.grade ? 1 : 0) - (p.contour ? 0 : 3)
      : (p.contour ? -3 : 0) + (p.category === product.category ? 1 : 0);
  return all
    /* Ties go to the closest price, so every grade gets linked from somewhere. */
    .map((p) => ({ p, s: score(p), d: Math.abs((p.price || 0) - price) }))
    .sort((a, b) => b.s - a.s || a.d - b.d)
    .slice(0, COUNT)
    .map(({ p }) => card(p));
}

const kindOf = (name) => (/Combo/.test(name) ? "combo" : /Cushion/.test(name) ? "cushion" : /Side Pillow/.test(name) ? "side" : "head");

/** Pillows: the same kind (head, side, cushion, combo), same line first. */
export function relatedPillows(product) {
  const me = pillowShopItems.find((p) => p.id === product?.slug);
  if (!me) return [];
  const kind = kindOf(me.name);
  const price = taka(me.now);
  return pillowShopItems
    .filter((p) => p.id !== me.id)
    .map((p) => ({ p, s: (kindOf(p.name) === kind ? 2 : 0) + (p.brand === me.brand ? 1 : 0), d: Math.abs(taka(p.now) - price) }))
    .sort((a, b) => b.s - a.s || a.d - b.d)
    .slice(0, COUNT)
    .map(({ p }) => ({ name: /Combo/.test(p.name) ? `${p.name} (${String(p.facts?.[0] || "").toLowerCase()})` : p.name, href: p.href, price: p.now }));
}

/** Comforters: the next prints in the range. */
export function relatedComforters(product) {
  const i = comforterCatalogue.findIndex((p) => p.slug === product?.slug);
  if (i < 0) return [];
  return Array.from({ length: COUNT }, (_, k) => comforterCatalogue[(i + 1 + k) % comforterCatalogue.length]).map((p) => ({
    name: `${p.print} Comforter`,
    href: `/hometex/comforter/${p.slug}`,
    price: p.now,
  }));
}
