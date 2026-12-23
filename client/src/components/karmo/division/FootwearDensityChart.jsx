"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise, VIEWPORT } from "@/components/karmo/motion";
import { LeafRule } from "@/components/karmo/division/DivisionProducts";
import { useFootwear } from "@/components/karmo/division/footwearContent";

/** The catalogue's "Details of all density foam", with the widths and thicknesses beside it
 *  (client, 21 Dec 2026). A range button keeps its own grades lit and dims the rest, so the
 *  table never jumps. */
export default function FootwearDensityChart() {
  const { densityRanges, densityRows, densitySizes, texts } = useFootwear();
  const [range, setRange] = useState("All");
  const reveal = useReducedMotion() ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <section id="density-chart" className="relative mb-1.5 scroll-mt-[7rem] overflow-hidden bg-[#faf7f1] pb-14 pt-12 lg:pb-20 lg:pt-16">
      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="shell relative text-center">
        <motion.div variants={rise}>
          <span className="text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">{texts.chartEyebrow}</span>
          <h2 className="display section-heading title-card-line mt-4 uppercase text-ink">
            {`${texts.chartHeading} `}<span className="text-brand">{texts.chartAccent}</span>
          </h2>
          <LeafRule />
        </motion.div>
      </motion.div>

      <div className="mx-auto mt-10 grid w-full max-w-[1680px] gap-6 px-5 md:px-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:px-10">
        <div className="min-w-0 bg-white ring-1 ring-ink/[0.07]">
          <div role="group" aria-label="Foam range" className="flex flex-wrap gap-2 p-4">
            {densityRanges.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                className={`h-10 px-4 text-[13px] font-semibold transition-colors ${range === r ? "bg-brand text-white" : "bg-[#f3efe8] text-ink/75 hover:bg-[#e9e3d8]"}`}
              >
                {r}
              </button>
            ))}
          </div>
          <table className="w-full border-collapse text-left text-[13px] tabular-nums text-ink sm:text-[14px]">
            <thead>
              <tr className="bg-[#20242c] text-[12px] text-white sm:text-[13px]">
                <th scope="col" className="py-3 pl-4 pr-2 font-semibold sm:pl-5">Grade</th>
                <th scope="col" className="hidden px-2 py-3 font-semibold sm:table-cell">Code</th>
                <th scope="col" className="px-2 py-3 font-semibold">Density</th>
                <th scope="col" className="px-2 py-3 font-semibold">Hardness</th>
                <th scope="col" className="hidden px-2 py-3 font-semibold sm:table-cell">Range</th>
                <th scope="col" className="py-3 pl-2 pr-4 font-semibold">Colour</th>
              </tr>
            </thead>
            <tbody>
              {densityRows.map((r) => {
                const lit = range === "All" || r.range === range;
                return (
                  <tr key={r.code} className={`border-b border-ink/[0.07] transition-[opacity,background-color] duration-300 last:border-0 hover:bg-brand/[0.04] ${lit ? "" : "opacity-25"}`}>
                    <th scope="row" className="py-2 pl-4 pr-2 font-bold sm:pl-5">
                      <span className="flex items-center gap-3">
                        <span aria-hidden className="h-5 w-2 shrink-0" style={{ backgroundColor: r.chart }} />
                        {r.grade}
                      </span>
                    </th>
                    <td className="hidden px-2 py-2 text-ink/65 sm:table-cell">{r.code}</td>
                    <td className="px-2 py-2">{r.density} ±</td>
                    <td className="px-2 py-2">{r.hardness} ±</td>
                    <td className="hidden px-2 py-2 sm:table-cell">{r.range}</td>
                    <td className="py-2 pl-2 pr-4">{r.colour}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col bg-white ring-1 ring-ink/[0.07]">
          <div className="relative min-h-[260px] flex-1 overflow-hidden">
            <Image src={densitySizes.picture.src} alt={densitySizes.picture.alt} fill sizes="(min-width: 1024px) 36vw, 100vw" className="object-cover" />
          </div>
          <div className="p-5 lg:p-6">
            <h3 className="text-[17px] font-bold text-ink">Width by density</h3>
            <dl className="mt-3 grid grid-cols-3 border border-ink/10 text-center">
              {densitySizes.widths.map(([d, w]) => (
                <div key={d} className="flex flex-col-reverse border-r border-ink/10 px-1 py-3 last:border-0">
                  <dt className="mt-1 text-[12px] text-ink/65 sm:text-[13px]">{d}</dt>
                  <dd className="text-[22px] font-bold leading-none text-brand">{w}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-6 text-[17px] font-bold text-ink">
              Thickness <span className="text-[14px] font-normal text-ink/60">in mm</span>
            </h3>
            <ul className="mt-3 grid grid-cols-6 gap-1.5">
              {densitySizes.thickness.map((t) => (
                <li key={t} className="bg-[#f3efe8] py-2 text-center text-[14px] font-semibold tabular-nums text-ink">{t}</li>
              ))}
            </ul>
            <p className="body-copy mt-4 text-[14px] leading-[1.55] text-ink/65">{texts.chartNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
