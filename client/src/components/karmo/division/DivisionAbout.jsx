"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowRight } from "react-icons/fi";

import { usePathname } from "next/navigation";
import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import OverlayHeroSlider from "@/components/karmo/OverlayHeroSlider";
import HometexLoungeSlider from "@/components/karmo/HometexLoungeSlider";
import { MATTRESS_VEIL } from "@/components/karmo/chrome/mattressHeroVeil";
import TwoTone from "@/components/karmo/TwoTone";

const ORANGE = "#FF9A1F";

/**
 * About band shared by every division. Default is the white split (copy left,
 * picture right). Mattress sets `layout: "overlay"` for a full-bleed photo
 * with compact copy; optional `slides` turn that band into a carousel.
 */

function LeafMark({ className = "", size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M20.5 3.5C20.5 3.5 8.8 2.2 5.4 8.2c-2.6 4.6.6 9.4 4.6 10.3 4.6 1 8.6-2.4 9.6-7.3.6-3.1.9-7.7.9-7.7Z"
        fill={ORANGE}
      />
      <path
        d="M18.6 5.6C14.4 8.4 9.9 12.6 6.7 19.8"
        stroke="#B4651A"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function DivisionAbout({
  headingLead,
  headingAccent,
  kicker,
  eyebrow,
  bodyLead,
  body,
  cta = [],
  image,
  images,
  /* Alt texts of the collage pictures, in the order of `images`. */
  imageAlts,
  slides,
  layout = "split",
  asHero = false,
  frameClassName,
  /* Only the HomeTex lounge sets "hometex-floating" to use the isolated
     side-arrow slider; every other band keeps the shared OverlayHeroSlider. */
  sliderVariant,
}) {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };
  const path = usePathname();
  const mattressHero = asHero && path === "/mattress";

  if (layout === "overlay") {
    const frames =
      slides?.length > 0
        ? slides.filter((s) => !s.paused)
        : [
            {
              id: "about",
              align: "left",
              headingLead,
              headingAccent,
              kicker,
              cta,
              image,
            },
          ];
    const SliderComp =
      sliderVariant === "hometex-floating"
        ? HometexLoungeSlider
        : OverlayHeroSlider;
    return (
      <SliderComp
        slides={frames}
        asHero={asHero}
        size={asHero ? "viewport" : "band"}
        /* A page's first banner on a phone: short, below the header, arrows under it (owner, 28 Dec 2026). */
        bannerOnPhone={asHero}
        className={asHero ? "max-md:pt-6" : ""}
        frameClassName={frameClassName}
        firstSlideMs={asHero ? 2600 : undefined}
        autoplayMs={asHero ? 4800 : undefined}
        veilPercent={mattressHero ? MATTRESS_VEIL : undefined}
      />
    );
  }

  if (layout === "collage-full") {
    return (
      <section className="bg-white">
        <motion.div
          variants={group}
          {...reveal}
          viewport={VIEWPORT}
          className="w-full"
        >
          {/* ── Full Width & Height: Image Collage ────────────────────────────── */}
          <motion.div variants={fade} className="grid w-full grid-cols-2 gap-[6px] md:h-screen md:grid-cols-4 md:grid-rows-2">
            {images?.[0] && (
              <div className="relative col-span-2 overflow-hidden max-md:aspect-[3/2] md:row-span-2 bg-[#EFE9E3]">
                <Image src={images[0]} alt={imageAlts?.[0] || ""} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-black/20 pointer-events-none" />
              </div>
            )}
            {images?.[1] && (
              <div className="relative col-span-1 row-span-1 overflow-hidden max-md:aspect-[4/3] bg-[#EFE9E3]">
                <Image src={images[1]} alt={imageAlts?.[1] || ""} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                <div className="absolute inset-0 bg-black/20 pointer-events-none" />
              </div>
            )}
            {images?.[2] && (
              <div className="relative col-span-1 row-span-2 overflow-hidden bg-[#EFE9E3]">
                <Image src={images[2]} alt={imageAlts?.[2] || ""} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                <div className="absolute inset-0 bg-black/20 pointer-events-none" />
              </div>
            )}
            {images?.[3] && (
              <div className="relative col-span-1 row-span-1 overflow-hidden max-md:aspect-[4/3] bg-[#EFE9E3]">
                <Image src={images[3]} alt={imageAlts?.[3] || ""} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                <div className="absolute inset-0 bg-black/20 pointer-events-none" />
              </div>
            )}
          </motion.div>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="bg-white pt-6 pb-16 lg:pt-8 lg:pb-24">
      <motion.div
        variants={group}
        {...reveal}
        viewport={VIEWPORT}
        className="shell grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
      >
        {/* ── Left: copy ─────────────────────────────────────────────────── */}
        <motion.div variants={fade}>
          <h2 className="display section-heading title-card-line uppercase text-ink">
            <TwoTone>{headingLead}{" "}
            <span className="text-brand">{headingAccent}</span></TwoTone>
          </h2>
          <p className="mt-2 text-[12px] font-semibold uppercase tracking-[0.22em] text-ink/55">
            {kicker}
          </p>

          <span aria-hidden className="mt-3 flex items-center gap-3">
            <span className="h-px w-16 sm:w-20" style={{ backgroundColor: ORANGE }} />
            <LeafMark />
          </span>

          <p className="mt-5 text-[13px] font-bold uppercase tracking-[0.16em] text-brand">
            {eyebrow}
          </p>
          <p className="body-copy mt-2 max-w-xl text-[14px] leading-[1.7] text-ink/60">
            {bodyLead && (
              <span className="font-semibold text-ink">{bodyLead}</span>
            )}
            {body}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {cta.map((c) =>
              c.primary ? (
                <Link
                  key={`${c.href}-${c.label}`}
                  href={c.href}
                  className="inline-flex h-[48px] items-center gap-2 bg-brand px-8 text-[12px] font-bold uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-brand-dark"
                >
                  {c.label}
                  <FiArrowRight className="text-[15px]" />
                </Link>
              ) : (
                <Link
                  key={`${c.href}-${c.label}`}
                  href={c.href}
                  className="inline-flex h-[48px] items-center border border-ink/15 px-8 text-[12px] font-bold uppercase tracking-[0.1em] text-ink transition-colors duration-300 hover:border-brand hover:text-brand"
                >
                  {c.label}
                </Link>
              )
            )}
          </div>
        </motion.div>

        {/* ── Right: lifestyle picture (skipped if no image is provided) ──── */}
        {image?.src && (
          <motion.div
            variants={fade}
            className="relative aspect-[16/10] overflow-hidden bg-[#EFE9E3] lg:aspect-[3/2]"
          >
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover"
            />
          </motion.div>
        )}
      </motion.div>
    </section>
  );
}
