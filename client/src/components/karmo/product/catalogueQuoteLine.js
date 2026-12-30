/**
 * One cart line's price, as /api/catalogue-quote answers the order server at checkout.
 * The product is looked up, its admin edit (override) laid over it — the very same
 * applyProductOverride() the product page renders with — and priced with the same function
 * the buy box uses. So the page, the card and the order always charge one price.
 *
 *   quoteCatalogueLine({ slug, division, dims?, size?, option? }, overrides)
 *     → { ok, unit, mrp, name, division, size, dims?, weightKg, mattress? }
 *
 * `size` is written here from what was priced, and the order keeps it instead of the text the
 * browser sent: a line can never be priced at one size and made at another.
 *
 * Pure: no React, no fetch. `overrides` is the map from the backend ("<category>/<slug>" → edit).
 */
import { getMattressProductDetail } from "./productDetailData";
import { getFoamProductDetail } from "./foamProductDetailData";
import { getPillowProductDetail, pillowWeightKg, quotePillowUnit } from "./pillow/pillowDetailData";
import { COMFORTER_WEIGHT_KG, getComforterProductDetail, quoteComforterUnit } from "./comforter/comforterDetailData";
import {
  COMBO_LABEL, FOAM_PIECES, FOAM_SET_PARTS, foamPieceLabel, foamSetDims, foamSetLabel, foamWeightKg, hasFoamParts, isFoamSet, pricingRuleOf,
  quoteFoamPart, quoteFoamPiece, quoteFoamSetUnit, quoteFoamUnit, quoteMattressUnit,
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
      const bySize = Boolean(pricingRuleOf(product));
      const dims = sized("wlh");
      const q = quoteMattressUnit(product, dims);
      // The height that was priced, never the one in the request: a fixed-height mattress asked
      // for at 12 inch is priced, saved and made at its own height.
      if (bySize && q.ok) dims.height = q.billH;
      const fabric = (product.fabrics || []).find((f) => f.label && String(line.size || "").startsWith(f.label));
      const size = [fabric?.label, bySize ? `${dims.width} × ${dims.length} × ${dims.height} inch` : product.pack || "Standard"].filter(Boolean).join(" · ");
      return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name: product.name, division: product.division, size, dims: bySize ? dims : undefined, mattress: true };
    }
  }
  if (!division || division === "hometex" || division === "fiber_pillow" || division === "pillow" || division === "comforter") {
    const pillow = division !== "comforter" && editedPillow(slug, overrides);
    if (pillow) {
      const q = quotePillowUnit(pillow);
      return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, size: pillow.size || "", weightKg: pillowWeightKg(pillow) };
    }
    if (!division || division === "hometex" || division === "comforter") {
      const comforter = editedComforter(slug, overrides);
      if (comforter) {
        const q = quoteComforterUnit(comforter);
        return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, size: comforter.size || "", weightKg: COMFORTER_WEIGHT_KG };
      }
    }
  }
  if (!division || division === "foam") {
    const product = editedFoam(slug, overrides);
    if (product) {
      const option = String(line.option || "");
      const piece = Object.hasOwn(FOAM_PIECES, option);
      const part = piece || Object.hasOwn(FOAM_SET_PARTS, option) ? option : "";
      /* A set is always the whole set, whatever size came with it. */
      const isSet = !part && hasFoamParts(product);
      const bySize = Boolean(pricingRuleOf(product));
      const dims = isSet ? foamSetDims(product) : sized("lwh");
      // Every foam is cut to size now (isFoamSet() is always false); the set branch stays for when one returns.
      const q = piece ? quoteFoamPiece(product, part) : part ? quoteFoamPart(product, part) : isFoamSet() ? quoteFoamSetUnit(product) : quoteFoamUnit(product, dims);
      // The thickness that was priced (kept inside the foam's own limits), never the one in the request.
      if (!part && !isSet && bySize && q.ok && q.billH) dims.height = q.billH;
      const weightKg = foamWeightKg(product, part ? { option: part } : dims);
      // One page sells the plain set and the combo with free cushions: the order must say which.
      const combo = !part && String(line.size || "").startsWith(COMBO_LABEL);
      const name = product.offers?.[combo ? "combo" : "set"].title || product.name;
      const half = FOAM_SET_PARTS[part];
      const size = piece ? foamPieceLabel(part, product)
        : half ? `${half.label} · ${half.length} × ${half.width} × ${half.height} inch × ${half.pieces}`
          : isSet || product.contour ? foamSetLabel(combo, product)
            : bySize ? `${dims.length} × ${dims.width} × ${dims.height} inch` : product.pack || "Standard";
      return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name, division: product.division, size, dims: !part && bySize ? dims : undefined, weightKg };
    }
  }
  return NOT_FOUND;
}
