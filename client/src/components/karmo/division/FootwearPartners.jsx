"use client";

import { useReducedMotion } from "framer-motion";

import { Row } from "@/components/karmo/home/Partners";
import { partners } from "@/cms/pages/home";
import { footwearPartners } from "@/data/divisions/foamFootwear";

/* The home page's own logo files and moving rows, footwear names only. */
const LOGOS = footwearPartners
  .map((slug) => partners.defaults.logos.find((l) => l.logo.src.endsWith(`/${slug}.webp`)))
  .filter(Boolean);
const HALF = Math.ceil(LOGOS.length / 2);

export default function FootwearPartners() {
  const still = Boolean(useReducedMotion());
  return (
    <section aria-label="Footwear partners and clients" className="relative overflow-hidden bg-white py-12 lg:py-16">
      <div className="px-4 text-center">
        <span className="text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">Partners &amp; clients</span>
        <h2 className="display section-heading title-card-line mt-3 uppercase text-ink">
          Trusted by <span className="text-brand">shoe makers</span>
        </h2>
      </div>
      <div className="mt-8 space-y-3">
        <Row items={LOGOS.slice(0, HALF)} direction="left" still={still} />
        <Row items={LOGOS.slice(HALF)} direction="right" still={still} />
      </div>
    </section>
  );
}
