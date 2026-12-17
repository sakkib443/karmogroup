/**
 * HomeTex comforter catalogue. Same 18 prints as karmogroup.com/comforter,
 * with the live shop photo and the live sale price.
 * `/hometex/comforter/[slug]` resolves one of these.
 */

const IMG = "/products/hometex/comforter";

const taka = (label) => {
  const n = Number(String(label).replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/* [id, print name, what the print shows]. The third one feeds the picture alts and the page description. */
const PRINTS = [
  ["azure-bloom", "Azure Bloom", "pink roses on soft aqua"],
  ["crimson-royale", "Crimson Royale", "gold medallions on deep red"],
  ["floral-harmony", "Floral Harmony", "aqua and magenta flowers on soft pink"],
  ["floral-reverie", "Floral Reverie", "large red flowers and green leaves on white"],
  ["ivory-mosaic", "Ivory Mosaic", "grey, red, black and mustard hexagons"],
  ["maple-springveil", "Maple Springveil", "orange maple leaves on misty grey"],
  ["rosavelle", "Rosavelle", "red flowers on pale grey"],
  ["rose-royal", "Rose Royal", "pink and lilac bands with small flowers"],
  ["sapphire-mosaic", "Sapphire Mosaic", "a blue patchwork of patterned squares"],
  ["autumn-grace", "Autumn Grace", "cream flowers and blue leaves on rust orange"],
  ["golden-weave", "Golden Weave", "golden orange with brown flowers and white diamonds"],
  ["red-stripe", "Red Stripe", "white and peach petals with stripes on bright red"],
  ["black-diamond", "Black Diamond", "golden leaves on black"],
  ["multi-leaves", "Multi Leaves", "blue, yellow and cream leaves on navy"],
  ["pink-flower", "Pink Flower", "pink roses on a red and cream lace print"],
  ["blue-mandala", "Blue Mandala", "blue and green mandalas on cream"],
  ["mist-flower", "Mist Flower", "shadowy flowers on blue-grey stripes"],
  ["ivory-flower", "Ivory Flower", "pink and grey flowers on ivory"],
];

/** Prints with Karmo's own three-angle photo set (bed, bag, folded) in views/. */
export const VIEW_PRINTS = new Set(["autumn-grace", "azure-bloom", "crimson-royale", "floral-harmony", "floral-reverie", "ivory-mosaic", "maple-springveil", "rosavelle", "rose-royal", "sapphire-mosaic"]);

const row = (id, print, look) => {
  const name = `Comforter ${print}`;
  const now = "৳ 2,200";
  const was = "৳ 3,150";
  return {
    slug: `comforter-${id}`,
    id: `comforter-${id}`,
    name,
    print,
    look,
    line: "Premium Comforter",
    size: "1 piece",
    division: "hometex",
    currency: "BDT",
    was,
    now,
    price: taka(now),
    mrp: taka(was),
    image: `${IMG}/${id}.webp`,
    alt: `Karmo ${print} comforter, rolled up: ${look}`,
    seoTitle: `${print} Comforter Price in BD | Karmo Group`,
    seoDescription: `Karmo ${print} comforter in Bangladesh: ${look}. Quilted microfiber, 220 GSM filling, warm in every season.`,
    summary:
      "A Karmo premium comforter in 100% polyester microfiber. One piece, made for a warm, quiet night in every season.",
    category: "comforters",
  };
};

export const comforterCatalogue = PRINTS.map(([id, print, look]) => row(id, print, look));

/** Shape the HomeTex product grid already renders. */
export const comforterShopItems = comforterCatalogue.map((item) => ({
  id: item.slug,
  category: item.category,
  name: item.print,
  line: "Quilted microfiber, warm in every season",
  image: item.image,
  alt: item.alt,
  was: item.was,
  now: item.now,
  href: `/hometex/comforter/${item.slug}`,
  facts: ["One piece", "All season", "Microfiber"],
}));

const bySlug = new Map(comforterCatalogue.map((p) => [p.slug, p]));

export function getComforterProductSlugs() {
  return comforterCatalogue.map((p) => p.slug);
}

export function getComforterProductDetail(slug) {
  const product = bySlug.get(String(slug || ""));
  if (!product) return null;
  const at = comforterCatalogue.findIndex((p) => p.slug === product.slug);
  const related = [1, 2, 3, 4].map((step) => comforterCatalogue[(at + step) % comforterCatalogue.length]);
  const id = product.slug.replace(/^comforter-/, "");
  const views = VIEW_PRINTS.has(id) ? ["bed", "bag", "stack"].map((view) => `${IMG}/views/${id}-${view}.webp`) : [];
  return { ...product, gallery: [...views, product.image], related };
}

/** Shipping weight of one comforter. An estimate until the packed weight is confirmed. */
export const COMFORTER_WEIGHT_KG = 2.5;

/** Fixed catalogue price. The order server asks for this at checkout. */
export function quoteComforterUnit(product) {
  const total = Number(product?.price) || 0;
  return {
    ok: total > 0,
    total,
    base: Number(product?.mrp) || total,
    name: product?.name || "",
    division: "hometex",
  };
}
