"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise, VIEWPORT } from "@/components/karmo/motion";
import { MATTRESS_DESCRIPTIONS } from "@/components/karmo/product/mattressBrochureText";
import { mattressProspectus } from "@/components/karmo/product/mattressProspectus";

/**
 * A mattress's own pages of the Karmo prospectus, under the layers band (client, 29 Dec 2026).
 * The banner is the prospectus's banner page as printed: the yellow band with the logo and name, the grey
 * quote band with its two brackets, the bedroom photo, the "Mattress Size" list bottom left and the
 * F-E-A-T-U-R-E-S list bottom right. On the bed
 * sits the prospectus's photo of the mattress with its background removed, and under it the four badges
 * (left) and the round pictures (right) of the prospectus's second page. The prospectus's words are in the Description block above
 * (ProductDescription), so they are not repeated here.
 */

/* One bracket of the quote, dark as the prospectus prints it. */
function Bracket({ side }) {
  return (
    <span
      aria-hidden
      className={`absolute inset-y-3 w-5 border-y-[3px] border-[#1d1d1b] sm:inset-y-4 sm:w-9 sm:border-y-4 ${side === "left" ? "left-0 border-l-[3px] sm:border-l-4" : "right-0 border-r-[3px] sm:border-r-4"}`}
    />
  );
}

const LABEL = "mt-2 text-[10.5px] font-semibold leading-tight text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.85)] sm:text-[12.5px]";

function Badge({ item }) {
  return (
    <li className="flex w-[70px] flex-col items-center text-center sm:w-[96px]">
      <Image src={item.src} alt="" width={160} height={160} sizes="84px" className="h-[56px] w-[56px] drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] sm:h-[80px] sm:w-[80px]" />
      <span className={LABEL}>{item.label}</span>
    </li>
  );
}

function Circle({ item }) {
  return (
    <li className="flex w-[74px] flex-col items-center text-center sm:w-[132px]">
      <span className="block h-[68px] w-[68px] overflow-hidden rounded-full shadow-[0_8px_20px_-6px_rgba(0,0,0,0.6)] ring-2 ring-white/90 sm:h-[118px] sm:w-[118px]">
        <Image src={item.src} alt="" width={300} height={300} sizes="118px" className="h-full w-full object-cover" />
      </span>
      <span className={LABEL}>{item.label}</span>
    </li>
  );
}

export default function MattressProspectusBand({ product }) {
  const reduce = useReducedMotion();
  const sheet = mattressProspectus(product?.slug);
  if (!sheet) return null;
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };

  const text = MATTRESS_DESCRIPTIONS[product.slug] || { sections: [] };
  const features = text.sections.find((s) => s.heading === "Features");

  return (
    <section aria-label={`${product.name} in the Karmo prospectus`} className="relative bg-white">
      {/* The prospectus's yellow band: the mattress's logo and name */}
      <div className="bg-[#fbcb0b]">
        <h2 className="shell flex h-[92px] items-center justify-center sm:h-[128px] lg:h-[156px]">
          <Image
            src={sheet.title}
            alt={product.name}
            width={sheet.titleSize[0]}
            height={sheet.titleSize[1]}
            sizes="(min-width: 1024px) 520px, 300px"
            className="w-auto max-w-full object-contain"
            style={{ height: `${Math.round((sheet.titleSize[1] / 596) * 100)}%` }}
          />
        </h2>
      </div>

      {/* The bedroom, with the quote band across it and the mattress on the bed */}
      <div className="relative isolate overflow-hidden bg-[#2b2b2b]">
        <Image src={sheet.room} alt={`A bedroom from the ${product.name} page of the Karmo prospectus`} fill sizes="100vw" className="-z-10 object-cover" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[46%] bg-gradient-to-t from-black/70 via-black/30 to-transparent" />

        <div className="bg-[#8f9091]/85">
          <motion.blockquote variants={rise} {...reveal} viewport={VIEWPORT} className="shell">
            <div className="relative mx-auto max-w-[1120px] px-8 py-6 sm:px-14 sm:py-8">
              <Bracket side="left" />
              <Bracket side="right" />
              <p className="font-serif text-[14.5px] sm:text-justify leading-[1.6] text-white sm:text-[18px] lg:text-[20px]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                {sheet.quote}
              </p>
            </div>
          </motion.blockquote>
        </div>

        <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="shell pb-8 pt-8 sm:pb-10 sm:pt-12">
          <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,820px)_minmax(0,1fr)]">
            <motion.div variants={rise} className="order-2 justify-self-center text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.9)] lg:order-none lg:justify-self-start lg:pb-2" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              <p className="text-[16px] sm:text-[19px]">Mattress Size:</p>
              <ul className="mt-1 space-y-0.5 text-[13.5px] sm:text-[15.5px]">
                {sheet.sizes.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </motion.div>
            <motion.div variants={rise} className="order-1 min-w-0 lg:order-none">
              <Image
                src={sheet.cutout}
                alt={`${product.name}, as shown in the Karmo prospectus`}
                width={sheet.cutoutSize[0]}
                height={sheet.cutoutSize[1]}
                sizes="(min-width: 1024px) 820px, 94vw"
                className="mx-auto h-auto w-full max-w-[820px] drop-shadow-[0_26px_26px_rgba(0,0,0,0.5)]"
              />
            </motion.div>
            {features ? (
              <motion.div variants={rise} className="order-3 justify-self-center text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.9)] lg:order-none lg:justify-self-end lg:pb-2" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                <p className="text-[18px] tracking-[0.16em] sm:text-[22px]">F-E-A-T-U-R-E-S</p>
                <ul className="mt-2 space-y-1 text-[13.5px] sm:text-[15.5px]">
                  {features.items.map((f) => (
                    <li key={f.text} className="flex gap-2.5">
                      <span aria-hidden>•</span>
                      {f.text}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ) : null}
          </div>

          <motion.div variants={rise} className="mt-8 flex flex-col items-center gap-7 sm:mt-10 lg:flex-row lg:items-start lg:justify-between">
            <ul className="flex flex-wrap justify-center gap-x-1 gap-y-4 sm:gap-x-3">
              {sheet.badges.map((b) => <Badge key={b.label} item={b} />)}
            </ul>
            {sheet.circles ? (
              <ul className="flex flex-wrap justify-center gap-x-1 gap-y-4 sm:gap-x-3">
                {sheet.circles.map((c) => <Circle key={c.label} item={c} />)}
              </ul>
            ) : null}
            {sheet.twoInOne ? (
              <div className="text-center">
                <p className="display text-[44px] font-black leading-none text-white [text-shadow:0_3px_10px_rgba(0,0,0,0.6)] sm:text-[60px]">2 in 1</p>
                <p className="mt-3 inline-flex overflow-hidden rounded-full text-[13px] font-bold text-white shadow-lg sm:text-[16px]">
                  <span className="bg-[#231f20] px-4 py-2">{sheet.twoInOne.sides[0]}</span>
                  <span className="bg-[#E21F26] px-4 py-2">{sheet.twoInOne.sides[1]}</span>
                </p>
                <p className="mt-2 text-[13px] font-semibold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.85)] sm:text-[15px]">{sheet.twoInOne.note}</p>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
