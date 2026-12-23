"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";

/**
 * Why-buy band under the icon strip — half-viewport tall, title + three
 * captioned columns. Photos come from data; all copy is HTML.
 * Image row is full-bleed with a fixed 6px gutter between panels.
 */
/* Dots, slanted thin lines and labels on a picture (footwear: collar, tongue, insole on the running shoe,
   lines leaning out the way the client drew them, 22 Dec 2026). The layer copies the picture's
   object-cover box (container query units), so each dot stays on its spot of the shoe however the
   panel is cut. at = dot, to = far end of the line, both [x%, y%] of the picture; the label sits
   past the far end, on the side the line leans to. */
function ShoeCallouts({ points, size: [w, h] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 [container-type:size]">
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: `max(100cqw, calc(100cqh * ${w / h}))`, aspectRatio: `${w} / ${h}` }}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {points.map((p) => (
            <line key={p.id} x1={p.at[0]} y1={p.at[1]} x2={p.to[0]} y2={p.to[1]} stroke="rgba(255,255,255,0.9)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {points.map((p) => {
          const left = p.to[0] < p.at[0];
          const up = p.to[1] < p.at[1];
          return (
            <div key={p.id}>
              <span className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow-[0_0_0_4px_rgba(212,67,72,0.3)] sm:h-4 sm:w-4" style={{ left: `${p.at[0]}%`, top: `${p.at[1]}%` }} />
              <span className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${p.to[0]}%`, top: `${p.to[1]}%` }} />
              <span
                className={`absolute whitespace-nowrap text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.55)] ${left ? "-translate-x-full pr-1 text-right" : "pl-1"} ${up ? "-translate-y-full pb-1" : "pt-1"}`}
                style={{ left: `${p.to[0]}%`, top: `${p.to[1]}%` }}
              >
                <span className="display block text-[clamp(14px,1.35vw,26px)] font-semibold uppercase leading-tight tracking-[0.06em]">{p.part}</span>
                <span className="block text-[clamp(12px,1vw,19px)] leading-tight text-white/85">{p.density}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
              <div className={`group relative w-full overflow-hidden ${uncropped ? "aspect-[3/2]" : tall ? "aspect-[4/5] sm:aspect-auto sm:h-[var(--tall-h)]" : "aspect-[4/3] sm:aspect-auto sm:min-h-0 sm:flex-1"}`}>
                {/* col.whole: a labelled picture shown whole (no label cut at the sides); any space left
                    above and below is filled by a blurred, darker copy of itself (footwear densities, client, 5 Dec 2026). */}
                {col.whole ? (
                  <Image
                    src={col.image}
                    alt=""
                    aria-hidden
                    fill
                    sizes={columns.length === 2 ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 640px) 33vw, 100vw"}
                    className="scale-110 object-cover object-center blur-xl brightness-[0.6]"
                  />
                ) : null}
                {/* Picture and its shoe labels zoom together on hover, as elsewhere on the site (client, 23 Dec 2026). */}
                <div className={`absolute inset-0 ${"transform-gpu [backface-visibility:hidden] [will-change:transform,scale] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"}`}>
                <Image
                  src={col.image}
                  alt={col.alt || ""}
                  fill
                  sizes={columns.length === 2 ? "(min-width: 640px) 50vw, 100vw" : "(min-width: 640px) 33vw, 100vw"}
                  className={col.whole ? "object-contain object-center" : col.fit ? `${col.fit} ${col.position || "object-center"}` : uncropped ? "object-contain object-center" : "object-cover object-center"}
                  style={{ objectPosition: col.objectPosition || "center" }}
                />
                {col.points ? <ShoeCallouts points={col.points} size={col.imageSize} /> : null}
                </div>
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
