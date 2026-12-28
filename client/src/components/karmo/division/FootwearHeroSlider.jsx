"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { motion, useReducedMotion } from "framer-motion";

import { TargetDot } from "@/components/karmo/division/FoamBeams";
import FootwearCellsHero from "@/components/karmo/division/FootwearCellsHero";
import { BANNERS, Icon } from "@/components/karmo/division/FootwearFoamBanner";
import { group, rise } from "@/components/karmo/motion";

/**
 * The Footwear page's first banner, two slides (client, 22 Dec 2026): the foam-cell picture, then the
 * closed-cell foam banner that used to sit lower on the page. They fade one into the other.
 */
const HOLD = 7000;
const SLIDES = ["cells", "closed-cell"];

/* The pink closed-cell picture with its round close view. The picture box copies object-cover
   (container query units) so the dot and the "Closed-cell structure" pill stay on their spots;
   on a phone it keeps to the right, where the close view is. */
function ClosedCellSlide({ shown }) {
  const reduce = useReducedMotion();
  const b = BANNERS.closedCell;
  const [w, h] = b.size;
  const motionProps = reduce ? {} : { initial: "hidden", animate: shown ? "show" : "hidden" };

  return (
    <section aria-label="Closed-cell foam" style={{ backgroundColor: `rgb(${b.tone})` }} className="absolute inset-0 overflow-hidden text-white">
      <div className="absolute inset-0 [container-type:size]">
        <div
          className="absolute right-0 top-1/2 -translate-y-1/2 lg:left-1/2 lg:right-auto lg:-translate-x-1/2"
          style={{ width: `max(100cqw, calc(100cqh * ${w / h}))`, aspectRatio: `${w} / ${h}` }}
        >
          <Image src={b.src} alt={b.alt} fill unoptimized sizes="100vw" className="object-cover" />
          <TargetDot className="flex" style={{ left: `${b.dot[0]}%`, top: `${b.dot[1]}%` }} />
          <span style={{ backgroundColor: `rgb(${b.tone})` }} className="absolute left-[82.6%] top-[79.1%] flex h-[7.8%] w-[21.4%] -translate-x-1/2 -translate-y-1/2 items-center justify-center whitespace-nowrap rounded-full border-2 border-white text-[11px] font-semibold lg:text-[clamp(13px,1.1vw,21px)]">
            {b.pill}
          </span>
        </div>
      </div>
      {/* No wash over the picture (client, 23 Dec 2026). */}

      <motion.div variants={group} {...motionProps} className="absolute inset-x-0 top-[7%] z-10 px-6 sm:px-10 lg:inset-y-0 lg:left-[4.5vw] lg:right-auto lg:top-0 lg:flex lg:w-[42vw] lg:flex-col lg:justify-center lg:px-0">
        <motion.p variants={rise} className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.24em] text-white/80 max-md:text-[9.5px] max-md:tracking-[0.12em]">
          {b.badge}
          <span aria-hidden className="h-px w-12 shrink-0 bg-brand" />
        </motion.p>
        <motion.h2 variants={rise} className="display section-heading title-card-line mt-4 uppercase text-white">
          <span className="block">{b.title}</span>
          <span className="block text-brand">{b.accent}</span>
        </motion.h2>
        <motion.ul variants={rise} className="mt-8 hidden space-y-5 lg:block">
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
      </motion.div>
    </section>
  );
}

export default function FootwearHeroSlider() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setActive((i) => (i + 1) % SLIDES.length), HOLD);
    return () => clearTimeout(t);
  }, [active]);
  const go = (i) => setActive((i + SLIDES.length) % SLIDES.length);

  return (
    /* Phone: a short banner below the header, arrows on white under it, like the home page (owner, 28 Dec 2026). */
    <div className="relative md:mb-1.5 max-md:bg-white max-md:py-6">
    <div className="relative isolate overflow-hidden max-md:aspect-[5/4] md:h-[62svh] md:min-h-[360px] lg:h-[calc(100svh-112px)] lg:min-h-[540px]">
      {SLIDES.map((id, i) => (
        <div
          key={id}
          aria-hidden={i !== active}
          className={`absolute inset-0 transition-opacity duration-1000 ease-out ${i === active ? "z-[1] opacity-100" : "pointer-events-none opacity-0"}`}
        >
          {id === "cells" ? <FootwearCellsHero slide /> : <ClosedCellSlide shown={i === active} />}
        </div>
      ))}
      </div>
      {/* Arrows and dashes as on the home page slider (client, 22 Dec 2026); a soft shadow keeps them seen on the light picture. */}
      <div className="absolute inset-x-0 bottom-3 z-20 flex items-center justify-center gap-3 max-md:bottom-0 max-md:h-6 max-md:gap-1.5 md:drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)] sm:gap-4 lg:bottom-6">
        <button
          type="button"
          onClick={() => go(active - 1)}
          aria-label="Previous slide"
          className="flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white max-md:h-6 max-md:w-6 max-md:text-ink/50"
        >
          <FiChevronLeft className="text-[13px] md:text-[18px]" />
        </button>
        <div className="flex items-center gap-2">
          {SLIDES.map((id, i) => (
            <button
              key={id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === active}
              className={`h-[3px] rounded-full transition-all duration-500 ${i === active ? "w-8 bg-brand max-md:w-4" : "w-5 bg-white/45 hover:bg-white/80 max-md:w-2 max-md:bg-ink/20"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(active + 1)}
          aria-label="Next slide"
          className="flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white max-md:h-6 max-md:w-6 max-md:text-ink/50"
        >
          <FiChevronRight className="text-[13px] md:text-[18px]" />
        </button>
      </div>
    </div>
  );
}
