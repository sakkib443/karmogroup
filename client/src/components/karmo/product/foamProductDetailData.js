/**
 * Karmo Foam product-detail data.
 * `/foam/[slug]` resolves a catalogue SKU from the foam division list.
 */

import foam from "@/data/divisions/foam";
import { contourFoams } from "@/data/divisions/foamContour";
import { comboItems, setFoamItems } from "@/data/divisions/foamFurniture";
import {
  defaultFoamHeightFor,
  foamSizePresetsFor,
  getFoamPricingRule,
  quoteFoamListPrice,
  quoteFoamPrice,
} from "@/components/karmo/product/foamPricing";

export {
  quoteFoamPrice,
  quoteFoamListPrice,
  foamSizePresetsFor,
  getFoamPricingRule,
  defaultFoamHeightFor,
} from "@/components/karmo/product/foamPricing";

const PDP = "/products/foam/detail";

export const foamColorOptions = [
  { id: "coral", label: "Coral 280", image: `${PDP}/swatches/coral.webp` },
  { id: "olive", label: "Olive 2001", image: `${PDP}/swatches/olive.webp` },
  { id: "lavender", label: "Lavender 4G", image: `${PDP}/swatches/lavender.webp` },
  { id: "gold", label: "Gold 1965", image: `${PDP}/swatches/gold.webp` },
  { id: "blue", label: "Signature Blue", image: `${PDP}/swatches/blue.webp` },
  { id: "rebonded", label: "Rebonded", image: `${PDP}/swatches/rebonded.webp` },
];

export const foamProductFeatures = [
  {
    title: "Pure rubber grade",
    body: "No filler fluff — dense open-cell foam that holds shape for furniture, footwear and specialty builds across Bangladesh.",
    video: "/products/videos/ball-drop.mp4",
  },
  {
    title: "Cut clean. Ready to build.",
    body: "Sheets and blocks cut to the inch for makers and workshops — airflow that lasts, edges that stay true.",
    video: "/products/videos/durability-test.mp4",
  },
];

export const FOAM_BUYBOX_ICONS = [
  {
    src: "/products/common/buybox-icons/warranty-10.webp",
    label: "Long durability",
  },
  {
    src: "/products/common/buybox-icons/dual-side.webp",
    label: "Custom cut sizes",
  },
  {
    src: "/products/common/buybox-icons/antimicrobial.webp",
    label: "No fillers",
  },
  {
    src: "/products/common/buybox-icons/nights-100.webp",
    label: "For upholstery",
  },
];

/** Grades with their own K-A-R-M-O pictures (public/products/foam/karmo-letters/<grade>/). */
const LETTER_GRADES = new Set(["poly", "280", "2001", "hd", "4g", "1965", "signature"]);

/* What each plate shows, for its alt text: the colour as seen in the photo, and the five set-ups. */
const FOAM_LOOKS = {
  poly: "dark grey",
  "280": "coral red",
  "2001": "purple",
  hd: "green",
  "4g": "olive green",
  "1965": "yellow",
  signature: "blue",
};
const LETTER_SETUPS = {
  K: "two upright blocks beside a turned stack",
  A: "two upright blocks beside a stepped stack",
  R: "two upright blocks beside a single slab",
  M: "a slab laid in front of a stack",
  O: "a stack between two upright blocks",
};

/** Shared letter strip — reuse Matrexx KARMO plates until foam letters ship. */
export const FOAM_LETTER_GALLERY = [
  "/products/foam/gallery/gallery-3.webp",
  "/products/foam/gallery/gallery-5.webp",
  "/products/foam/gallery/gallery-4.webp",
  "/products/foam/gallery/gallery-1.webp",
  "/products/foam/gallery/gallery-2.webp",
];

function parseTaka(label) {
  if (!label) return 0;
  const n = Number(String(label).replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

const catalog = foam.products?.items || [];

export function getFoamProductSlugs() {
  return catalog.map((p) => p.id);
}

export function getContourFoamSlugs() {
  return contourFoams.map((p) => p.id);
}

/* The detail page shows the cover alone — the other shots didn't belong to the product. */
function buildRealGallery(item) {
  return [item.image].filter(Boolean);
}

function densityFromSpecs(item) {
  const hit = (item.specs || []).find((s) =>
    /firm|soft|dense|rebound|heritage|premium|balanced/i.test(String(s))
  );
  return hit || "Firm support";
}

const SET_SIZES = [
  "22″ × 22″ × 4″ — 5 sit pieces",
  "22″ × 18″ × 3″ — 5 back pieces",
];

const BED_SIZES = [
  "72″ × 36″ × 4″",
  "72″ × 36″ × 3″",
  "72″ × 36″ × 2″",
  "72″ × 36″ × 1″",
  "72″ × 36″ × ½″",
  "Any size on request",
];

const CUSHION_USE =
  "Cushioning for bedding, furniture, automotive interiors, carpet underlay and packaging. Light, durable and comfortable. Also used in vehicle seats, roof liners, dashboards and instrument panels, and in footwear and garment accessories.";

const UPHOLSTERY_USE =
  "A major component in upholstery and furniture, known for its durability in bedding and automotive use. Also used in vehicle seats, roof liners, dashboards and instrument panels, and in footwear and garment accessories.";

function tds(density, ifd25, ifd65, tensile, elongation, airflow) {
  return [
    { label: "Density", value: density },
    { label: "IFD 25%", value: ifd25 },
    { label: "IFD 65%", value: ifd65 },
    { label: "Tensile strength", value: tensile },
    { label: "Elongation", value: elongation },
    { label: "Air flow", value: airflow },
  ];
}

/**
 * Facts taken from the Karmo Foam Catalogue grade pages.
 * Only furniture SKUs with their own page are listed.
 */
const FOAM_CATALOGUE = {
  poly: {
    grade: "Standard grade",
    color: "Ash",
    noFiller: true,
    technical: tds("25 (±) kg/m³", "58.5 lbs", "120.8 lbs", "14.7 PSI", "111%", "3.3 scfm"),
    setSizes: SET_SIZES,
    bedSizes: BED_SIZES,
    features: ["Durable", "Resilient", "Flexible", "Higher durability"],
    use: CUSHION_USE,
  },
  "combo-280": {
    grade: "Semi rubber grade",
    color: "Pink",
    noFiller: true,
    technical: tds("30 (±) kg/m³", "61.6 lbs", "127.7 lbs", "15.1 PSI", "122%", "2.4 scfm"),
    setSizes: SET_SIZES,
    bedSizes: BED_SIZES,
    features: ["Durable", "Resilient", "Flexible", "Higher durability", "Semi rubber foam grade"],
    use: CUSHION_USE,
  },
  "combo-2001": {
    grade: "Full rubber grade",
    color: "Purple",
    noFiller: true,
    technical: tds("37 (±) kg/m³", "62.8 lbs", "130.3 lbs", "15.9 PSI", "135%", "2.2 scfm"),
    setSizes: SET_SIZES,
    bedSizes: BED_SIZES,
    features: ["More loaded foam", "Naturally elastic", "More resilient", "Fine cell structure", "Rubber grade foam"],
    use: UPHOLSTERY_USE,
  },
  hd: {
    grade: "Full rubber grade",
    color: "Lime green",
    noFiller: true,
    technical: tds("40 (±) kg/m³", "66.1 lbs", "137.5 lbs", "18 PSI", "171%", "1.7 scfm"),
    setSizes: SET_SIZES,
    bedSizes: BED_SIZES,
    features: ["Elastic by nature", "More resilient", "Fine cell structure", "Rubber grade foam", "Higher durability"],
    use: CUSHION_USE,
  },
  "combo-4g": {
    grade: "Pure rubber grade",
    color: "Olive",
    noFiller: true,
    technical: tds("45 (±) kg/m³", "66 lbs", "137.5 lbs", "18.4 PSI", "185%", "1.5 scfm"),
    setSizes: SET_SIZES,
    bedSizes: BED_SIZES,
    features: ["More hardness", "More bounce", "Higher durability", "More resilience", "More flexible", "Pure rubber grade foam", "Higher density"],
    use: UPHOLSTERY_USE,
  },
  "combo-1965": {
    grade: "Full rubber grade",
    color: "Bright yellow",
    noFiller: true,
    technical: tds("50 (±) kg/m³", "65.7 lbs", "137 lbs", "18.9 PSI", "207%", "1.3 scfm"),
    setSizes: SET_SIZES,
    bedSizes: BED_SIZES,
    features: ["Most durable", "Most resilient", "Flexible", "Weighted foam", "Full rubber grade foam", "Finest cell structure", "High density"],
    use: CUSHION_USE,
  },
};

/* A contour foam is its set-foam grade cut to a seat shape: the grade's facts, without the sizes
   of the flat sit and back blocks, which are not this foam's. */
function contourCatalogue({ base, colour, design, grade }) {
  return {
    ...FOAM_CATALOGUE[base],
    color: colour,
    specLabels: ["Foam", "Colour", "In the set"],
    /* The flat foam's list of uses (bedding, footwear…) is not this seat's: the note opens the description. */
    use: "",
    setSizes: [],
    bedSizes: [],
    note: `The ${design} design in ${grade} foam, shaped for the seat and the back, with no filler. Every number below comes from the Karmo Foam Catalogue.`,
  };
}

/** The two ways one foam page opens (client, 21 Dec 2026): the plain Set Foam, or the combo with the
 *  five free cushions (`?offer=combo`). Same foam and price; only the name and first picture change. */
function offersOf(id) {
  const pick = (list) => {
    const card = list.find((p) => p.id === id);
    return card ? { title: card.name, cover: card.image, alt: card.alt } : null;
  };
  const set = pick(setFoamItems);
  const combo = pick(comboItems);
  return set && combo ? { set, combo } : null;
}

/* Signature has no catalogue page: no grade, colour or test numbers, only what the set is. */
const SIGNATURE_TEXT = {
  line: "Where Signature comfort lies",
  specs: ["Signature", "5 sit + 5 back"],
  specLabels: ["Grade", "In the set"],
  catalogue: {
    note: "Where Signature comfort lies: five seat pieces and five back pieces of Karmo Signature foam.",
    technical: [{ label: "Sold as", value: "1 set" }],
  },
};

export function withFoamOffer(product, offer) {
  const o = product.offers?.[offer];
  if (!o) return product;
  return {
    ...product,
    offer,
    title: o.title,
    cover: o.cover,
    realGallery: [o.cover],
    gallery: [o.cover],
    imageAlt: o.alt,
    imageAlts: { ...product.imageAlts, [o.cover]: o.alt },
  };
}

function toDetail(item) {
  const grade = String(item.id).replace(/^combo-/, "");
  const price = parseTaka(item.now);
  const mrp = parseTaka(item.was) || price;
  const realGallery = buildRealGallery(item);
  const cover = item.image || realGallery[0];
  const contour = item.contour || null;
  const catalogue = contour ? contourCatalogue(contour) : FOAM_CATALOGUE[item.id] || null;
  const letterGallery = contour?.letters || ["K", "A", "R", "M", "O"].map((l) =>
    LETTER_GRADES.has(grade)
      ? `/products/foam/karmo-letters/${grade}/karmo-${grade}-foam-blocks-letter-${l.toLowerCase()}.webp`
      : `/products/foam/karmo-letters/letter-${l}.webp?v=15`
  );
  const densityValue = catalogue?.technical?.find((row) => row.label === "Density")?.value;

  const detail = {
    slug: item.id,
    offers: contour ? null : offersOf(item.id),
    /* The set-foam grade whose room, stack and facts the page shows; its own slug for a set foam. */
    gradeSlug: contour?.base || item.id,
    contour,
    /* No price from the client yet: the buy box sends a request to the desk instead. */
    askPrice: Boolean(contour) && !price,
    /* A contour foam sells at the price the list prints: no standing 15% off it. */
    ...(contour ? { offerPct: 0, pieceOwn: item.pieceOwn || null } : null),
    sku: `KF-${String(item.shortName || item.id)
      .toUpperCase()
      .replace(/\s+/g, "")
      .slice(0, 12)}`,
    division: "Foam",
    divisionHref: "/foam",
    brand: "Karmo Foam",
    name: item.name,
    line: item.line || "Pure rubber grade foam — cut, tested and ready for makers",
    description:
      item.line ||
      "High-density resilience for furniture, footwear and specialty padding — pure rubber grade with firm airflow that holds for years.",
    category: item.category || "foam",
    firmness: densityValue || densityFromSpecs(item),
    density: densityValue || densityFromSpecs(item),
    cover,
    /* K-A-R-M-O strip on the left, like the mattress pages (client, 2 Dec 2026). K is the mattress K plate with
       the charcoal Poly stack; A/R/M/O are drawn to match, each with another grade's foam
       (Signature blue, HD green, 1965 yellow, 2001 purple). */
    /* Same plates as the mattress K-A-R-M-O (letters, lines, dots, arrows), model and mattress swapped
       for a foam stack, each a different grade colour (client, 2 Dec 2026). */
    /* 14 Dec 2026 (client): every grade has its own five, all in its own foam, from the catalogue artwork.
       K A R: two equal upright blocks turned to their printed side, beside the turned stack, the stairs and a
       single slab. M: a big and a small plain block turned to the right, beside the stack. O: five blocks in a
       twisted pile.
       Anything else keeps the shared plates. */
    letterGallery,
    realGallery,
    gallery: realGallery,
    fabrics: foamColorOptions,
    fabricTitle: "Foam colour",
    densities: null,
    colors: foamColorOptions,
    /* Only SKUs with a pricing rule are sized; anything else is sold by the piece. */
    sizes: getFoamPricingRule(item.id) ? foamSizePresetsFor(item.id) : [],
    showCustomSize: Boolean(getFoamPricingRule(item.id)),
    pack: item.thickness || "",
    specs: item.specs || [],
    specLabels: catalogue?.specLabels || ["Density", "Colour", "In the set"],
    catalogue,
    /* Signature has no catalogue entry of its own; the client wants the seal on it too (14 Dec 2026). */
    noFiller: Boolean(catalogue?.noFiller) || item.id === "combo-signature",
    badge: item.badge || "",
    rating: item.rating || 0,
    reviews: item.reviews || 0,
    price,
    mrp,
    priceLabel: item.now,
    wasLabel: item.was,
    unitNote: "Sales calculator · final quote by size (inch / CFT)",
    defaultHeight: defaultFoamHeightFor(item.id),
    features: foamProductFeatures,
    imageAlt: item.alt,
    /** { src: alt } for every picture the buy box can show. */
    imageAlts: {
      ...(FOAM_LOOKS[grade] &&
        Object.fromEntries(
          Object.entries(LETTER_SETUPS).map(([l, setup], i) => [
            letterGallery[i],
            `Karmo ${String(item.name).replace(/\s*Combo Offer$/i, "")} in ${FOAM_LOOKS[grade]}, ${setup}, large red ${l}`,
          ])
        )),
      ...(item.image && { [item.image]: item.alt }),
    },
    buyboxIcons: FOAM_BUYBOX_ICONS,
    textureSrc: "/products/foam/foam-pore-texture.webp",
    pricingFamily: "foam",
  };
  if (item.id === "combo-signature") Object.assign(detail, SIGNATURE_TEXT, { description: SIGNATURE_TEXT.line });
  return withFoamOffer(detail, "set");
}

/** Every furniture grade with a density, lightest first — the scale on the detail page. */
export const FOAM_GRADE_SCALE = catalog
  .map((item) => {
    const c = FOAM_CATALOGUE[item.id];
    const density = parseFloat(c?.technical?.[0]?.value);
    if (!Number.isFinite(density)) return null;
    return {
      slug: item.id,
      name: String(item.name).replace(/\s*Foam Combo Offer$/i, ""),
      grade: c.grade,
      color: c.color,
      density,
      image: item.image,
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.density - b.density);

export function getFoamProductDetail(productId) {
  if (!productId) return null;
  const item = catalog.find((p) => p.id === productId) || contourFoams.find((p) => p.id === productId);
  if (!item) return null;
  return toDetail(item);
}

export const foamMorphSlides = [
  {
    id: "pose-01",
    src: `${PDP}/morph-pose-01.webp`,
    alt: "Relaxed seating on a sofa built with Karmo Foam",
  },
  {
    id: "pose-02",
    src: `${PDP}/morph-pose-02.webp`,
    alt: "Reading lounge on the same Karmo Foam sofa",
  },
  {
    id: "pose-03",
    src: `${PDP}/morph-pose-03.webp`,
    alt: "Deep rest on a sofa supported by Karmo Foam",
  },
];

export const foamBuildSlides = [
  {
    id: "build-01",
    src: `${PDP}/build-01.webp`,
    alt: "Sofa corner with coral Karmo Foam beside it",
    label: "Seating ready",
  },
  {
    id: "build-02",
    src: `${PDP}/build-02.webp`,
    alt: "Open-cell Karmo Foam texture close-up",
    label: "Open-cell craft",
  },
  {
    id: "build-03",
    src: `${PDP}/build-03.webp`,
    alt: "Stacked Karmo Foam grades on showroom floor",
    label: "Every grade",
  },
];

export const foamBanner = {
  bg: `${PDP}/banner-hq.webp`,
  eyebrow: "Karmo Foam",
  heading: "Density crafted to endure",
  bodyLead: "pure rubber grade",
  body:
    " — cut, tested and ready for furniture makers, footwear lines and specialty padding across Bangladesh.",
  layers: [
    { src: `${PDP}/swatches/coral.webp`, label: "Rubber grade" },
    { src: `${PDP}/swatches/blue.webp`, label: "Signature density" },
    { src: `${PDP}/swatches/rebonded.webp`, label: "Rebonded base" },
  ],
};
