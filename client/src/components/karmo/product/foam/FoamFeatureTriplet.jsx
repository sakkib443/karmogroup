"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import LazyVideo from "@/components/karmo/LazyVideo";
import { HoverChrome } from "@/components/karmo/product/ProductBuildAside";
import ContourSeatScene from "@/components/karmo/product/foam/ContourSeatScene";
import { bandOf } from "@/components/karmo/product/productBands";

/**
 * Foam detail — three equal parts side by side, the mattress page's comfort band
 * (ProductFeatureSlides) in foam (client, 24 Nov 2026):
 *   left   — the foam short (a woman with a Karmo foam slab)
 *   middle — the compression test: weights pressed onto foam in two tubes (Gemini clip)
 *   right  — the ball-drop on a KARMO POLY block (Gemini clip)
 * Stacks on phones.
 */
/* 6 Dec 2026 (client): left and right swapped. The "Trusted since 1965" reel is cut to two shots: the sofa
   with KARMO 2001 · Since 1965 (held about 3 s once written), then a slide to the foam stack with its arrows.
   The couple-on-the-sofa shot is left out. It opens on plain white, waits there until the tile is on
   screen, then plays once and stops on the foam stack. */
const PARTS = [
  /* -hd: denoised, 2x upscaled and sharpened copies (6 Dec 2026); the originals stay in place for other pages. */
  { kind: "video", src: "/shared/videos/shorts/fb-reel-921228060438784-sofa-foam-hd.mp4", label: "Trusted since 1965", lines: ["Trusted", "since", "1965"], position: "object-center", once: true },
  /* 6 Dec 2026 (client): the two clips from the five-clip band below — its top-left and its tall middle —
     moved up here; this band's own middle (IFD press test) and right (Karmo vs other compression test)
     moved down into their places. */
  { kind: "video", src: "/shared/videos/shorts/fb-reel-2110335189401088-hd.mp4", label: "Soft seats that hold their shape", lines: ["Soft seats", "that hold", "their shape"], position: "object-center" },
  { kind: "video", src: "/pages/foam/detail/foam-made-for-home-10s-web.mp4", label: "Made for home", lines: ["Made", "for", "home"], note: "Everyday comfort for every room", position: "object-[40%_center]" },
];

/* Each video is one screen under the header plus a little, as on the mattress pages (client, 6 Dec 2026).
   Was: heading + videos together in one screen (2 Dec 2026). */
const PART = "group relative aspect-[4/5] overflow-hidden bg-ink sm:aspect-auto sm:h-[calc(100svh-72px)]";
const MEDIA = "absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]";
const SHADE = "pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/60 to-transparent";

/* Plays once, only after the tile is well on screen (a short pause on the opening white first). */
function PlayOnceInView({ className, src, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    let timer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        timer = window.setTimeout(() => {
          el.muted = true;
          el.currentTime = 0;
          el.play?.().catch(() => {});
        }, 600);
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => { io.disconnect(); window.clearTimeout(timer); };
  }, []);
  return <LazyVideo ref={ref} className={className} src={src} muted playsInline preload="auto" aria-label={label} />;
}

/* A contour foam's page shows the Dhaka 2001 seat coming together on the left, in place of the 2001 reel
   (client, 20 Dec 2026). Every other foam keeps the three clips. */
export default function FoamFeatureTriplet({ product }) {
  const b = bandOf(product, "foam", "triplet");
  const parts = product?.contour ? [{ kind: "scene", src: "scene", label: "Karmo contour foam" }, ...PARTS.slice(1)] : PARTS;
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <section className="relative my-1.5 flex flex-col bg-[#f7f3ee]" aria-label="Karmo foam, three ways">
      <div className="relative shrink-0 overflow-hidden">
        {/* The mattress page's own heading strip (ProductFeatureSlides): the Karmo damask pattern on cream,
            plus a foam picture, faint on the left (moved from the right, client 28 Nov 2026), as in the "Inside every Karmo foam" band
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
          {/* The client's foam range picture (14 Dec 2026), in place of this grade's own stack. Its slabs run off
              the picture's left side, so it sits flush with the screen edge; the white melts into the cream
              (multiply) and the right side fades out. Fainter below 1400px, where the heading runs over it. */}
          <div className="absolute inset-y-0 left-0 hidden mix-blend-multiply md:block">
            <Image
              src="/pages/foam/detail/foam-range-strip.webp"
              alt=""
              width={1200}
              height={741}
              className="h-full w-auto max-w-none opacity-25 min-[1400px]:opacity-70"
              style={{
                WebkitMaskImage: "linear-gradient(to right, #000 80%, transparent 100%)",
                maskImage: "linear-gradient(to right, #000 80%, transparent 100%)",
              }}
            />
          </div>
        </div>
        <div className="relative z-[1] px-6 py-9 text-center sm:px-10 sm:py-7 lg:py-8">
          {/* No testing words here any more (client, 6 Dec 2026). Was "Lab tested · Factory proven" /
              "Tested in our lab. Proven to bounce back." */}
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand">{b.eyebrow}</p>
          <h2 className="display mt-3 text-[1.6rem] font-bold uppercase leading-[1.08] tracking-[0.01em] text-ink sm:text-[1.95rem] lg:text-[2.3rem]">
            {`${b.heading} `}<span className="text-brand">{b.accent}</span>
          </h2>
        </div>
      </div>

      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {parts.map((p) => (
          <motion.div key={p.src} variants={fade} className={PART}>
            {p.kind === "scene" ? (
              <ContourSeatScene />
            ) : p.once ? (
              <PlayOnceInView className={`${MEDIA} ${p.position}`} src={p.src} label={p.label} />
            ) : p.kind === "video" ? (
              <LazyVideo className={`${MEDIA} ${p.position}`} autoPlay muted loop playsInline preload="metadata" poster={p.poster} aria-label={p.label}>
                <source src={p.src} type="video/mp4" />
              </LazyVideo>
            ) : (
              <Image src={p.src} alt={p.label} fill sizes="(min-width: 640px) 33vw, 100vw" className={`${MEDIA} ${p.position}`} />
            )}
            {/* Soft overlay (client, 6 Dec 2026): the clips are low resolution, so a light navy tint and a
                gentle vignette calm the compression and tie the three together. The -hd files are the
                originals denoised, upscaled 2x and sharpened with ffmpeg. */}
            {p.kind === "scene" ? null : (
              <>
                <span aria-hidden className="pointer-events-none absolute inset-0 bg-[#0b1a33]/12" />
                <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(0,0,0,0.38)_100%)]" />
                <span aria-hidden className={SHADE} />
              </>
            )}
            {/* The side-by-side test: name each tube (client, 2 Dec 2026). */}
            {p.compare ? (
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[9%] z-[1] flex justify-around px-[6%]">
                <span className="rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white shadow-[0_4px_14px_rgba(0,0,0,0.25)] sm:text-[11px]">Karmo foam</span>
                <span className="rounded-full bg-ink/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white shadow-[0_4px_14px_rgba(0,0,0,0.25)] sm:text-[11px]">Other foam</span>
              </div>
            ) : null}
            {/* Hover: the frame used on the other video tiles (HoverChrome), with the name stacked in the middle (no note line, lighter weight, client 2 Dec 2026),
                big / small / big (client, 2 Dec 2026). The bottom name fades out while it shows. */}
            {/* Hover: the mattress pages' frame and single centred name, same font (client, 6 Dec 2026). */}
            <HoverChrome label={p.label} />
            {/* No name under the clip any more: it shows only on hover (client, 6 Dec 2026). */}
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
