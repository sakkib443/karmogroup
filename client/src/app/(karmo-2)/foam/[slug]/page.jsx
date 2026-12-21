import { notFound } from "next/navigation";

import FoamProductDetailPage from "@/components/karmo/product/FoamProductDetailPage";
import FoamComingSoon from "@/components/karmo/product/foam/FoamComingSoon";
import {
  getContourFoamSlugs,
  getFoamProductDetail,
  getFoamProductSlugs,
} from "@/components/karmo/product/foamProductDetailData";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { comingSoonFoams, getComingSoonFoam } from "@/data/divisions/foamComingSoon";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, productSchema } from "@/lib/schema";

/**
 * `/foam/[slug]` — Karmo Foam product detail for one catalogue SKU, or a "Coming Soon" page
 * for a foam in foamComingSoon.js.
 */

export function generateStaticParams() {
  return [...getFoamProductSlugs(), ...getContourFoamSlugs(), ...comingSoonFoams.map((f) => f.slug)].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const soon = getComingSoonFoam(slug);
  if (soon) {
    return pageMetadata({
      title: `Karmo ${soon.name.join(" ")} – Coming Soon`,
      description: soon.description,
      path: `/foam/${slug}`,
      image: soon.image,
      imageAlt: soon.alt,
    });
  }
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
  const soon = getComingSoonFoam(slug);
  if (soon) {
    return (
      <>
        <JsonLd data={breadcrumbSchema([["Foam", "/foam"], ["Bed & Automotive", "/foam/bed-automotive"], [soon.name.join(" "), `/foam/${slug}`]])} />
        <FoamComingSoon foam={soon} />
      </>
    );
  }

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
