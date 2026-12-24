"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import FootwearFoamBanner from "@/components/karmo/division/FootwearFoamBanner";
import { group, rise, VIEWPORT } from "@/components/karmo/motion";
import { footwearFoams } from "@/data/divisions/foamFootwear";

/**
 * The four footwear foams of the menu, one section each, under the two big pictures (client, 22 Dec 2026).
 * Facts, sizes and pictures from the Karmo Foam Catalogue (pages 18, 19 and 22), laid out in the site's
 * own style: big picture and two smaller ones on one side, words, size table and uses on the other.
 * Sections take turns left and right. Each one carries the id the Footwear menu links to.
 * Each foam opens with its name in the middle of the page, then its wide banner, then the pictures and
 * tables (client, 24 Dec 2026).
 */
function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="mt-[3px] h-4 w-4 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5l3.2 3L13 4.5" />
    </svg>
  );
}

/* Cream and white take turns, so the last (white) one stands clear of the cream density chart below it,
   with no strip of page between them (client, 22 Dec 2026). */
function FoamSection({ foam, index, last }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };
  const flip = index % 2 === 1;
  const number = String(index + 1).padStart(2, "0");

  return (
    <section
      id={foam.id}
      aria-labelledby={`${foam.id}-title`}
      className={`scroll-mt-28 ${last ? "" : "mb-1.5"} ${flip ? "bg-white" : "bg-[#faf7f1]"}`}
    >
      <motion.header variants={group} {...reveal} viewport={VIEWPORT} className="flex flex-col items-center px-5 pb-9 pt-12 text-center sm:pt-14 lg:pb-12 lg:pt-20">
        <motion.p variants={rise} className="flex items-center gap-4 text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">
          <span aria-hidden className="h-px w-12 bg-brand" />
          Footwear foam {number}
          <span aria-hidden className="h-px w-12 bg-brand" />
        </motion.p>
        <motion.h2 variants={rise} id={`${foam.id}-title`} className="display section-heading title-card-line mt-4 uppercase text-ink">
          {foam.lead} <span className="text-brand">{foam.accent}</span>
        </motion.h2>
        <motion.span variants={rise} aria-hidden className="mt-5 block h-[3px] w-16 bg-brand" />
      </motion.header>
      {foam.banner && <FootwearFoamBanner id={foam.banner} />}
      <div className="mx-auto grid w-full max-w-[1680px] items-center gap-10 px-5 pt-10 md:px-8 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:pt-16 xl:gap-24">
        {/* Pictures */}
        <motion.div variants={group} {...reveal} viewport={VIEWPORT} className={`min-w-0 ${flip ? "lg:order-2" : ""}`}>
          {/* Every picture zooms in slowly under the mouse, like the category tiles; nothing lies over the pictures
              but the number and the small labels (client, 23 Dec 2026). */}
          <motion.div variants={rise} className="group relative aspect-[4/3] overflow-hidden bg-[#f3efe8]">
            <Image src={foam.image} alt={foam.alt} fill sizes="(min-width: 1024px) 46vw, 100vw" className={`object-cover transform-gpu [backface-visibility:hidden] [will-change:transform,scale] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]`} />
            <span aria-hidden className="display absolute bottom-3 left-4 text-[clamp(44px,5vw,88px)] font-semibold leading-none text-white/90 [text-shadow:0_2px_18px_rgba(0,0,0,0.35)]">
              {number}
            </span>
            {foam.badge && (
              <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand shadow-sm">
                {foam.badge}
              </span>
            )}
          </motion.div>
          <motion.ul variants={rise} className="mt-1.5 grid grid-cols-2 gap-1.5">
            {foam.gallery.map((g) => (
              <li key={g.src} className="group relative aspect-[4/3] overflow-hidden bg-[#f3efe8]">
                <Image src={g.src} alt={g.alt} fill sizes="(min-width: 1024px) 23vw, 50vw" className={`${g.fit === "contain" ? "object-contain p-[6%]" : "object-cover"} transform-gpu [backface-visibility:hidden] [will-change:transform,scale] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]`} />
                <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-ink shadow-sm sm:text-[12px]">
                  {g.caption}
                </span>
              </li>
            ))}
          </motion.ul>
        </motion.div>

        {/* Words, sizes and uses */}
        <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="min-w-0">
          <motion.p variants={rise} className="body-copy max-w-[38rem] text-[15px] leading-[1.7] text-ink/75 lg:text-[16px]">
            {foam.intro}
          </motion.p>

          <motion.div variants={rise} className="mt-7 overflow-hidden bg-white ring-1 ring-ink/[0.08]">
            <table className="w-full border-collapse text-left text-[14px] text-ink">
              <caption className="sr-only">{`${foam.lead} ${foam.accent} sizes`}</caption>
              <thead>
                <tr className="bg-[#20242c] text-[12px] uppercase tracking-[0.12em] text-white">
                  <th scope="col" className="w-[38%] py-3 pl-4 pr-2 font-semibold sm:pl-5">Product size</th>
                  <th scope="col" className="py-3 pl-2 pr-4 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody>
                {foam.specs.map(([k, v]) => (
                  <tr key={k} className="border-b border-ink/[0.07] last:border-0">
                    <th scope="row" className="py-3 pl-4 pr-2 font-semibold text-ink/70 sm:pl-5">{k}</th>
                    <td className="py-3 pl-2 pr-4 font-semibold tabular-nums">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {foam.sizes && (
              <div className="border-t border-ink/[0.07] p-4 sm:p-5">
                <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink/60">Width by density</p>
                <dl className="mt-3 grid grid-cols-3 border border-ink/10 text-center">
                  {foam.sizes.map((s) => (
                    <div key={s.grade} className="flex flex-col-reverse border-r border-ink/10 px-1 py-3 last:border-0">
                      <dt className="mt-1 text-[12px] text-ink/65 sm:text-[13px]">{s.grade}</dt>
                      <dd className="text-[22px] font-bold leading-none text-brand">{s.width}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </motion.div>

          {foam.rows && (
            <motion.div variants={rise} className="mt-7">
              <h3 className="text-[17px] font-bold text-ink">{foam.rows.title}</h3>
              <dl className="mt-3 grid grid-cols-3 bg-white text-center ring-1 ring-ink/[0.08]">
                {foam.rows.items.map(([k, v]) => (
                  <div key={k} className="border-r border-ink/10 px-2 py-3.5 last:border-0">
                    <dt className="display text-[16px] font-semibold uppercase tracking-[0.06em] text-ink">{k}</dt>
                    <dd className="mt-1 text-[13px] font-semibold text-brand sm:text-[14px]">{v}</dd>
                  </div>
                ))}
              </dl>
            </motion.div>
          )}
          {foam.chips && (
            <motion.div variants={rise} className="mt-7">
              <h3 className="text-[17px] font-bold text-ink">{foam.chips.title}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {foam.chips.items.map((c) => (
                  <li key={c} className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold tabular-nums text-ink ring-1 ring-ink/[0.12]">{c}</li>
                ))}
              </ul>
            </motion.div>
          )}

          <motion.div variants={rise} className="mt-7">
            <h3 className="text-[17px] font-bold text-ink">{foam.listTitle}</h3>
            <ul className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {foam.list.map((item) => (
                <li key={item} className="flex gap-2.5 text-[15px] leading-snug text-ink/80">
                  <Check />
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      </div>

      {/* Two of this foam's own catalogue pictures, edge to edge, before the next foam starts (client, 24 Dec 2026). */}
      <ul className="mt-12 grid grid-cols-1 gap-1.5 bg-white pt-1.5 md:grid-cols-2 lg:mt-16">
        {foam.pair.map((p) => (
          <li key={p.src} className={`group relative aspect-[4/3] overflow-hidden ${foam.pairTall ? "md:aspect-[4/3]" : "md:aspect-[16/10]"} ${p.backdrop ? "bg-[#211b17]" : p.fit === "contain" ? "bg-white" : "bg-[#f3efe8]"}`}>
            {p.backdrop && <Image src={p.backdrop} alt="" aria-hidden fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover brightness-[0.55]" />}
            <Image
              src={p.src}
              alt={p.alt}
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className={`transform-gpu [backface-visibility:hidden] [will-change:transform,scale] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] ${p.fit === "contain" ? `object-contain ${p.backdrop ? "p-[5%] drop-shadow-[0_22px_22px_rgba(0,0,0,0.5)]" : "p-[4%]"}` : `object-cover ${p.pos === "bottom" ? "object-bottom origin-bottom" : ""}`}`}
            />
            <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3.5 py-1.5 text-[12px] font-semibold text-ink shadow-sm sm:bottom-4 sm:left-4 sm:text-[13px]">
              {p.caption}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function FootwearFoamSections() {
  return footwearFoams.map((foam, i) => <FoamSection key={foam.id} foam={foam} index={i} last={i === footwearFoams.length - 1} />);
}
