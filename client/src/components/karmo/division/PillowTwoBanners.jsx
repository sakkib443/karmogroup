"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";

/**
 * Pillow page KARMO banner. Client, 7 Dec 2026: the red KARMO "sleeping pill"
 * artwork now fills the full width and the full screen height on its own; the
 * Plush pillow photo that sat beside it was taken out (rightImage props kept so
 * it can come back). Was: a two-banner showcase.
 * Matches the edge-to-edge layout seen on HomeTex (/hometex) with zero
 * side padding/margins, a subtle gap between images, and responsive scaling.
 */
export default function PillowTwoBanners({
  className = "mb-1.5",
  leftImage = "/pages/hometex/pillow/banner-02.webp",
  leftAlt = "Karmo Relax Time Sleeping Pill pillows",
  rightImage = "/pages/hometex/pillow/KARMO Plush Pillow Comfort.webp",
  rightAlt = "Karmo Plush pillows with plush fiber fill on cozy bed",
}) {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <section className={`relative w-full overflow-hidden ${className}`}>
      <div className="relative z-[1] w-full">
        <motion.div
          variants={group}
          {...reveal}
          viewport={VIEWPORT}
          className="w-full"
        >
          {/* Left Banner: Karmo Sleeping Pill Artwork */}
          <motion.article
            variants={fade}
            className="group relative aspect-[1915/821] md:aspect-auto md:h-[calc(100dvh_-_112px_+_7vh)] overflow-hidden bg-[#b91c1c]"
          >
            <Image
              src={leftImage}
              alt={leftAlt}
              fill
              sizes="100vw"
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
              priority={false}
            />
          </motion.article>

        </motion.div>
      </div>
    </section>
  );
}
