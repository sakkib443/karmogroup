import { notFound } from "next/navigation";

import ProductDetailPage from "@/components/karmo/product/ProductDetailPage";
import {
  getMattressProductDetail,
  getMattressProductSlugs,
} from "@/components/karmo/product/productDetailData";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";

/**
 * `/mattress/[slug]` — Matrexx product detail for one catalogue SKU.
 */

export function generateStaticParams() {
  return getMattressProductSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = getMattressProductDetail(slug);
  if (!product) {
    return { title: "Mattress" };
  }
  const path = `/mattress/${product.slug}`;
  const seo = seoProductForPage(path);
  return pageMetadata({
    title: seo?.title || `Karmo ${product.name}`,
    description: seo?.description || product.description,
    path,
    image: product.cover,
    imageAlt: product.imageAlt,
  });
}

export default async function MattressProductPage({ params }) {
  const { slug } = await params;
  const product = getMattressProductDetail(slug);
  if (!product) notFound();

  const path = `/mattress/${product.slug}`;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Mattress", "/mattress"], [product.name, path]]),
          productSchema({
            name: `Karmo ${product.name}`,
            description: seoProductForPage(path)?.description || product.description,
            images: [product.cover, ...product.realGallery.slice(1), ...product.letterGallery],
            sku: product.sku,
            path,
            price: product.price,
            brand: product.brand,
            category: "Mattress",
          }),
        ]}
      />
      <ProductDetailPage product={product} />
    </>
  );
}
