"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import PagePath from "@/components/karmo/chrome/PagePath";
import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import { useGlobal } from "@/cms/CmsProvider";
import { imageStyle } from "@/cms/core";
import { trust } from "@/cms/pages/global";
import TwoTone from "@/components/karmo/TwoTone";

/**
 * Home trust strip — cartoon pack only. Icons, titles and notes come from
 * Admin → Site content → Brand & contact → Trust strip (shared with the division
 * pages, so one edit changes them all). Defaults: src/cms/pages/global.js.
 */

function IconGrid({ items }) {
  const box =
    "aspect-square h-[3.5rem] w-[3.5rem] shrink-0 sm:h-24 sm:w-24";
  const imgPx = 96;

  return (
    <ul className="grid w-full grid-cols-3 gap-x-2 gap-y-4 px-3 py-5 md:grid-cols-3 md:gap-7 md:px-10 md:py-10 lg:grid-cols-6 lg:gap-0 lg:px-16 lg:py-12">
      {items.map(({ title, note, icon, badge }, i) => (
        <li
          key={`${i}-${title}`}
          className={`group text-center lg:px-3 xl:px-4 ${
            i === 0 ? "lg:pl-0" : ""
          } ${i === items.length - 1 ? "lg:pr-0" : ""} ${
            i > 0 ? "lg:border-l lg:border-ink/10" : ""
          }`}
        >
          <span
            className={`relative mx-auto flex items-center justify-center overflow-visible transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 ${box}`}
          >
            {icon?.src ? (
              <Image
                src={icon.src}
                alt=""
                aria-hidden="true"
                width={imgPx}
                height={imgPx}
                className={`object-contain ${box}`}
                style={imageStyle(icon)}
              />
            ) : null}
            {badge ? (
              <span className="pointer-events-none absolute top-[3%] right-[1%] rounded-full bg-white px-[7px] py-[3px] text-[10px] font-black leading-none tracking-tight text-[#e14a50] sm:text-[11px]">
                {badge}
              </span>
            ) : null}
          </span>
          <h3 className="display mt-2 text-[0.62rem] sm:text-[0.72rem] font-bold uppercase leading-snug tracking-[0.08em] text-ink xl:text-[0.78rem]">
            <TwoTone>{title}</TwoTone>
          </h3>
          <p className="body-copy mx-auto mt-1 max-w-[11rem] text-[10.5px] leading-[1.4] sm:mt-1.5 sm:text-[12px] sm:leading-[1.55] text-ink/55 xl:text-[12.5px]">
            {note}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function StandardStrip() {
  const c = useGlobal("trust", trust.defaults);
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };

  if (c.hidden || !c.items?.length) return null;

  return (
    <section className="relative bg-white">
      <PagePath />
      <motion.div
        variants={group}
        {...reveal}
        viewport={VIEWPORT}
      >
        <IconGrid items={c.items} />
      </motion.div>
    </section>
  );
}
