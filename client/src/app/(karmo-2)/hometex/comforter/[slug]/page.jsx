import { notFound } from "next/navigation";

import ComforterProductDetailPage from "@/components/karmo/product/comforter/ComforterProductDetailPage";
import {
  getComforterProductDetail,
  getComforterProductSlugs,
} from "@/components/karmo/product/comforter/comforterDetailData";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { breadcrumbSchema, productSchema } from "@/lib/schema";
import { getShippingFacts } from "@/lib/shippingFacts.server";
import { relatedComforters } from "@/components/karmo/product/relatedProducts";

export function generateStaticParams() {
  return getComforterProductSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = getComforterProductDetail(slug);
  if (!product) return { title: "Comforter — Karmo Group" };
  return pageMetadata({
    title: product.seoTitle,
    description: product.seoDescription,
    path: `/hometex/comforter/${product.slug}`,
    image: product.gallery[0],
    imageAlt: `Karmo ${product.print} comforter, ${product.look}`,
  });
}

export default async function ComforterProductPage({ params }) {
  const { slug } = await params;
  const product = getComforterProductDetail(slug);
  if (!product) notFound();
  const path = `/hometex/comforter/${product.slug}`;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Comforter", "/hometex/comforter"], [product.print, path]]),
          productSchema({ name: `Karmo ${product.name}`, description: product.seoDescription, images: product.gallery, sku: product.slug, path, price: product.price, category: "Comforter", shipping: await getShippingFacts() }),
        ]}
      />
      <ComforterProductDetailPage product={product} related={relatedComforters(product)} />
    </>
  );
}
