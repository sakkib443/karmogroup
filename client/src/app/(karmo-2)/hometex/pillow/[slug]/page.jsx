import { notFound } from "next/navigation";

import PillowProductDetailPage from "@/components/karmo/product/pillow/PillowProductDetailPage";
import {
  getPillowProductDetail,
  getPillowProductSlugs,
} from "@/components/karmo/product/pillow/pillowDetailData";
import { applyProductOverride, overrideFor } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";
import { getShippingFacts } from "@/lib/shippingFacts.server";
import { relatedPillows } from "@/components/karmo/product/relatedProducts";

/* The three sizes in the client's SEO list use its wording; every other size has its own. */
const seoOf = (product) => ({ ...(seoProductForPage(`/hometex/pillow/${product.slug}`) || product.seo), ...product.seoEdit });

/** The pillow with what staff changed in Admin → Products; its size chips carry their own edited prices. */
async function pillowFor(slug) {
  const base = getPillowProductDetail(slug);
  if (!base) return null;
  const overrides = await getProductOverrides();
  const edit = overrideFor(overrides, "pillow", base.slug);
  const product = applyProductOverride(base, edit);
  if (product === base && !Object.keys(overrides).length) return base;
  const sizes = (product.sizes || []).map((s) => {
    const p = Number(overrideFor(overrides, "pillow", s.slug)?.price);
    return p > 0 ? { ...s, price: p } : s;
  });
  return { ...product, sizes, seoEdit: edit?.seo };
}

export function generateStaticParams() {
  return getPillowProductSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await pillowFor(slug);
  if (!product) return { title: "Pillow — Karmo Group" };
  const { title, description } = seoOf(product);
  return pageMetadata({ title, description, path: `/hometex/pillow/${product.slug}`, image: product.image, imageAlt: product.alt });
}

export default async function PillowProductPage({ params }) {
  const { slug } = await params;
  const product = await pillowFor(slug);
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
