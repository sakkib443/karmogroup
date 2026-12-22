import { notFound } from "next/navigation";

import ProductDetailPage from "@/components/karmo/product/ProductDetailPage";
import {
  getMattressPageSlugs,
  getMattressProductByPageSlug,
} from "@/components/karmo/product/productDetailData";
import { applyProductOverride, overrideFor } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";
import { getShippingFacts } from "@/lib/shippingFacts.server";
import { relatedMattresses } from "@/components/karmo/product/relatedProducts";

/**
 * `/mattress/[slug]` — Matrexx product detail for one catalogue SKU.
 */

export function generateStaticParams() {
  return getMattressPageSlugs().map((slug) => ({ slug }));
}

/** The mattress with what staff changed in Admin → Products (nothing changed = the code's own). */
async function productFor(slug) {
  const base = getMattressProductByPageSlug(slug);
  return base && applyProductOverride(base, overrideFor(await getProductOverrides(), "mattress", base.slug));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await productFor(slug);
  if (!product) {
    return { title: "Mattress" };
  }
  const path = product.href;
  const seo = seoProductForPage(path);
  return pageMetadata({
    title: product.seo?.title || seo?.title || product.name,
    description: product.seo?.description || seo?.description || product.description,
    path,
    image: product.cover,
    imageAlt: product.imageAlt,
  });
}

export default async function MattressProductPage({ params }) {
  const { slug } = await params;
  const product = await productFor(slug);
  if (!product) notFound();

  const path = product.href;
  const shipping = await getShippingFacts();
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Mattress", "/mattress"], [product.name, path]]),
          productSchema({
            name: product.name,
            description: product.seo?.description || seoProductForPage(path)?.description || product.description,
            images: [product.cover, ...product.realGallery.slice(1), ...product.letterGallery],
            sku: product.sku,
            path,
            price: product.price,
            brand: product.brand,
            category: "Mattress",
            shipping,
          }),
        ]}
      />
      <ProductDetailPage product={product} related={relatedMattresses(product)} />
    </>
  );
}
