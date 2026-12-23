"use client";

/**
 * Comforter detail — the bands under the icon strip, in the Karmo Foam detail page's own structure
 * (FoamDetailSections), as the client asked on 14 Dec 2026:
 *   1 full-width banner with the facts on a dark panel · 2 three tall parts · 3 two parts · 4 five parts.
 */
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowUpRight } from "react-icons/fi";
import { LuBedDouble, LuDroplets, LuFeather, LuLeaf, LuPackage, LuPalette, LuShieldCheck, LuSunSnow, LuWeight } from "react-icons/lu";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import LazyVideo from "@/components/karmo/LazyVideo";
import { HoverChrome } from "@/components/karmo/product/ProductBuildAside";
import { BAND_H, Body, Copy, Rows } from "@/components/karmo/product/foam/FoamDetailSections";

const H = "/pages/hometex";
const C = `${H}/comforter`;
const FIVE_H = "calc(100svh - 40px)";
const MEDIA = "absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]";

const FACTS = [
  ["Filling", "220 GSM", LuFeather],
  ["Loft", "8 oz", LuWeight],
  ["Fabric", "Microfiber", LuBedDouble],
  ["Season", "All year", LuSunSnow],
  ["Care", "Washable", LuDroplets],
  ["In the pack", "1 piece", LuPackage],
];
const CARDS = [
  ["On the skin", "Anti-allergic", LuLeaf],
  ["Surface", "Anti-dust", LuShieldCheck],
  ["Print", "Smudge-free", LuPalette],
];

const THREE = [
  { src: `${C}/detail/woman-asleep-coral-comforter.webp`, alt: "A woman asleep under a coral floral Karmo comforter, her head on a white pillow", label: "Sleep soundly in an AC room", position: "object-[62%_center]" },
  { src: `${C}/aesthetic/karmo-azure-bloom-comforter-bedroom.webp`, alt: "Aqua comforter with pink roses, loosely folded back on a bed by a brick wall", label: "Light as a cloud" },
  { src: `${C}/detail/karmo-makes-you-lazy-square-v2.webp`, alt: "Poster reading Karmo Makes You Lazy: a rolled comforter with two arms stretching out of it", label: "Karmo makes you lazy" },
];
const SIDES = [
  { src: `${C}/detail/hand-on-blue-floral-comforter.webp`, alt: "A hand resting on a cream Karmo comforter with blue flowers", label: "Soft to the hand", position: "object-[62%_center]", at: "lg:col-start-1 lg:row-start-1" },
  { src: `${H}/hometex-first-sub/woman-asleep-black-gold-comforter.webp`, alt: "A woman asleep under a black Karmo comforter with golden palm leaves", label: "Warm all night", position: "object-[62%_center]", at: "lg:col-start-1 lg:row-start-2" },
  { src: `${H}/hometex-first-sub/aqua-comforter-quilted-edge.webp`, alt: "Hands holding the stitched edge of an aqua quilted comforter", label: "Fine, even quilting", at: "lg:col-start-3 lg:row-start-1" },
  { src: `${H}/folded-floral-comforters-feathers.webp`, alt: "Floral comforters folded in a pile on a white bed, feathers floating around them", label: "Full, yet light", position: "object-[center_60%]", at: "lg:col-start-3 lg:row-start-2" },
];
const FILM = { video: `${C}/videos/comforter-hand-press.mp4`, poster: `${C}/videos/comforter-hand-press-poster.webp`, alt: "Hands pressing into a soft white Karmo comforter with pale flowers", label: "Feel the softness" };

function Tile({ src, alt, video, poster, label, position = "object-center", className, sizes }) {
  return (
    <div className={`group relative overflow-hidden bg-stone-200 ${className}`}>
      {video ? (
        <LazyVideo className={`${MEDIA} ${position}`} autoPlay muted loop playsInline preload="metadata" poster={poster} aria-label={alt || label}>
          <source src={video} type="video/mp4" />
        </LazyVideo>
      ) : (
        <Image src={src} alt={alt || label} fill sizes={sizes} className={`${MEDIA} ${position}`} />
      )}
      <HoverChrome label={label} />
    </div>
  );
}

/* The heading strip above the three and the five: Karmo damask on cream, the product faint at one side. */
function Strip({ eyebrow, lead, accent, pic, right = false, children }) {
  return (
    <div className="relative overflow-hidden bg-[#f7f3ee]">
      <Image src="/products/mattress/mosaic/karmo-pattern-texture.webp" alt="" aria-hidden fill sizes="100vw" className="object-cover opacity-[0.07]" />
      <div aria-hidden className={`pointer-events-none absolute inset-y-0 hidden items-center lg:flex ${right ? "right-[4%]" : "left-[4%]"}`}>
        <Image src={pic} alt="" aria-hidden width={900} height={540} sizes="20vw" className="h-full w-auto object-contain opacity-[0.45] mix-blend-multiply [mask-image:radial-gradient(closest-side,#000_45%,transparent)]" />
      </div>
      <div className="relative z-[1] px-6 py-9 text-center sm:px-10 sm:py-7 lg:py-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand">{eyebrow}</p>
        <h2 className="display mt-3 text-[1.6rem] font-bold uppercase leading-[1.08] tracking-[0.01em] text-ink sm:text-[1.95rem] lg:text-[2.3rem]">
          {lead} <span className="text-brand">{accent}</span>
        </h2>
        {children}
      </div>
    </div>
  );
}

/** `banner` {src, alt, position, right}; `pair` [left, right] pictures of this print. */
export default function ComforterStory({ print, banner, pair }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { variants: group, initial: "hidden", whileInView: "show", viewport: VIEWPORT };
  const [close, room] = pair;

  return (
    <>
      {/* 1 — Banner. The panel stands on the photo's empty side. */}
      <section className={`relative mb-[6px] overflow-hidden ${BAND_H}`} aria-label={`About the ${print} comforter`}>
        <Image src={banner.src} alt={banner.alt} fill sizes="100vw" className={`object-cover ${banner.position}`} />
        <div className={`relative grid min-h-[min(72svh,620px)] lg:h-full lg:min-h-0 ${banner.right ? "lg:grid-cols-[minmax(0,1.55fr)_minmax(25rem,0.78fr)]" : "lg:grid-cols-[minmax(25rem,0.78fr)_minmax(0,1.55fr)]"}`}>
          {banner.right ? <div aria-hidden className="hidden lg:block" /> : null}
          <motion.aside {...reveal} className="relative flex flex-col justify-center px-7 py-10 text-white sm:px-9 lg:px-10 lg:py-12 xl:px-14">
            <span aria-hidden className="absolute inset-0 bg-black/50" />
            <motion.div variants={fade} className="relative w-full">
              <Copy light oneLine eyebrow={print} note="Comforter" line1="Warm" line2="nights" tagline="Soft mornings">
                <Body light>A quilted microfiber comforter that keeps you warm without the weight, on winter nights and in air-conditioned rooms.</Body>
              </Copy>
              <Rows light compact rows={FACTS} />
            </motion.div>
          </motion.aside>
        </div>
      </section>

      {/* 2 — Three square parts, so the "Makes You Lazy" poster shows whole (client, 14 Dec 2026; was a full screen tall). */}
      <section className="my-1.5" aria-label="Karmo comforter, three ways">
        <Strip eyebrow="Karmo comforter · Since 1965" lead="Comfort you can feel." accent="Warmth that stays light." pic={close.src} />
        <motion.div {...reveal} className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {THREE.map((t) => (
            <motion.div key={t.src} variants={fade}>
              <Tile {...t} sizes="(min-width: 640px) 34vw, 100vw" className="aspect-square" />
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* 3 — Two equal square parts, so the square photos show whole (client, 14 Dec 2026). */}
      <section className="mb-[6px] grid gap-[6px] md:grid-cols-2" aria-label={`${print} up close`}>
        <div className="relative aspect-square overflow-hidden bg-[#f1ebe3]">
          <Image src={close.src} alt={close.alt} fill sizes="(min-width: 768px) 45vw, 100vw" className={close.contain ? "object-contain p-[8%]" : "object-cover"} />
        </div>
        <div className="relative aspect-[4/5] overflow-hidden bg-stone-200 md:aspect-square">
          <Image src={room.src} alt={room.alt} fill sizes="(min-width: 768px) 56vw, 100vw" className="object-cover" />
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
          <motion.div {...reveal} className="absolute inset-x-6 top-8 z-[1] md:inset-x-auto md:bottom-[6%] md:left-[5%] md:top-auto md:w-[76%]">
            <motion.div variants={fade}>
              <Rows glass rows={CARDS} />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 4 — Five parts: a tall film in the middle, two pictures stacked on each side. */}
      <section className="my-[6px]" aria-label="Inside every Karmo comforter">
        <Strip right eyebrow="Inside every Karmo comforter" lead="Made with care." accent="Made to be slept in." pic={close.src}>
          <Link href="/contact" className="group mt-5 inline-flex items-center gap-3">
            <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink underline decoration-ink/20 underline-offset-4 transition-colors group-hover:decoration-brand">Talk to us</span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition-colors duration-300 group-hover:border-brand group-hover:bg-brand group-hover:text-white"><FiArrowUpRight /></span>
          </Link>
        </Strip>
        <div
          className="grid w-full grid-cols-2 gap-1.5 lg:h-[var(--five-h)] lg:[grid-template-columns:var(--cols)] lg:grid-rows-2"
          style={{ "--five-h": FIVE_H, "--cols": `1fr calc(${FIVE_H} / 1.5 * 1.07) 1fr` }}
        >
          {SIDES.slice(0, 2).map(({ at, ...t }) => (
            <Tile key={t.src} {...t} sizes="(min-width: 1024px) 34vw, 50vw" className={`aspect-[4/3] min-h-0 lg:aspect-auto ${at}`} />
          ))}
          <Tile {...FILM} className="col-span-2 aspect-[4/5] min-h-0 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-auto" />
          {SIDES.slice(2).map(({ at, ...t }) => (
            <Tile key={t.src} {...t} sizes="(min-width: 1024px) 34vw, 50vw" className={`aspect-[4/3] min-h-0 lg:aspect-auto ${at}`} />
          ))}
        </div>
      </section>
    </>
  );
}
