/**
 * Matrexx / Mattress product-detail data.
 *
 * `/mattress/[slug]` resolves a catalogue SKU from the mattress division list.
 * Without a match, returns null (route calls notFound).
 */

import mattress from "@/data/divisions/mattress";
import {
  defaultHeightFor,
  quoteMattressPrice,
  sizePresetsFor,
} from "@/components/karmo/product/mattressPricing";
import { MATTRESS_LAYERS } from "@/components/karmo/product/mattressLayers";

export {
  quoteMattressPrice,
  sizePresetsFor,
  DISCOUNT_OPTIONS,
  getPricingRule,
} from "@/components/karmo/product/mattressPricing";

const VID = "/products/videos";
const FILMS = "/products/mattress/films";

/** Short test clips. The first two play in the build band on every mattress page. */
export const productFeatures = [
  {
    id: "stillness",
    title: "Undisturbed sleep",
    body: "A steel ball dropped on the surface settles where it lands — a calm, stable top that keeps movement from travelling across the bed.",
    video: `${VID}/ball-drop.mp4`,
    poster: `${VID}/ball-drop-poster.webp`,
  },
  {
    id: "durability",
    title: "Tested to last",
    body: "Pressed again and again on a test rig, so the comfort layers keep their shape and support for years of everyday use.",
    video: `${VID}/pressure-press.mp4`,
    poster: `${VID}/durability-test-poster.webp`,
  },
];

/**
 * Feature bands — shown on a mattress page only when they apply
 * (`only` lists the products that carry that feature).
 */
export const productFeatureBands = [
  {
    id: "pocket",
    title: "Individually pocketed springs",
    body: "Each coil sits in its own fabric pocket and moves on its own, so support follows the shape of your body and a partner's movement stays on their side.",
    video: `${VID}/pocket-springs.mp4`,
    poster: `${VID}/pocket-springs-poster.webp`,
    only: ["pillow-top-pocket-spring", "euro-top-pocket-spring"],
  },
];

/* ─── Inside the mattress — the cross-section band under the icon strip ─── */

/**
 * One picture and one short copy deck for every mattress page. The picture carries
 * no text; ProductInside draws one line per layer to a numbered label, top layer first.
 */
const INSIDE_BUILD = {
  image: "/products/mattress/inside/exploded-display.webp",
  width: 1774,
  height: 887,
  /* Same picture with 16% of soft haze added above and below, so a tall screen can be
     filled without stretching or zooming it. */
  imageTall: "/products/mattress/inside/exploded-display-tall.webp",
  extend: 16,
  alt: "Exploded view of a Karmo mattress in a sunlit bedroom: quilted cover, wave comfort foam, moisture-proof layer, transition layer, pocket springs and base",
  title: "Inside every",
  accent: "Karmo mattress",
  layers: [
    { title: "Quilted knitted cover", body: "Soft, breathable, skin-friendly" },
    { title: "3D wave foam", body: "Eases pressure points" },
    { title: "Moisture-proof layer", body: "Stays fresh and dry" },
    { title: "Transition layer", body: "Balances support and comfort" },
    { title: "Pocket springs", body: "Strong, motion-free support" },
    { title: "Support base", body: "Stable and long-lasting" },
  ],
};

/** "What's Inside" in the Description panel lists the product's own layers (mattressLayers.js); a layer used twice is named once. */
function buildFor(id) {
  const seen = new Map();
  for (const layer of MATTRESS_LAYERS[id]?.layers || []) {
    const hit = seen.get(layer.title);
    if (hit) hit.count += 1;
    else seen.set(layer.title, { title: layer.title, body: layer.note, count: 1 });
  }
  return {
    ...INSIDE_BUILD,
    layers: [...seen.values()].map(({ title, body, count }) => ({ title: count > 1 ? `${title} × ${count}` : title, body })),
  };
}

/**
 * Each product's own film, matched to its cover fabric. Plays from the gallery
 * thumbnail and as the full-width film band further down the page.
 * king / prestige / topper / euro top / pillow top / bonnell are the shoot as filmed;
 * imperial (brighter blue) and orthopedic (warm rust) are colour-graded from the
 * closest fabric, since no clip was shot in those prints.
 */
/* Heading over each film — from the client's tagline PDFs (karmo-library/01-taglines), word for word. */
const FILM_HEADINGS = {
  king: "Comfort Worth Every Taka.",
  prestige: "Two Comforts. One Mattress.",
  orthopedic: "Designed for Perfect Posture.",
  "imperial-eurotop": "Experience True Euro Comfort.",
  "bonnell-spring": "Spring Comfort. Lasting Quality.",
  "pillow-top-pocket-spring": "Feel the Power of Perfect Springs.",
  "euro-top-pocket-spring": "Pocket Spring Power, Euro Top Softness.",
  topper: "Sleep Well, Live Well",
};
const FILM_BY_ID = Object.fromEntries(
  Object.entries(FILM_HEADINGS).map(([id, heading]) => [
    id,
    /* Every film is cut to four shots (shots 1, 2, 3 + the quilting close-up; euro top: corner, pattern, hand press, quilting). ?v= makes browsers fetch the new file after a re-cut. */
    { src: `${VID}/film-${id}.mp4?v=cut4`, poster: `${FILMS}/${id}.webp`, heading },
  ])
);

/**
 * The "Inside every Karmo mattress" band and the three-part comfort band under it are FIXED:
 * the same clips on every mattress page (client's rule, 22 Nov 2026). Clips are cut from the
 * king film and the red mattress film (public/products/videos/inside/):
 *   pan   — red floral cloth, camera moving across it      (left, top)
 *   press — a hand pressing the red floral cloth           (three-part band, left)
 *   feet  — feet and water bottle on the same navy cloth    (right, top)
 *           The bottle is held still by editing (client, 20 Dec 2026), so the clip is no longer named a
 *           test: in the real take, feet-for-king.mp4, the bottle rocks a little.
 */
export const INSIDE_CLIPS = {
  pan: { src: `${VID}/inside/pan-green-leaf.mp4`, label: "Quilted cover · Close-up" }, /* the Green Leaf cloth laid on the pan-red.mp4 shot, feather and all (client, 20 Dec 2026); was pan-blue.mp4 */
  press: { src: `${VID}/inside/press-for-king.mp4`, label: "Hand-press test · Soft to the touch" },
  feet: { src: `${VID}/inside/feet-bottle-still-v2.mp4`, label: "Comfort underfoot" },
};

/** Cover fabrics — the full set of 13 (client, 23 Nov 2026), shown 7 + 6 on every mattress
    page. Made from the originals in /pages/mattress/favrics (480px WebP squares).
    Earlier set: /products/common/fabrics/fabric1…6.webp */
const FAB = "/products/mattress/fabrics";
export const fabricOptions = [
  { id: "9-9r", label: "9-9R", pattern: "red with gold flowers", image: `${FAB}/9-9r.webp` },
  { id: "19-2b", label: "19-2B", pattern: "blue with white flowers", image: `${FAB}/19-2b.webp` },
  { id: "alpona", label: "Alpona", pattern: "black and white scrollwork", image: `${FAB}/alpona.webp` },
  { id: "blue-3", label: "Blue-3", pattern: "royal blue with turquoise flowers", image: `${FAB}/blue-3.webp` },
  { id: "green-leaf", label: "Green Leaf", pattern: "dark green with pink roses", image: `${FAB}/green-leaf.webp` },
  { id: "l-white", label: "L. White", pattern: "white with teal leaves", image: `${FAB}/l-white.webp` },
  { id: "nakshi-kalas", label: "Nakshi Kalas", pattern: "grey and yellow damask", image: `${FAB}/nakshi-kalas.webp` },
  { id: "navy-blue", label: "Navy Blue", pattern: "navy with pink and white flowers", image: `${FAB}/navy-blue.webp` },
  { id: "off-white-02", label: "Off White 02", pattern: "off-white with red roses", image: `${FAB}/off-white-02.webp` },
  { id: "off-white", label: "Off White", pattern: "off-white with blue flowers", image: `${FAB}/off-white.webp` },
  { id: "pink", label: "Pink", pattern: "cream with deep pink roses", image: `${FAB}/pink.webp` },
  { id: "red-wf", label: "Red-WF", pattern: "red with white flowers", image: `${FAB}/red-wf.webp` },
  { id: "yellow-rose", label: "Yellow Rose", pattern: "brown check with orange roses", image: `${FAB}/yellow-rose.webp` },
];

/**
 * A swatch on the buy box shows the shared bedroom render in that cloth (d-01…d-09,
 * also in the gallery). Every mattress but the topper. A swatch with no render of its
 * own (Alpona, Green-Leaf) goes back to the product's cover.
 */
const OLD_FABRIC_RENDERS = [
  "/products/mattress/d-03.webp",
  "/products/mattress/d-04.webp",
  "/products/mattress/d-08.webp",
  "/products/mattress/d-07.webp",
];
/** Each of the 13 swatches opens its own bedroom photo in that cloth (client, 24 Nov 2026).
    1100px WebP, about 120 KB each, preloaded on the page so a click swaps at once. */
const FABRIC_RENDERS = Object.fromEntries(
  fabricOptions.map((f) => [f.id, `/products/mattress/fabric-scenes/${f.id}.webp`])
);
/** Each mattress's own bedroom photos per cloth (client, 26 Nov 2026). The first three mattresses
    (King, Prestige, Orthopedic) share one set of ten; Imperial Euro Top has its own ten. A cloth
    with no photo here falls back to the shared set (FABRIC_RENDERS). */
const scenesIn = (folder, ids) => Object.fromEntries(ids.map((id) => [id, `/products/mattress/fabric-scenes/${folder}/${id}.webp`]));
/* Alpona and Blue-3 in the King room, and a new L. White (client, 2 Jan 2027). */
const KING_FABRIC_RENDERS = scenesIn("king", ["red-wf", "yellow-rose", "pink", "navy-blue", "l-white", "nakshi-kalas", "9-9r", "19-2b", "off-white", "off-white-02", "alpona", "blue-3"]);
/* Yellow Rose (second take) and Nakshi Kalas — used on the 3rd and 4th mattresses (client, 26 Nov 2026). */
const IMPERIAL_EXTRA = {
  "yellow-rose": "/products/mattress/fabric-scenes/imperial-eurotop/yellow-rose-v2.webp",
  "nakshi-kalas": "/products/mattress/fabric-scenes/imperial-eurotop/nakshi-kalas.webp",
};
const FABRIC_RENDERS_BY_ID = {
  king: KING_FABRIC_RENDERS,
  prestige: KING_FABRIC_RENDERS,
  /* Bonnell Spring: its own bedroom photo for every one of the 13 cloths (client, 28 Nov 2026),
     from /pages/mattress/favrics/Bonnell Spring Mattress 13 (01…13 in swatch order).
     Before: the King set. */
  "bonnell-spring": scenesIn("bonnell-spring", fabricOptions.map((f) => f.id)),
  /* Orthopedic: the King set, with Imperial's Yellow Rose and Nakshi Kalas (client, 26 Nov 2026). */
  orthopedic: { ...KING_FABRIC_RENDERS, "yellow-rose": IMPERIAL_EXTRA["yellow-rose"], "nakshi-kalas": IMPERIAL_EXTRA["nakshi-kalas"] },
  "imperial-eurotop": {
    ...scenesIn("imperial-eurotop", ["19-2b", "9-9r", "off-white", "off-white-02", "pink", "red-wf", "navy-blue", "l-white"]),
    ...IMPERIAL_EXTRA,
  },
};

/** @deprecated Prefer sizePresetsFor(slug) — kept for older imports. */
export const sizePresets = sizePresetsFor("euro-top-pocket-spring");

/** @deprecated Prefer quoteMattressPrice(slug, dims). */
export function estimateMattressPrice(basePrice, w, l, h) {
  const quote = quoteMattressPrice("euro-top-pocket-spring", {
    width: w,
    length: l,
    height: h,
    discountPct: 0,
  });
  if (quote.ok) return quote.total;
  if (!basePrice) return 0;
  return Math.round(Number(basePrice) || 0);
}

export const REF_AREA = 60 * 80;
export const REF_HEIGHT = 9;

export function formatTaka(n) {
  if (!n || !Number.isFinite(n)) return "৳ —";
  return `৳ ${Math.round(n).toLocaleString("en-BD")}`;
}

function parseTaka(label) {
  if (!label) return 0;
  const n = Number(String(label).replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

const catalog = mattress.products?.items || [];

/**
 * The K-A-R-M-O strip down the left of the main picture — one shared set, the
 * same five pictures on every mattress page (big red letters, one per picture).
 */
export const KARMO_LETTER_GALLERY = ["K", "A", "R", "M", "O"].map(
  (letter) => `/products/mattress/karmo-letters/letter-${letter}.webp`
);

/** Per-product K-A-R-M-O strips — the letters on a mattress in that product's own fabric. */
const lettersIn = (folder, name) =>
  ["K", "A", "R", "M", "O"].map(
    (letter) => `/products/mattress/karmo-letters/${folder}/karmo-${name}-mattress-letter-${letter.toLowerCase()}.webp`
  );
/* New K-A-R-M-O sets from /pages/mattress/mattress left side iamge karmo (client, 25 Nov 2026).
   Earlier: eurotop, bonnell, pillowtop folders; King, Prestige, Orthopedic and Imperial used the shared set.
   King, Prestige and Orthopedic were given the same five pictures ("classic"). The topper keeps the shared set. */
const CLASSIC_LETTERS = lettersIn("classic", "foam");
const LETTERS_BY_ID = {
  king: CLASSIC_LETTERS,
  prestige: CLASSIC_LETTERS,
  orthopedic: CLASSIC_LETTERS,
  "imperial-eurotop": lettersIn("imperial", "imperial-euro-top"),
  "euro-top-pocket-spring": lettersIn("eurotop-v2", "euro-top-pocket-spring"),
  "bonnell-spring": lettersIn("bonnell-v2", "bonnell-spring"),
  "pillow-top-pocket-spring": lettersIn("pillowtop-v2", "pillow-top-pocket-spring"),
};

/* What each plate shows, for its alt text: the same five poses on every set, each on its own cloth. */
const LETTER_POSES = {
  K: "a woman sitting on it with a coffee mug",
  A: "a woman on it with a laptop and a cup",
  R: "a woman jumping on it",
  M: "a mother and daughter hugging on it",
  O: "a woman meditating on it",
};
const DAMASK = "grey and yellow damask";
const CLASSIC_CLOTHS = [DAMASK, "red and gold floral", "green leaf print", "navy blue floral", "brown and orange floral"];
const LETTER_CLOTHS = {
  king: CLASSIC_CLOTHS,
  prestige: CLASSIC_CLOTHS,
  orthopedic: CLASSIC_CLOTHS,
  "imperial-eurotop": ["navy floral", "red and gold floral", "cream with red flowers", "red with white flowers", "dark blue floral"],
  "euro-top-pocket-spring": [DAMASK, "navy floral", "red with white flowers", "white with blue flowers", "teal leaf print"],
  "bonnell-spring": ["red with white flowers", DAMASK, "green leaf print", "navy blue floral", "brown and orange floral"],
  "pillow-top-pocket-spring": ["teal leaf print", "cream with red flowers", "white with red roses", "white with blue flowers", "red with white flowers"],
  topper: [DAMASK, "red and gold floral", "green leaf print", "red with white flowers", "navy floral"],
};

/** King — bottom row: catalogue thumb first, then fresh multi-angle shots. */
export const KING_REAL_GALLERY = [
  "/pages/mattress/divisions/karmo-king-mattress-sage-green-bedroom.webp",
  "/products/mattress/king-gallery/karmo-king-mattress-front-corner.webp",
  "/products/mattress/king-gallery/karmo-king-mattress-side-view.webp",
  "/products/mattress/king-gallery/karmo-king-mattress-corner-label-close-up.webp",
];

const SHARED_ROOM_SHOT = "/products/mattress/karmo-euro-top-mattress-green-pillows-wood-bed.webp";

/** Alt text of the gallery pictures that are not a catalogue photo. */
const GALLERY_ALTS = {
  [KING_REAL_GALLERY[1]]: "Karmo King Mattress in navy fabric with blue flowers, seen from the front corner",
  [KING_REAL_GALLERY[2]]: "Side view of the Karmo King Mattress with white piping and the Karmo label",
  [KING_REAL_GALLERY[3]]: "Close-up of the Karmo label and quilted corner of the Karmo King Mattress",
  [SHARED_ROOM_SHOT]: "Karmo mattress in grey and yellow damask with green pillows on a carved wood base",
};

const REAL_BY_ID = {
  king: KING_REAL_GALLERY,
};

/** Shared detail renders (d-01…d-09) for the gallery row. The four a swatch shows
    (FABRIC_RENDERS) are left out — they appear only when that fabric is clicked. */
export const SHARED_DETAIL_SHOTS = Array.from(
  { length: 9 },
  (_, i) => `/products/mattress/d-${String(i + 1).padStart(2, "0")}.webp`
).filter((src) => !OLD_FABRIC_RENDERS.includes(src));

export function getMattressProductSlugs() {
  return catalog.map((p) => p.id);
}

const pageSlug = (item) => item.href.split("/").pop();

/** The last part of every mattress page's address, e.g. "karmo-king-mattress". */
export const getMattressPageSlugs = () => catalog.map(pageSlug);

function buildRealGallery(item) {
  if (item.gallery?.length) return item.gallery;
  /* The product's own shots only. The d-01…d-09 detail renders are not in this row —
     the fabric swatches show them (FABRIC_RENDERS). */
  const base = REAL_BY_ID[item.id]
    ? REAL_BY_ID[item.id]
    : [item.image, item.imageHover, SHARED_ROOM_SHOT].filter(Boolean);
  return [...new Set(base)];
}

/** Alt text for every picture the buy box can show: { src: alt }, with the product named. */
function altsFor(item, letterGallery, fabrics) {
  const { name } = item;
  /* The topper page borrows plates photographed on a full mattress, so they are not called a topper. */
  const plateName = item.id === "topper" ? "Karmo mattress" : name;
  const cloths = LETTER_CLOTHS[item.id] || LETTER_CLOTHS.topper;
  return {
    ...GALLERY_ALTS,
    ...Object.fromEntries(
      Object.entries(LETTER_POSES).map(([letter, pose], i) => [letterGallery[i], `${plateName} in ${cloths[i]}, ${pose}, large red ${letter}`])
    ),
    ...Object.fromEntries(fabrics.filter((f) => f.scene).map((f) => [f.scene, `${name} in ${f.label} fabric, ${f.pattern}, in a bedroom`])),
    ...(item.imageHover && { [item.imageHover]: item.hoverAlt || name }),
    ...item.galleryAlts,
    ...(item.image && { [item.image]: item.alt }),
  };
}

/** The Description panel of a product that has its own brochure page: the brochure's words, not the shared mattress deck. */
function brochurePanel(item) {
  const b = item.brochure;
  return {
    title: item.name,
    intro: b.about,
    sections: [
      { heading: b.listTitle, items: b.list.map((text) => ({ text })) },
      { heading: "Features", items: b.features.map((text) => ({ text })) },
      ...(b.chips ? [{ heading: b.chips.title, items: b.chips.items.map((text) => ({ text })) }] : []),
      {
        heading: "Size and price",
        items: [
          { label: "Brand", text: "Karmo" },
          { label: "Thickness", text: "2 inch" },
          { label: b.sizeTitle, text: b.sizes.map(([, size]) => size).join(" · ") },
          { label: "Details", text: (item.specs || []).join(" · ") },
          { label: "Price", text: item.now ? (item.was && item.was !== item.now ? `${item.now} (regular ${item.was})` : item.now) : "Price on call" },
        ],
      },
    ],
  };
}

function toDetail(item) {
  const price = parseTaka(item.now);
  const mrp = parseTaka(item.was) || price;
  const realGallery = buildRealGallery(item);
  /* A plain product (the folding mattress) has one cover and no quilting cloth: no K-A-R-M-O plates, no swatches. */
  const letterGallery = item.plain ? [] : LETTERS_BY_ID[item.id] || KARMO_LETTER_GALLERY;
  /* PDP opens on the catalogue thumbnail (first real gallery shot). */
  const cover = item.image || realGallery[0] || letterGallery[0];
  const fabrics = item.plain
    ? []
    : item.id === "topper"
      ? fabricOptions
      : fabricOptions.map((fabric) => ({
          ...fabric,
          scene: FABRIC_RENDERS_BY_ID[item.id]?.[fabric.id] || FABRIC_RENDERS[fabric.id] || cover,
        }));

  return {
    slug: item.id,
    /** The page's address; `slug` is the id that prices, carts and orders go by. */
    href: item.href,
    sku: `KM-${String(item.id).toUpperCase().slice(0, 12)}`,
    division: "Mattress",
    divisionHref: "/mattress",
    brand: "Matrexx",
    name: item.name,
    line: item.line || "Karmo Matrexx — crafted for nights that last",
    description:
      item.line ||
      "Luxury in sensational comfort — engineered for peaceful, healthy sleep. Anti-allergic, ergonomically shaped, and tested one by one.",
    /** Its own brochure page (folding, topper): shown by MattressBrochureBand, and in the Description panel. */
    brochure: item.brochure || null,
    ...(item.brochure && { descriptionPanel: brochurePanel(item) }),
    category: item.category || "mattress",
    /** This product's own words for a band shared by all mattresses (productBands.js). */
    ...(item.bands && { bands: item.bands }),
    firmness:
      item.firmness ||
      (item.specs || []).find((s) =>
        /soft|firm|medium/i.test(String(s))
      ) || "Medium Firm",
    /** Default large image — catalogue thumbnail / first bottom thumb. */
    cover,
    /** Vertical K-A-R-M-O strip. */
    letterGallery,
    /** Horizontal real-product row under the main frame. */
    realGallery,
    /** Legacy combined list (buy-box still works if anything reads `gallery`). */
    gallery: realGallery,
    fabrics,
    /** Lay the 13 swatches out as a bigger 7-column grid (7 + 6). */
    fabricGrid: true,
    densities: null,
    colors: null,
    sizes: sizePresetsFor(item.id),
    showCustomSize: true,
    price,
    mrp,
    priceLabel: item.now,
    wasLabel: item.was,
    unitNote: "Sales calculator · final quote by size (inch)",
    defaultHeight: defaultHeightFor(item.id),
    features: productFeatures,
    /** Own product film (or null) — first thumb in the gallery row. */
    film: FILM_BY_ID[item.id] || null,
    /** Fixed clips for the Inside-every-Karmo-mattress band — identical on every mattress page. */
    insideClips: INSIDE_CLIPS,
    /** Cross-section band — the same picture and layers on every page. */
    build: buildFor(item.id),
    shortName: item.shortName || item.name,
    thickness: item.thickness,
    specs: item.specs || [],
    /** Feature bands that apply to this mattress. */
    featureBands: productFeatureBands.filter((f) => !f.only || f.only.includes(item.id)),
    imageAlt: item.alt,
    imageAlts: altsFor(item, letterGallery, fabrics),
  };
}

const DEFAULT_ID = "euro-top-pocket-spring";

export function getMattressProductDetail(productId) {
  if (!productId) return null;
  const item = catalog.find((p) => p.id === productId);
  if (!item) return null;
  return toDetail(item);
}

/** The mattress shown at /mattress/<slug>, or null. */
export function getMattressProductByPageSlug(slug) {
  const item = catalog.find((p) => pageSlug(p) === slug);
  return item ? toDetail(item) : null;
}

/** Default Matrexx PDP (legacy `/product-detail` redirect target). */
export function getSharedProductDetail() {
  return getMattressProductDetail(DEFAULT_ID);
}

export const sharedProductDetail = getMattressProductDetail(DEFAULT_ID);
