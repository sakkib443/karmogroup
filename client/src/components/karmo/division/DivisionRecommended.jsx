"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";

/**
 * Why-buy band under the icon strip — half-viewport tall, title + three
 * captioned columns. Photos come from data; all copy is HTML.
 * Image row is full-bleed with a fixed 6px gutter between panels.
 */
export default function DivisionRecommended({
  heading = "Recommended Best",
  columns = [],
  uncropped = false,
  imageOverlay = false,
  /* Flat 20%-black tint over each image — opt-in, used only by HomeTex's
     "Why Choose Karmo HomeTex" band. Off by default so main's pages
     (e.g. bed-automotive uncropped) stay exactly as they are. */
  flatOverlay = false,
  /* Screen-tall panels, the same size as the furniture page's three-picture band
     (calc(100svh - 50px), 6px gaps). Footwear only (client, 5 Dec 2026). */
  tall = false,
  /* Pictures only: no heading, no captions, no grey band; the row sits 6px from the next band,
     the same gap as between the pictures (footwear, client, 5 Dec 2026). */
  bare = false,
}) {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };

  if (!columns.length) return null;
  const hasDescriptions = columns.some((col) => col.description);

  return (
    <section id="which-foam" className={`mb-1.5 w-full overflow-hidden ${bare ? "" : "bg-[#f7f7f8]"}`}>
      <motion.div
        variants={group}
        {...reveal}
        viewport={VIEWPORT}
        className={`flex flex-col ${bare ? "" : "min-h-[340px] py-5 sm:min-h-[300px] sm:py-6 lg:py-7"} ${hasDescriptions || uncropped || tall ? "" : "sm:h-[50svh]"}`}
      >
        {bare ? null : <motion.h2
          variants={fade}
          className="display section-heading title-card-line shrink-0 px-4 text-center uppercase text-[#0b1a33] sm:px-8 lg:px-12"
        >
          {heading}
        </motion.h2>}

        <div className={`${bare ? "" : "mt-4 sm:mt-5"} grid min-h-0 w-full flex-1 grid-cols-1 gap-[6px] ${columns.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"} ${tall ? "sm:[--tall-h:calc(100svh-50px)]" : ""}`}>
          {columns.map((col) => (
            <motion.article
              key={col.id}
              variants={fade}
              className="flex min-h-0 min-w-0 flex-col"
            >
              <div className={`relative w-full overflow-hidden ${uncropped ? "aspect-[3/2]" : tall ? "aspect-[4/5] sm:aspect-auto sm:h-[var(--tall-h)]" : "aspect-[4/3] sm:aspect-auto sm:min-h-0 sm:flex-1"}`}>
                {/* col.whole: a labelled picture shown whole (no label cut at the sides); any space left
                    above and below is filled by a blurred, darker copy of itself (footwear densities, client, 5 Dec 2026). */}
                {col.whole ? (
                  <Image
                    src={col.image}
                    alt=""
                    aria-hidden
                    fill
                    unoptimized
                    sizes={columns.length === 2 ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 640px) 33vw, 100vw"}
                    className="scale-110 object-cover object-center blur-xl brightness-[0.6]"
                  />
                ) : null}
                <Image
                  src={col.image}
                  alt={col.alt || ""}
                  fill
                  unoptimized
                  sizes={columns.length === 2 ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 640px) 33vw, 100vw"}
                  className={col.whole ? "object-contain object-center" : col.fit ? `${col.fit} ${col.position || "object-center"}` : uncropped ? "object-contain object-center" : "object-cover object-center"}
                  style={{ objectPosition: col.objectPosition || "center" }}
                />
                {col.whole ? null : imageOverlay ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/30 to-black/20"
                  />
                ) : flatOverlay ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-black/20"
                  />
                ) : null}
              </div>
              {bare ? null : <p className="display shrink-0 px-2 pb-1 pt-3 text-center text-[11px] font-bold uppercase leading-snug tracking-[0.06em] text-[#0b1a33] sm:px-3 sm:text-[12px] lg:text-[13px]">
                {col.caption}
              </p>}
            </motion.article>
          ))}
        </div>
      </motion.div>
    </section>
  );
}
