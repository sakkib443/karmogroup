"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowRight } from "react-icons/fi";

import FoamBeams, { TargetDot } from "@/components/karmo/division/FoamBeams";
import {
  IconClaimCushion,
  IconClaimLight,
  IconClaimLoad,
  IconServiceDensity,
  IconServiceFormula,
  IconServiceLight,
  IconServiceScale,
} from "@/components/karmo/home/footwearClaimIcons";
import { group, rise } from "@/components/karmo/motion";

/**
 * The Footwear page's first banner: the layout of the home page's footwear band with its own shoe and
 * its own words (client, 20 Dec 2026). The shoe is the home page's opened shoe with its upper turned Karmo red
 * (client, 21 Dec 2026; before that red-trainer-cutout.webp, a whole trainer). Every fact here is already on the
 * site: the three densities in data/divisions/foam.js, closed-cell from the client's brochure.
 */
const CLAIMS = [
  { Icon: IconClaimCushion, title: "Soft landing", body: "Takes the knock out of every step." },
  { Icon: IconClaimLoad, title: "Holds its shape", body: "Springs back after a long day on foot." },
  { Icon: IconClaimLight, title: "Easy to wear", body: "Comfort that adds very little weight." },
];
const PARTS = [
  ["Collar", "Mid density"],
  ["Tongue", "Low density"],
  ["Insole", "High density"],
];
const MICRO = ["Closed-cell foam", "Cushions the heel", "Returns to shape", "Light in the hand"];
const SERVICES = [
  { Icon: IconServiceDensity, title: "Peeling rolls", body: "Foam in rolls for footwear plants." },
  { Icon: IconServiceFormula, title: "Made to your need", body: "Tell us the part, we match the foam." },
  { Icon: IconServiceLight, title: "Collar to insole", body: "One supplier for every soft part." },
  { Icon: IconServiceScale, title: "Since 1965", body: "Foam made in Bangladesh by Karmo." },
];

export default function FootwearHero() {
  const reduce = useReducedMotion();
  const stageRef = useRef(null);
  const dot = useRef(null);
  const lens = useRef(null);
  const [pairs] = useState(() => [{ dot, lens }]);
  const enter = reduce ? {} : { initial: "hidden", animate: "show" };

  return (
    <section aria-label="Karmo footwear foam" className="relative overflow-hidden bg-black text-white">
      <Image src="/pages/foam/footwear/banners/dark-foam-folds.webp" alt="" aria-hidden fill priority unoptimized sizes="100vw" className="object-cover" />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.82)_0%,rgba(0,0,0,0.62)_38%,rgba(0,0,0,0.3)_66%,rgba(0,0,0,0.55)_100%),linear-gradient(0deg,rgba(0,0,0,0.75)_0%,rgba(0,0,0,0)_34%)]" />

      <motion.div variants={group} {...enter} className="relative z-[1] mx-auto flex w-full max-w-[1840px] flex-col px-6 pb-8 pt-16 sm:px-10 lg:min-h-[calc(100svh-112px)] lg:px-[4.5vw] lg:pb-[clamp(1.25rem,3vh,2.25rem)] lg:pt-[clamp(3.5rem,8vh,5.5rem)]">
        <div ref={stageRef} className="relative grid flex-1 items-center gap-10 lg:grid-cols-[minmax(0,37vw)_minmax(0,1fr)_clamp(11rem,14vw,17rem)] lg:gap-[1.6vw]">
          <FoamBeams id="footwear-hero-beam" stageRef={stageRef} pairs={pairs} />

          <div>
            <motion.p variants={rise} className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.26em] text-white/75 lg:text-[clamp(11px,0.78vw,14px)]">
              Foam for shoemakers
              <span aria-hidden className="h-px w-12 bg-brand" />
            </motion.p>
            <motion.h1 variants={rise} className="display mt-3 text-[clamp(1.9rem,8vw,3rem)] font-light uppercase leading-[1.08] tracking-[-0.01em] lg:whitespace-nowrap lg:text-[clamp(1.6rem,2.65vw,3.3rem)]">
              Comfort starts
              <span className="block">
                inside <span className="font-semibold text-brand">the shoe</span>
              </span>
            </motion.h1>
            <motion.p variants={rise} className="body-copy mt-3 max-w-[36rem] text-[14px] leading-[1.55] text-white/75 lg:text-[clamp(13px,0.95vw,17px)]">
              From the collar around the ankle to the insole under the heel, Karmo makes the foam that people feel but never see.
            </motion.p>

            <motion.ul variants={rise} className="mt-5 grid gap-px overflow-hidden rounded-xl bg-white/12 ring-1 ring-white/12 sm:grid-cols-3 lg:mt-[clamp(0.9rem,2.4vh,1.6rem)]">
              {CLAIMS.map(({ Icon, title, body }) => (
                <li key={title} className="flex items-center gap-3 bg-black/55 px-4 py-3 sm:block">
                  <span className="block h-10 w-10 shrink-0 overflow-hidden rounded-full lg:h-[clamp(34px,2.4vw,46px)] lg:w-[clamp(34px,2.4vw,46px)]">
                    <Icon />
                  </span>
                  <div>
                    <p className="text-[12px] font-bold uppercase tracking-[0.06em] sm:mt-2 lg:text-[clamp(11px,0.74vw,14px)]">{title}</p>
                    <p className="mt-1 text-[12px] leading-[1.4] text-white/65 lg:text-[clamp(11px,0.72vw,13.5px)]">{body}</p>
                  </div>
                </li>
              ))}
            </motion.ul>

            <motion.div variants={rise} className="mt-5 flex flex-col gap-5 lg:mt-[clamp(0.9rem,2.4vh,1.6rem)] 2xl:flex-row 2xl:items-center 2xl:gap-8">
              <dl className="grid flex-1 grid-cols-3 gap-3">
                {PARTS.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/60 lg:text-[clamp(10px,0.62vw,12px)]">{label}</dt>
                    <dd className="mt-1 whitespace-nowrap text-[14.5px] font-bold tabular-nums lg:text-[clamp(14px,1.02vw,19px)]">{value}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/contact" className="inline-flex h-12 w-fit items-center gap-2 bg-brand px-6 text-[12px] font-bold uppercase tracking-[0.12em] text-white transition-colors duration-300 hover:bg-brand-dark">
                Ask for a quote
                <FiArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </motion.div>
          </div>

          {/* The dot sits on the heel of the white foam layer. */}
          <div className="relative mx-auto aspect-[1097/1090] w-full max-w-[34rem] lg:max-w-[calc((100svh-290px)*1.006)]">
            <Image src="/pages/foam/footwear/banners/red-shoe-layers.webp" alt="Red sports shoe opened up to show its foam insole, white foam midsole and rubber outsole" fill priority unoptimized sizes="(min-width: 1024px) 42vw, 92vw" className="object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]" />
            <TargetDot dotRef={dot} className="hidden lg:flex" style={{ left: "94.7%", top: "51.9%" }} />
          </div>

          <div className="flex items-center gap-6 lg:block">
            <div ref={lens} className="relative z-[3] aspect-square w-36 shrink-0 overflow-hidden rounded-full border-[4px] border-white shadow-[0_18px_40px_rgba(0,0,0,0.6)] lg:w-full lg:border-[5px]">
              <Image src="/pages/foam/footwear/banners/white-foam-cells.webp" alt="Footwear foam magnified to show its cell structure" fill unoptimized sizes="17rem" className="scale-[1.08] object-cover" />
            </div>
            <div className="lg:mt-4">
              <p className="text-[12px] font-bold uppercase tracking-[0.08em] lg:text-[clamp(11px,0.78vw,14px)]">Inside the sole</p>
              <ul className="mt-2 space-y-1.5">
                {MICRO.map((t) => (
                  <li key={t} className="flex items-center gap-2 text-[12.5px] text-white/85 lg:text-[clamp(11.5px,0.76vw,14px)]">
                    <span aria-hidden className="h-1 w-1 shrink-0 rounded-full bg-brand" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <motion.ul variants={rise} className="mt-8 grid gap-x-6 gap-y-5 border-t border-white/15 pt-5 sm:grid-cols-2 lg:mt-[clamp(0.75rem,2vh,1.75rem)] lg:grid-cols-4 lg:gap-x-0">
          {SERVICES.map(({ Icon, title, body }, i) => (
            <li key={title} className={`flex gap-3 ${i ? "lg:border-l lg:border-white/15 lg:pl-6" : ""}`}>
              <Icon />
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.04em] lg:text-[clamp(11px,0.74vw,14px)]">{title}</p>
                <p className="mt-0.5 text-[12px] leading-[1.45] text-white/65 lg:text-[clamp(11px,0.72vw,13.5px)]">{body}</p>
              </div>
            </li>
          ))}
        </motion.ul>
      </motion.div>
    </section>
  );
}
