"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowUpRight } from "react-icons/fi";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import { VideoTile } from "@/components/karmo/product/ProductBuildAside";
import { bandOf } from "@/components/karmo/product/productBands";

/**
 * Foam detail: the mattress page's "Inside every Karmo mattress" band, in foam (client, 28 Nov 2026).
 * Heading in the middle, with this grade's own foam stack (from the client's "Karmo Set Foam Sheet
 * 2025" artwork) faint on the right, then five test clips: two stacked on the left, one tall in
 * the middle, two stacked on the right. Hover a clip for its name.
 */

const SCREEN_H = "calc(100svh - 40px)";
const STACKS = "/products/foam/stacks";

/* Product slug ("poly", "combo-280", "hd" …) → the grade's stack picture. */
const STACK_FOR = {
  poly: "poly",
  280: "280",
  480: "480",
  2001: "2001",
  hd: "hd",
  "4g": "4g",
  signature: "signature",
  1965: "1965",
};

const gradeKey = (slug = "") => {
  const key = String(slug).toLowerCase().replace(/^combo-/, "");
  return STACK_FOR[key] ? key : "poly";
};

export function stackFor(slug = "") {
  return `${STACKS}/${STACK_FOR[gradeKey(slug)]}.webp`;
}

/* The first five clips, kept (client, 28 Nov 2026). Tried and dropped the same day: code-drawn
   compression / density / stretch tests, then two Pexels foam close-ups, in place of three of these. */
/* 2 Dec 2026 (client): keep only the panning foam close-up (now top-left, first) and the ball drop
   in the middle; the other three spots stay empty until the client picks new clips.
   Removed for now: foam-compression-test.mp4, foam-made-for-home-10s.mp4, foam-furniture-middle-v4.mp4. */
const LEFT_CLIPS = [
  /* 6 Dec 2026 (client): top-left and middle swapped with the three-clip band above — the soft-seats reel
     and the "Trusted since 1965" reel went up; Karmo's IFD press test and the compression test came down. */
  /* 6 Dec 2026 (client): only the black-foam press from Karmo's IFD test, on repeat, cut from the master and
     upscaled (foam-ifd-press-black-hd.mp4); the white-foam shots were too low resolution. Was foam-ifd-press-test.mp4.
     14 Dec 2026 (client): the Karmo Foam logo printed in its top right corner painted out (-clean-hd). */
  { src: "/pages/foam/detail/foam-ifd-press-black-clean-hd.mp4", label: "Lab hardness test", lines: ["Hardness", "tested in", "our lab"] },
  /* 6 Dec 2026 (client): the compression test swapped down here from the middle; the turning
     open-cell clip went to the middle. */
  /* 6 Dec 2026 (client): swapped with the top-right clip; the steel-ball drop sits here now. */
  /* 6 Dec 2026 (client): new labels, printed on the side face of each block as in the client's reference clip,
     kept inside the middle of the picture so no screen cuts them (Other Foam on two lines). */
  { src: "/pages/foam/detail/foam-ball-drop-face-labels-web.mp4", label: "Karmo Foam vs Other Foam", lines: ["Karmo foam", "vs", "others"], stack: ["Karmo Foam", "Vs", "Other Foam"] },
];
/* Middle: the Facebook reel 921228060438784 (already on the site; client, 3 Dec 2026). Was foam-ball-drop.mp4. */
const MIDDLE = { src: "/pages/foam/videos/acoustic-foam-wall-pan-web.mp4", label: "Open cells that let the foam breathe", lines: ["Open cells", "that let foam", "breathe"] };
/* -hd files (6 Dec 2026): denoised, upscaled and sharpened with ffmpeg; the originals stay for other pages. */
const RIGHT_CLIPS = [
  /* Client's own Gemini clip (2 Dec 2026): steel balls dropped on ordinary foam and on Karmo foam. */
  /* 6 Dec 2026 (client): the tube compression test, swapped up here from the bottom left. */
  { src: "/pages/foam/detail/foam-compression-test-hd.mp4", label: "Karmo Foam vs Other Foam", lines: ["Karmo foam", "vs", "other foam"], stack: ["Karmo Foam", "Vs", "Other Foam"], compare: true },
  /* 6 Dec 2026 (client): the ASTM D3574 Test E tensile test, 0:20–0:31 only, in place of the "Quality you can
     see inside" sofa reel. Shown as it is; anchored to the top so the upper grip is never cut, only a little of
     the machine's base when the tile is wider than the film.
     14 Dec 2026 (client): the red caption bars ("Test Speed", "Continue until break") painted out; the file
     is now just those 11 seconds, cut from foam-tensile-test-astm-d3574.mp4. */
  { src: "/pages/foam/detail/foam-tensile-test-clean.mp4", position: "50% 0%", label: "Tensile strength test, ASTM D3574", lines: ["Tensile", "strength", "test"] },
];
/* Names each tube on the side-by-side compression clip. */
const ComparePills = () => (
  <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[9%] z-[1] flex justify-around px-[6%]">
    {/* Plain words, no red / dark pill behind them (client, 6 Dec 2026). */}
    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.55)] sm:text-[12px]">Karmo foam</span>
    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.55)] sm:text-[12px]">Other foam</span>
  </div>
);
/* An empty spot, waiting for a clip. */
const BlankTile = () => <div aria-hidden className="absolute inset-0 bg-[#ece7df]" />;

export default function FoamTestingBand({ product }) {
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };
  const b = bandOf(product, "foam", "testing");
  const stack = product?.contour?.cutout || stackFor(product?.slug);
  const LEFT = LEFT_CLIPS.map((c) => ({ key: c.src, tile: c.blank ? <BlankTile /> : <>{<VideoTile {...c} lines={undefined} />}{c.compare ? <ComparePills /> : null}</> }));
  const RIGHT = RIGHT_CLIPS.map((c) => ({ key: c.src, tile: c.blank ? <BlankTile /> : <>{<VideoTile {...c} lines={undefined} />}{c.compare ? <ComparePills /> : null}</> }));

  return (
    <section className="relative my-[6px] overflow-x-clip bg-white" aria-label="Inside every Karmo foam">
      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="relative z-[1]">
        <motion.div
          variants={fade}
          className="relative mx-auto flex max-w-[1600px] flex-col items-center px-6 pb-10 pt-5 text-center md:px-14 lg:px-16 lg:pb-12 lg:pt-4"
        >
          {/* A white foam-pore picture behind the heading strip, edge to edge, at full strength (client, 28 Nov 2026).
              Tried and dropped: two quilted fabrics. Before that: the same pore picture at 22% under a 62% white wash.
              The foam stack on the right stays as it was. */}
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 overflow-hidden">
            {/* White organic web growing in from the right (client, 2 Dec 2026). Was foam-pore-texture.webp. */}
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
          </span>
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 bg-white/10" />
          {/* This grade's foam stack sits behind the heading, soft and faint, like the mattress cut-away. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-full items-center justify-end overflow-hidden lg:w-[56%] lg:pr-[4%]"
          >
            <Image
              src={stack}
              alt=""
              width={1200}
              height={870}
              sizes="(min-width: 1024px) 26vw, 60vw"
              className="h-[88%] w-auto max-w-[62%] object-contain opacity-[0.26]"
            />
          </div>

          <div className="relative min-w-0 max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand">{b.eyebrow}</p>
            <h2 className="display mt-3 text-[1.6rem] font-bold uppercase leading-[1.08] tracking-[0.01em] text-ink sm:text-[1.95rem] lg:text-[2.3rem]">
              {`${b.heading} `}<span className="text-brand">{b.accent}</span>
            </h2>

            <Link href="/contact" className="group mt-5 inline-flex items-center gap-3">
              <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink underline decoration-ink/20 underline-offset-4 transition-colors group-hover:decoration-brand">
                {b.linkLabel}
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition-colors duration-300 group-hover:border-brand group-hover:bg-brand group-hover:text-white">
                <FiArrowUpRight />
              </span>
            </Link>
          </div>
        </motion.div>

        <motion.div variants={fade} className="w-full">
          {/* Two videos side by side, one screen tall (client, 2 Dec 2026): the ball drop on Karmo foam
              and the side-by-side ball drop. The other clips and empty spots were removed. */}
          {/* Five parts, as on the mattress pages (client, 3 Dec 2026): a tall clip in the middle, two
              stacked on each side. */}
          <div
            className="grid w-full grid-cols-2 gap-1.5 lg:h-[var(--test-h)] lg:[grid-template-columns:var(--cols)] lg:grid-rows-2"
            style={{ ["--test-h"]: SCREEN_H, ["--cols"]: `1fr calc(${SCREEN_H} / 1.5 * 1.07) 1fr` }}
          >
            {LEFT.map((cell, i) => (
              <div key={cell.key} className={`relative aspect-[4/5] min-h-0 sm:aspect-video lg:col-start-1 lg:aspect-auto ${i === 0 ? "lg:row-start-1" : "lg:row-start-2"}`}>
                {cell.tile}
              </div>
            ))}
            <div className="relative col-span-2 aspect-[4/5] min-h-0 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-auto">
              {/* Hover name in one normal line, as on the mattress pages (client, 6 Dec 2026): no big three-line title. */}
              <VideoTile {...MIDDLE} lines={undefined} />
              {MIDDLE.compare ? <ComparePills /> : null}
            </div>
            {RIGHT.map((cell, i) => (
              <div key={cell.key} className={`relative aspect-[4/5] min-h-0 sm:aspect-video lg:col-start-3 lg:aspect-auto ${i === 0 ? "lg:row-start-1" : "lg:row-start-2"}`}>
                {cell.tile}
              </div>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
