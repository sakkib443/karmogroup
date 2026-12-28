"use client";

/**
 * Bed & Automotive products: one heading per contour design, its foams as cards under it
 * (client, 17 Dec 2026). Same cards and ground as the Furniture page's offers.
 */
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import { FoamCatalogueCard, LeafRule } from "@/components/karmo/division/DivisionProducts";
import SearchHeading from "@/components/karmo/chrome/SearchHeading";
import TwoTone from "@/components/karmo/TwoTone";

const link = "font-semibold text-ink underline decoration-ink/20 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand";

export default function ContourProducts({ offersId = "foam-offers", groups = [], textureSrc }) {
  const reveal = useReducedMotion() ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <section id={offersId} aria-label="Contour design foam" className="relative scroll-mt-[7.5rem] overflow-x-clip bg-white pb-16 pt-4 lg:pb-24 lg:pt-6">
      {/* The texture is one screen tall and stays put while the five groups scroll over it: stretched
          over the whole section it would be soft, repeated it shows its seams. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
        <div className="sticky top-0 h-[100svh] max-h-full">
          <Image src={textureSrc} alt="" fill sizes="50vw" className="object-cover opacity-[0.38]" />
          <span className="absolute inset-0 bg-white/55" />
        </div>
      </div>

      {groups.map((g, i) => (
        <div key={g.id} id={g.id} className="relative z-[1] scroll-mt-[7.5rem] [&+&]:mt-14 lg:[&+&]:mt-20">
          <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="shell mb-6 text-center lg:mb-8">
            <motion.div variants={fade}>
              <span className="text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">Contour foam</span>
              <h2 className="display section-heading title-card-line mt-4 uppercase text-ink">
                <TwoTone>{g.name} <span className="text-brand">design foam</span></TwoTone>
              </h2>
              {i === 0 ? <SearchHeading /> : null}
              <LeafRule />
            </motion.div>
          </motion.div>

          <motion.div
            variants={group}
            {...reveal}
            viewport={VIEWPORT}
            className={`mx-auto grid w-full max-w-[1680px] grid-cols-1 items-stretch gap-5 px-5 sm:grid-cols-2 sm:gap-6 md:px-8 lg:px-10 ${
              g.items.length === 4
                ? "lg:grid-cols-4"
                : "sm:max-lg:[&>*:last-child:nth-child(odd)]:col-span-2 sm:max-lg:[&>*:last-child:nth-child(odd)]:w-[calc(50%-0.75rem)] sm:max-lg:[&>*:last-child:nth-child(odd)]:justify-self-center lg:grid-cols-3 lg:gap-7"
            }`}
          >
            {g.items.map((item) => <FoamCatalogueCard key={item.id} item={item} />)}
          </motion.div>
        </div>
      ))}

      <p className="body-copy relative z-[1] mt-10 px-5 text-center text-[14px] text-ink/50 lg:mt-12">
        Need a custom size?{" "}
        <a href="tel:+8801713483284" className={link}>Call 01713 483 284</a>
        {" · "}
        <Link href="/contact" className={link}>Send a message</Link>
      </p>
    </section>
  );
}
