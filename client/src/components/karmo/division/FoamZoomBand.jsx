"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useInView, useReducedMotion } from "framer-motion";

import { beamOf } from "@/components/karmo/division/FoamBeams";
import { group, rise, VIEWPORT } from "@/components/karmo/motion";

/* The spot on the foam the zoom starts from, in % of the stage (the band itself from 1024px up). */
const MARK = { wide: [51, 63], small: [12, 16] };
const GROW = "transition-[transform,opacity] duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/* One hand for all four: 48 px box, the same thin line. */
export const FOAM_ICONS = {
  layers: (
    <>
      <path d="M24 7 41 16 24 25 7 16Z" />
      <path d="m7 24 17 9 17-9" />
      <path d="m7 32 17 9 17-9" />
    </>
  ),
  feather: (
    <>
      <path d="M41 7C25 7 13 16 13 29c0 2 .3 3.6 1 5.5C30 36 41 25 41 7Z" />
      <path d="M7 41c5-9 12-16 22-22" />
      <path d="M20 27h9" />
    </>
  ),
  air: (
    <>
      <path d="M12 21V8m-4 4 4-4 4 4M24 21V6m-4 4 4-4 4 4M36 21V8m-4 4 4-4 4 4" />
      <path d="M6 29c3-3 6-3 9 0s6 3 9 0 6-3 9 0 6 3 9 0" />
      <path d="M6 39c3-3 6-3 9 0s6 3 9 0 6-3 9 0 6 3 9 0" />
    </>
  ),
  shield: (
    <>
      <path d="M24 6c5 4 10 5.5 16 5.5C40 27 35 37 24 42 13 37 8 27 8 11.5 14 11.5 19 10 24 6Z" />
      <path d="m17 24 5 5 9-10" />
    </>
  ),
};

function Copy({ badge, title, accent, body, points }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="relative z-10 px-6 pt-12 sm:px-10 lg:flex lg:h-full lg:w-[47vw] lg:flex-col lg:justify-center lg:pb-6 lg:pl-[5vw] lg:pr-0 lg:pt-12">
      <motion.p variants={rise} className="display w-fit bg-brand px-4 pb-1.5 pt-2 text-[13px] font-semibold uppercase leading-none tracking-[0.14em] text-white lg:text-[clamp(13px,1vw,18px)]">
        {badge}
      </motion.p>
      <motion.h2 variants={rise} className="display mt-5 font-semibold leading-[1.02] tracking-[-0.01em] text-ink lg:mt-[clamp(1rem,2.6vh,1.75rem)]">
        <span className="block text-[clamp(2rem,8.6vw,3.25rem)] lg:text-[clamp(2.4rem,3.9vw,4.6rem)]">{title}</span>
        <span className="relative mt-1 block w-fit text-[clamp(2.75rem,12vw,4.5rem)] font-bold text-brand lg:text-[clamp(3.2rem,5.4vw,6.4rem)]">
          {accent}
          <svg aria-hidden viewBox="0 0 240 18" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-[112%] lg:-bottom-3 lg:h-4" fill="none" stroke="currentColor" strokeLinecap="round">
            <path d="M3 9C70 2 160 1 237 6" strokeWidth="4" />
            <path d="M30 16C80 11 130 10 178 13" strokeWidth="2.5" />
          </svg>
        </span>
      </motion.h2>
      <motion.p variants={rise} className="body-copy mt-6 whitespace-pre-line text-[15px] font-medium leading-[1.6] text-ink/80 lg:mt-[clamp(1.4rem,3.6vh,2.4rem)] lg:text-[clamp(15px,1.15vw,21px)]">
        {body}
      </motion.p>
      <motion.ul variants={rise} className="mt-8 grid grid-cols-2 gap-y-6 sm:grid-cols-4 lg:mt-[clamp(1.6rem,5vh,3.5rem)] lg:-ml-[1.4vw] lg:max-w-[43vw]">
        {points.map(({ icon, label }, i) => (
          <li key={icon} className={`flex flex-col items-center px-2 text-center ${i % 2 ? "border-l border-ink/20" : ""} ${i === 2 ? "sm:border-l sm:border-ink/20" : ""}`}>
            <svg viewBox="0 0 48 48" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-11 w-11 text-brand lg:h-[clamp(40px,3.2vw,58px)] lg:w-[clamp(40px,3.2vw,58px)]">
              {FOAM_ICONS[icon]}
            </svg>
            <span className="body-copy mt-3 whitespace-pre-line max-w-[10rem] text-[13px] font-semibold leading-[1.35] text-ink lg:text-[clamp(12.5px,0.9vw,16px)]">{label}</span>
          </li>
        ))}
      </motion.ul>
    </motion.div>
  );
}

/**
 * A full-screen foam banner: heading and four points on the left; on the right a target dot on the
 * foam and a beam of light that widens into a round close view (client's own samples, 20 Dec 2026,
 * Bed & Automotive). Beam and round view grow out of the dot together when they scroll into view;
 * the mouse over the round view goes in closer. Under 1024px the zoom sits below the words.
 */
export default function FoamZoomBand({ background, closeUp, label, copy }) {
  const stageRef = useRef(null);
  const lensRef = useRef(null);
  const open = useInView(stageRef, { once: true, amount: 0.5 });

  const [geo, setGeo] = useState(null);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const lens = lensRef.current;
    const read = () => {
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const [px, py] = window.matchMedia("(min-width: 1024px)").matches ? MARK.wide : MARK.small;
      const mx = (W * px) / 100;
      const my = (H * py) / 100;
      /* offset sizes: the growing transform does not change them. */
      const r = lens.offsetWidth / 2;
      const x = lens.offsetLeft;
      const y = lens.offsetTop;
      setGeo({ W, H, mx, my, x, y, r, beam: beamOf(mx, my, x + r, y + r, r - 2) });
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  const follow = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--at", `${((e.clientX - b.left) / b.width) * 100}% ${((e.clientY - b.top) / b.height) * 100}%`);
  };
  const grown = open && geo ? "scale-100 opacity-100" : "scale-[0.03] opacity-0";

  return (
    <section aria-label={label} className="relative mb-1.5 w-full overflow-hidden bg-[#efe6d6] lg:h-svh lg:min-h-[600px]">
      <Image src={background.src} alt={background.alt} fill unoptimized sizes="100vw" className="object-cover" />
      {/* A pale wash under the words only, so the foam stays clear on the right. */}
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,251,243,0.93)_0%,rgba(255,251,243,0.86)_48%,rgba(255,251,243,0)_72%)] lg:bg-[linear-gradient(90deg,rgba(255,251,243,0.86)_0%,rgba(255,251,243,0.76)_28%,rgba(255,251,243,0.36)_44%,rgba(255,251,243,0)_58%)]" />

      <Copy {...copy} />

      <div ref={stageRef} className="relative h-[88vw] md:h-[62vw] lg:absolute lg:inset-0 lg:h-auto">
        {geo?.beam && (
          <svg aria-hidden viewBox={`0 0 ${geo.W} ${geo.H}`} className={`pointer-events-none absolute inset-0 h-full w-full ${GROW} ${grown}`} style={{ transformOrigin: `${geo.mx}px ${geo.my}px` }}>
            <defs>
              <linearGradient id="foam-zoom-beam" gradientUnits="userSpaceOnUse" x1={geo.mx} y1={geo.my} x2={geo.x + geo.r} y2={geo.y + geo.r}>
                <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                <stop offset="0.3" stopColor="#fff" stopOpacity="0.72" />
                <stop offset="1" stopColor="#fff" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <path
              d={`M${geo.mx} ${geo.my}L${geo.beam.up.join(" ")}L${geo.beam.down.join(" ")}Z`}
              fill="url(#foam-zoom-beam)"
              stroke="#fff"
              strokeOpacity="0.9"
              strokeWidth="1.5"
              strokeLinejoin="round"
              style={{ filter: "drop-shadow(0 4px 14px rgba(92,62,10,0.45))" }}
            />
          </svg>
        )}

        <div
          ref={lensRef}
          id="foam-zoom-view"
          onMouseMove={follow}
          className={`group absolute left-[28%] top-[18%] aspect-square w-[62vw] overflow-hidden rounded-full border-[5px] border-white bg-white shadow-[0_26px_60px_-14px_rgba(70,50,15,0.6)] md:w-[46vw] lg:left-[62%] lg:top-[24%] lg:w-[min(32vw,62svh)] lg:border-[7px] ${GROW} ${grown}`}
          style={geo ? { transformOrigin: `${geo.mx - geo.x}px ${geo.my - geo.y}px` } : undefined}
        >
          <Image src={closeUp.src} alt={closeUp.alt} fill unoptimized sizes="(min-width: 1024px) 32vw, 62vw" className="rounded-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-origin:var(--at,50%_50%)] group-hover:scale-[1.55] motion-reduce:transition-none" />
        </div>

        {/* The target dot: red centre, white band, thin outer ring. */}
        {geo && (
          <span aria-hidden className="pointer-events-none absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white shadow-[0_2px_10px_rgba(92,62,10,0.55)] lg:h-10 lg:w-10" style={{ left: geo.mx, top: geo.my }}>
            <span className="absolute inset-0 animate-ping rounded-full border-2 border-white [animation-duration:2.4s] motion-reduce:animate-none" />
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white lg:h-[26px] lg:w-[26px]">
              <span className="h-2.5 w-2.5 rounded-full bg-brand lg:h-[13px] lg:w-[13px]" />
            </span>
          </span>
        )}
      </div>
    </section>
  );
}
