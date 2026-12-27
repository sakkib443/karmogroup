"use client";

import { useReducedMotion } from "framer-motion";

import { Row } from "@/components/karmo/home/Partners";
import { partners } from "@/cms/pages/home";
import { useFootwear } from "@/components/karmo/division/footwearContent";
import TwoTone from "@/components/karmo/TwoTone";

/** The home page's logo files whose name (e.g. "bata") is in the list. Admin → Products picks from these. */
export const PARTNER_LOGOS = partners.defaults.logos;
export const logosFor = (names) => (names || [])
  .map((slug) => PARTNER_LOGOS.find((l) => l.logo.src.endsWith(`/${slug}.webp`)))
  .filter(Boolean);

/* The home page's own logo files and moving rows, footwear names only. */
export default function FootwearPartners() {
  const { partners: names, texts } = useFootwear();
  const LOGOS = logosFor(names);
  const HALF = Math.ceil(LOGOS.length / 2);
  const still = Boolean(useReducedMotion());
  return (
    <section aria-label="Footwear partners and clients" className="relative overflow-hidden bg-white py-12 lg:py-16">
      <div className="px-4 text-center">
        <span className="text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">{texts.partnersEyebrow}</span>
        <h2 className="display section-heading title-card-line mt-3 uppercase text-ink">
          <TwoTone>{`${texts.partnersHeading} `}<span className="text-brand">{texts.partnersAccent}</span></TwoTone>
        </h2>
      </div>
      <div className="mt-8 space-y-3">
        <Row items={LOGOS.slice(0, HALF)} direction="left" still={still} />
        <Row items={LOGOS.slice(HALF)} direction="right" still={still} />
      </div>
    </section>
  );
}
