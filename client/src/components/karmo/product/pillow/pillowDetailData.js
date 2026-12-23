/**
 * HomeTex pillow detail. Fixed catalogue prices — no size calculator.
 * `/hometex/pillow/[slug]` resolves one of these.
 */

const IMG = "/products/hometex/pillow";

const taka = (label) => {
  const n = Number(String(label).replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** Softness stops, in the order the scale reads left to right. */
export const PILLOW_FEELS = [
  { id: "extra-firm", label: "Extra firm", note: "Almost no give under the head." },
  { id: "firm", label: "Firm", note: "Holds a shape. Better for side sleeping." },
  { id: "medium", label: "Medium soft", note: "Support first, then a little sink." },
  { id: "soft", label: "Soft", note: "Yields, then settles." },
  { id: "ultra", label: "Ultra soft", note: "Sinks in and stays quiet." },
];

const row = (partial) => ({
  division: "fiber_pillow",
  currency: "BDT",
  ...partial,
  price: taka(partial.now),
});

const pillowCatalogue = [
  row({
    slug: "2-relaxtime-cushion-offer",
    name: "2 RelaxTime Cushion Offer",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion-offer",
    size: "Pair",
    pieces: 2,
    feel: "soft",
    now: "৳ 470",
    image: `${IMG}/2-cushion.webp`,
    hover: `${IMG}/2-cushion-hover.webp`,
    alt: "Two white Karmo Relax Time cushions",
    summary: "Two square cushion inserts, sold together. Each one is cut larger than its cover so the face stays full.",
  }),
  row({
    slug: "4-relaxtime-cushion-offer",
    name: "4 RelaxTime Cushion Offer",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion-offer",
    size: "Set of 4",
    pieces: 4,
    feel: "soft",
    now: "৳ 850",
    image: `${IMG}/4-cushion.webp`,
    hover: `${IMG}/4-cushion-hover.webp`,
    alt: "Four white Karmo Relax Time cushions",
    summary: "Four square cushion inserts. Filled with springy hollow fibre to sit full on the sofa.",
  }),
  row({
    slug: "6-relaxtime-cushion-offer",
    name: "6 RelaxTime Cushion Offer",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion-offer",
    size: "Set of 6",
    pieces: 6,
    feel: "soft",
    now: "৳ 1,240",
    image: `${IMG}/6-cushion.webp`,
    hover: `${IMG}/6-cushion-hover.webp`,
    alt: "Six white Karmo Relax Time cushions",
    summary: "Six square cushion inserts for a sofa run. Same cut, same fill, one offer.",
  }),
  row({
    slug: "plush-pillow-combo-offer",
    name: "Plush Pillow Combo Offer",
    line: "Plush",
    kind: "combo",
    family: "plush-combo",
    size: "Combo",
    pieces: 1,
    feel: "soft",
    now: "৳ 2,599",
    image: `${IMG}/plush-combo.webp`,
    hover: `${IMG}/plush-combo-hover.webp`,
    alt: "Karmo Plush combo: two head pillows and a bolster tied with a red ribbon",
    summary: "A Plush set, packed as one offer. Soft through the head, ready to put on the bed.",
  }),
  row({
    slug: "relaxtime-pillow-combo-offer",
    name: "RelaxTime Pillow Combo Offer",
    line: "RelaxTime",
    kind: "combo",
    family: "relax-combo",
    size: "Combo",
    pieces: 1,
    feel: "medium",
    now: "৳ 1,599",
    image: `${IMG}/relax-combo.webp`,
    hover: `${IMG}/relax-combo-hover.webp`,
    alt: "Karmo RelaxTime combo: two head pillows and one bolster with a ribbon",
    summary: "A RelaxTime set. Medium soft — it supports, then gives a little.",
  }),
  row({
    slug: "relaxtime-pillow-combo-offer-999",
    name: "RelaxTime Pillow Combo Offer",
    line: "RelaxTime",
    kind: "combo",
    family: "relax-combo-999",
    size: "Combo",
    pieces: 1,
    feel: "medium",
    now: "৳ 999",
    image: `${IMG}/relax-combo-999.webp`,
    hover: `${IMG}/relax-combo-999-hover.webp`,
    alt: "Offer of two Karmo RelaxTime head pillows on a red background",
    summary: "The smaller RelaxTime combo. Same medium-soft feel, sold as one offer.",
  }),
  row({
    slug: "plush-pillow-combo-offer-2060",
    name: "Plush Pillow Combo Offer",
    line: "Plush",
    kind: "combo",
    family: "plush-combo-2060",
    size: "Combo",
    pieces: 1,
    feel: "soft",
    now: "৳ 2,060",
    image: `${IMG}/plush-combo-2060.webp`,
    hover: `${IMG}/plush-head-hover.webp`,
    alt: "Offer of two Karmo Plush 18 by 26 inch head pillows on a dark background",
    summary: "A Plush combo at the mid offer. Soft fill, finished and ready to use.",
  }),
  row({
    slug: "plush-head-18x24",
    name: "Plush Head Pillow (18″ × 24″)",
    line: "Plush",
    kind: "pillow",
    family: "plush-head",
    size: "18″ × 24″",
    across: "24″",
    down: "18″",
    feel: "soft",
    now: "৳ 1,030",
    image: `${IMG}/karmo-plush-luxury-sleeping-pillow.webp`,
    hover: `${IMG}/plush-head-hover.webp`,
    alt: "Karmo Plush soft cushioned bed pillow",
    summary: "A head pillow in the Plush line. It gives under the head and keeps a soft edge.",
  }),
  row({
    slug: "plush-head-18x26",
    name: "Plush Head Pillow (18″ × 26″)",
    line: "Plush",
    kind: "pillow",
    family: "plush-head",
    size: "18″ × 26″",
    across: "26″",
    down: "18″",
    feel: "soft",
    now: "৳ 1,050",
    image: `${IMG}/plush-head.webp`,
    hover: `${IMG}/plush-head-hover.webp`,
    alt: "Two Karmo Plush 18 by 26 inch head pillows with black piping",
    summary: "The middle Plush head pillow. Same soft fill, a longer rest for the shoulders.",
  }),
  row({
    slug: "plush-head-18x28",
    name: "Plush Head Pillow (18″ × 28″)",
    line: "Plush",
    kind: "pillow",
    family: "plush-head",
    size: "18″ × 28″",
    across: "28″",
    down: "18″",
    feel: "soft",
    now: "৳ 1,080",
    image: `${IMG}/plush-head.webp`,
    hover: `${IMG}/plush-head-hover.webp`,
    alt: "Two stacked Karmo Plush 18 by 28 inch head pillows",
    summary: "The longest Plush head pillow. Soft through the middle, wide enough for a turn.",
  }),
  row({
    slug: "relaxtime-head-18x24",
    name: "RelaxTime Head Pillow (18″ × 24″)",
    line: "RelaxTime",
    kind: "pillow",
    family: "relaxtime-head",
    size: "18″ × 24″",
    across: "24″",
    down: "18″",
    feel: "medium",
    now: "৳ 500",
    image: `${IMG}/karmo-relax-time-sleeping-pillow.webp`,
    hover: `${IMG}/relax-combo-999-hover.webp`,
    alt: "Karmo Relax Time white microfiber sleeping pillow",
    summary: "A RelaxTime head pillow. Medium soft — the fill supports, then gives.",
  }),
  row({
    slug: "relaxtime-head-18x26",
    name: "RelaxTime Head Pillow (18″ × 26″)",
    line: "RelaxTime",
    kind: "pillow",
    family: "relaxtime-head",
    size: "18″ × 26″",
    across: "26″",
    down: "18″",
    feel: "medium",
    now: "৳ 550",
    image: `${IMG}/relaxtime-head-26.webp`,
    hover: `${IMG}/relax-combo-999-hover.webp`,
    alt: "Three Karmo RelaxTime 18 by 26 inch head pillows in a stack",
    summary: "The middle RelaxTime head pillow. A firmer hand than Plush, still easy to settle into.",
  }),
  row({
    slug: "relaxtime-head-18x28",
    name: "RelaxTime Head Pillow (18″ × 28″)",
    line: "RelaxTime",
    kind: "pillow",
    family: "relaxtime-head",
    size: "18″ × 28″",
    across: "28″",
    down: "18″",
    feel: "medium",
    now: "৳ 570",
    image: `${IMG}/relaxtime-head.webp`,
    hover: `${IMG}/relaxtime-head-28-hover.webp`,
    hoverAlt: "One Karmo RelaxTime head pillow from the front, with black piping and a corner label",
    alt: "Three stacked Karmo RelaxTime 18 by 28 inch head pillows with black piping",
    summary: "The longest RelaxTime head pillow. Medium soft, cut for a wider bed.",
  }),
  row({
    slug: "side-pillow-32x27",
    name: "Side Pillow (32″ × 27″)",
    line: "RelaxTime",
    kind: "pillow",
    family: "side",
    size: "32″ × 27″",
    across: "32″",
    down: "27″",
    feel: "firm",
    now: "৳ 630",
    image: `${IMG}/side-pillow.webp`,
    hover: `${IMG}/side-pillow-hover.webp`,
    alt: "Two round white Karmo RelaxTime side pillows, 32 by 27 inch",
    summary: "A side pillow, wider than a head pillow, with a firmer fill for reading or sleeping on your side.",
  }),
  row({
    slug: "side-pillow-38x32",
    name: "Side Pillow (38″ × 32″)",
    line: "RelaxTime",
    kind: "pillow",
    family: "side",
    size: "38″ × 32″",
    across: "38″",
    down: "32″",
    feel: "firm",
    now: "৳ 730",
    image: `${IMG}/side-pillow.webp`,
    hover: `${IMG}/side-pillow-hover.webp`,
    alt: "Two larger Karmo RelaxTime side pillows, 38 by 32 inch",
    summary: "The larger side pillow. Firm enough to hold a shoulder, long enough to hug.",
  }),
  row({
    slug: "cushion-14x14",
    name: "Cushion (14″ × 14″)",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion",
    size: "14″ × 14″",
    across: "14″",
    down: "14″",
    feel: "soft",
    now: "৳ 220",
    image: `${IMG}/cushion.webp`,
    hover: `${IMG}/cushion-hover.webp`,
    alt: "Two white Karmo RelaxTime 14 inch square cushions, stacked",
    summary: "A small square cushion insert. Soft hollow fibre, made to fill the cover rather than sit loose inside it.",
  }),
  row({
    slug: "cushion-16x16",
    name: "Cushion (16″ × 16″)",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion",
    size: "16″ × 16″",
    across: "16″",
    down: "16″",
    feel: "soft",
    now: "৳ 260",
    image: `${IMG}/karmo-soft-sofa-bed-cushion.webp`,
    hover: `${IMG}/cushion-hover.webp`,
    alt: "Karmo microfiber cushion filler and decorative sofa cushion",
    summary: "A 16 inch square cushion insert. The fill is slightly larger than the cover, so the corners stay full.",
  }),
  row({
    slug: "cushion-18x18",
    name: "Cushion (18″ × 18″)",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion",
    size: "18″ × 18″",
    across: "18″",
    down: "18″",
    feel: "soft",
    now: "৳ 280",
    image: `${IMG}/cushion.webp`,
    hover: `${IMG}/cushion-hover.webp`,
    alt: "Two white Karmo RelaxTime 18 inch square cushions, stacked",
    summary: "The everyday square. Soft hollow fibre, cut to sit full in the cover.",
  }),
  row({
    slug: "cushion-20x20",
    name: "Cushion (20″ × 20″)",
    line: "RelaxTime",
    kind: "cushion",
    family: "cushion",
    size: "20″ × 20″",
    across: "20″",
    down: "20″",
    feel: "soft",
    now: "৳ 310",
    image: `${IMG}/cushion.webp`,
    hover: `${IMG}/cushion-hover.webp`,
    alt: "Two white Karmo RelaxTime 20 inch square cushions, stacked",
    summary: "The largest square cushion. Same soft hollow fibre, with more loft in the middle.",
  }),
];

/* Page title and description for search. The three sizes in the client's master list
   (src/data/seo/products.js) take theirs from there, so they are not repeated here. */
const PILLOW_SEO = {
  "2-relaxtime-cushion-offer": { title: "2 Pcs Cushion Set Price in BD | Karmo Group", description: "Buy 2 Karmo RelaxTime cushions together in Bangladesh. Square inserts with springy hollow fibre that sit full in the cover on your sofa or bed." },
  "4-relaxtime-cushion-offer": { title: "4 Pcs Sofa Cushion Set Price in BD | Karmo Group", description: "Buy a set of 4 Karmo RelaxTime sofa cushions in Bangladesh. Square hollow fibre inserts that stay full, sold together as one offer." },
  "6-relaxtime-cushion-offer": { title: "6 Pcs Sofa Cushion Set Price in BD | Karmo Group", description: "Buy 6 Karmo RelaxTime cushions for a full sofa in Bangladesh. The same cut and the same springy hollow fibre fill, in one offer." },
  "plush-pillow-combo-offer": { title: "Plush Pillow & Bolster Combo in BD | Karmo Group", description: "Karmo Plush combo in Bangladesh: 2 soft microfibre head pillows and 1 bolster in one offer, ready to put on the bed or to give as a gift." },
  "relaxtime-pillow-combo-offer": { title: "RelaxTime Pillow & Bolster Combo BD | Karmo Group", description: "Karmo RelaxTime combo in Bangladesh: 2 head pillows and 1 bolster in hollow fibre. Medium soft, so it supports first and then gives a little." },
  "relaxtime-pillow-combo-offer-999": { title: "RelaxTime 2 Pillow Offer in BD | Karmo Group", description: "Buy 2 Karmo RelaxTime head pillows as one offer in Bangladesh. Hollow fibre fill with a medium-soft feel for everyday sleep." },
  "plush-pillow-combo-offer-2060": { title: "Plush 2 Pillow Offer in BD | Karmo Group", description: "Buy 2 Karmo Plush head pillows as one offer in Bangladesh. Soft microfibre fill that gives under the head and keeps a soft edge." },
  "plush-head-18x26": { title: "Plush Pillow 18×26 Price in BD | Karmo Group", description: "Karmo Plush head pillow, 18 × 26 inch, in Bangladesh. Soft microfibre fill with a longer rest for the shoulders than the 24 inch size." },
  "plush-head-18x28": { title: "Plush Pillow 18×28 Price in BD | Karmo Group", description: "Karmo Plush head pillow, 18 × 28 inch, in Bangladesh. The longest Plush size: soft through the middle and wide enough for a turn." },
  "relaxtime-head-18x26": { title: "RelaxTime Pillow 18×26 Price in BD | Karmo Group", description: "Karmo RelaxTime head pillow, 18 × 26 inch, in Bangladesh. Medium-soft hollow fibre, a firmer hand than Plush and easy to settle into." },
  "relaxtime-head-18x28": { title: "RelaxTime Pillow 18×28 Price in BD | Karmo Group", description: "Karmo RelaxTime head pillow, 18 × 28 inch, in Bangladesh. The longest RelaxTime size, medium soft and cut for a wider bed." },
  "side-pillow-32x27": { title: "Side Pillow 32×27 Price in BD | Karmo Group", description: "Karmo side pillow (kol balish), 32 × 27 inch, in Bangladesh. A round, firmer pillow to hug or lean on when you sleep on your side." },
  "side-pillow-38x32": { title: "Side Pillow 38×32 Price in BD | Karmo Group", description: "Karmo large side pillow (kol balish), 38 × 32 inch, in Bangladesh. Firm enough to hold a shoulder and long enough to hug." },
  "cushion-14x14": { title: "Cushion 14×14 Price in BD | Karmo Group", description: "Karmo 14 × 14 inch cushion insert in Bangladesh. A small square filled with soft hollow fibre, made to fill the cover." },
  "cushion-18x18": { title: "Cushion 18×18 Price in BD | Karmo Group", description: "Karmo 18 × 18 inch cushion insert in Bangladesh. The everyday sofa size, with soft hollow fibre that sits full in the cover." },
  "cushion-20x20": { title: "Cushion 20×20 Price in BD | Karmo Group", description: "Karmo 20 × 20 inch cushion insert in Bangladesh. The largest square, with soft hollow fibre and more loft in the middle." },
};

export const pillowCount = pillowCatalogue.length;

/** One entry per kind of pillow, for the picker on the detail page. Clean photos only, no offer posters. */
export const PILLOW_KINDS = [
  { family: "plush-head", label: "Head Pillow", slug: "plush-head-18x24", image: "/pages/hometex/pillow/karmo-plush-pillows-microfibre-bowl.webp" },
  { family: "relaxtime-head", label: "Head Pillow", slug: "relaxtime-head-18x24", image: "/pages/hometex/pillow/aesthetic/relax-time-terracotta.webp" },
  { family: "plush-combo", label: "Pillow Combo", slug: "plush-pillow-combo-offer", image: `${IMG}/plush-combo-hover.webp` },
  { family: "relax-combo", label: "Pillow Combo", slug: "relaxtime-pillow-combo-offer", image: "/pages/hometex/pillow/aesthetic/pillow-combo-ribbon.webp" },
  { family: "side", label: "Side Pillow", slug: "side-pillow-32x27", image: `${IMG}/side-pillow.webp` },
  { family: "cushion", label: "Cushion", slug: "cushion-16x16", image: `${IMG}/cushion.webp` },
  { family: "cushion-offer", label: "Cushion Set", slug: "4-relaxtime-cushion-offer", image: `${IMG}/4-cushion-hover.webp` },
  { family: "plush-combo-2060", label: "Pillow Combo", slug: "plush-pillow-combo-offer-2060", image: `${IMG}/plush-head-hover.webp` },
  { family: "relax-combo-999", label: "Pillow Combo", slug: "relaxtime-pillow-combo-offer-999", image: `${IMG}/relax-combo-999-hover.webp` },
];

const FEEL_LABEL = Object.fromEntries(PILLOW_FEELS.map((f) => [f.id, f.label]));
const COMBO_PACK = { "plush-combo": "Head + bolster", "relax-combo": "Head + bolster", "plush-combo-2060": "2 pillows", "relax-combo-999": "2 pillows" };

/** The product cards on the pillow page. */
export const pillowShopItems = pillowCatalogue.map((p) => ({
  id: p.slug,
  name: p.name,
  brand: p.line,
  line: p.summary.split(". ")[0].replace(/\.?$/, "."),
  image: p.image,
  alt: p.alt,
  now: p.now,
  href: `/hometex/pillow/${p.slug}`,
  facts: [p.across ? p.size : COMBO_PACK[p.family] || `${p.pieces} pieces`, FEEL_LABEL[p.feel], p.line === "Plush" ? "Microfibre" : "Hollow fibre"],
}));

const bySlug = new Map(pillowCatalogue.map((p) => [p.slug, p]));

export function getPillowProductSlugs() {
  return pillowCatalogue.map((p) => p.slug);
}

export function getPillowProductDetail(slug) {
  const product = bySlug.get(String(slug || ""));
  if (!product) return null;
  const gallery = [product.image, product.hover].filter((src, i, all) => src && all.indexOf(src) === i);
  const sizes = pillowCatalogue
    .filter((p) => p.family === product.family)
    .map((p) => ({ slug: p.slug, label: p.size, price: p.price }));
  const at = pillowCatalogue.findIndex((p) => p.slug === product.slug);
  const related = [1, 2, 3, 4].map((step) => pillowCatalogue[(at + step) % pillowCatalogue.length]);
  return { ...product, gallery, sizes, related, seo: PILLOW_SEO[product.slug] || null };
}

/** Shipping weight of one offer. Estimates until the packed weights are confirmed. */
export function pillowWeightKg(product) {
  if (product?.kind === "cushion") return 0.5 * (product.pieces || 1);
  if (product?.kind === "combo") return 2;
  return product?.family === "side" ? 1.5 : 1;
}

/** Fixed catalogue price. The order server asks for this at checkout. */
export function quotePillowUnit(product) {
  const total = Number(product?.price) || 0;
  return {
    ok: total > 0,
    total,
    base: total,
    name: product?.name || "",
    division: "fiber_pillow",
  };
}
