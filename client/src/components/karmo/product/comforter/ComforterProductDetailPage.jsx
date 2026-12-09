"use client";

import { Banner, BuyBox, TestBand } from "@/components/karmo/product/HomeTexDetailSections";
import ProductDescription from "@/components/karmo/product/ProductDescription";
import { comforterDescription } from "@/components/karmo/product/productDescriptions";
import ProductPromiseStrip from "@/components/karmo/product/ProductPromiseStrip";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";

/**
 * Comforter detail, rebuilt 9 Dec 2026 on the pillow page's running order:
 * buy box → description → promise strip → banner → three pictures → closing banner → contact.
 * Ten prints have Karmo's own photos from three angles (on the bed, with the bag, folded);
 * originals in karmo-library/05-originals-masters/pillow-comforter-aesthetic-2026-12-09/Comforter.
 */
const H = "/pages/hometex";
const C = `${H}/comforter`;
const VIEWS = "/products/hometex/comforter/views";

const PROMISES = [
  { src: "/shared/trust/cartoon-v3/superbrand-v3.webp", scale: 0.92, title: "Quality checked", note: "Every comforter is checked before it leaves" },
  { src: "/shared/trust/cartoon-v3/delivery-fast-v1.webp", scale: 1, title: "Fast delivery", note: "Careful doorstep delivery across Bangladesh" },
  { src: "/shared/trust/cartoon-v3/natural-v2.webp", scale: 0.92, title: "Microfiber fill", note: "Soft, light warmth for every season" },
  { src: "/shared/trust/cartoon-v3/legacy-60-v2.webp", scale: 1, title: "Trusted since 1965", note: "Six decades of comfort from Karmo" },
];

/* Wide picture of the print itself. `right` puts the title on the right, where that photo is empty. */
const WIDE = {
  "autumn-grace": { src: `${VIEWS}/autumn-grace-wide.webp`, right: true },
  "azure-bloom": { src: `${VIEWS}/azure-bloom-wide.webp`, right: true, position: "object-[40%_65%]" },
  "crimson-royale": { src: `${C}/hero/comforter-red-damask-bags-wide-v4.webp`, right: true, position: "object-[45%_center]" },
  "floral-harmony": { src: `${VIEWS}/floral-harmony-wide.webp`, position: "object-[60%_center]" },
  "floral-reverie": { src: `${VIEWS}/floral-reverie-wide.webp` },
  "ivory-mosaic": { src: `${VIEWS}/ivory-mosaic-wide.webp` },
  "maple-springveil": { src: `${VIEWS}/maple-springveil-wide.webp`, position: "object-[70%_center]" },
  rosavelle: { src: `${H}/hometex-slide-red.webp`, position: "object-right" },
  "rose-royal": { src: `${VIEWS}/rose-royal-wide.webp` },
  "sapphire-mosaic": { src: `${VIEWS}/sapphire-mosaic-wide.webp`, position: "object-right" },
  "multi-leaves": { src: `${H}/comforter-live/leaf-room.webp`, position: "object-right" },
};
const ROOM = { src: `${H}/comforter.webp`, alt: "A Karmo comforter on a bed in a warm, sunlit room", position: "object-right" };
const BAGS = { src: `${C}/comforter-orange-bedroom-bags.webp`, alt: "Two blue Karmo Comforter bags beside a bed with a blue patchwork comforter", position: "object-center" };

const TOUCH = { src: `${C}/up-close/comforter-hand-floral-quilt-nologo.webp`, alt: "A hand resting on a soft quilted floral comforter", label: "Touch test · Soft to the hand" };
const SLEEP = { src: `${C}/up-close/comforter-ac-quilt-sleeping-nologo.webp`, alt: "A woman asleep under a Karmo comforter", label: "Sleep test · Warm in an AC room" };
const PILE = { src: `${H}/comfort-5.webp`, alt: "Folded Karmo comforters stacked on a white bed with feathers", label: "Loft test · Full, yet light" };

/* Prints with the three-angle photo set. */
const SHOT = new Set(["autumn-grace", "azure-bloom", "crimson-royale", "floral-harmony", "floral-reverie", "ivory-mosaic", "maple-springveil", "rosavelle", "rose-royal", "sapphire-mosaic"]);
const printId = (product) => product.slug.replace(/^comforter-/, "");

function photosOf(product, id) {
  const roll = { src: product.image, alt: product.alt };
  if (SHOT.has(id)) {
    return [
      { src: `${VIEWS}/${id}-bed.webp`, alt: `Karmo ${product.print} comforter spread on a bed` },
      { src: `${VIEWS}/${id}-bag.webp`, alt: `Karmo ${product.print} comforter on a bed with its carry bag` },
      { src: `${VIEWS}/${id}-stack.webp`, alt: `Karmo ${product.print} comforter, folded` },
      roll,
    ];
  }
  return [
    roll,
    { src: `${C}/rolls/${id}.webp`, alt: `Karmo ${product.print} comforter, rolled`, contain: true },
    ...(id === "multi-leaves" ? [{ src: WIDE[id].src, alt: `Karmo ${product.print} comforter on a bed`, contain: true }] : []),
  ];
}

export default function ComforterProductDetailPage({ product }) {
  if (!product) return null;
  const id = printId(product);
  const wide = WIDE[id];
  const banner = wide ? { position: "object-center", alt: `Karmo ${product.print} comforter on a bed`, ...wide } : ROOM;
  const third = SHOT.has(id)
    ? { src: `${VIEWS}/${id}-stack.webp`, alt: `Karmo ${product.print} comforter, folded`, label: "Loft test · Full, yet light" }
    : PILE;
  const cart = {
    id: product.slug,
    productId: product.slug,
    name: product.name,
    price: product.price,
    mrp: product.mrp,
    image: product.image,
    category: "hometex",
    size: product.size,
  };
  return (
    <>
      <BuyBox
        key={product.slug}
        crumb={{ href: "/hometex/comforter", label: "Comforter" }}
        title={`${product.print} Comforter`}
        price={product.price}
        was={product.mrp}
        summary="Soft, light and warm. A quilted microfiber comforter for winter nights and air-conditioned rooms."
        photos={photosOf(product, id)}
        specs={[["Design", product.print], ["Fabric", "Polyester microfiber"], ["Filling", "220 GSM microfiber"], ["In the pack", "1 comforter"]]}
        cart={cart}
      />
      <ProductDescription description={comforterDescription(product)} />
      <ProductPromiseStrip items={PROMISES} />
      <Banner image={banner} right={banner.right} title={["Warm nights,", "soft mornings"]} />
      <TestBand square lead="Touch it. Sleep in it." accent="Feel the warmth." tests={[TOUCH, SLEEP, third]} />
      <Banner image={BAGS} ratio="aspect-[4/3] sm:aspect-[1839/855]" />
      <OrderAndContact />
    </>
  );
}
