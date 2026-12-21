"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import FoamBeams, { TargetDot } from "@/components/karmo/division/FoamBeams";
import { FOAM_ICONS } from "@/components/karmo/division/FoamZoomBand";
import { group, rise } from "@/components/karmo/motion";

/**
 * "Dual-foam performance insole", the Footwear page's first banner (moved up 21 Dec 2026), after the client's own sample (20 Dec 2026):
 * the client's KARMO shoe with its insole in three layers on the left (the sample's own picture with
 * its printed words taken off), two round close views with their names on the right, four points
 * along the foot. The sample called one foam open-cell; the client's brochure says Karmo's footwear
 * foams are all closed-cell, so no cell type is named here.
 */
const B = "/pages/foam/footwear/banners";
const FOAMS = [
  { name: "Cushioning foam", body: "Soft, shock-absorbing and lightweight", at: { left: "60.9%", top: "59.2%" }, cells: `${B}/cushioning-foam-cells.webp` },
  { name: "Support foam", body: "Breathable, resilient and long-lasting", at: { left: "59.9%", top: "71.2%" }, cells: `${B}/support-foam-cells.webp` },
];
const POINTS = [
  { icon: "layers", label: "Shock\nAbsorption" },
  { icon: "feather", label: "Lightweight\nComfort" },
  { icon: "air", label: "Breathable\nStructure" },
  { icon: "shield", label: "Durable\nSupport" },
];
const ALT = "Dark blue KARMO running shoe beside its insole, opened into a grey top layer, white cushioning foam and yellow support foam";

export default function FootwearDualFoam() {
  const reduce = useReducedMotion();
  const stageRef = useRef(null);
  const dotA = useRef(null);
  const dotB = useRef(null);
  const lensA = useRef(null);
  const lensB = useRef(null);
  const [pairs] = useState(() => [{ dot: dotA, lens: lensA }, { dot: dotB, lens: lensB }]);
  const reveal = reduce ? {} : { initial: "hidden", animate: "show" };

  return (
    <section ref={stageRef} aria-label="Karmo dual-foam insole" className="relative mb-1.5 overflow-hidden bg-[#10141a] text-white lg:h-[calc(100svh-112px)] lg:min-h-[540px]">
      {/* Halftone corner, in Karmo red. */}
      <span aria-hidden className="absolute z-[1] -right-6 -top-6 h-[42%] w-[26%] bg-[radial-gradient(circle,var(--color-brand)_2.5px,transparent_3px)] opacity-70 [background-size:15px_15px] [mask-image:radial-gradient(ellipse_at_top_right,#000_0%,transparent_68%)]" />

      <FoamBeams id="dual-foam-beam" stageRef={stageRef} pairs={pairs} thin />

      <motion.div variants={group} {...reveal} className="relative z-[4] px-6 pt-12 sm:px-10 lg:absolute lg:left-[68%] lg:right-[3vw] lg:top-[calc(33px+5%)] lg:p-0">
        <motion.h1 variants={rise} className="display text-[clamp(2rem,8.6vw,3.2rem)] font-semibold leading-[1.06] lg:text-[clamp(1.7rem,min(2.8vw,5.6vh),3.5rem)]">
          Dual-Foam
          <span className="block text-brand">Performance Insole</span>
        </motion.h1>
        <motion.span variants={rise} aria-hidden className="mt-4 block h-[3px] w-20 bg-brand lg:mt-[1.8vh]" />
        <motion.p variants={rise} className="body-copy mt-4 max-w-[32rem] text-[15px] lg:max-w-[25vw] leading-[1.6] text-white/80 lg:mt-[1.8vh] lg:text-[clamp(13.5px,1.05vw,19px)]">
          Combines cushioning foam and support foam for all&#8209;day comfort, stability and durability.
        </motion.p>
      </motion.div>

      <Image src={`${B}/karmo-dual-insole-phone-v2.webp`} alt={ALT} width={1090} height={720} loading="eager" fetchPriority="high" unoptimized className="mt-6 h-auto w-full [mask-image:linear-gradient(180deg,transparent,#000_14%,#000_88%,transparent)] lg:hidden" />
      {/* Sized by its height so the dots stay on the foam; capped by width so the insole clears the words. */}
      <div className="absolute bottom-0 left-0 hidden aspect-[2040/940] h-[min(100%,48vw)] lg:block">
        <Image src={`${B}/karmo-dual-insole-v3.webp`} alt={ALT} fill loading="eager" fetchPriority="high" unoptimized sizes="110vw" className="object-cover [mask-image:linear-gradient(90deg,#000_80%,transparent)]" />
        <span aria-hidden className="absolute inset-x-0 top-0 h-[22%] bg-[linear-gradient(180deg,#10141a,transparent)]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[30%] bg-[linear-gradient(0deg,rgba(8,11,15,0.75),transparent)]" />
        <TargetDot dotRef={dotA} className="flex" style={FOAMS[0].at} />
        <TargetDot dotRef={dotB} className="flex" style={FOAMS[1].at} />
      </div>

      <ul className="relative z-[3] mt-2 space-y-5 px-6 sm:px-10 lg:absolute lg:left-[68%] lg:right-[3vw] lg:top-[46%] lg:mt-0 lg:space-y-[2.2vh] lg:p-0">
        {FOAMS.map(({ name, body, cells }, i) => (
          <li key={name} className="flex items-center">
            <div ref={i ? lensB : lensA} className="relative z-[1] aspect-square w-28 shrink-0 overflow-hidden rounded-full border-[4px] border-white shadow-[0_16px_36px_rgba(0,0,0,0.6)] lg:w-[min(10.5vw,19svh)]">
              <Image src={cells} alt={`${name}, very close`} fill unoptimized sizes="12rem" className="object-cover" />
            </div>
            <div className="-ml-10 flex-1 rounded-r-full bg-[linear-gradient(90deg,#0b3f66,#0d5a8c)] py-4 pl-14 pr-7 ring-1 ring-white/15 lg:-ml-[3vw] lg:py-[2.2vh] lg:pl-[4.1vw] lg:pr-[2vw]">
              <p className="text-[15px] font-bold lg:text-[clamp(14px,1.08vw,20px)]">{name}</p>
              <p className="body-copy mt-1 text-[13px] leading-[1.45] text-white/85 lg:text-[clamp(12px,0.86vw,16px)]">{body}</p>
            </div>
          </li>
        ))}
      </ul>

      <ul className="relative z-[3] mt-9 grid grid-cols-2 gap-y-6 px-6 pb-10 sm:grid-cols-4 sm:px-10 lg:absolute lg:bottom-[3.2vh] lg:left-[1vw] lg:mt-0 lg:w-[21vw] lg:p-0">
        {POINTS.map(({ icon, label }, i) => (
          <li key={icon} className={`flex flex-col items-center px-2 text-center lg:px-0 ${i % 2 ? "border-l border-white/25" : ""} ${i === 2 ? "sm:border-l sm:border-white/25" : ""}`}>
            <svg viewBox="0 0 48 48" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-11 w-11 text-brand lg:h-[clamp(34px,2.6vw,50px)] lg:w-[clamp(34px,2.6vw,50px)]">
              {FOAM_ICONS[icon]}
            </svg>
            <span className="body-copy mt-2 whitespace-pre-line text-[13px] font-semibold leading-[1.35] lg:text-[clamp(11.5px,0.8vw,16px)]">{label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
