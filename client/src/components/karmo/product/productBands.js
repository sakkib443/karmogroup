/**
 * The bands every details page of a category shares (promise strip, layer explode, firmness
 * scale, the fixed foam bands, the order & contact band…) — their words and pictures as the
 * website was built. Admin → Products → "All <category> pages" saves changes to them for the
 * whole category ("<category>/all" → { bands }); a product's own edit can change them for that
 * product only ({ bands } in its override). The page reads them with bandOf(product, key):
 * the code's default with whatever was saved laid over it. Nothing saved = exactly the defaults.
 */

/* ─── Promise strips (icons under the buy box) ──────────────── */

export const MATTRESS_PROMISES = [
  {
    src: "/shared/trust/cartoon-v3/trusted-v3.webp",
    scale: 0.92,
    title: "No Cost EMI",
    note: "Flexible monthly plans on eligible orders",
  },
  {
    src: "/shared/trust/cartoon-v3/superbrand-v3.webp",
    scale: 0.92,
    title: "Quality Checked",
    note: "Every mattress is inspected before it leaves our factory",
  },
  {
    /* Same rider as delivery-v2, with a bolt on the box instead of "FREE DELIVERY". */
    src: "/shared/trust/cartoon-v3/delivery-fast-v1.webp",
    scale: 1,
    title: "Fast Delivery",
    note: "Quick, careful doorstep delivery across Bangladesh",
  },
  {
    src: "/shared/trust/cartoon-v3/legacy-60-v2.webp",
    scale: 1,
    title: "Trusted Since 1965",
    note: "Six decades of comfort from the country's first foam maker",
  },
];

export const FOAM_PROMISES = [
  {
    src: "/shared/trust/cartoon-v3/trusted-v3.webp",
    scale: 0.92,
    title: "No Cost EMI",
    note: "Flexible monthly plans on eligible foam orders",
  },
  {
    src: "/shared/trust/cartoon-v3/superbrand-v3.webp",
    scale: 0.92,
    title: "Cut to your size",
    note: "Sheets and blocks cut clean to the inch for makers",
  },
  {
    src: "/shared/trust/cartoon-v3/delivery-fast-v1.webp",
    scale: 1,
    title: "Fast Delivery",
    note: "Quick, careful doorstep delivery across Bangladesh",
  },
  {
    src: "/shared/trust/cartoon-v3/legacy-60-v2.webp",
    scale: 1,
    title: "Long durability",
    note: "Rubber-grade foam built to hold for years of use",
  },
];

export const PILLOW_PROMISES = [
  { src: "/shared/trust/cartoon-v3/superbrand-v3.webp", scale: 0.92, title: "Quality checked", note: "Every pillow is checked before it leaves" },
  { src: "/shared/trust/cartoon-v3/delivery-fast-v1.webp", scale: 1, title: "Fast delivery", note: "Careful doorstep delivery across Bangladesh" },
  { src: "/shared/trust/cartoon-v3/trusted-v3.webp", scale: 0.92, title: "Soft fibre fill", note: "Full in the cover, not flat in the middle" },
  { src: "/shared/trust/cartoon-v3/legacy-60-v2.webp", scale: 1, title: "Trusted since 1965", note: "Six decades of comfort from Karmo" },
];

export const COMFORTER_PROMISES = [
  { src: "/shared/trust/cartoon-v3/superbrand-v3.webp", scale: 0.92, title: "Quality checked", note: "Every comforter is checked before it leaves" },
  { src: "/shared/trust/cartoon-v3/delivery-fast-v1.webp", scale: 1, title: "Fast delivery", note: "Careful doorstep delivery across Bangladesh" },
  { src: "/shared/trust/cartoon-v3/natural-v2.webp", scale: 0.92, title: "Microfiber fill", note: "Soft, light warmth for every season" },
  { src: "/shared/trust/cartoon-v3/legacy-60-v2.webp", scale: 1, title: "Trusted since 1965", note: "Six decades of comfort from Karmo" },
];

/* ─── Text bands ─────────────────────────────────────────────── */

/**
 * The order & contact band near the bottom. Its words live in Admin → Site content (How to
 * order & questions); here a category can hide it or put other words over it. Empty = as set there.
 */
export const ORDER_CONTACT_BAND = {
  hidden: false,
  orderEyebrow: "",
  orderTitle: "",
  orderAccent: "",
  contactEyebrow: "",
  contactTitle: "",
  contactAccent: "",
  sendLabel: "",
};

export const BANDS = {
  mattress: {
    promise: { items: MATTRESS_PROMISES },
    /* Layer explode: eyebrow and heading here; the lead, layer names and pictures are each mattress's own (mattressLayers.js). */
    layers: { eyebrow: "Layer by layer", headingLead: "Inside every" },
    featureSlides: { eyebrow: "Lab tested comfort", heading: "One Karmo mattress.", accent: "Tested for every night." },
    firmness: {
      eyebrow: "Find your feel",
      heading: "From cloud-soft to extra firm",
      text: "Several softness levels on one scale — this mattress sits at",
      textAfter: ", marked on the chart below.",
    },
    buildAside: { eyebrow: "Inside every Karmo mattress", heading: "Five layers.", accent: "Built to last.", linkLabel: "Talk to us" },
    orderContact: ORDER_CONTACT_BAND,
  },
  foam: {
    promise: { items: FOAM_PROMISES },
    knowFoam: { line1: "Know your", line2: "foam", tagline: "Factory tested" },
    triplet: { eyebrow: "Karmo foam · Since 1965", heading: "Comfort you can feel.", accent: "Made to last for years." },
    testing: { eyebrow: "Inside every Karmo foam", heading: "Factory tested.", accent: "Built to last.", linkLabel: "Talk to us" },
    orderContact: ORDER_CONTACT_BAND,
  },
  pillow: {
    promise: { items: PILLOW_PROMISES },
    orderContact: ORDER_CONTACT_BAND,
  },
  comforter: {
    promise: { items: COMFORTER_PROMISES },
    orderContact: ORDER_CONTACT_BAND,
  },
};

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** One band of a product's page: the category default with the saved edits over it. */
export function bandOf(product, category, key) {
  const dflt = BANDS[category]?.[key] || {};
  const saved = product?.bands?.[key];
  return isObj(saved) ? { ...dflt, ...saved } : dflt;
}

/** The order & contact band's words: only the filled-in ones replace Site content's. */
export function orderContactOver(base, band) {
  if (!isObj(band)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(band)) {
    if (k === "hidden") { if (v) out.hidden = true; }
    else if (typeof v === "string" && v.trim()) out[k] = v;
  }
  return out;
}
