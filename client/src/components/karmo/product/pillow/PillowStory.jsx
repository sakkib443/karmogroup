"use client";

/**
 * Pillow detail, the bands under the icon strip, in the same structure as the Comforter detail page
 * but its own component (client, 14 Dec 2026):
 *   1 full-width banner with the facts on a dark panel · 2 three square parts · 3 two parts · 4 five parts.
 */
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowUpRight } from "react-icons/fi";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import LazyVideo from "@/components/karmo/LazyVideo";
import { HoverChrome } from "@/components/karmo/product/ProductBuildAside";
import { BAND_H, Body, Copy, Rows } from "@/components/karmo/product/pillow/pillowBandParts";
import TwoTone from "@/components/karmo/TwoTone";

const P = "/pages/hometex/pillow";
const FIVE_H = "calc(100svh - 40px)";
const MEDIA = "absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]";
/* Where the four side pictures stand around the film. */
const AT = ["lg:col-start-1 lg:row-start-1", "lg:col-start-1 lg:row-start-2", "lg:col-start-3 lg:row-start-1", "lg:col-start-3 lg:row-start-2"];
/* Two hands on one spot, cut from the client's own advert. */
const FILM = { video: `${P}/videos/pillow-hand-press.mp4`, poster: `${P}/videos/pillow-hand-press-poster.webp`, alt: "Hands smoothing and pressing a Karmo pillow in a floral cover", label: "Feel the softness" };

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
          <TwoTone>{lead} <span className="text-brand">{accent}</span></TwoTone>
        </h2>
        {children}
      </div>
    </div>
  );
}

/** `story` {eyebrow, line1, line2, tagline, body, banner, three, pair, sides}; `facts` and `cards` are [label, value, Icon] rows. */
export default function PillowStory({ name, story, facts, cards }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { variants: group, initial: "hidden", whileInView: "show", viewport: VIEWPORT };
  const { banner } = story;
  const [close, room] = story.pair;
  /* The cushion pages share this story: they say cushion, not pillow. */
  const cushion = name.startsWith("Cushion");
  const noun = cushion ? "cushion" : "pillow";

  return (
    <>
      {/* 1 — Banner. The panel stands on the photo's empty side. */}
      <section className={`relative mb-[6px] overflow-hidden ${BAND_H}`} aria-label={`About the ${name}`}>
        <Image src={banner.src} alt={banner.alt} fill sizes="100vw" className={`object-cover ${banner.position}`} />
        <div className={`relative grid min-h-[min(72svh,620px)] lg:h-full lg:min-h-0 ${banner.right ? "lg:grid-cols-[minmax(0,1.55fr)_minmax(25rem,0.78fr)]" : "lg:grid-cols-[minmax(25rem,0.78fr)_minmax(0,1.55fr)]"}`}>
          {banner.right ? <div aria-hidden className="hidden lg:block" /> : null}
          <motion.aside {...reveal} className="relative flex flex-col justify-center px-7 py-10 text-white sm:px-9 lg:px-10 lg:py-12 xl:px-14">
            <span aria-hidden className="absolute inset-0 bg-black/50" />
            <motion.div variants={fade} className="relative w-full">
              <Copy light oneLine eyebrow={story.eyebrow} note={name} line1={story.line1} line2={story.line2} tagline={story.tagline}>
                <Body light>{story.body}</Body>
              </Copy>
              <Rows light compact rows={facts} />
            </motion.div>
          </motion.aside>
        </div>
      </section>

      {/* 2 — Three square parts. */}
      <section className="my-1.5" aria-label={`Karmo ${noun}, three ways`}>
        <Strip eyebrow={`Karmo ${noun} · Since 1965`} lead={cushion ? "Where Comfort" : "Experience"} accent={cushion ? "meets Elegance" : "you can feel"} pic={close.src} />
        <motion.div {...reveal} className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {story.three.map((t) => (
            <motion.div key={t.src} variants={fade}>
              <Tile {...t} sizes="(min-width: 640px) 34vw, 100vw" className="aspect-square" />
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* 3 — Two equal square parts. */}
      <section className="mb-[6px] grid gap-[6px] md:grid-cols-2" aria-label={`${name} up close`}>
        <div className="relative aspect-square overflow-hidden bg-[#f1ebe3]">
          <Image src={close.src} alt={close.alt} fill sizes="(min-width: 768px) 45vw, 100vw" className={close.contain ? "object-contain p-[8%]" : `object-cover ${close.position || ""}`} />
        </div>
        <div className="relative aspect-[4/5] overflow-hidden bg-stone-200 md:aspect-square">
          <Image src={room.src} alt={room.alt} fill sizes="(min-width: 768px) 56vw, 100vw" className={`object-cover ${room.position || ""}`} />
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
          <motion.div {...reveal} className="absolute inset-x-6 top-8 z-[1] md:inset-x-auto md:bottom-[6%] md:left-[5%] md:top-auto md:w-[76%]">
            <motion.div variants={fade}>
              <Rows glass rows={cards} />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 4 — Five parts: a tall film in the middle, two pictures stacked on each side. */}
      <section className="my-[6px]" aria-label={`Inside every Karmo ${noun}`}>
        <Strip right eyebrow={`Inside every Karmo ${noun}`} lead="Crafted" accent="to perfection" pic={close.src}>
          <Link href="/contact" className="group mt-5 inline-flex items-center gap-3">
            <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink underline decoration-ink/20 underline-offset-4 transition-colors group-hover:decoration-brand">Talk to us</span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition-colors duration-300 group-hover:border-brand group-hover:bg-brand group-hover:text-white"><FiArrowUpRight /></span>
          </Link>
        </Strip>
        <div
          className="grid w-full grid-cols-2 gap-1.5 lg:h-[var(--five-h)] lg:[grid-template-columns:var(--cols)] lg:grid-rows-2"
          style={{ "--five-h": FIVE_H, "--cols": `1fr calc(${FIVE_H} / 1.5 * 1.07) 1fr` }}
        >
          {story.sides.slice(0, 2).map((t, i) => (
            <Tile key={t.src} {...t} sizes="(min-width: 1024px) 34vw, 50vw" className={`aspect-[4/3] min-h-0 lg:aspect-auto ${AT[i]}`} />
          ))}
          <Tile {...(story.film || FILM)} className="col-span-2 aspect-[4/5] min-h-0 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-auto" />
          {story.sides.slice(2).map((t, i) => (
            <Tile key={t.src} {...t} sizes="(min-width: 1024px) 34vw, 50vw" className={`aspect-[4/3] min-h-0 lg:aspect-auto ${AT[i + 2]}`} />
          ))}
        </div>
      </section>
    </>
  );
}
