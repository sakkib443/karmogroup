"use client";

import Link from "next/link";
import ProductHero from "@/components/karmo/product/ProductHero";
import ProductDescription from "@/components/karmo/product/ProductDescription";
import { mattressDescription } from "@/components/karmo/product/productDescriptions";
import ProductPromiseStrip from "@/components/karmo/product/ProductPromiseStrip";
import ProductFeatureSlides from "@/components/karmo/product/ProductFeatureSlides";
import ProductFirmnessScale from "@/components/karmo/product/ProductFirmnessScale";
import ProductBuildAside from "@/components/karmo/product/ProductBuildAside";
import ProductVideoFeatures from "@/components/karmo/product/ProductVideoFeatures";
import MattressLayersExplode from "@/components/karmo/product/MattressLayersExplode";
import MattressBrochureBand from "@/components/karmo/product/MattressBrochureBand";
import MattressProspectusBand from "@/components/karmo/product/MattressProspectusBand";
import MattressFilmStage from "@/components/karmo/division/MattressFilmStage";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";
import { bandOf } from "@/components/karmo/product/productBands";

/**
 * Matrexx mattress product detail — buy box through build band, then the same
 * order/contact strip as home and /mattress (above Built on trust / CertifiedBy).
 */
export default function ProductDetailPage({ product: initial, related }) {
  const product = useLiveProduct(initial);
  if (!product) {
    return (
      <div className="shell py-24 text-center">
        <p className="text-sm text-ink/50">Product not found.</p>
        <Link
          href="/mattress"
          className="mt-4 inline-block text-[12px] font-bold uppercase tracking-[0.14em] text-brand"
        >
          Back to mattress
        </Link>
      </div>
    );
  }

  return (
    <>
      <ProductHero product={product} />
      <ProductDescription description={{ ...(product.descriptionPanel || mattressDescription(product)), related }} />
      <ProductPromiseStrip items={bandOf(product, "mattress", "promise").items} trail={[["Mattress", "/mattress"], [product.name]]} />
      {/* The animated 'moving layers' build band (ProductInsideFilm) was taken off the page (client, 22 Nov 2026) — the picture band below shows the same layers. */}
      {/* Each mattress's own exploded layers, from the brochure (client, 23 Nov 2026).
          The earlier shared picture band was <ProductInside product={product} />. */}
      {/* Layers first, then the three-video band (client, 26 Nov 2026). On 24 Nov the videos sat above. */}
      {/* The topper has no layer band: it is not a mattress (client, 23 Dec 2026). */}
      {/* The folding mattress and the topper show their own page of the brochure in its place. They are
          not spring mattresses, so the test videos (folding), the firmness scale and the "five layers"
          band below do not apply to them either (client, 24 Dec 2026). */}
      {product.brochure ? <MattressBrochureBand product={product} /> : <MattressLayersExplode product={product} />}
      {/* Right under the layers: the mattress's own pages of the prospectus (client, 29 Dec 2026). The folding
          mattress and the topper already show theirs in the band above. */}
      {product.brochure ? null : <MattressProspectusBand product={product} />}
      {/* The second, navy "Inside every Karmo …" layers band (numbered labels) taken off (client, 3 Dec 2026):
          <MattressLayersAssemble product={product} /> */}
      {product.slug !== "folding" ? <ProductFeatureSlides product={product} /> : null}
      {product.film ? (
        <MattressFilmStage
          src={product.film.src}
          still={product.film.poster}
          alt={`${product.name} film`}
          heading={product.film.heading}
          headingScale={1.2}
          /* One screen under the 112px header plus a little more (52px) — client's ask, 22 Nov 2026. */
          minH="calc(100svh - 60px)"
        />
      ) : null}
      <ProductVideoFeatures features={product.featureBands || []} />
      {product.brochure ? null : (
        <>
          <ProductFirmnessScale highlight={product.firmness || "Medium Firm"} band={bandOf(product, "mattress", "firmness")} />
          <ProductBuildAside product={product} />
        </>
      )}
      <OrderAndContact band={bandOf(product, "mattress", "orderContact")} />
    </>
  );
}
