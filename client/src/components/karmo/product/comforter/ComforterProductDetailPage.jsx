"use client";

import ComforterHero from "@/components/karmo/product/comforter/ComforterHero";
import ComforterStory from "@/components/karmo/product/comforter/ComforterStory";
import ProductDescription from "@/components/karmo/product/ProductDescription";
import { comforterDescription } from "@/components/karmo/product/productDescriptions";
import { VIEW_PRINTS } from "@/components/karmo/product/comforter/comforterDetailData";
import ProductPromiseStrip from "@/components/karmo/product/ProductPromiseStrip";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";
import { bandOf } from "@/components/karmo/product/productBands";

/**
 * Comforter detail. Under the icon strip it follows the Foam detail page (client, 14 Dec 2026):
 * buy box → description → promise strip → banner → three → two → five → contact (ComforterStory).
 * Ten prints have Karmo's own photos from three angles (on the bed, with the bag, folded);
 * originals in karmo-library/05-originals-masters/pillow-comforter-aesthetic-2026-12-09/Comforter.
 */
const H = "/pages/hometex";
const C = `${H}/comforter`;
const VIEWS = "/products/hometex/comforter/views";


/* Wide picture of the print itself. `right` puts the title on the right, where that photo is empty. */
const WIDE = {
  "autumn-grace": { src: `${VIEWS}/autumn-grace-wide.webp`, right: true },
  "azure-bloom": { src: `${VIEWS}/azure-bloom-wide.webp`, right: true, position: "object-[40%_65%]" },
  "crimson-royale": { src: `${C}/hero/comforter-red-damask-bags-wide-v4.webp`, right: true, position: "object-[45%_center]" },
  "floral-harmony": { src: `${VIEWS}/floral-harmony-wide.webp`, position: "object-[60%_center]" },
  "floral-reverie": { src: `${VIEWS}/floral-reverie-wide.webp` },
  "ivory-mosaic": { src: `${VIEWS}/ivory-mosaic-wide.webp` },
  "maple-springveil": { src: `${VIEWS}/maple-springveil-wide.webp`, position: "object-[70%_center]" },
  rosavelle: { src: `${H}/grey-red-floral-comforter-bedroom.webp`, position: "object-right" },
  "rose-royal": { src: `${VIEWS}/rose-royal-wide.webp` },
  "sapphire-mosaic": { src: `${VIEWS}/sapphire-mosaic-wide.webp`, position: "object-right" },
  "multi-leaves": { src: `${H}/comforter-live/leaf-room.webp`, position: "object-right" },
};
const ROOM = { src: `${H}/orange-patchwork-comforter-bedroom.webp`, alt: "Orange patchwork Karmo comforter on a bed in a warm, sunlit room", position: "object-right" };
const printId = (product) => product.slug.replace(/^comforter-/, "");

function photosOf(product, id) {
  const roll = { src: product.image, alt: product.alt };
  if (VIEW_PRINTS.has(id)) {
    return [
      { src: `${VIEWS}/${id}-bed.webp`, alt: `Karmo ${product.print} comforter spread on a bed, ${product.look}` },
      { src: `${VIEWS}/${id}-bag.webp`, alt: `Karmo ${product.print} comforter on a bed, its clear carry bag in front` },
      { src: `${VIEWS}/${id}-stack.webp`, alt: `Karmo ${product.print} comforter folded on a bed beside a lamp` },
      roll,
    ];
  }
  return [
    roll,
    { src: `${C}/rolls/${id}.webp`, alt: `Rolled Karmo ${product.print} comforter on its own, without the print name`, contain: true },
    ...(id === "multi-leaves" ? [{ src: WIDE[id].src, alt: `Karmo ${product.print} comforter on a bed against a black wall`, contain: true }] : []),
  ];
}

/** The page's design for one print (photos, wide banner, picture pair) — Admin → Products shows these as the defaults. */
export function comforterDesignOf(product) {
  const id = printId(product);
  const wide = WIDE[id];
  const banner = wide ? { position: "object-center", alt: `${product.print} comforter by Karmo across a bed, seen wide`, ...wide } : ROOM;
  const pair = VIEW_PRINTS.has(id)
    ? [
        { src: `${VIEWS}/${id}-stack.webp`, alt: `Folded ${product.print} comforter with the Karmo label on the corner` },
        { src: `${VIEWS}/${id}-bag.webp`, alt: `${product.print} comforter in a bright bedroom, packed Karmo Comforter bag at the foot of the bed` },
      ]
    : [
        { src: `${C}/rolls/${id}.webp`, alt: `${product.print} quilted microfiber comforter in a roll, showing ${product.look}`, contain: true },
        { src: `${C}/hero/teal-rose-comforter-bedroom.webp`, alt: "Teal Karmo comforter with pink roses on a bed in a bright bedroom" },
      ];
  return { photos: photosOf(product, id), banner, pair };
}

export default function ComforterProductDetailPage({ product: initial, related }) {
  const product = useLiveProduct(initial);
  if (!product) return null;
  const design = comforterDesignOf(product);
  /* Admin → Products edits: the banner merges over the design's, the photos and pair replace it. */
  const banner = product.banner ? { ...design.banner, ...product.banner } : design.banner;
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
      <ComforterHero key={product.slug} product={product} photos={product.photos?.length ? product.photos : design.photos} cart={cart} />
      <ProductDescription description={{ ...(product.descriptionPanel || comforterDescription(product)), related }} />
      <ProductPromiseStrip items={bandOf(product, "comforter", "promise").items} />
      <ComforterStory print={product.print} banner={banner} pair={product.pair?.length ? product.pair : design.pair} />
      <OrderAndContact band={bandOf(product, "comforter", "orderContact")} />
    </>
  );
}
