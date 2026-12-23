"use client";

/**
 * The Pillow page's own bands, built to the Comforter page's exact sizes and type
 * (client, 14 Dec 2026: same structure, separate components, only the pictures differ).
 */
import Image from "next/image";
import LazyVideo from "@/components/karmo/LazyVideo";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";

const HEADLINE = "text-[clamp(1.2rem,2.5vw,2.2rem)] font-light! uppercase whitespace-nowrap leading-[1.05]! tracking-[0.1em] text-white [text-shadow:0_2px_28px_rgba(0,0,0,0.45)]";

/* Square pictures side by side, names on hover inside a white frame. Four go two by two on phones. */
export function PillowTiles({ items, label }) {
  const four = items.length > 3;
  return (
    <section aria-label={label} className="mb-1.5 bg-white">
      <div className={`w-full gap-[6px] ${four ? "grid grid-cols-2 md:flex md:flex-row" : "flex flex-col md:flex-row"}`}>
        {items.map((item) => (
          <div key={item.title} className="group relative aspect-square w-full overflow-hidden bg-stone-200 md:flex-1">
            {item.video ? (
              <LazyVideo src={item.video} poster={item.poster} aria-label={item.alt || item.title} autoPlay muted loop playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            ) : (
              <Image src={item.img} alt={item.alt || item.title} fill sizes={four ? "(min-width: 768px) 25vw, 50vw" : "(min-width: 768px) 33vw, 100vw"} className={`object-cover ${item.position || "object-center"} transition-transform duration-700 group-hover:scale-105`} />
            )}
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-500 ease-out group-hover:bg-black/45" />
            <span aria-hidden className="pointer-events-none absolute inset-[12%] border border-white/0 transition-all duration-500 ease-out group-hover:border-white/95 sm:inset-[14%]" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-[16%]">
              <span className="display translate-y-1 text-center text-[13px] font-semibold uppercase tracking-[0.16em] text-white opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100 sm:text-[14px] lg:text-[15px]">
                {item.title}
              </span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* Full-width picture a little taller than the screen, one line of type on its left. */
export function PillowWideBanner({ image, alt, position = "object-center", heading }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };
  return (
    <section className="relative mb-[6px] w-full overflow-hidden">
      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="relative z-[1] h-[70svh] w-full md:h-[calc(100dvh_-_112px_+_7vh)]">
        <motion.article variants={fade} className="relative h-full min-h-[260px] overflow-hidden bg-[#f4f0e8] md:min-h-0">
          <Image src={image} alt={alt} fill sizes="100vw" className={`object-cover ${position}`} />
          <span aria-hidden className="absolute inset-0 bg-black/20" />
          <div className="relative z-[1] flex h-full items-center justify-start px-7 py-7 sm:px-8 sm:py-8 md:pl-[6vw]! lg:px-10 lg:py-10">
            <div className="max-w-[22rem] text-left" style={{ marginTop: "-4rem" }}>
              <h2 className={HEADLINE}>{heading}</h2>
            </div>
          </div>
        </motion.article>
      </motion.div>
    </section>
  );
}

/* Closing picture with a two-line heading on the hero's left edge. */
export function PillowClosingBanner({ image, alt, position = "object-center", heading }) {
  const reduce = useReducedMotion();
  return (
    <section className="relative mb-[6px] w-full overflow-hidden bg-[#0c0c0c]">
      <div className="relative h-[min(71svh,545px)] min-h-[435px] w-full md:aspect-[1916/860] md:h-auto md:min-h-0">
        <Image src={image} alt={alt} fill sizes="100vw" quality={90} className={`object-cover ${position}`} />
        <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to top, rgba(11,21,40,0.72) 0%, rgba(11,21,40,0.32) 45%, rgba(11,21,40,0.22) 100%)" }} />
        <div className="absolute inset-0 z-[1]">
          <div className="shell flex h-full items-end pb-16 md:items-center md:pb-0">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.72, ease: [0.33, 1, 0.68, 1], delay: 0.14 }}
              className="w-full max-w-[min(92vw,24rem)] text-left sm:max-w-[min(90vw,36rem)] lg:max-w-[min(55vw,46rem)]"
            >
              <h2
                className="display hero-heading title-card-line uppercase text-white lg:ml-[calc(6vw-5rem-max(0px,(100vw-1600px)/2))]"
                style={{ fontSize: "clamp(1.2rem, 2.5vw, 2.2rem)", fontWeight: 300, fontVariationSettings: '"wght" 300', letterSpacing: "0.1em", lineHeight: 1.3, whiteSpace: "pre-line", textShadow: "0 2px 28px rgba(0,0,0,0.55)" }}
              >
                {heading}
              </h2>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
