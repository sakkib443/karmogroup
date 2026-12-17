"use client";

import ComforterHero from "@/components/karmo/product/comforter/ComforterHero";
import ComforterStory from "@/components/karmo/product/comforter/ComforterStory";
import ProductDescription from "@/components/karmo/product/ProductDescription";
import { comforterDescription } from "@/components/karmo/product/productDescriptions";
import ProductPromiseStrip from "@/components/karmo/product/ProductPromiseStrip";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";

/**
 * Comforter detail. Under the icon strip it follows the Foam detail page (client, 14 Dec 2026):
 * buy box → description → promise strip → banner → three → two → five → contact (ComforterStory).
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
  const pair = SHOT.has(id)
    ? [
        { src: `${VIEWS}/${id}-stack.webp`, alt: `Karmo ${product.print} comforter, folded` },
        { src: `${VIEWS}/${id}-bag.webp`, alt: `Karmo ${product.print} comforter on a bed with its carry bag` },
      ]
    : [
        { src: `${C}/rolls/${id}.webp`, alt: `Karmo ${product.print} comforter, rolled`, contain: true },
        { src: `${C}/hero/comforter-teal-rose-bedroom-soft.webp`, alt: "A Karmo comforter on a bed in a bright bedroom" },
      ];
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
      <ComforterHero key={product.slug} product={product} photos={photosOf(product, id)} cart={cart} />
      <ProductDescription description={comforterDescription(product)} />
      <ProductPromiseStrip items={PROMISES} />
      <ComforterStory print={product.print} banner={banner} pair={pair} />
      <OrderAndContact />
    </>
  );
}
