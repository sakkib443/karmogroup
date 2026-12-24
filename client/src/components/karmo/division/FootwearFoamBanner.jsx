"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { TargetDot } from "@/components/karmo/division/FoamBeams";
import { FOAM_ICONS } from "@/components/karmo/division/FoamZoomBand";
import { group, rise, VIEWPORT } from "@/components/karmo/motion";

/**
 * The Footwear page's full-width foam banners, after the client's own pictures (21 Dec 2026). The
 * words printed on each picture were taken off and set again here in the site's type; the foam, the
 * round close view and its beam are the client's picture. `dot` and `pill` are in % of the picture.
 */
const B = "/pages/foam/footwear/banners";
const FOUR = [
  { icon: "layers", label: "Cushioning\nPerformance" },
  { icon: "feather", label: "Lightweight\n& Flexible" },
  { icon: "air", label: "Breathable\nStructure" },
  { icon: "shield", label: "Durable\n& Long-Lasting" },
];
export const BANNERS = {
  footbeds: {
    src: `${B}/pu-foam-footbeds-v7.webp`,
    size: [1600, 900],
    alt: "Five foam footbeds in orange, red, yellow, grey and navy standing in front of rolls of cream and green foam",
    tone: "255,250,241",
    light: true,
    /* The footbeds are shown whole and with nothing over the picture (client, 22-23 Dec 2026): from 1024px
       the banner takes the picture's own 16:9 shape, so all of it shows edge to edge, with no fade. */
    whole: true,
    badge: "PU Foam",
    title: "Footbeds for",
    accent: "all-day comfort",
    body: "Lightweight, cushioned support in every step.",
    points: [
      { icon: "feather", label: "Lightweight\n& Flexible" },
      { icon: "layers", label: "Cushioned\nComfort" },
      { icon: "air", label: "Breathable\n& Fresh" },
      { icon: "shield", label: "Durable\n& Long-Lasting" },
    ],
  },
  closedCell: {
    src: `${B}/closed-cell-pink-foam-v4.webp`,
    size: [1600, 800],
    alt: "Folds of pink closed-cell foam, a round close view showing the cells inside",
    tone: "46,12,30",
    badge: "Reliable cushion, lasting protection",
    title: "Closed-cell",
    accent: "foam",
    dot: [55.4, 66],
    pill: "Closed-cell structure",
    points: [
      { icon: "layers", label: "Shock absorption", note: "Reduces vibration" },
      { icon: "air", label: "Uniform structure", note: "Protects sensitive parts" },
      { icon: "shield", label: "Durable & resilient", note: "Maintains shape" },
    ],
  },
  highResilience: {
    /* The home page's own high-resilience picture, in place of the one whose left side had been painted over
       (client, 24 Dec 2026). Before: `${B}/high-resilience-green-foam-v2.webp`, 1600 x 900, dot [51.9, 58.6]. */
    src: "/pages/home/hero/home-hero-high-resilience-foam-v12.webp",
    size: [1920, 960],
    alt: "Folds of emerald green Karmo high-resilience foam, a round close view showing the open cells inside",
    tone: "3,34,20",
    badge: "PU Foam",
    title: "High-resilience",
    accent: "material",
    body: "A durable, cushioned foam engineered for footwear comfort.",
    dot: [51.9, 76.1],
    points: FOUR,
  },
  highPerformance: {
    src: `${B}/high-performance-blue-foam.webp`,
    size: [1600, 901],
    alt: "Folds of blue foam, a round close view showing the cells inside",
    tone: "7,30,48",
    badge: "PU Foam",
    title: "High-performance",
    accent: "foam",
    body: "Engineered for comfort, support and long-lasting performance.",
    dot: [52.2, 58.6],
    points: FOUR,
  },
  lastingComfort: {
    src: `${B}/pu-foam-teal-folds.webp`,
    size: [1600, 800],
    alt: "Curved sheets of teal foam, close enough to see the cells",
    tone: "2,33,28",
    flip: true,
    badge: "High performance",
    title: "PU foam for",
    accent: "lasting comfort",
    body: "A light, breathable foam that cushions every step.",
    points: [
      { icon: "feather", label: "Lightweight" },
      { icon: "layers", label: "Cushioned\nSupport" },
      { icon: "air", label: "Breathable" },
    ],
  },
};

export function Icon({ name, className }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {FOAM_ICONS[name]}
    </svg>
  );
}

export default function FootwearFoamBanner({ id }) {
  const reduce = useReducedMotion();
  const b = BANNERS[id];
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };
  const wash = `linear-gradient(${b.flip ? 270 : 90}deg, rgba(${b.tone},0.94) 0%, rgba(${b.tone},0.82) 26%, rgba(${b.tone},0.42) 42%, rgba(${b.tone},0) 56%)`;
  const line = b.light ? "border-ink/20" : "border-white/25";
  const listed = b.points.some((p) => p.note);

  return (
    <section
      aria-label={`${b.title} ${b.accent}`}
      style={{ backgroundColor: `rgb(${b.tone})` }}
      className={`group relative mb-1.5 flex w-full flex-col overflow-hidden lg:block ${b.whole ? "lg:aspect-[16/9]" : "lg:aspect-[2.1/1]"} ${b.light ? "text-ink" : "text-white"}`}
    >
      {/* Phone: the right part of the picture under the words. From 1024px: the whole width behind them. */}
      <div className="relative order-2 aspect-[1.06/1] w-full overflow-hidden lg:absolute lg:inset-0 lg:aspect-auto">
        <div
          className={`absolute right-0 top-0 h-full transform-gpu [backface-visibility:hidden] [will-change:transform,scale] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] ${b.whole ? "lg:inset-0 lg:h-full" : "lg:inset-x-0 lg:top-1/2 lg:h-auto lg:-translate-y-1/2"}`}
          style={{ aspectRatio: b.size.join("/") }}
        >
          <Image src={b.src} alt={b.alt} fill sizes="(min-width: 1024px) 100vw, 200vw" className={`object-cover ${b.flip ? "lg:-scale-x-100" : ""}`} />
          {b.dot && <TargetDot className="flex" style={{ left: `${b.dot[0]}%`, top: `${b.dot[1]}%` }} />}
          {b.pill && (
            <span style={{ backgroundColor: `rgb(${b.tone})` }} className="absolute left-[82.6%] top-[79.1%] flex h-[7.8%] w-[21.4%] -translate-x-1/2 -translate-y-1/2 items-center justify-center whitespace-nowrap rounded-full border-2 border-white text-[11px] font-semibold lg:text-[clamp(13px,1.1vw,21px)]">
              {b.pill}
            </span>
          )}
        </div>
        {!b.whole && <span aria-hidden className="absolute inset-x-0 top-0 h-[22%] lg:hidden" style={{ background: `linear-gradient(180deg, rgb(${b.tone}), rgba(${b.tone},0))` }} />}
        {!b.whole && <span aria-hidden className="absolute inset-0 hidden lg:block" style={{ background: wash }} />}
      </div>

      <motion.div
        variants={group}
        {...reveal}
        viewport={VIEWPORT}
        className={`relative z-10 order-1 px-6 pb-8 pt-12 sm:px-10 lg:absolute lg:inset-y-0 lg:flex lg:w-[42vw] lg:flex-col lg:justify-center lg:p-0 ${b.flip ? "lg:right-[2.5vw]" : "lg:left-[4.5vw]"}`}
      >
        <motion.p variants={rise} className={`flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.24em] ${b.light ? "text-brand" : "text-white/80"}`}>
          {b.badge}
          <span aria-hidden className="h-px w-12 shrink-0 bg-brand" />
        </motion.p>
        {/* The home page's section wording: light capitals, second line in Karmo red. */}
        <motion.h2 variants={rise} className={`display section-heading title-card-line mt-4 uppercase ${b.light ? "text-ink" : "text-white"}`}>
          <span className="block">{b.title}</span>
          <span className="block text-brand">{b.accent}</span>
        </motion.h2>
        {b.body && (
          <motion.p variants={rise} className={`body-copy mt-4 max-w-[27rem] text-[15px] leading-[1.6] ${b.light ? "text-ink/75" : "text-white/85"}`}>
            {b.body}
          </motion.p>
        )}

        {listed ? (
          <motion.ul variants={rise} className="mt-8 space-y-5">
            {b.points.map(({ icon, label, note }) => (
              <li key={icon} className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-white/45 bg-white/5">
                  <Icon name={icon} className="h-8 w-8" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold">{label}</span>
                  <span className="body-copy mt-0.5 block text-[14px] text-white/80">{note}</span>
                </span>
              </li>
            ))}
          </motion.ul>
        ) : (
          <motion.ul variants={rise} className={`mt-9 grid grid-cols-2 gap-y-6 ${b.points.length === 3 ? "max-w-[27rem] grid-cols-3" : "max-w-[38rem] sm:grid-cols-4"}`}>
            {b.points.map(({ icon, label }, i) => (
              <li key={icon} className={`flex flex-col items-center px-2 text-center ${i % 2 || (i && b.points.length === 3) ? `border-l ${line}` : ""} ${i === 2 && b.points.length === 4 ? `sm:border-l ${b.light ? "sm:border-ink/20" : "sm:border-white/25"}` : ""}`}>
                <span className={`flex h-14 w-14 items-center justify-center rounded-full border ${b.light ? "border-brand/50 bg-white/60 text-brand" : "border-white/45 bg-white/5"}`}>
                  <Icon name={icon} className="h-8 w-8" />
                </span>
                <span className="body-copy mt-3 whitespace-pre-line text-[13px] font-semibold leading-[1.35]">{label}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </motion.div>
    </section>
  );
}
