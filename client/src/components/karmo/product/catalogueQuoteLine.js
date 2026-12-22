/**
 * One cart line's price, as /api/catalogue-quote answers the order server at checkout.
 * The product is looked up, its admin edit (override) laid over it — the very same
 * applyProductOverride() the product page renders with — and priced with the same function
 * the buy box uses. So the page, the card and the order always charge one price.
 *
 *   quoteCatalogueLine({ slug, division, dims?, size?, option? }, overrides)
 *     → { ok, unit, mrp, name, division, weightKg, mattress? }
 *
 * Pure: no React, no fetch. `overrides` is the map from the backend ("<category>/<slug>" → edit).
 */
import { getMattressProductDetail } from "./productDetailData";
import { getFoamProductDetail } from "./foamProductDetailData";
import { getPillowProductDetail, pillowWeightKg, quotePillowUnit } from "./pillow/pillowDetailData";
import { COMFORTER_WEIGHT_KG, getComforterProductDetail, quoteComforterUnit } from "./comforter/comforterDetailData";
import {
  COMBO_LABEL, FOAM_PIECES, FOAM_SET_PARTS, foamWeightKg, isFoamSet, quoteFoamPart, quoteFoamPiece, quoteFoamSetUnit, quoteFoamUnit, quoteMattressUnit,
} from "./catalogueQuote";
import { applyProductOverride, overrideFor } from "./productOverrides";

const NOT_FOUND = { ok: false, unit: 0, mrp: 0, name: "", division: "" };

/** "60 × 80 × 8 inch" from a cart line saved before lines carried dims. */
function dimsFromLabel(size, order) {
  const m = String(size || "").match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*inch/i);
  if (!m) return null;
  const [a, b, h] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return order === "wlh" ? { width: a, length: b, height: h } : { length: a, width: b, height: h };
}

/** A product as its page shows it: the code's data with the saved edit. */
export const editedMattress = (slug, overrides) => {
  const p = getMattressProductDetail(slug);
  return p && applyProductOverride(p, overrideFor(overrides, "mattress", p.slug));
};
export const editedFoam = (slug, overrides) => {
  const p = getFoamProductDetail(slug);
  return p && applyProductOverride(p, overrideFor(overrides, "foam", p.slug));
};
export const editedPillow = (slug, overrides) => {
  const p = getPillowProductDetail(slug);
  return p && applyProductOverride(p, overrideFor(overrides, "pillow", p.slug));
};
export const editedComforter = (slug, overrides) => {
  const p = getComforterProductDetail(slug);
  return p && applyProductOverride(p, overrideFor(overrides, "comforter", p.slug));
};

export function quoteCatalogueLine(line, overrides = {}) {
  const slug = String(line?.slug || "");
  const division = String(line?.division || "").toLowerCase();
  const sized = (order) => {
    const d = line.dims && typeof line.dims === "object" ? line.dims : dimsFromLabel(line.size, order);
    return { width: Number(d?.width) || 0, length: Number(d?.length) || 0, height: Number(d?.height) || 0 };
  };

  if (!division || division === "mattress") {
    const product = editedMattress(slug, overrides);
    if (product) {
      const q = quoteMattressUnit(product, sized("wlh"));
      return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name: product.name, division: product.division, mattress: true };
    }
  }
  if (!division || division === "hometex" || division === "fiber_pillow" || division === "pillow" || division === "comforter") {
    const pillow = division !== "comforter" && editedPillow(slug, overrides);
    if (pillow) {
      const q = quotePillowUnit(pillow);
      return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, weightKg: pillowWeightKg(pillow) };
    }
    if (!division || division === "hometex" || division === "comforter") {
      const comforter = editedComforter(slug, overrides);
      if (comforter) {
        const q = quoteComforterUnit(comforter);
        return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, weightKg: COMFORTER_WEIGHT_KG };
      }
    }
  }
  if (!division || division === "foam") {
    const product = editedFoam(slug, overrides);
    if (product) {
      const option = String(line.option || "");
      const piece = Object.hasOwn(FOAM_PIECES, option);
      const part = piece || Object.hasOwn(FOAM_SET_PARTS, option) ? option : "";
      const dims = sized("lwh");
      // Every foam is cut to size now (isFoamSet() is always false); the set branch stays for when one returns.
      const q = piece ? quoteFoamPiece(product, part) : part ? quoteFoamPart(product, part) : isFoamSet() ? quoteFoamSetUnit(product) : quoteFoamUnit(product, dims);
      const weightKg = foamWeightKg(product, part ? { option: part } : dims);
      // One page sells the plain set and the combo with free cushions: the order must say which.
      const combo = !part && String(line.size || "").startsWith(COMBO_LABEL);
      const name = product.offers?.[combo ? "combo" : "set"].title || product.name;
      return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name, division: product.division, weightKg };
    }
  }
  return NOT_FOUND;
}
