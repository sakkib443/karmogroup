"use client";

import TwoTone from "@/components/karmo/TwoTone";
import Image from "next/image";

import PagePath from "@/components/karmo/chrome/PagePath";
import css from "./FoamComingSoon.module.css";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";

/* One foam slab seen from a corner; `y` is the height of its top face. */
function Slab({ y, className = "", fill }) {
  return (
    <g className={className} stroke="#D44348" strokeWidth="2" strokeLinejoin="round">
      <path d={`M32 ${y}v9l28 14 28-14v-9l-28 14Z`} fill={fill} />
      <path d={`M60 ${y - 14} 88 ${y}l-28 14L32 ${y}Z`} fill="#fff" />
    </g>
  );
}

function FoamMark() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden fill="none" className="h-[60px] w-[60px] shrink-0">
      <circle cx="60" cy="60" r="57" fill="#D44348" fillOpacity="0.06" />
      <circle className={css.ring} cx="60" cy="60" r="57" stroke="#D44348" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 8" strokeLinecap="round" />
      <Slab y={71} fill="#D44348" />
      <Slab y={56} fill="#f3c9cb" className={`${css.layer} ${css.mid}`} />
      <Slab y={41} fill="#D44348" className={`${css.layer} ${css.top}`} />
    </svg>
  );
}

/** A foam whose products are not ready yet: its banner, then its name and a moving "Coming Soon".
    `trail` lets another division use the same page with its own path (HomeTex, client 24 Dec 2026). */
export default function FoamComingSoon({ foam: initial, trail, afterBanner }) {
  const foam = useLiveProduct(initial);
  const [lead, accent] = foam.name;
  return (
    <>
      <div className="relative aspect-[5/4] w-full overflow-hidden bg-stone-200 max-md:mt-6 md:aspect-[2.33/1] lg:aspect-auto lg:h-[56svh] lg:min-h-[380px]">
        <Image src={foam.image} alt={foam.alt} fill priority sizes="100vw" className={`object-cover ${foam.position || "object-center"}`} />
      </div>
      {/* The HomeTex pages put the six-icon trust strip here (client, 24 Dec 2026). */}
      {afterBanner}
      <PagePath trail={[...(trail || [["Foam", "/foam"], ["Bed & Automotive", "/foam/bed-automotive"]]), [foam.name.join(" ")]]} className="pt-5" />
      <section className="shell pb-16 pt-6 text-center lg:pb-20 lg:pt-5">
        <h1 className="text-[13px] font-semibold uppercase tracking-[0.3em] text-ink md:text-[15px]">
          <TwoTone>{lead} {accent ? <span>{accent}</span> : null}</TwoTone>
        </h1>
        {/* The size of every other section heading (client, 21 Dec 2026). */}
        <div className="mt-4 flex items-center justify-center gap-4">
        <FoamMark />
        <h2 aria-label="Coming Soon" className="display section-heading title-card-line flex gap-x-[0.3em] uppercase text-ink">
          {["Coming", "Soon"].map((word, w) => (
            <span key={word} aria-hidden className={`inline-block whitespace-nowrap ${w === 0 ? "text-brand" : ""}`}>
              {[...word].map((l, i) => (
                <span key={i} className={css.letter} style={{ "--i": w * 6 + i, ...(w === 0 ? { "--ink": "#d44348", "--shine": "#1d1d1f" } : {}) }}>{l}</span>
              ))}
            </span>
          ))}
        </h2>
        </div>
        <span aria-hidden className="mx-auto mt-5 block h-[2px] w-[220px] overflow-hidden rounded-full bg-ink/10">
          <span className={`block h-full w-1/3 rounded-full bg-brand ${css.light}`} />
        </span>
      </section>
    </>
  );
}
