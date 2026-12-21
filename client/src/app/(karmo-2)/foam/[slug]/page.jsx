import { notFound } from "next/navigation";

import FoamProductDetailPage from "@/components/karmo/product/FoamProductDetailPage";
import {
  getContourFoamSlugs,
  getFoamProductDetail,
  getFoamProductSlugs,
} from "@/components/karmo/product/foamProductDetailData";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";

/**
 * `/foam/[slug]` — Karmo Foam product detail for one catalogue SKU.
 */

export function generateStaticParams() {
  return [...getFoamProductSlugs(), ...getContourFoamSlugs()].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = getFoamProductDetail(slug);
  if (!product) {
    return { title: "Foam" };
  }
  const path = `/foam/${product.slug}`;
  const seo = seoProductForPage(path);
  return pageMetadata({
    title: seo?.title || `Karmo ${product.name}`,
    description: seo?.description || product.description,
    path,
    image: product.cover,
    imageAlt: product.imageAlt,
  });
}

export default async function FoamProductPage({ params }) {
  const { slug } = await params;
  const product = getFoamProductDetail(slug);
  if (!product) notFound();

  const path = `/foam/${product.slug}`;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"], [product.title || product.name, path]]),
          productSchema({
            name: product.title || `Karmo ${product.name}`,
            description: seoProductForPage(path)?.description || product.description,
            images: [product.cover, ...product.realGallery.slice(1), ...product.letterGallery],
            sku: product.sku,
            path,
            price: product.price,
            brand: product.brand,
            category: "Foam",
          }),
        ]}
      />
      <FoamProductDetailPage product={product} />
    </>
  );
}
