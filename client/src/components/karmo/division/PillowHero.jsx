"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useHeroTag } from "@/components/karmo/chrome/pageHeading";
import { HeroButton } from "@/components/karmo/ViewProducts";

/**
 * Pillow page hero — two slides that cross-fade on their own (client, 7 Dec 2026).
 *
 * Slide 1: the sunlit living room with a grey sofa piled with white Karmo
 * pillows; the heading sits centred on the bare panelled wall above the sofa.
 * Slide 2: the client's fibre pillow film, playing silently on a loop (client,
 * 24 Dec 2026). It took the place of the floating Plush pillows picture
 * (/pages/hometex/pillow/hero/pillow-floating-cloud-feathers-wide.webp).
 */
const SLIDES = [
  {
    id: "pillow-1",
    src: "/pages/hometex/pillow/pillow-banner.webp",
    alt: "Grey sofa piled with white Karmo pillows and a knit throw in a sunlit living room",
    title: "ELEVATE YOUR SLEEP",
    line: "Head pillow, side pillow and cushion, delivered all over Bangladesh.",
    align: "center",
    position: "object-center",
  },
  {
    id: "pillow-2",
    video: "/pages/hometex/pillow/videos/karmo-fibre-pillow-hero.mp4",
    src: "/pages/hometex/pillow/videos/karmo-fibre-pillow-hero-poster.webp",
    alt: "Soft fibre clouds drifting around two white Karmo pillows on a bed",
    title: "SOFT AS A CLOUD",
    line: "Soft fibre pillows and cushions, with combo offers for the family.",
    align: "center",
    position: "object-center",
  },
];

const INTERVAL = 6000;
/* The film slide stays for the whole film (8 s). */
const VIDEO_INTERVAL = 8200;

function SlideVideo({ slide, active, still }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || still) return;
    if (active) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [active, still]);
  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      poster={slide.src}
      aria-label={slide.alt}
      className={`absolute inset-0 h-full w-full object-cover ${slide.position}`}
    >
      <source src={slide.video} type="video/mp4" />
    </video>
  );
}

export default function PillowHero() {
  const HeroHeading = useHeroTag() === "h1" ? motion.h1 : motion.h2;
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];

  useEffect(() => {
    if (reduceMotion) return undefined;
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDES[index].video ? VIDEO_INTERVAL : INTERVAL);
    return () => clearTimeout(t);
  }, [reduceMotion, index]);

  return (
    /* Phone: a short banner below the header, arrows on white under it, like the home page (owner, 28 Dec 2026). */
    <div className="relative max-md:bg-white max-md:py-6">
    <section
      aria-labelledby="pillow-title"
      className="relative isolate overflow-hidden bg-[#efe6dc] max-md:aspect-[5/4] md:h-[calc(100dvh-112px)]"
    >
      {/* Both pictures stay mounted and cross-fade, so the switch never flashes. */}
      {SLIDES.map((s, i) => (
        <div
          key={s.id}
          aria-hidden={i !== index}
          className="absolute inset-0 transition-opacity duration-[1200ms] ease-in-out"
          style={{ opacity: i === index ? 1 : 0 }}
        >
          {s.video ? (
            /* No preload: the film is fetched only when the slide plays. */
            <SlideVideo slide={s} active={i === index} still={reduceMotion} />
          ) : (
            <Image
              src={s.src}
              alt={s.alt}
              fill
              priority={i === 0}
              sizes="100vw"
              className={`object-cover ${s.position}`}
            />
          )}
        </div>
      ))}
      {/* Same scrim as the Home / HomeTex / Bed & Automotive heroes. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/40" />

      <div
        className={`absolute inset-0 flex flex-col px-6 sm:px-10 lg:px-14 xl:px-20 ${
          slide.align === "left"
            ? "items-start justify-center"
            : "items-center justify-start pt-[min(20vh,24vw)] max-md:pt-[11vw] lg:pt-[15vh]"
        }`}
      >
        <AnimatePresence mode="wait">
          <HeroHeading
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
          </HeroHeading>
        </AnimatePresence>
        <HeroButton line={slide.line} className={`mt-4 max-md:mt-2 ${slide.align === "left" ? "text-left" : "text-center"}`} />
      </div>

      </section>
      {/* The same pager as the home page banner: arrows either side of thin bars, the live one red (client, 24 Dec 2026). */}
      <div className="absolute inset-x-0 bottom-3 z-[2] flex items-center justify-center gap-3 max-md:bottom-0 max-md:h-6 max-md:gap-1.5 sm:gap-4 lg:bottom-6">
        <button
          type="button"
          onClick={() => setIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length)}
          aria-label="Previous slide"
          className="flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white max-md:h-6 max-md:w-6 max-md:text-ink/50"
        >
          <FiChevronLeft className="text-[13px] md:text-[18px]" />
        </button>
        <div className="flex items-center gap-2">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className={`h-[3px] rounded-full transition-all duration-500 ${i === index ? "w-8 bg-brand max-md:w-4" : "w-5 bg-white/45 hover:bg-white/80 max-md:w-2 max-md:bg-ink/20"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setIndex((i) => (i + 1) % SLIDES.length)}
          aria-label="Next slide"
          className="flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white max-md:h-6 max-md:w-6 max-md:text-ink/50"
        >
          <FiChevronRight className="text-[13px] md:text-[18px]" />
        </button>
      </div>
    </div>
  );
}
