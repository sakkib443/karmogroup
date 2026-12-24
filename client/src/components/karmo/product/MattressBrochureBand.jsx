"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise, VIEWPORT } from "@/components/karmo/motion";

/**
 * A product's own page of the Karmo mattress brochure, laid out in the site's style: its name in the
 * middle, the brochure's wide picture, then pictures on one side and the words, size table and lists on
 * the other, and two pictures edge to edge at the end. Used by the Folding Mattress (brochure pages
 * 17-18) and the Mattress Topper (pages 23-24), which are not spring mattresses, so the layer, firmness
 * and "five layers" bands of the other mattress pages do not apply to them (client, 24 Dec 2026).
 * The words and pictures live in data/divisions/mattress.js under each product's `brochure`.
 */
const ZOOM =
  "transform-gpu [backface-visibility:hidden] [will-change:transform,scale] transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]";

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="mt-[3px] h-4 w-4 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5l3.2 3L13 4.5" />
    </svg>
  );
}

export default function MattressBrochureBand({ product }) {
  const reduce = useReducedMotion();
  const b = product?.brochure;
  if (!b) return null;
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };
  const id = `${product.slug}-brochure`;

  return (
    <section aria-labelledby={`${id}-title`} className="my-1.5 bg-[#faf7f1]">
      <motion.header variants={group} {...reveal} viewport={VIEWPORT} className="flex flex-col items-center px-5 pb-9 pt-12 text-center sm:pt-14 lg:pb-12 lg:pt-20">
        <motion.p variants={rise} className="flex items-center gap-4 text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">
          <span aria-hidden className="h-px w-12 bg-brand" />
          {b.eyebrow}
          <span aria-hidden className="h-px w-12 bg-brand" />
        </motion.p>
        <motion.h2 variants={rise} id={`${id}-title`} className="display section-heading title-card-line mt-4 uppercase text-ink">
          {b.lead} <span className="text-brand">{b.accent}</span>
        </motion.h2>
        <motion.span variants={rise} aria-hidden className="mt-5 block h-[3px] w-16 bg-brand" />
        <motion.p variants={rise} className="body-copy mt-6 max-w-[52rem] text-[15px] leading-[1.75] text-ink/75 lg:text-[17px]">
          {b.quote}
        </motion.p>
      </motion.header>

      {/* The brochure's wide picture, with nothing laid over it. */}
      <div className="group relative aspect-[16/9] w-full overflow-hidden bg-[#e9e6e1] sm:aspect-[21/9] lg:aspect-[5/2]">
        <Image src={b.banner.src} alt={b.banner.alt} fill sizes="100vw" className={`object-cover ${ZOOM}`} />
      </div>

      {/* The brochure's three "Features". */}
      <motion.ul variants={group} {...reveal} viewport={VIEWPORT} className="grid bg-[#20242c] text-white sm:grid-cols-3">
        {b.features.map((f, i) => (
          <motion.li key={f} variants={rise} className="flex items-center gap-4 border-b border-white/10 px-5 py-5 last:border-0 sm:border-b-0 sm:border-r sm:px-6 lg:px-10 lg:py-7">
            <span aria-hidden className="display text-[26px] font-semibold leading-none text-brand lg:text-[32px]">{String(i + 1).padStart(2, "0")}</span>
            <span className="text-[14px] font-semibold leading-snug lg:text-[16px]">{f}</span>
          </motion.li>
        ))}
      </motion.ul>

      <div className="mx-auto grid w-full max-w-[1680px] items-center gap-10 px-5 pt-10 md:px-8 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:pt-16 xl:gap-24">
        {/* Pictures */}
        <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="min-w-0">
          <motion.div variants={rise} className={`group relative aspect-[4/3] overflow-hidden ${b.image.fit === "contain" ? "bg-white" : "bg-[#f3efe8]"}`}>
            <Image src={b.image.src} alt={b.image.alt} fill sizes="(min-width: 1024px) 46vw, 100vw" className={`${b.image.fit === "contain" ? "object-contain p-[5%]" : "object-cover"} ${ZOOM}`} />
            {b.image.badge && (
              <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand shadow-sm">
                {b.image.badge}
              </span>
            )}
          </motion.div>
          {b.details && (
            <motion.ul variants={rise} className="mt-1.5 grid grid-cols-3 gap-1.5">
              {b.details.map((d) => (
                <li key={d.src} className="flex flex-col items-center bg-white px-2 py-5 text-center sm:py-6">
                  <span className="group relative block h-[84px] w-[84px] overflow-hidden rounded-full ring-1 ring-ink/10 sm:h-[112px] sm:w-[112px]">
                    <Image src={d.src} alt={d.alt} fill sizes="112px" className={`object-cover ${ZOOM}`} />
                  </span>
                  <span className="mt-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink sm:text-[13px]">{d.label}</span>
                </li>
              ))}
            </motion.ul>
          )}
          {b.gallery && (
            <motion.ul variants={rise} className="mt-1.5 grid grid-cols-2 gap-1.5">
              {b.gallery.map((g) => (
                <li key={g.src} className={`group relative aspect-[4/3] overflow-hidden ${g.fit === "contain" ? "bg-white" : "bg-[#f3efe8]"}`}>
                  <Image src={g.src} alt={g.alt} fill sizes="(min-width: 1024px) 23vw, 50vw" className={`${g.fit === "contain" ? "object-contain p-[5%]" : "object-cover"} ${ZOOM}`} />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-ink shadow-sm sm:text-[12px]">
                    {g.caption}
                  </span>
                </li>
              ))}
            </motion.ul>
          )}
        </motion.div>

        {/* Words, sizes and lists */}
        <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="min-w-0">
          <motion.p variants={rise} className="body-copy max-w-[38rem] text-[15px] leading-[1.7] text-ink/75 lg:text-[16px]">
            {b.about}
          </motion.p>

          <motion.div variants={rise} className="mt-7 overflow-hidden bg-white ring-1 ring-ink/[0.08]">
            <table className="w-full border-collapse text-left text-[14px] text-ink">
              <caption className="sr-only">{`${product.name}: ${b.sizeTitle}`}</caption>
              <thead>
                <tr className="bg-[#20242c] text-[12px] uppercase tracking-[0.12em] text-white">
                  <th scope="col" className="w-[30%] py-3 pl-4 pr-2 font-semibold sm:pl-5">{b.sizeTitle}</th>
                  <th scope="col" className="py-3 pl-2 pr-2 font-semibold">Length × Width</th>
                  <th scope="col" className="py-3 pl-2 pr-4 font-semibold">Thickness</th>
                </tr>
              </thead>
              <tbody>
                {b.sizes.map(([name, size, thick]) => (
                  <tr key={size} className="border-b border-ink/[0.07] last:border-0">
                    <th scope="row" className="py-3 pl-4 pr-2 font-semibold text-ink/70 sm:pl-5">{name}</th>
                    <td className="py-3 pl-2 pr-2 font-semibold tabular-nums">{size}</td>
                    <td className="py-3 pl-2 pr-4 font-semibold tabular-nums">{thick}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>

          <motion.div variants={rise} className="mt-7">
            <h3 className="text-[17px] font-bold text-ink">{b.listTitle}</h3>
            <ul className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {b.list.map((item) => (
                <li key={item} className="flex gap-2.5 text-[15px] leading-snug text-ink/80">
                  <Check />
                  {item}
                </li>
              ))}
            </ul>
          </motion.div>

          {b.chips && (
            <motion.div variants={rise} className="mt-7">
              <h3 className="text-[17px] font-bold text-ink">{b.chips.title}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {b.chips.items.map((c) => (
                  <li key={c} className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold text-ink ring-1 ring-ink/[0.12]">{c}</li>
                ))}
              </ul>
            </motion.div>
          )}

          {/* The brochure's four small marks. */}
          <motion.dl variants={rise} className="mt-7 grid grid-cols-2 bg-white text-center ring-1 ring-ink/[0.08] sm:grid-cols-4">
            {b.marks.map((m) => (
              <div key={m} className="flex items-center justify-center border-b border-r border-ink/10 px-2 py-3.5 even:border-r-0 sm:border-b-0 sm:even:border-r sm:last:border-r-0 [&:nth-last-child(-n+2)]:border-b-0">
                <dt className="sr-only">Mark</dt>
                <dd className="display text-[13px] font-semibold uppercase tracking-[0.06em] text-ink sm:text-[14px]">{m}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>
      </div>

      {/* Two of its own pictures, edge to edge. */}
      <ul className="mt-12 grid grid-cols-1 gap-1.5 bg-white pt-1.5 md:grid-cols-2 lg:mt-16">
        {b.pair.map((p) => (
          <li key={p.src} className={`group relative aspect-[4/3] overflow-hidden md:aspect-[16/10] ${p.fit === "contain" ? "bg-white" : "bg-[#f3efe8]"}`}>
            <Image src={p.src} alt={p.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className={`${p.fit === "contain" ? "object-contain p-[4%]" : "object-cover"} ${ZOOM}`} />
            <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3.5 py-1.5 text-[12px] font-semibold text-ink shadow-sm sm:bottom-4 sm:left-4 sm:text-[13px]">
              {p.caption}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
