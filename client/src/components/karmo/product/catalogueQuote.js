/**
 * The one price of a Karmo catalogue line (mattress, foam). The product pages show
 * it, and /api/catalogue-quote gives the same answer to the order server, which
 * refuses a checkout whose price differs. So the page and the order can never disagree.
 * Pure: no React, no data lookups — safe in the browser and on the server.
 */
import { getPricingRule, quoteMattressListPrice, quoteMattressPrice } from "./mattressPricing";
import { getFoamPricingRule, quoteFoamListPrice, quoteFoamPrice } from "./foamPricing";

/** How a combo set's cart line starts; the order's name is told from it (api/catalogue-quote). */
export const COMBO_LABEL = "Combo Set";

/** The website's standing sales discount. */
export const OFFER_PCT = 15;

/**
 * A product's sales discount: the standing offer, unless its price was edited in the admin
 * (then the edited MRP → offer gap, `product.offerPct`, set by applyProductOverride).
 */
export const offerPctOf = (product) => (Number.isFinite(Number(product?.offerPct)) ? Number(product.offerPct) : OFFER_PCT);

/** The calculator rule a product is priced with: the code's own, with any admin price edit. */
export const pricingRuleOf = (product) =>
  product?.pricingFamily === "foam"
    ? getFoamPricingRule(product?.slug, product?.pricing)
    : getPricingRule(product?.slug, product?.pricing);

/** The size the catalogue was/now prices are quoted at (Queen, else the first preset). */
const refSizeOf = (product) => (product.sizes || []).find((s) => s.id === "queen") || (product.sizes || [])[0];

/** Every furniture foam — Poly included — is sold cut-to-size through the
 *  FoamHero buy box, so no SKU is treated as a fixed poster set any more. */
export const isFoamSet = () => false;

/**
 * Sizes that are really made and can be bought online, in inches. Outside these the buy box shows
 * no price and the order server refuses the line (the customer calls instead). `side` is the
 * shorter and the longer side at least, `max` the longest either may be.
 */
const SELLABLE = {
  mattress: { side: [18, 30], max: 120 },
  foam: { side: [12, 12], max: 120 },
};

/** The height a rule really prices: a fixed one, one of its choices, or the typed one if in range. Else null. */
function heightSold(rule, height) {
  const h = Number(height) || 0;
  if (rule?.heightFixed != null) return Number(rule.heightFixed);
  if (rule?.heightOptions?.length) return rule.heightOptions.map(Number).includes(h) ? h : null;
  if (!h || (rule?.heightMin != null && h < rule.heightMin) || (rule?.heightMax != null && h > rule.heightMax)) return null;
  return h;
}

/**
 * The height to show for a size button: its own when the rule sells it, else the nearest one that
 * is sold. The admin can change which heights are made without touching every size.
 */
export function heightOffered(rule, height) {
  const h = Number(height) || 0;
  if (heightSold(rule, h) != null) return heightSold(rule, h);
  if (rule?.heightOptions?.length) return rule.heightOptions.map(Number).reduce((best, o) => (Math.abs(o - h) < Math.abs(best - h) ? o : best));
  return Math.min(Math.max(h, rule?.heightMin ?? h), rule?.heightMax ?? Infinity);
}

/** The size a line is priced at, or null when it is not one we sell. */
function sizeSold(kind, rule, { width, length, height } = {}) {
  const w = Number(width) || 0;
  const l = Number(length) || 0;
  const h = heightSold(rule, height);
  const { side, max } = SELLABLE[kind];
  if (h == null || Math.min(w, l) < side[0] || Math.max(w, l) < side[1] || Math.max(w, l) > max) return null;
  return { width: w, length: l, height: h };
}

/**
 * The mattress buy box (ProductHero). A product with no sales-calculator rule is sold
 * by the piece at the catalogue price; the rest are priced by size, anchored to the
 * catalogue was/now at the Queen size.
 */
export function quoteMattressUnit(product, { width, length, height } = {}) {
  const discountPct = offerPctOf(product);
  const isFoam = product.pricingFamily === "foam";
  const rule = isFoam ? getFoamPricingRule(product.slug, product.pricing) : getPricingRule(product.slug, product.pricing);
  const listMrp = product.mrp || 0;
  const listOffer = product.price || 0;

  if (!rule) {
    const base = listMrp || listOffer;
    if (!base) return { ok: false, base: 0, total: 0, discountPct };
    const catalogPct =
      listOffer && listMrp > listOffer ? Math.round(((listMrp - listOffer) / listMrp) * 100) : null;
    let total = base;
    if (catalogPct != null && discountPct === catalogPct && listOffer) {
      total = listOffer;
    } else if (discountPct) {
      total = Math.round(base * (1 - discountPct / 100));
    }
    return { ok: true, base, total, discountPct };
  }

  const sold = sizeSold(isFoam ? "foam" : "mattress", rule, { width, length, height });
  if (!sold) return { ok: false, base: 0, total: 0, discountPct };
  height = sold.height;

  if (listMrp) {
    const ref = refSizeOf(product);
    const listArgs = {
      length,
      width,
      height,
      discountPct,
      listMrp,
      listOffer,
      refLength: ref?.l,
      refWidth: ref?.w,
      refHeight: ref?.h || product.defaultHeight,
    };
    return isFoam
      ? quoteFoamListPrice(product.slug, { ...listArgs, offerPct: discountPct }, rule)
      : quoteMattressListPrice(product.slug, listArgs, rule);
  }

  return isFoam
    ? quoteFoamPrice(product.slug, { length, width, height, discountPct }, rule)
    : quoteMattressPrice(product.slug, { length, width, height, discountPct }, rule);
}

/** The foam buy box (FoamHero): cut to size, or by the piece when there is no rule. */
export function quoteFoamUnit(product, { width, length, height } = {}) {
  const listMrp = product.mrp || 0;
  const listOffer = product.price || 0;
  const pct = offerPctOf(product);
  const rule = getFoamPricingRule(product.slug, product.pricing);
  if (!rule) {
    const base = listMrp || listOffer;
    if (!base) return { ok: false, total: 0, base: 0 };
    const total = listOffer && listMrp > listOffer ? listOffer : Math.round(base * (1 - pct / 100));
    return { ok: true, total, base };
  }
  const sold = sizeSold("foam", rule, { width, length, height });
  if (!sold) return { ok: false, total: 0, base: 0 };
  height = sold.height;
  const ref = refSizeOf(product);
  return listMrp
    ? quoteFoamListPrice(product.slug, {
        length, width, height, discountPct: pct, listMrp, listOffer,
        refLength: ref?.l, refWidth: ref?.w, refHeight: ref?.h || product.defaultHeight,
        offerPct: pct,
      }, rule)
    : quoteFoamPrice(product.slug, { length, width, height, discountPct: pct }, rule);
}

/** A foam combo set, as the catalogue lists it. The page no longer sells the halves, but a cart
 *  saved before 13 Dec 2026 may still hold one, so they keep their quote. */
export const FOAM_SET_PARTS = {
  sit: { label: "Only Sit Foam", pieces: 5, length: 22, width: 22, height: 4 },
  back: { label: "Only Back Foam", pieces: 5, length: 22, width: 18, height: 3 },
};

/** Sit and back sold by the single piece (client, 13 Dec 2026). */
export const FOAM_PIECES = {
  sit_pc: { label: "Sit", length: 22, width: 22, height: 4 },
  back_pc: { label: "Back", length: 22, width: 18, height: 3 },
};

/**
 * Price of one piece, in taka: the client's price list of 30 Dec 2026, a grade's own under its slug.
 * 0 = no price: the page then takes the order as a request ("Price on call") and checkout refuses
 * the line. A price typed in Admin → Products → the foam → Price wins over these.
 * The contour foams carry theirs on the product (product.pieceOwn, data/divisions/foamContour.js).
 */
export const FOAM_PIECE_PRICE = {
  default: { sit_pc: 0, back_pc: 0 },
  poly: { sit_pc: 739, back_pc: 454 },
  "combo-280": { sit_pc: 865, back_pc: 531 },
  "combo-2001": { sit_pc: 1069, back_pc: 656 },
  hd: { sit_pc: 1176, back_pc: 722 },
  "combo-4g": { sit_pc: 1344, back_pc: 825 },
  "combo-1965": { sit_pc: 1456, back_pc: 894 },
  "combo-signature": { sit_pc: 1837, back_pc: 1128 },
};

const inches = (p) => `${p.length}″ × ${p.width}″ × ${p.height}″`;
const SET_LABEL = `Sit ${inches(FOAM_SET_PARTS.sit)} × ${FOAM_SET_PARTS.sit.pieces} + Back ${inches(FOAM_SET_PARTS.back)} × ${FOAM_SET_PARTS.back.pieces}`;

/** A contour foam's two pieces are a shape, not a size: "Seat" and "Back" of its design. */
export const foamPieceName = (id, product) => (product?.contour ? (id === "sit_pc" ? "Seat" : "Back") : FOAM_PIECES[id].label);

/** What a foam set or a single piece is called on the cart line and the order. */
export const foamSetLabel = (combo, product) =>
  product?.contour
    ? `1 Set · Seat × ${FOAM_SET_PARTS.sit.pieces} + Back × ${FOAM_SET_PARTS.back.pieces} · ${product.contour.design} shape`
    : `${combo ? COMBO_LABEL : "1 Set"} · ${SET_LABEL}${combo ? " + 5 free cushions" : ""}`;
export const foamPieceLabel = (id, product) =>
  product?.contour
    ? `${foamPieceName(id, product)} · 1 pc · ${product.contour.design} shape`
    : `${FOAM_PIECES[id].label} · 1 pc · ${inches(FOAM_PIECES[id])}`;

const cftOf = ({ length, width, height, pieces = 1 }) => (pieces * length * width * height) / 1728;
const SET_CFT = cftOf(FOAM_SET_PARTS.sit) + cftOf(FOAM_SET_PARTS.back);

/** Sold as five sit and five back pieces, so either half can be bought alone. */
export const hasFoamParts = (product) => Boolean(getFoamPricingRule(product?.slug)) && (product?.specs || []).includes("5 sit + 5 back");

/** Only the sit or back half: the grade's set price, shared out by foam volume. */
export function quoteFoamPart(product, option) {
  const part = FOAM_SET_PARTS[option];
  const ref = refSizeOf(product);
  if (!part || !hasFoamParts(product) || !ref) return { ok: false, total: 0, base: 0 };
  const set = quoteFoamUnit(product, { length: ref.l, width: ref.w, height: ref.h || product.defaultHeight });
  const share = cftOf(part) / SET_CFT;
  return { ok: !!set.ok, total: Math.round(set.total * share), base: Math.round(set.base * share) };
}

/** Sold by the single seat and back piece too: the set foams, and a contour foam that has its piece prices. */
export const hasFoamPieces = (product) => hasFoamParts(product) || Boolean(product?.pieceOwn);

/** One sit or back piece at its own price (an admin edit, product.piecePrices, wins). */
export function quoteFoamPiece(product, option) {
  const edited = Number(product?.piecePrices?.[option]);
  const own = (product?.pieceOwn || FOAM_PIECE_PRICE[product.slug] || FOAM_PIECE_PRICE.default)[option] || 0;
  const total = hasFoamPieces(product) ? (edited > 0 ? edited : own) : 0;
  return { ok: total > 0, total, base: total };
}

/** The whole set is the size the catalogue price is quoted at. */
export function foamSetDims(product) {
  const ref = refSizeOf(product);
  return ref ? { width: ref.w, length: ref.l, height: ref.h || product.defaultHeight } : undefined;
}

const KG_PER_CFT_AT_1_DENSITY = 0.0283168;
/** Signature has no published density; Sit and Back pieces have none of their own. */
const FALLBACK_DENSITY = { rule: 50, piece: 30 };

/** Shipping weight of one foam line: density × volume. */
export function foamWeightKg(product, { option, width, length, height } = {}) {
  const hasRule = Boolean(getFoamPricingRule(product?.slug));
  const density = parseFloat(product?.catalogue?.technical?.[0]?.value) || FALLBACK_DENSITY[hasRule ? "rule" : "piece"];
  const perCft = density * KG_PER_CFT_AT_1_DENSITY;

  if (FOAM_PIECES[option]) return cftOf(FOAM_PIECES[option]) * perCft;
  if (FOAM_SET_PARTS[option]) return cftOf(FOAM_SET_PARTS[option]) * perCft;
  /* A contour set is five seats and five backs too: weighed as a set foam's set, not as 1 kg. */
  if (product?.contour) return SET_CFT * perCft;
  if (!hasRule) {
    const [l, w, h] = String(product?.catalogue?.piece || "").match(/\d+(\.\d+)?/g)?.map(Number) || [];
    return l && w && h ? cftOf({ length: l, width: w, height: h }) * perCft : 1;
  }
  /* The quoted size stands for the whole set, which holds more foam than that sheet. */
  const ref = refSizeOf(product);
  const isSet = hasFoamParts(product) && Number(length) === ref?.l && Number(width) === ref?.w && Number(height) === ref?.h;
  return (isSet ? SET_CFT : cftOf({ length: Number(length) || 0, width: Number(width) || 0, height: Number(height) || 0 })) * perCft;
}

/** The foam set poster page (FoamStaticDetail): one set at the catalogue price. */
export function quoteFoamSetUnit(product) {
  const total = product.price || 0;
  return { ok: total > 0, total, base: product.mrp || total };
}
