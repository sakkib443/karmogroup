import { notFound } from "next/navigation";

import FoamProductDetailPage from "@/components/karmo/product/FoamProductDetailPage";
import FoamComingSoon from "@/components/karmo/product/foam/FoamComingSoon";
import {
  getContourFoamSlugs,
  getFoamProductDetail,
  getFoamProductSlugs,
} from "@/components/karmo/product/foamProductDetailData";
import { applyProductOverride, overrideFor } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { comingSoonFoams, getComingSoonFoam } from "@/data/divisions/foamComingSoon";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";
import { getShippingFacts } from "@/lib/shippingFacts.server";
import { relatedFoams } from "@/components/karmo/product/relatedProducts";

/**
 * `/foam/[slug]` — Karmo Foam product detail for one catalogue SKU, or a "Coming Soon" page
 * for a foam in foamComingSoon.js.
 */

export function generateStaticParams() {
  return [...getFoamProductSlugs(), ...getContourFoamSlugs(), ...comingSoonFoams.map((f) => f.slug)].map((slug) => ({ slug }));
}

/** The foam (or coming-soon foam) with what staff changed in Admin → Products. */
async function foamFor(slug) {
  const overrides = await getProductOverrides();
  const soonBase = getComingSoonFoam(slug);
  const base = soonBase ? null : getFoamProductDetail(slug);
  return {
    soon: soonBase && applyProductOverride(soonBase, overrideFor(overrides, "foam", soonBase.slug)),
    product: base && applyProductOverride(base, overrideFor(overrides, "foam", base.slug)),
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { soon, product } = await foamFor(slug);
  if (soon) {
    return {
      ...pageMetadata({
      title: soon.seo?.title || `Karmo ${soon.name.join(" ")} – Coming Soon`,
      description: soon.seo?.description || soon.description,
      path: `/foam/${slug}`,
      image: soon.image,
      imageAlt: soon.alt,
      }),
      /* Out of Google while there is nothing to buy; goes by itself once the foam leaves foamComingSoon.js. */
      robots: { index: false, follow: true },
    };
  }
  if (!product) {
    return { title: "Foam" };
  }
  const path = `/foam/${product.slug}`;
  const seo = seoProductForPage(path);
  return pageMetadata({
    title: product.seo?.title || seo?.title || (product.name.startsWith("Karmo ") ? product.name : `Karmo ${product.name}`),
    description: product.seo?.description || seo?.description || product.description,
    path,
    image: product.cover,
    imageAlt: product.imageAlt,
  });
}

export default async function FoamProductPage({ params }) {
  const { slug } = await params;
  const { soon, product } = await foamFor(slug);
  if (soon) {
    return (
      <>
        <JsonLd data={breadcrumbSchema([["Foam", "/foam"], ["Bed & Automotive", "/foam/bed-automotive"], [soon.name.join(" "), `/foam/${slug}`]])} />
        <FoamComingSoon foam={soon} />
      </>
    );
  }

  if (!product) notFound();

  const path = `/foam/${product.slug}`;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"], [product.title || product.name, path]]),
          productSchema({
            name: product.title || `Karmo ${product.name}`,
            description: product.seo?.description || seoProductForPage(path)?.description || product.description,
            images: [product.cover, ...product.realGallery.slice(1), ...product.letterGallery],
            sku: product.sku,
            path,
            price: product.price,
            brand: product.brand,
            category: "Foam",
            shipping: await getShippingFacts(),
          }),
        ]}
      />
      <FoamProductDetailPage product={product} related={relatedFoams(product)} />
    </>
  );
}
