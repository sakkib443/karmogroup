"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

/**
 * Pillow page hero — two slides that cross-fade on their own (client, 7 Dec 2026).
 *
 * Slide 1: the sunlit living room with a grey sofa piled with white Karmo
 * pillows; the heading sits centred on the bare panelled wall above the sofa.
 * Slide 2: two KARMO Plush pillows, the top one floating, on cloud-soft fabric
 * in warm golden light with feathers (made by the client in ChatGPT; master in
 * karmo-library/05-originals-masters/pillow-hero-chatgpt-2026-12-07/). The
 * pillows are on the right, so its heading sits on the empty left.
 */
const SLIDES = [
  {
    id: "pillow-1",
    src: "/pages/hometex/pillow/pillow-banner.webp",
    alt: "A sunlit living room with a grey sofa piled with white Karmo pillows and a knit throw, soft feathers drifting in the air, framed by panelled walls, potted plants and a bright window",
    title: "PREMIUM COMFORT",
    align: "center",
    position: "object-center",
  },
  {
    id: "pillow-2",
    src: "/pages/hometex/pillow/hero/pillow-floating-cloud-feathers-wide.webp",
    alt: "Two white KARMO Plush pillows, the top one floating above the other, on cloud-soft cream fabric in warm golden light with feathers drifting around them",
    title: "SOFT AS A CLOUD",
    align: "left",
    position: "object-center",
  },
];

const INTERVAL = 6000;

export default function PillowHero() {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];

  useEffect(() => {
    if (reduceMotion) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), INTERVAL);
    return () => clearInterval(t);
  }, [reduceMotion]);

  return (
    <section
      aria-labelledby="pillow-title"
      className="relative isolate h-[calc(100dvh-112px)] overflow-hidden bg-[#efe6dc]"
    >
      {/* Both pictures stay mounted and cross-fade, so the switch never flashes. */}
      {SLIDES.map((s, i) => (
        <div
          key={s.id}
          aria-hidden={i !== index}
          className="absolute inset-0 transition-opacity duration-[1200ms] ease-in-out"
          style={{ opacity: i === index ? 1 : 0 }}
        >
          <Image
            src={s.src}
            alt={s.alt}
            fill
            priority={i === 0}
            sizes="100vw"
            className={`object-cover ${s.position}`}
          />
        </div>
      ))}
      {/* Same scrim as the Home / HomeTex / Bed & Automotive heroes. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/40" />

      <div
        className={`absolute inset-0 flex flex-col px-6 sm:px-10 lg:px-14 xl:px-20 ${
          slide.align === "left"
            ? "items-start justify-center"
            : "items-center justify-start pt-[14vh] lg:pt-[15vh]"
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.h1
            key={slide.id}
            id="pillow-title"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.55, ease: [0.16, 1, 0.3, 1] }}
            /* Same size, weight, tracking and shadow as the Home / HomeTex / Bed &
               Automotive hero headings. */
            className={`display whitespace-nowrap uppercase text-white ${slide.align === "left" ? "text-left" : "text-center"}`}
            style={{
              fontSize: "clamp(1.12rem, 0.92rem + 1.45vw, 2.4rem)",
              fontWeight: 350,
              fontVariationSettings: '"wght" 350',
              letterSpacing: "0.12em",
              lineHeight: 1.1,
              textShadow: "0 2px 28px rgba(0,0,0,0.55)",
            }}
          >
            {slide.title}
          </motion.h1>
        </AnimatePresence>
      </div>

      {/* Pager dots */}
      <div className="absolute inset-x-0 bottom-6 flex justify-center gap-2.5">
        {SLIDES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-label={`Show slide ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-2 rounded-full transition-all duration-300 ${i === index ? "w-7 bg-white" : "w-2 bg-white/55 hover:bg-white/80"}`}
          />
        ))}
      </div>
    </section>
  );
}
