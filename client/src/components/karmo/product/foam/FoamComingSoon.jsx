import Image from "next/image";

import PagePath from "@/components/karmo/chrome/PagePath";
import css from "./FoamComingSoon.module.css";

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
    <svg viewBox="0 0 120 120" aria-hidden fill="none" className="h-[92px] w-[92px] shrink-0 lg:h-[clamp(104px,9vw,150px)] lg:w-[clamp(104px,9vw,150px)]">
      <circle cx="60" cy="60" r="57" fill="#D44348" fillOpacity="0.06" />
      <circle className={css.ring} cx="60" cy="60" r="57" stroke="#D44348" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 8" strokeLinecap="round" />
      <Slab y={71} fill="#D44348" />
      <Slab y={56} fill="#f3c9cb" className={`${css.layer} ${css.mid}`} />
      <Slab y={41} fill="#D44348" className={`${css.layer} ${css.top}`} />
    </svg>
  );
}

/** A foam whose products are not ready yet: its banner, then its name and a moving "Coming Soon". */
export default function FoamComingSoon({ foam }) {
  const [lead, accent] = foam.name;
  return (
    <>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-200 md:aspect-[2.33/1] lg:aspect-auto lg:h-[48svh] lg:min-h-[320px]">
        <Image src={foam.image} alt={foam.alt} fill priority unoptimized sizes="100vw" className={`object-cover ${foam.position || "object-center"}`} />
      </div>
      <PagePath trail={[["Foam", "/foam"], ["Bed & Automotive", "/foam/bed-automotive"], [foam.name.join(" ")]]} className="pt-5" />
      <section className="shell pb-16 pt-6 text-center lg:pb-20 lg:pt-5">
        <h1 className="text-[13px] font-semibold uppercase tracking-[0.3em] text-ink md:text-[15px]">
          {lead} <span className="text-brand">{accent}</span>
        </h1>
        {/* The foam mark stands beside the words from 1024px, above them on a phone. */}
        <div className="mt-4 flex flex-col items-center justify-center gap-3 lg:mt-3 lg:flex-row lg:gap-[2.2vw]">
        <FoamMark />
        <p aria-label="Coming Soon" className="display flex flex-wrap justify-center gap-x-[0.35em] text-[clamp(3rem,8vw,7rem)] font-light uppercase leading-[1.02] tracking-[0.06em] text-ink">
          {["Coming", "Soon"].map((word, w) => (
            <span key={word} aria-hidden className="inline-block whitespace-nowrap">
              {[...word].map((l, i) => (
                <span key={i} className={css.letter} style={{ "--i": w * 6 + i }}>{l}</span>
              ))}
            </span>
          ))}
        </p>
        </div>
        <span aria-hidden className="mx-auto mt-4 block h-[3px] w-[min(70vw,420px)] overflow-hidden rounded-full bg-ink/10">
          <span className={`block h-full w-1/3 rounded-full bg-brand ${css.light}`} />
        </span>
      </section>
    </>
  );
}
