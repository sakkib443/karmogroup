"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise } from "@/components/karmo/motion";

/**
 * The Footwear page's first banner since 22 Dec 2026: the client's close picture of polyurethane foam,
 * orange cells on the left and pink cells on the right, with the chemical unit of polyurethane drawn in
 * (client, 22 Dec 2026). It takes the place of the dual-foam insole banner, which is kept in
 * FootwearDualFoam (set `footwearHero: "dual-foam"` to bring it back).
 */
const SRC = "/pages/foam/footwear/banners/pu-foam-cells-hero.webp";
const ALT = "Polyurethane foam very close: orange foam cells on the left, pink and white cells on the right, with the chemical unit of polyurethane drawn above";

export default function FootwearCellsHero({ slide = false }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { initial: "hidden", animate: "show" };

  return (
    /* slide: first picture of FootwearHeroSlider, filling the slider's box. */
    <section aria-label="Karmo footwear foam" className={`isolate overflow-hidden bg-[#f3a35f] ${slide ? "absolute inset-0" : "relative mb-1.5 h-[62svh] min-h-[360px] lg:h-[calc(100svh-112px)] lg:min-h-[540px]"}`}>
      <Image src={SRC} alt={ALT} fill priority sizes="100vw" quality={90} className="object-cover object-[50%_50%] lg:object-top" />
      {/* A soft light wash behind the words only, so the cells stay bright everywhere else. */}
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,rgba(255,248,240,0.9)_0%,rgba(255,248,240,0.7)_34%,transparent_62%)] lg:bg-[linear-gradient(90deg,rgba(255,248,240,0.82)_0%,rgba(255,248,240,0.5)_30%,transparent_52%)]" />

      <motion.div variants={group} {...reveal} className="absolute inset-x-0 bottom-[9%] z-[1] px-6 sm:px-10 lg:inset-x-auto lg:inset-y-0 lg:left-[5vw] lg:flex lg:flex-col lg:justify-center lg:px-0">
        <motion.h1
          variants={rise}
          className="display uppercase text-[#17191c]"
          style={{
            fontSize: "clamp(1.5rem, 0.92rem + 2vw, 3rem)",
            fontWeight: 350,
            fontVariationSettings: '"wght" 350',
            letterSpacing: "0.06em",
            lineHeight: 1.12,
          }}
        >
          The foam
          <span className="block text-brand">inside every step</span>
        </motion.h1>
        <motion.span variants={rise} aria-hidden className="mt-4 block h-[3px] w-20 bg-brand" />
        <motion.p variants={rise} className="body-copy mt-4 max-w-[22rem] text-[15px] leading-[1.6] text-[#2b2e33] lg:max-w-[28vw] lg:text-[clamp(14px,1.05vw,19px)]">
          Polyurethane foam for insoles, collars and soles, made by Karmo in Bangladesh.
        </motion.p>
      </motion.div>
    </section>
  );
}
