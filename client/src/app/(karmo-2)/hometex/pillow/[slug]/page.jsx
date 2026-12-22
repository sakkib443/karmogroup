import { notFound } from "next/navigation";

import PillowProductDetailPage from "@/components/karmo/product/pillow/PillowProductDetailPage";
import {
  getPillowProductDetail,
  getPillowProductSlugs,
} from "@/components/karmo/product/pillow/pillowDetailData";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";
import { getShippingFacts } from "@/lib/shippingFacts.server";
import { relatedPillows } from "@/components/karmo/product/relatedProducts";

/* The three sizes in the client's SEO list use its wording; every other size has its own. */
const seoOf = (product) => seoProductForPage(`/hometex/pillow/${product.slug}`) || product.seo;

export function generateStaticParams() {
  return getPillowProductSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = getPillowProductDetail(slug);
  if (!product) return { title: "Pillow — Karmo Group" };
  const { title, description } = seoOf(product);
  return pageMetadata({ title, description, path: `/hometex/pillow/${product.slug}`, image: product.image, imageAlt: product.alt });
}

export default async function PillowProductPage({ params }) {
  const { slug } = await params;
  const product = getPillowProductDetail(slug);
  if (!product) notFound();
  const path = `/hometex/pillow/${product.slug}`;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Pillow", "/hometex/pillow"], [product.name, path]]),
          productSchema({ name: `Karmo ${product.name}`, description: product.summary, images: product.gallery, sku: product.slug, path, price: product.price, category: product.kind === "cushion" ? "Cushion" : "Pillow", shipping: await getShippingFacts() }),
        ]}
      />
      <PillowProductDetailPage product={product} related={relatedPillows(product)} />
    </>
  );
}
