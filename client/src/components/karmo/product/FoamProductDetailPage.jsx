"use client";

import Link from "next/link";
import FoamHero from "@/components/karmo/product/foam/FoamHero";
import ProductDescription from "@/components/karmo/product/ProductDescription";
import { foamDescription } from "@/components/karmo/product/productDescriptions";
import FoamCatalogueSheet from "@/components/karmo/product/foam/FoamCatalogueSheet";
import FoamRelated from "@/components/karmo/product/foam/FoamRelated";
import ProductPromiseStrip, { FOAM_PROMISES } from "@/components/karmo/product/ProductPromiseStrip";
import FoamDetailSections from "@/components/karmo/product/foam/FoamDetailSections";
import FoamStaticDetail from "@/components/karmo/product/foam/FoamStaticDetail";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { isFoamSet } from "@/components/karmo/product/catalogueQuote";

/**
 * Karmo Foam product detail. Poly is a static poster page.
 * The other grades keep the buy box, catalogue sheet and rubber-grade copy.
 */
export default function FoamProductDetailPage({ product }) {
  if (!product) {
    return (
      <div className="shell py-24 text-center">
        <p className="text-sm text-ink/50">Product not found.</p>
        <Link href="/foam" className="mt-4 inline-block text-[12px] font-bold uppercase tracking-[0.14em] text-brand">
          Back to foam
        </Link>
      </div>
    );
  }

  const section = product.contour ? ["Bed & Automotive", "/foam/bed-automotive"] : ["Furniture & Upholstery", "/foam/furniture"];
  const trail = [["Foam", "/foam"], section, [product.name]];

  if (isFoamSet(product)) {
    return (
      <>
        <FoamStaticDetail product={product} />
        <FoamCatalogueSheet catalogue={product.catalogue} />
        <ProductPromiseStrip items={FOAM_PROMISES} trail={trail} />
        <FoamRelated current={product.slug} />
        <OrderAndContact />
      </>
    );
  }

  return (
    <>
      <FoamHero product={product} />
      <ProductDescription description={foamDescription(product)} />
      <ProductPromiseStrip items={FOAM_PROMISES} trail={trail} />
      <FoamDetailSections product={product} />
      {/* "Feel the density — Three ways to sit" band removed (client, 24 Nov 2026). */}
      {/* "More foam — Other grades" taken off the foam detail page (client, 28 Nov 2026): <FoamRelated current={product.slug} /> */}
      <OrderAndContact />
    </>
  );
}
