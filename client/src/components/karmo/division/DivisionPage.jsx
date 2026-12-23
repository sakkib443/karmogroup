"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";

import DivisionBanner from "@/components/karmo/division/DivisionBanner";
import HeroSearchHeading from "@/components/karmo/chrome/HeroSearchHeading";
import DivisionVideoHero from "@/components/karmo/division/DivisionVideoHero";
import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import DivisionAbout from "@/components/karmo/division/DivisionAbout";
import DivisionProducts from "@/components/karmo/division/DivisionProducts";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import StandardStrip from "@/components/karmo/home/StandardStrip";

/* Sections only some categories have. Each is its own file, so a page downloads just the ones it shows
   (they used to ship all together, ~36 KB of other pages' code). The server still renders every one, so the
   HTML and the look are the same. */
const BedAutomotiveHero = dynamic(() => import("@/components/karmo/division/BedAutomotiveHero"));
const DivisionPromise = dynamic(() => import("@/components/karmo/division/DivisionPromise"));
const DivisionSpotlight = dynamic(() => import("@/components/karmo/division/DivisionSpotlight"));
const ContourProducts = dynamic(() => import("@/components/karmo/division/ContourProducts"));
const ExploreSplit = dynamic(() => import("@/components/karmo/home/ExploreSplit"));
const DivisionRecommended = dynamic(() => import("@/components/karmo/division/DivisionRecommended"));
const DivisionWhyChoose = dynamic(() => import("@/components/karmo/division/DivisionWhyChoose"));
const HoverTileRow = dynamic(() => import("@/components/karmo/division/HoverTileRow"));
const DivisionShapeGrid = dynamic(() => import("@/components/karmo/division/DivisionShapeGrid"));
const FootwearEndureBand = dynamic(() => import("@/components/karmo/division/FootwearEndureBand"));
const HometexShapeGrid = dynamic(() => import("@/components/karmo/division/HometexShapeGrid"));
const BedAutomotiveTwoBanners = dynamic(() => import("@/components/karmo/division/BedAutomotiveTwoBanners"));
const MattressBrands = dynamic(() => import("@/components/karmo/division/MattressBrands"));
const PhotoFilmSplit = dynamic(() => import("@/components/karmo/division/PhotoFilmSplit"));
const MattressBrandReels = dynamic(() => import("@/components/karmo/division/MattressBrandReels"));
const DivisionImagePair = dynamic(() => import("@/components/karmo/division/DivisionImagePair"));
const MattressLayers = dynamic(() => import("@/components/karmo/division/MattressLayers"));
const FurnitureBrands = dynamic(() => import("@/components/karmo/division/FurnitureBrands"));
const PictureStory = dynamic(() => import("@/components/karmo/division/PictureStory"));
const FurnitureGradesLineup = dynamic(() => import("@/components/karmo/division/FurnitureGradesLineup"));
const QuadMosaic = dynamic(() => import("@/components/karmo/division/QuadMosaic"));
const FoamFloorOverlay = dynamic(() => import("@/components/karmo/division/FoamFloorOverlay"));
const FoamGradesAccordion = dynamic(() => import("@/components/karmo/division/FoamGradesAccordion"));
const FoamZoomBand = dynamic(() => import("@/components/karmo/division/FoamZoomBand"));
const FootwearHero = dynamic(() => import("@/components/karmo/division/FootwearHero"));
const FootwearDualFoam = dynamic(() => import("@/components/karmo/division/FootwearDualFoam"));
const FootwearCellsHero = dynamic(() => import("@/components/karmo/division/FootwearCellsHero"));
const FootwearHeroSlider = dynamic(() => import("@/components/karmo/division/FootwearHeroSlider"));
const FootwearFoamBanner = dynamic(() => import("@/components/karmo/division/FootwearFoamBanner"));
const FootwearFoamSections = dynamic(() => import("@/components/karmo/division/FootwearFoamSections"));
const FootwearRange = dynamic(() => import("@/components/karmo/division/FootwearRange"));
const FootwearDensityChart = dynamic(() => import("@/components/karmo/division/FootwearDensityChart"));
const FootwearPartners = dynamic(() => import("@/components/karmo/division/FootwearPartners"));
const MattressFilmStage = dynamic(() => import("@/components/karmo/division/MattressFilmStage"));
const MattressReviews = dynamic(() => import("@/components/karmo/division/MattressReviews"));

/* Hover on the lounge band: picture and foam stack swell 3 %, the home page's gentle zoom. */
const LOUNGE_HOVER_ZOOM =
  "[&_img]:transition-transform [&_video]:transition-transform [&_img]:duration-[1100ms] [&_video]:duration-[1100ms] [&_img]:ease-[cubic-bezier(0.22,1,0.36,1)] [&_video]:ease-[cubic-bezier(0.22,1,0.36,1)] hover:[&_img]:scale-[1.03] hover:[&_video]:scale-[1.03]";

/** Scroll to `#hash` after navigation (Next client router often skips this). */
function useHashScroll() {
  useEffect(() => {
    const go = () => {
      const id = window.location.hash?.replace(/^#/, "");
      if (!id) return;
      const run = () => {
        const el = document.getElementById(id);
        if (!el) return;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      /* Two frames + short delay so hero/images finish laying out. */
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          run();
          window.setTimeout(run, 120);
        });
      });
    };

    /* A second click on the link of the section already in the address changes nothing there, so no
       hashchange comes: scroll to it again ourselves. */
    const again = (e) => {
      const a = e.target.closest?.("a[href*='#']");
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (a.closest("[data-tap-opens]") && window.matchMedia("(hover: none)").matches) return;
      if (a.hash && a.hash === window.location.hash && a.pathname === window.location.pathname) go();
    };

    go();
    window.addEventListener("hashchange", go);
    document.addEventListener("click", again);
    return () => {
      window.removeEventListener("hashchange", go);
      document.removeEventListener("click", again);
    };
  }, []);
}
function ZonesIcon({ id, className = "" }) {
  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      {id === "springs" && (
        <>
          <rect x="6" y="8" width="5" height="16" rx="2.5" {...stroke} />
          <rect x="13.5" y="8" width="5" height="16" rx="2.5" {...stroke} />
          <rect x="21" y="8" width="5" height="16" rx="2.5" {...stroke} />
        </>
      )}
      {id === "pillow" && (
        <>
          <path
            d="M5 18c0-4 3.2-7 8-7h6c4.8 0 8 3 8 7v2.5c0 1.4-1.1 2.5-2.5 2.5h-17A2.5 2.5 0 0 1 5 20.5V18Z"
            {...stroke}
          />
          <path d="M9 13.5c1.2-1.4 2.8-2 5-2" {...stroke} />
        </>
      )}
      {id === "foam" && (
        <>
          <rect x="5" y="10" width="22" height="4" rx="1" {...stroke} />
          <rect x="5" y="16" width="22" height="3.5" rx="1" {...stroke} />
          <rect x="5" y="21.5" width="22" height="3" rx="1" {...stroke} />
        </>
      )}
    </svg>
  );
}

/**
 * The ONE template behind every category page — Foam, HomeTex, Mattress and
 * Chemicals:
 *
 *   banner → features → about → [categories] → promise → [spotlight] → products → order
 *
 * Mattress hides the product hero (`banner.hidden`) and lifts the overlay
 * about band into that slot (`about.asHero`), so the page opens on the
 * lifestyle carousel instead. An optional `lounge` photo band sits under
 * the icon strip. Other divisions keep the default order.
 *
 * The page passes a single `data` object (see `src/data/divisions/`); this file
 * owns the section order and the shared design. Change a section here and all
 * four pages change together — that is the whole point.
 *
 * The category gallery is hidden by default. Uncomment the
 * `<DivisionCategories>` line to bring it back on every page at once; the
 * filter state is already wired.
 */
export default function DivisionPage({ data }) {
  const [categoryId, setCategoryId] = useState("all");
  useHashScroll();

  /* The photo band in the middle of the page. A page that lifts its lounge band to the top as
     the hero (Bed & Automotive) names its middle band `loungeBand` instead. */
  const loungeBand = data.lounge?.asHero ? data.loungeBand : data.lounge;

  return (
    <>
      <div className="relative">
      <HeroSearchHeading />
      {data.bedAutomotiveHero && <BedAutomotiveHero />}
      {/* A page may lift its lounge band (full-width photo + heading) to the top as the hero. */}
      {data.lounge?.asHero && <DivisionAbout {...data.lounge} />}
      {data.videoHero && <DivisionVideoHero {...data.videoHero} />}
      {!data.banner?.hidden && <DivisionBanner {...data.banner} />}
      {data.footwearHero && (data.footwearHero === "slider" ? <FootwearHeroSlider /> : data.footwearHero === "foam-cells" ? <FootwearCellsHero /> : data.footwearHero === "dual-foam" ? <FootwearDualFoam /> : <FootwearHero />)}
      {data.about?.asHero && !data.footwearHero && !data.bedAutomotiveHero && !data.videoHero && !data.lounge?.asHero && (
        <DivisionAbout {...data.about} />
      )}
      </div>
      {data.useHomeTrustStrip ? (
        <StandardStrip />
      ) : (
        <DivisionFeatures items={data.features} />
      )}
      {data.quadMosaic && <QuadMosaic {...data.quadMosaic} />}
      {data.furnitureBrands && <FurnitureBrands {...data.furnitureBrands} />}
      {/* The four foams, the cut-open shoe, the density chart and the shoe makers come from the
          Karmo Foam Catalogue (client, 21 Dec 2026). The four foams sit right under the icon strip,
          in place of the four "in use" pictures (client, 22 Dec 2026). */}
      {data.footwearCatalogue && <FootwearRange />}
      {data.footwearBanners && <FootwearFoamBanner id="footbeds" />}
      {data.pictureStory && <PictureStory {...data.pictureStory} />}
      {data.furnitureGrades?.accordion && <FoamGradesAccordion set={data.furnitureGrades.set} />}
      {data.rollAccordion && <FoamGradesAccordion {...data.rollAccordion} />}
      {data.furnitureGrades && !data.furnitureGrades.accordion && (
        <FurnitureGradesLineup {...data.furnitureGrades} />
      )}
      {data.brochureBrands && !data.brochureBrands.hidden &&
        (data.brochureBrands.layout === "reels" ? (
          <MattressBrandReels {...data.brochureBrands} />
        ) : (
          <MattressBrands {...data.brochureBrands} />
        ))}
      {data.photoFilmSplit && <PhotoFilmSplit {...data.photoFilmSplit} />}
      {data.imagePair && <DivisionImagePair {...data.imagePair} />}
      {data.mattressFilm && !data.mattressFilm.afterProducts && <MattressFilmStage {...data.mattressFilm} />}
      {data.zoomBand && <FoamZoomBand {...data.zoomBand} />}
      {/* A page may swap the "Why choose" columns for full-screen hover tiles (Comforter, 7 Dec 2026). */}
      {data.tileRow ? (
        <HoverTileRow {...data.tileRow} />
      ) : data.recommended?.columns && (
        <DivisionRecommended {...data.recommended} />
      )}
      {/* The closed-cell banner moved up into the first banner's slider (client, 22 Dec 2026). */}
      {/* The four footwear foams of the menu, one section each, from the catalogue (client, 22 Dec 2026). */}
      {data.footwearCatalogue && <FootwearFoamSections />}
      {data.footwearCatalogue && <FootwearDensityChart />}
      {/* Trial rows under the two tile rows, so the client can compare (Comforter, 9 Dec 2026). */}
      {data.tileRowTrial && <HoverTileRow {...data.tileRowTrial} />}
      {data.whyChoose?.items?.length > 0 && (
        <DivisionWhyChoose {...data.whyChoose} />
      )}
      {data.about && !data.about.asHero && data.about.beforeShapeGrid && (
        <DivisionAbout {...data.about} />
      )}
      {data.shapeGrid && !data.shapeGrid.hidden &&
        (data.shapeGridVariant === "hometex" ? (
          <HometexShapeGrid {...data.shapeGrid} />
        ) : data.shapeGridVariant === "bed-automotive-legacy" ? (
          <BedAutomotiveTwoBanners {...data.shapeGrid} />
        ) : (
          <DivisionShapeGrid {...data.shapeGrid} />
        ))}
      {/* Optional picture row right under the shape grid (Comforter corner views, 7 Dec 2026). */}
      {data.tileRowAfterGrid && <HoverTileRow {...data.tileRowAfterGrid} />}
      {data.tileRowAfterGridTrial && <HoverTileRow {...data.tileRowAfterGridTrial} />}
      {data.explore && <ExploreSplit {...data.explore} />}
      {loungeBand &&
        (loungeBand.floorStage ? (
          <div className={`relative overflow-hidden ${LOUNGE_HOVER_ZOOM}`}>
            <DivisionAbout {...loungeBand} />
            <FoamFloorOverlay {...loungeBand.floorStage} />
          </div>
        ) : (
          <DivisionAbout {...loungeBand} />
        ))}
      {data.footwearBanners && <FootwearFoamBanner id="highResilience" />}
      {/* Footwear: the two-shoe band sits under the comfort banner (client, 5 Dec 2026). */}
      {data.footwearEndureBand && <FootwearEndureBand />}
      {data.footwearBanners && <FootwearFoamBanner id="highPerformance" />}
      {data.footwearBanners && <FootwearFoamBanner id="lastingComfort" />}
      {data.footwearCatalogue && <FootwearPartners />}
      {data.about && !data.about.asHero && !data.about.beforeShapeGrid && (
        <DivisionAbout {...data.about} />
      )}

      {/* Hidden at the client's ask — the product grid below shows every model.
          Re-enable on all four pages by uncommenting this one line. */}
      {/* <DivisionCategories
        items={data.categories?.items ?? []}
        activeId={categoryId}
        onSelect={setCategoryId}
      /> */}

      {data.promise && !data.promise.hidden && (
        <DivisionPromise {...data.promise} />
      )}
      {data.spotlight && data.promise && (
        <DivisionSpotlight
          claims={data.promise.claims}
          film={data.promise.film}
          still={data.promise.still}
        />
      )}
      {data.zones?.layout === "editorial" && <MattressLayers {...data.zones} />}
      {data.zones && data.zones.layout !== "editorial" && (
        <section className="relative mb-0 grid w-full overflow-hidden bg-[#0b1a33] lg:grid-cols-[minmax(17rem,0.34fr)_minmax(0,1fr)] lg:aspect-[3.2/1]">
          {/* Left rail — copy + icons + CTA */}
          <div className="relative z-[1] flex flex-col items-center justify-center px-5 py-8 text-center sm:px-7 lg:px-9 lg:py-6">
            <h2 className="display section-heading title-card-line uppercase text-white">
              {data.zones.heading}
            </h2>
            {/* Optional — only the mattress division sets it. The other three
                omit the field, so nothing renders and their rail is unchanged. */}
            {data.zones.subheading && (
              <p className="body-copy mt-3 max-w-[26rem] text-[12.5px] leading-[1.6] text-white/65 sm:text-[13px]">
                {data.zones.subheading}
              </p>
            )}
            {data.zones.icons?.length > 0 && (
              <ul className="mt-5 grid w-full grid-cols-3 gap-3 sm:mt-6 sm:gap-4">
                {data.zones.icons.map((icon) => (
                  <li key={icon.id} className="flex flex-col items-center text-center">
                    {icon.src ? (
                      <span className="relative mx-auto flex h-14 w-14 items-center justify-center overflow-hidden bg-[#fff8f0] sm:h-16 sm:w-16">
                        <Image
                          src={icon.src}
                          alt=""
                          aria-hidden="true"
                          width={64}
                          height={64}
                          className="h-full w-full object-contain p-1"
                        />
                      </span>
                    ) : (
                      <ZonesIcon id={icon.id} className="h-9 w-9 text-white sm:h-10 sm:w-10" />
                    )}
                    <span className="mt-2 text-[10px] font-semibold uppercase leading-tight tracking-[0.06em] text-white/85 sm:text-[11px]">
                      {icon.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {data.zones.cta && (
              <Link
                href={data.zones.cta.href}
                className="mt-6 inline-flex h-[44px] w-full items-center justify-center gap-2 bg-brand text-[12px] font-bold uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-brand-dark sm:mt-7 sm:h-[48px]"
              >
                {data.zones.cta.label}
                <FiArrowRight className="text-[15px]" />
              </Link>
            )}
          </div>

          {/* Right — cutaway fills the remaining space, no empty blue gap */}
          <div className="relative min-h-[220px] bg-[#c7d9e8] sm:min-h-[280px] lg:min-h-0">
            <Image
              src={data.zones.src}
              alt={data.zones.alt}
              fill
              className="object-cover object-[72%_center]"
              sizes="(min-width: 1024px) 68vw, 100vw"
              priority={false}
            />
          </div>
        </section>
      )}
      {/* Quilted damask ribbon — the editorial zones band already closes with
          its own feature strip, so mattress skips it. */}
      {data.zones && data.zones.layout !== "editorial" && (
        <div
          aria-hidden
          className="mattress-side-ribbon flex w-full overflow-hidden"
          style={{ height: 168, margin: 0 }}
        >
          {Array.from({ length: 10 }).map((_, i) => (
            <Image
              key={`side-tex-${i}`}
              src="/shared/header/mattress-side-texture.webp"
              alt=""
              width={1536}
              height={1024}
              sizes="256px"
              style={{ height: "100%", width: "auto", flex: "0 0 auto" }}
            />
          ))}
        </div>
      )}
      {/* Furniture: the plain Set Foam row above the combo offers (client, 21 Dec 2026). */}
      {data.setProducts && <DivisionProducts {...data.setProducts} />}
      {data.products && !data.products.hidden ? (
        data.products.groups ? (
          <ContourProducts {...data.products} />
        ) : (
          <DivisionProducts {...data.products} categoryId={categoryId} />
        )
      ) : null}
      {/* Mattress: the film sits right under the products (afterProducts). */}
      {data.mattressFilm?.afterProducts && <MattressFilmStage {...data.mattressFilm} />}
      {data.reviews?.items?.length > 0 && <MattressReviews {...data.reviews} />}
      <OrderAndContact />
    </>
  );
}
