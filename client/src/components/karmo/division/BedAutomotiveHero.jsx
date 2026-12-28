"use client";

import HeroImage from "@/components/karmo/HeroImage";
import { focusX } from "@/lib/phoneCrop";
import { motion, useReducedMotion } from "framer-motion";
import { useHeroTag } from "@/components/karmo/chrome/pageHeading";
import { HeroButton } from "@/components/karmo/ViewProducts";

/**
 * One banner, not a slider — the client asked to drop the automotive slide
 * and keep only this one. Kept as its own component (rather than folded into
 * `OverlayHeroSlider`) because the full-bleed `h-[calc(100vh-112px)]` frame
 * and the bottom-left placement are specific to this page.
 */
const SLIDE = {
  image: "/pages/foam/bed-automotive/hero-final-karmo-bedroom.webp",
  alt: "A warm bedroom with a beige upholstered bed, a magnifier on the Karmo label in the mattress, and an orange throw",
  title: "YOUR PARTNER FOR COMPLETE BEDDING SOLUTION SINCE 1965",
  objectPosition: "center",
};

export default function BedAutomotiveHero() {
  const HeroHeading = useHeroTag() === "h1" ? motion.h1 : motion.h2;
  const reduceMotion = useReducedMotion();

  return (
    <section
      aria-label="Karmo bed and automotive foam"
      /* Phone: a short banner below the header, like the home page (owner, 28 Dec 2026). */
      className="relative isolate overflow-hidden max-md:mt-6 max-md:aspect-[5/4] md:h-[calc(100vh-112px)] bg-[#f7f8f8] text-[#17191c]"
    >
      {/* Fetched first; a phone gets only the slice it shows (HeroImage). */}
      <HeroImage
        src={SLIDE.image}
        alt={SLIDE.alt}
        first
        x={focusX({ style: { objectPosition: SLIDE.objectPosition } })}
        sizes="100vw"
        className="object-cover"
        style={{ objectPosition: SLIDE.objectPosition }}
      />
      {/* Dark overlay for text readability — unchanged, this part was fine. */}
      <div className="absolute inset-0 bg-black/40" aria-hidden="true" />

      <div className="absolute inset-0 flex flex-col items-start justify-center px-4 sm:px-8 lg:px-14 xl:px-20">
        <HeroHeading
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.55, ease: [0.16, 1, 0.3, 1] }}
          /* Same weight/size/tracking as the Home and HomeTex hero headings
             (`OverlayHeroSlider`'s title-card style) — this one had grown its
             own much larger, much heavier look (up to 3rem, font-semibold)
             that read as a different page. */
          className="display max-md:max-w-[66vw] max-md:text-[clamp(0.95rem,4.4vw,1.25rem)]! max-md:tracking-[0.08em]! text-balance text-left uppercase text-white"
          style={{
            fontSize: "clamp(1.12rem, 0.92rem + 1.45vw, 2.4rem)",
            fontWeight: 350,
            fontVariationSettings: '"wght" 350',
            letterSpacing: "0.12em",
            lineHeight: 1.1,
            textShadow: "0 2px 28px rgba(0,0,0,0.55)",
          }}
        >
          {SLIDE.title}
        </HeroHeading>
        <HeroButton line="Sofa foam, bed foam and cushion foam of pure rubber grade. No fillers." className="mt-4 max-md:mt-2.5 max-md:max-w-[62vw]" />
      </div>
    </section>
  );
}
