"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import LazyVideo from "@/components/karmo/LazyVideo";
import { stackFor } from "@/components/karmo/product/foam/FoamTestingBand";

/**
 * Foam detail — three equal parts side by side, the mattress page's comfort band
 * (ProductFeatureSlides) in foam (client, 24 Nov 2026):
 *   left   — the foam short (a woman with a Karmo foam slab)
 *   middle — the compression test: weights pressed onto foam in two tubes (Gemini clip)
 *   right  — the ball-drop on a KARMO POLY block (Gemini clip)
 * Stacks on phones.
 */
const PARTS = [
  { kind: "video", src: "/pages/foam/detail/foam-made-for-home-10s.mp4", label: "Made for home", lines: ["Made", "for", "home"], note: "Everyday comfort for every room", position: "object-[40%_center]" },
  /* Middle was the still karmo-embossed-charcoal-foam-layers.webp; ball drop and compression swapped 24 Nov 2026. */
  /* Middle: the foam hardness tester (client's Gemini clip, 2 Dec 2026), cut to a tall frame. Was the ball drop. */
  /* Karmo's own IFD hydraulic-press test (client's video, 2 Dec 2026), cut to the press shots, no sound.
     Was the Gemini hardness-tester clip (foam-hardness-tester.mp4). */
  { kind: "video", src: "/pages/foam/detail/foam-ifd-press-test.mp4?v=2", label: "Lab hardness test", lines: ["Hardness", "tested in", "our lab"], note: "Firmness measured on a calibrated tester", position: "object-center" },
  { kind: "video", src: "/pages/foam/detail/foam-compression-test.mp4?v=2", poster: "/pages/foam/detail/foam-compression-test-poster.webp", label: "Karmo foam vs other foam", lines: ["Karmo foam", "vs", "other foam"], note: "Karmo springs straight back. Others stay pressed down.", position: "object-center", compare: true },
];

/* Heading + the three videos together fill one screen under the header (client, 2 Dec 2026). */
const PART = "group relative aspect-[4/5] overflow-hidden bg-ink sm:aspect-auto sm:h-full";
const MEDIA = "absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]";
const SHADE = "pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/60 to-transparent";
const BAR = "absolute inset-x-0 bottom-0 flex items-center gap-4 px-6 pb-10 text-white transition-opacity duration-500 ease-out lg:pb-12 sm:group-hover:opacity-0";
const NUM = "display text-[13px] font-bold tabular-nums tracking-[0.14em] text-white/80";
const NAME = "display text-[17px] font-bold uppercase tracking-[0.12em] sm:text-[19px] lg:text-[21px]";

function HoverTitle({ index, lines, note }) {
  const [top, mid, bottom] = lines;
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute inset-0 z-[2] bg-black/0 transition-colors duration-500 ease-out group-hover:bg-black/50" />
      <span aria-hidden className="pointer-events-none absolute inset-[10%] z-[2] border-2 border-white/0 transition-all duration-500 ease-out group-hover:border-white/95 sm:inset-[12%] lg:inset-[13%]" />
      <span className="pointer-events-none absolute inset-0 z-[3] flex items-center justify-center">
        <span className="flex max-w-[66%] translate-y-2 flex-col items-center text-center text-white opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100">
          <span className="display text-[11px] font-bold tabular-nums tracking-[0.3em] text-white/70">{String(index + 1).padStart(2, "0")}</span>
          <span className="display mt-3 text-[1.35rem] font-semibold uppercase leading-[1.05] tracking-[0.08em] lg:text-[1.7rem]">{top}</span>
          <span className="my-2 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] lg:text-[12px]">
            <span className="h-px w-6 bg-white/60" />
            <span className="text-white/85">{mid}</span>
            <span className="h-px w-6 bg-white/60" />
          </span>
          <span className="display text-[1.35rem] font-semibold uppercase leading-[1.05] tracking-[0.08em] lg:text-[1.7rem]">{bottom}</span>
        </span>
      </span>
    </>
  );
}

export default function FoamFeatureTriplet({ product }) {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };
  const stack = stackFor(product?.slug);

  return (
    <section className="relative my-1.5 flex flex-col bg-[#f7f3ee] sm:h-[calc(100svh-112px)]" aria-label="Karmo foam, three ways">
      <div className="relative shrink-0 overflow-hidden">
        {/* The mattress page's own heading strip (ProductFeatureSlides): the Karmo damask pattern on cream,
            plus this grade's foam stack, faint on the left (moved from the right, client 28 Nov 2026), as in the "Inside every Karmo foam" band
            (client, 28 Nov 2026). Tried and dropped the same day: a light foam-grain strip with a colour
            bar, a KARMO watermark strip, a dark studio strip, and a darkened curled-foam photo. */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {/* White organic web growing in from the right (client, 2 Dec 2026). Was the Karmo damask pattern at 22%. */}
          <span
            className="absolute inset-0 opacity-30"
            /* Zoomed out (client, 2 Dec 2026): the picture is sized to the strip's height, not its width,
               so whole foam cells show; it sits on the right and fades out to the left. */
            style={{
              backgroundImage: "url(/products/foam/foam-lattice-bg.webp)",
              backgroundSize: "auto 155%",
              backgroundPosition: "right center",
              backgroundRepeat: "no-repeat",
              WebkitMaskImage: "linear-gradient(to right, transparent 55%, rgba(0,0,0,0.5) 72%, #000 92%)",
              maskImage: "linear-gradient(to right, transparent 55%, rgba(0,0,0,0.5) 72%, #000 92%)",
            }}
          />
          <div className="absolute inset-y-0 left-0 hidden w-[56%] items-center justify-start pl-[4%] md:flex">
            <Image src={stack} alt="" width={1200} height={870} sizes="26vw" className="h-[88%] w-auto max-w-[62%] object-contain opacity-[0.26]" />
          </div>
        </div>
        <div className="relative z-[1] px-6 py-9 text-center sm:px-10 sm:py-7 lg:py-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand">Lab tested · Factory proven</p>
          <h2 className="display mt-3 text-[1.6rem] font-bold uppercase leading-[1.08] tracking-[0.01em] text-ink sm:text-[1.95rem] lg:text-[2.3rem]">
            Tested in our lab. <span className="text-brand">Proven to bounce back.</span>
          </h2>
        </div>
      </div>

      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="grid grid-cols-1 gap-1.5 sm:min-h-0 sm:flex-1 sm:grid-cols-3">
        {PARTS.map((p, i) => (
          <motion.div key={p.src} variants={fade} className={PART}>
            {p.kind === "video" ? (
              <LazyVideo className={`${MEDIA} ${p.position}`} autoPlay muted loop playsInline preload="metadata" poster={p.poster} aria-label={p.label}>
                <source src={p.src} type="video/mp4" />
              </LazyVideo>
            ) : (
              <Image src={p.src} alt={p.label} fill unoptimized sizes="(min-width: 640px) 33vw, 100vw" className={`${MEDIA} ${p.position}`} />
            )}
            <span aria-hidden className={SHADE} />
            {/* The side-by-side test: name each tube (client, 2 Dec 2026). */}
            {p.compare ? (
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[9%] z-[1] flex justify-around px-[6%]">
                <span className="rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white shadow-[0_4px_14px_rgba(0,0,0,0.25)] sm:text-[11px]">Karmo foam</span>
                <span className="rounded-full bg-ink/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white shadow-[0_4px_14px_rgba(0,0,0,0.25)] sm:text-[11px]">Other foam</span>
              </div>
            ) : null}
            {/* Hover: the frame used on the other video tiles (HoverChrome), with the name stacked in the middle (no note line, lighter weight, client 2 Dec 2026),
                big / small / big (client, 2 Dec 2026). The bottom name fades out while it shows. */}
            <HoverTitle index={i} lines={p.lines} note={p.note} />
            <div className={BAR}>
              <span className={NUM}>{String(i + 1).padStart(2, "0")}</span>
              <span className="min-w-0">
                <span className={`${NAME} block`}>{p.label}</span>
              </span>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
