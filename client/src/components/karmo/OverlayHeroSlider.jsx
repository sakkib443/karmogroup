"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Image from "next/image";
import localFont from "next/font/local";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowRight, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { TbHexagons, TbRotate360, TbWaveSine } from "react-icons/tb";
import { mattressTitleOverlay } from "@/components/karmo/chrome/mattressHeroVeil";
import { overlayStyle } from "@/cms/core";
import { ProductCycler } from "@/components/karmo/division/DivisionVideoHero";
import LazyVideo from "@/components/karmo/LazyVideo";
import HeroImage from "@/components/karmo/HeroImage";
import { focusX } from "@/lib/phoneCrop";
import { useHeroTag } from "@/components/karmo/chrome/pageHeading";
import { HeroButton, useHeroProducts } from "@/components/karmo/ViewProducts";

const EASE = [0.33, 1, 0.68, 1];
const AUTOPLAY_MS = 5600;
/** First advance after landing — quick so the hero does not feel stuck. */
const FIRST_SLIDE_MS = 2600;
const FADE_S = 1.1;

const copyContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.11, delayChildren: 0.14 },
  },
};

const copyItem = {
  hidden: { opacity: 0, y: 26 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.72, ease: EASE },
  },
};

/* The post's own faces: Josefin Sans for the words, a high-contrast serif for the big "15".
   The site sets `* { font-family: … !important }`, so these go on with an important class. */
const offerSans = localFont({
  src: [
    { path: "../../fonts/josefin-sans.woff2", weight: "300", style: "normal" },
    { path: "../../fonts/josefin-sans.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/josefin-sans.woff2", weight: "600", style: "normal" },
    { path: "../../fonts/josefin-sans.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-offer-sans",
  display: "swap",
  preload: false, /* only an offer slide uses it: fetched when one is there */
  adjustFontFallback: "Arial",
});
const offerSerif = localFont({
  src: [
    { path: "../../fonts/playfair-display-italic.woff2", weight: "600", style: "italic" },
    { path: "../../fonts/playfair-display-italic.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-offer-serif",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});
const SANS = "[font-family:var(--font-offer-sans),sans-serif]!";
const SERIF = "[font-family:var(--font-offer-serif),serif]!";

/**
 * slide.offerBand: the offer from the client's Karmo Mattress post on a solid red strip down the
 * whole right side of the photo, top to bottom (client, 3 Dec 2026): UP TO 15% OFF, HASSLE FREE
 * EMI up to 9 months, FREE DELIVERY, stacked and centred. The red is there with the slide; only
 * the words move, sliding in smoothly from the right one after another. Sizes follow the strip's
 * width (cqw). Tried first the same day: a full-width band across the bed, a see-through panel,
 * and a framed card on the wall. slide.offerSide "left" puts the strip on the left, the copy gliding in
 * from the left (client, 5 Dec 2026).
 */
/* The footwear hero's shoe: shown where it stands, floating gently up and down over its shadow — no slide-in,
   no light or gleam over it (client, 5 Dec 2026). */
/* A thin leader line from the shoe's collar padding to a round close-up of the closed-cell foam,
   like the quilting close-up on the mattress pages (client, 5 Dec 2026). Lives inside the shoe's
   box, so it floats with the shoe. Points are % of that box (x of its width, y of its height); the
   circle's size is % of its width. Wide screens only (xl): below that the shoe is too small for it. */
function ShoeLens({ lens, on, reduce }) {
  const { anchor, elbow, cx, cy, size, src, alt, caption } = lens;
  const edgeX = cx - size / 2;
  const t = (d) => ({ duration: reduce ? 0 : 0.8, ease: EASE, delay: reduce || !on ? 0 : d });
  return (
    <div className="absolute inset-0 hidden xl:block">
      {/* The SVG reaches a full box-height above the shoe, so the whole line sits inside its own
          drawing area — drawn outside it (overflow), Chrome left gaps in the line. Plain polyline, no dashes. */}
      <motion.svg
        className="absolute left-0 top-[-100%] h-[200%] w-full"
        viewBox="0 0 100 200"
        preserveAspectRatio="none"
        aria-hidden
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        transition={t(0.9)}
      >
        <polyline
          points={`${anchor.x},${anchor.y + 100} ${elbow.x},${cy + 100} ${edgeX},${cy + 100}`}
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      </motion.svg>
      {/* Where the line starts: a small white dot with a slow ring around it. */}
      <span className="absolute h-0 w-0" style={{ left: `${anchor.x}%`, top: `${anchor.y}%` }}>
        <span className="absolute -left-[4px] -top-[4px] h-2 w-2 rounded-full bg-white shadow-[0_0_0_3px_rgba(227,30,36,0.9)]" />
        {!reduce && on ? (
          <motion.span
            className="absolute -left-[10px] -top-[10px] h-5 w-5 rounded-full border border-white/70"
            animate={{ scale: [0.6, 1.6], opacity: [0.9, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut", delay: 1.2 }}
          />
        ) : null}
      </span>
      <motion.figure
        className="absolute flex flex-col items-center"
        style={{ left: `${edgeX}%`, top: `${cy}%`, width: `${size}%`, y: "-50%" }}
        initial={false}
        animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.85 }}
        transition={t(1.3)}
      >
        <span className="relative block aspect-square w-full overflow-hidden rounded-full border-[4px] border-white shadow-[0_18px_42px_rgba(0,0,0,0.6)] ring-2 ring-brand/90 ring-offset-2 ring-offset-black/60">
          <Image src={src} alt={alt} fill sizes="240px" className="object-cover scale-[1.15]" />
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_26px_rgba(0,0,0,0.55)]" />
        </span>
        {caption ? (
          <figcaption className="absolute left-1/2 top-full mt-3 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.22em] text-white/70 xl:text-[10.5px]">
            {caption}
          </figcaption>
        ) : null}
      </motion.figure>
    </div>
  );
}

function HeroFlyIn({ f, on, reduce, priority }) {
  const box = { left: f.left, bottom: f.bottom, width: f.width, aspectRatio: `${f.w} / ${f.h}` };
  const still = reduce || !on;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
      <motion.div
        className="absolute will-change-transform"
        style={box}
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        transition={{ duration: 0.3 }}
      >
        {/* Contact shadow: tightens as the shoe floats up, spreads as it comes down. */}
        <motion.span
          className="absolute inset-x-[5%] bottom-[-6%] h-[15%] rounded-[50%]"
          style={{ background: "radial-gradient(50% 50% at 50% 50%, rgba(20,0,10,0.75) 0%, rgba(20,0,10,0.25) 55%, transparent 100%)", filter: "blur(7px)" }}
          animate={still ? { scaleX: 1, opacity: 0.85 } : { scaleX: [1, 0.86, 1], opacity: [0.85, 0.55, 0.85] }}
          transition={still ? { duration: 0.3 } : { duration: 4.8, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute inset-0"
          animate={still ? { y: 0 } : { y: [0, -14, 0] }}
          transition={still ? { duration: 0.3 } : { duration: 4.8, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <Image
            src={f.src}
            alt=""
            fill
            sizes="50vw"
            quality={95}
            priority={priority}
            className="object-contain"
            style={{ filter: "drop-shadow(0 22px 26px rgba(15,0,8,0.45)) saturate(1.05) contrast(1.04)" }}
          />
          {f.lens ? <ShoeLens lens={f.lens} on={on} reduce={reduce} /> : null}
        </motion.div>
      </motion.div>
    </div>
  );
}

/* Brochure-style spec block on the right of a title-card slide (footwear "Closed-cell foam", client, 5 Dec 2026):
   eyebrow, big title, red subline, a short rule, then three icon rows. Steps in after the shoe has landed. */
const SPEC_ICONS = { wave: TbWaveSine, cells: TbHexagons, resilient: TbRotate360 };
function HeroSpec({ spec, on, reduce, Heading }) {
  const step = (k) => ({
    initial: reduce ? false : { opacity: 0, y: 22 },
    animate: on ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 },
    transition: { duration: reduce ? 0 : 0.75, ease: EASE, delay: reduce || !on ? 0 : 0.35 + k * 0.12 },
  });
  return (
    /* The first layout (eyebrow after a red line, title, red subline, short rule, three icon rows), set in the
       mattress "Built layer by layer" sizes and weights (client, 5 Dec 2026). */
    <div className="w-full max-w-[22rem] text-left text-white lg:max-w-[26rem] xl:max-w-[30rem]" style={{ textShadow: "0 2px 18px rgba(0,0,0,0.55)" }}>
      {spec.eyebrow ? (
        <motion.p {...step(0)} className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.26em] text-white/70 xl:text-[11px]">
          <span aria-hidden className="h-px w-10 bg-brand" />
          {spec.eyebrow}
        </motion.p>
      ) : null}
      <motion.div {...step(1)}>
        <Heading
          className="display mt-4 uppercase leading-[1.05] text-white"
          style={{ fontSize: "clamp(1.7rem, 1.0rem + 2vw, 2.9rem)", fontWeight: 300, fontVariationSettings: '"wght" 300', letterSpacing: "-0.01em" }}
        >
          {spec.title}
        </Heading>
      </motion.div>
      {spec.subline ? (
        <motion.p {...step(2)} className="body-copy mt-4 text-[12.5px] font-medium leading-[1.65] text-brand xl:text-[13.5px]">
          {spec.subline}
        </motion.p>
      ) : null}
      <motion.span {...step(2.5)} aria-hidden className="mt-4 block h-[2px] w-12 bg-brand" />
      {spec.features?.length ? (
        <ul className="mt-6 space-y-3.5 xl:mt-7 xl:space-y-4">
          {spec.features.map((it, k) => {
            const Icon = SPEC_ICONS[it.icon] || TbHexagons;
            return (
              <motion.li key={it.title} {...step(3 + k)} className="flex items-center gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/35 bg-white/[0.04] xl:h-11 xl:w-11">
                  <Icon aria-hidden className="h-5 w-5 text-white xl:h-[22px] xl:w-[22px]" strokeWidth={1.4} />
                </span>
                <span className="leading-tight">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-white xl:text-[12px]">{it.title}</span>
                  <span className="mt-1 block text-[11px] leading-[1.45] text-white/55 xl:text-[12px]">{it.body}</span>
                </span>
              </motion.li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function OfferBand({ on, reduce, side = "right", ribbon = false }) {
  const left = side === "left";
  const run = on && !reduce;
  const sep = <span aria-hidden className="h-px w-[34%] shrink-0 bg-white" />;
  const copy = (
    <>
      <div className="flex flex-col items-center">
        <span className={`${SANS} text-[4.6cqw] font-bold uppercase leading-none tracking-[0.02em]`}>Up to</span>
        <span className="mt-[2cqw] flex items-center">
          <span className={`${SERIF} text-[27cqw] font-bold italic leading-[0.8] tracking-[-0.04em]`}>15</span>
          <span className="ml-[1.2cqw] flex flex-col items-start leading-[0.86]">
            <span className={`${SANS} text-[12cqw] font-light`}>%</span>
            <span className={`${SANS} text-[8.8cqw] font-light uppercase`}>Off</span>
          </span>
        </span>
      </div>
      {sep}
      <div className="flex flex-col items-center leading-none">
        <span className={`${SANS} text-[4.4cqw] font-semibold uppercase tracking-[0.04em]`}>Hassle free</span>
        <span className={`${SANS} mt-[1.6cqw] text-[13.5cqw] font-light uppercase leading-[0.82] tracking-[0.02em]`}>EMI</span>
        <span className={`${SANS} mt-[1.6cqw] text-[3.9cqw] font-semibold tracking-[0.01em]`}>up to 9 months</span>
      </div>
      {sep}
      <div className="flex flex-col items-center text-center leading-[1.05]">
        <span className={`${SANS} text-[7cqw] font-normal uppercase tracking-[0.03em]`}>Free</span>
        <span className={`${SANS} text-[7cqw] font-normal uppercase tracking-[0.03em]`}>Delivery</span>
      </div>
    </>
  );

  /* Ribbon copy: the three offers side by side, a thin upright line between them (client, 5 Dec 2026). */
  const vsep = <span aria-hidden className="h-[17cqw] w-px shrink-0 bg-white/80" />;
  const ribbonCopy = [
    <div key="off" className="flex flex-col items-center leading-none">
      <span className={`${SANS} text-[3.2cqw] font-bold uppercase tracking-[0.04em]`}>Up to</span>
      <span className="mt-[0.8cqw] flex items-center">
        <span className={`${SERIF} text-[14cqw] font-bold italic leading-[0.8] tracking-[-0.04em]`}>15</span>
        <span className="ml-[0.6cqw] flex flex-col items-start leading-[0.86]">
          <span className={`${SANS} text-[6.4cqw] font-light`}>%</span>
          <span className={`${SANS} text-[4.8cqw] font-light uppercase`}>Off</span>
        </span>
      </span>
    </div>,
    vsep,
    <div key="emi" className="flex flex-col items-center leading-none">
      <span className={`${SANS} text-[2.8cqw] font-semibold uppercase tracking-[0.04em]`}>Hassle free</span>
      <span className={`${SANS} mt-[0.8cqw] text-[9cqw] font-light uppercase leading-[0.82] tracking-[0.02em]`}>EMI</span>
      <span className={`${SANS} mt-[0.8cqw] text-[2.6cqw] font-semibold tracking-[0.01em]`}>up to 9 months</span>
    </div>,
    vsep,
    <div key="del" className="flex flex-col items-center text-center leading-[1.05]">
      <span className={`${SANS} text-[4.2cqw] font-normal uppercase tracking-[0.03em]`}>Free</span>
      <span className={`${SANS} text-[4.2cqw] font-normal uppercase tracking-[0.03em]`}>Delivery</span>
    </div>,
  ];

  if (ribbon) {
    /* slide.offerRibbon (client, 5 Dec 2026): a solid red ribbon lying across, a quarter of the screen
       wide, flush to the right edge with its V-cut tail on the left. It slides in from the right edge,
       then the words follow it in from the right, one after another. Tried first: a ribbon hanging
       from the top. */
    return (
      <div aria-hidden={!on} className={`pointer-events-none absolute inset-0 z-[3] ${offerSans.variable} ${offerSerif.variable} ${on ? "" : "invisible"}`}>
        {/* Lying across, flush to the right edge, the V-cut tail pointing left into the photo. */}
        <div className="absolute inset-y-0 right-0 flex w-[60%] items-center pb-[4%] sm:w-[38%]" style={{ containerType: "inline-size" }}>
          <motion.div
            initial={false}
            animate={on ? { x: "0%" } : { x: "105%" }}
            /* the red ribbon comes in sooner and quicker (client, 5 Dec 2026); the words keep their timing */
            transition={run ? { duration: 0.8, ease: EASE, delay: 0.15 } : { duration: 0 }}
            className="relative w-full text-white [filter:drop-shadow(-10px_16px_26px_rgba(0,0,0,.38))]"
          >
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-r from-[#a30913] via-[#d10f1c] to-[#e3121f]"
              /* square left end; a round offer seal sits over it (client, 5 Dec 2026).
                 Tried and dropped: a V-cut "fish tail", then a slanted cut. */
            >
              {/* fine stitched lines along the top and bottom, like a sewn ribbon */}
              <span className="absolute inset-y-[1.8cqw] left-0 right-0 border-y border-dashed border-white/35" />
            </div>
            {/* Round "Special Offer" seal on the ribbon's left end: pops in once the ribbon has landed. */}
            <motion.div
              aria-hidden
              initial={false}
              animate={on ? { scale: 1, rotate: -10, opacity: 1 } : { scale: 0.4, rotate: -40, opacity: 0 }}
              transition={run ? { delay: 1.35, type: "spring", stiffness: 260, damping: 16 } : { duration: 0 }}
              className="absolute left-[-17cqw] top-1/2 z-[1] -mt-[13cqw] flex h-[26cqw] w-[26cqw] items-center justify-center rounded-full bg-gradient-to-br from-[#fff8ec] via-white to-[#f1e4cc] shadow-[0_10px_24px_rgba(0,0,0,.35)]"
            >
              <span className="absolute inset-[1.4cqw] rounded-full border-[0.5cqw] border-[#c80d19]" />
              <span className="absolute inset-[2.8cqw] rounded-full border border-dashed border-[#c80d19]/60" />
              <span className="relative flex flex-col items-center leading-none text-[#c80d19]">
                <span className={`${SANS} text-[2.6cqw] font-bold uppercase tracking-[0.18em]`}>Special</span>
                <span className={`${SERIF} mt-[0.6cqw] text-[6.4cqw] font-bold italic leading-[0.9]`}>Offer</span>
                <span className="mt-[1cqw] flex gap-[0.8cqw] text-[2cqw]">★ ★ ★</span>
              </span>
            </motion.div>
            <motion.div
              initial={false}
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.18, delayChildren: 1.45 } } }}
              animate={on ? "show" : "hidden"}
              className="relative flex items-center justify-between gap-[1.5cqw] py-[6.5cqw] pl-[11cqw] pr-[3cqw]"
            >
              {ribbonCopy.map((child, i) => (
                <motion.div
                  key={i}
                  variants={{ hidden: { opacity: 0, x: "60%" }, show: { opacity: 1, x: 0, transition: { duration: 0.7, ease: EASE } } }}
                  className="flex items-center"
                >
                  {child}
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    // No z-index here: a stacking context would stop the red tint from blending with the photo.
    <div aria-hidden={!on} className={`pointer-events-none absolute inset-0 ${offerSans.variable} ${offerSerif.variable} ${on ? "" : "invisible"}`}>
      <div className={`absolute inset-y-0 ${left ? "left-0" : "right-0"} w-[46%] overflow-hidden text-white sm:w-[28%]`} style={{ containerType: "inline-size" }}>
        {/* Fixed red see-through tint, as on the post: the photo under it goes grey, then pure red
            multiplies over it, so light parts read bright red and folds and shadows deep red. */}
        <div aria-hidden className="absolute inset-0 [backdrop-filter:grayscale(1)_contrast(1.12)_brightness(1.06)]" />
        <div aria-hidden className="absolute inset-0 bg-[#ff0014] mix-blend-multiply" />
        {/* Only the copy moves: the whole block glides in from the right. */}
        <motion.div
          initial={false}
          animate={on ? { opacity: 1, x: "0%" } : { opacity: 0, x: left ? "-100%" : "100%" }}
          transition={run ? { duration: 1.1, ease: EASE, delay: 0.35 } : { duration: 0 }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-[5cqw]"
        >
          {copy}
        </motion.div>
      </div>
    </div>
  );
}

/**
 * Full-bleed overlay hero carousel — same pattern as the mattress about/hero
 * band: photo fills the frame, copy sits left or right per slide, autoplay +
 * dots. Used on the homepage (viewport tall) and division overlay bands.
 */
/**
 * Video slide background: muted, inline, restarts from the first frame each
 * time its slide comes on and pauses while another slide is showing.
 */
function SlideVideo({ video, on, resting }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (on) {
      // React does not render the `muted` attribute, and browsers refuse to
      // autoplay a video they don't know is muted — set it before playing.
      el.muted = true;
      el.playbackRate = video.rate || 1;
      el.currentTime = 0;
      const start = () => el.play().catch(() => {});
      start();
      // First load: the clip may not be ready yet, try again once it is.
      el.addEventListener("canplay", start, { once: true });
      return () => el.removeEventListener("canplay", start);
    } else {
      el.pause();
    }
  }, [on, video.rate]);
  // Out of sight it waits, and goes on from the same moment.
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    if (resting) el.pause();
    else if (el.paused && !el.ended) el.play().catch(() => {});
  }, [resting, on]);
  return (
    <LazyVideo
      ref={ref}
      src={video.src}
      poster={video.poster}
      eagerPoster
      muted
      playsInline
      loop={Boolean(video.loop)}
      preload="metadata"
      aria-hidden
      className={`absolute inset-0 h-full w-full object-cover ${video.position || "object-center"}`}
      style={video.style}
    />
  );
}

/* Site content: a slide's own darkness ({ color, opacity }), over the picture. */
const overlayBg = (o) =>
  o && Number(o.opacity) > 0 ? overlayStyle(o) : null;

export default function OverlayHeroSlider({
  slides = [],
  asHero = false,
  /** `band` = 1916/821 aspect (division pages). `viewport` = under fixed header. */
  size = "band",
  className = "",
  /** Optional full override of the frame sizing classes (aspect/height). */
  frameClassName = "",
  /** Phones: a banner frame (3:2), between the picture's own wide shape and the old tall one (owner, 28 Dec 2026). */
  bannerOnPhone = false,
  autoplayMs = AUTOPLAY_MS,
  /** Delay before leaving slide 0 the first time (home / mattress landings). */
  firstSlideMs = FIRST_SLIDE_MS,
  fadeDuration = FADE_S,
  /**
   * Mattress hero only. Bottom-stop percent of the navy wash (50 is the
   * drawn look). Omitted on every other slider, including the homepage.
   */
  veilPercent,
}) {
  const heroTag = useHeroTag();
  const reduce = useReducedMotion();
  const sells = useHeroProducts();
  const [active, setActive] = useState(0);
  const firstAdvanceDone = useRef(false);
  /* Slides whose pictures are on the page: the one showing, the ones already seen, and — a moment
     later — the next one, so it is ready for its turn. All of them at once was 4 MB on a phone. */
  const [loaded, setLoaded] = useState(() => new Set([0]));

  /* The show rests while nobody sees it: scrolled past, another tab, or the offer card open over it. */
  const frame = useRef(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    let inView = true;
    const check = () => setSeen(inView && !document.hidden && !document.documentElement.hasAttribute("data-offer-open"));
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((e) => { inView = e[e.length - 1].isIntersecting; check(); });
    io?.observe(el);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("karmo-offer", check);
    return () => { io?.disconnect(); document.removeEventListener("visibilitychange", check); window.removeEventListener("karmo-offer", check); };
  }, []);

  useEffect(() => {
    const add = (i) => setLoaded((was) => (was.has(i) ? was : new Set(was).add(i)));
    add(active);
    if (slides.length < 2 || !seen) return undefined;
    const t = setTimeout(() => add((active + 1) % slides.length), 2000);
    return () => clearTimeout(t);
  }, [active, slides.length, seen]);

  const go = useCallback(
    (i) => setActive(((i % slides.length) + slides.length) % slides.length),
    [slides.length],
  );

  useEffect(() => {
    if (reduce || !seen || slides.length < 2) return undefined;
    // A slide can set its own hold time (a video slide holds for the clip).
    const delay =
      slides[active]?.holdMs ??
      (!firstAdvanceDone.current && active === 0 ? firstSlideMs : autoplayMs);
    const t = setTimeout(() => {
      firstAdvanceDone.current = true;
      setActive((a) => (a + 1) % slides.length);
    }, delay);
    return () => clearTimeout(t);
  }, [active, reduce, seen, slides, autoplayMs, firstSlideMs]);

  const fadeMs = useMemo(
    () => (reduce ? { duration: 0 } : { duration: fadeDuration, ease: EASE }),
    [reduce, fadeDuration],
  );

  if (!slides.length) return null;

  const multi = slides.length > 1;
  /* Desktop keeps the original full-bleed math. Mobile gets a taller usable
     frame so copy and photo both read (band aspect alone collapses to ~170px). */
  const frameClass =
    frameClassName ||
    (size === "viewport" && bannerOnPhone
      ? `relative ${sells ? "aspect-[5/4]" : "aspect-[3/2]"} w-full md:aspect-auto md:h-[calc(100svh-112px)] md:min-h-[calc(100svh-112px)]`
      : size === "viewport"
      ? "relative h-[min(112vw,62svh)] min-h-[360px] w-full md:h-[calc(100svh-112px)] md:min-h-[calc(100svh-112px)]"
      : "relative aspect-square w-full md:aspect-[1916/821]");

  return (
    <section
      ref={frame}
      data-home-two-snap={size === "viewport" ? true : undefined}
      className={`relative w-full overflow-hidden bg-[#0c0c0c] ${
        size === "band" ? "mb-[6px]" : ""
      } ${bannerOnPhone ? "max-md:bg-white max-md:pb-6" : ""} ${className}`}
    >
      <div className={frameClass}>
        {slides.map((s, i) => {
          const on = i === active;
          const load = on || loaded.has(i);
          const titleCard = Boolean(s.titleCard);
          const right = s.align === "right";
          const center = s.align === "center";
          const middle = s.align === "middle";
          /* `copyAlign: "start"` keeps type left-aligned even when the block
             sits on the right (Foam craft slide). Default stays end-aligned. */
          const copyEnd = right && s.copyAlign !== "start";
          const copyStart = right && s.copyAlign === "start";
          const light = s.tone === "light";
          const primary = titleCard
            ? null
            : (s.cta?.find((c) => c.primary) ?? s.cta?.[0]);
          const Heading = on ? (asHero ? heroTag : "h2") : "p";
          const hasAccent = !titleCard && Boolean(s.headingAccent);

          return (
            <div key={s.id} className="absolute inset-0">
              <motion.div
                initial={false}
                animate={{
                  opacity: on ? 1 : 0,
                  scale: on ? 1 : 1.03,
                }}
                transition={fadeMs}
                className="absolute inset-0 will-change-transform"
              >
                {!load ? null : s.video ? (
                  <SlideVideo video={s.video} on={on} resting={!seen} />
                ) : (
                <>
                {/* image.zoomOut (e.g. 0.92): the picture is shown a little smaller on a soft
                    blurred copy of itself, so the frame stays filled — no gap, no hard edge. */}
                {s.image.zoomOut || s.image.shiftDown ? (
                  <Image
                    src={s.image.src}
                    alt=""
                    aria-hidden
                    fill
                    sizes="20vw"
                    unoptimized={Boolean(s.image.unoptimized)}
                    className="scale-110 object-cover blur-2xl"
                  />
                ) : null}
                {/* The page's opening picture is fetched first; a band further down the page waits until it is near.
                    A phone gets only the slice of a screen-tall hero that it shows (HeroImage). */}
                <HeroImage
                  src={s.image.src}
                  alt={on ? s.image.alt : ""}
                  sizes={size === "viewport" ? `(min-width: 768px) max(100vw, 210vh), ${bannerOnPhone ? "156vw" : "110vw"}` : "100vw"} /* a screen-tall frame crops the sides: the picture is drawn wider than the screen */
                  quality={90}
                  first={asHero && i === 0}
                  x={size === "viewport" && !bannerOnPhone && !frameClassName && !s.image.zoomOut && !s.image.shiftDown && s.image.fit !== "contain" ? focusX(s.image) : undefined}
                  unoptimized={Boolean(s.image.unoptimized)}
                  className={`${s.image.fit === "contain" ? "object-contain" : "object-cover"} ${
                    s.image.position || "object-center"
                  } ${s.image.className || ""}`}
                  style={
                    s.image.shiftDown
                      ? {
                          ...s.image.style,
                          transform: `translateY(${s.image.shiftDown}%)`,
                          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 7%)",
                          maskImage: "linear-gradient(to bottom, transparent 0%, #000 7%)",
                        }
                      : s.image.zoomOut
                      ? {
                          ...s.image.style,
                          transform: `scale(${s.image.zoomOut})`,
                          WebkitMaskImage: "radial-gradient(ellipse 80% 80% at 50% 50%, #000 78%, transparent 100%)",
                          maskImage: "radial-gradient(ellipse 80% 80% at 50% 50%, #000 78%, transparent 100%)",
                        }
                      : s.image.style
                  }
                />
                </>
                )}
                {load && s.image?.overlay ? (
                  <Image
                    src={s.image.overlay}
                    alt=""
                    fill
                    sizes="100vw"
                    quality={90}
                    className={`pointer-events-none ${
                      s.image.fit === "contain"
                        ? "object-contain"
                        : "object-cover"
                    } ${s.image.position || "object-center"} ${s.image.className || ""}`}
                  />
                ) : null}
              </motion.div>
              {s.breeze && !reduce ? (
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{
                    opacity: on ? [0.2, 0.35, 0.25] : 0,
                    x: on ? ["-4%", "3%", "-2%"] : 0,
                  }}
                  transition={
                    on
                      ? { duration: 10, repeat: Infinity, ease: "easeInOut" }
                      : fadeMs
                  }
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_60%_55%,rgba(140,197,255,0.22),transparent_55%)]"
                />
              ) : null}
              {/* Optional foam pictures taking turns on the slide's floor, glossy mirror under each
                  (same as the Foam Furniture hero). */}
              {load && s.products?.length ? (
                <motion.div
                  aria-hidden
                  initial={false}
                  animate={{ opacity: on ? 1 : 0 }}
                  transition={fadeMs}
                  className="pointer-events-none absolute inset-0 z-[3] hidden md:block"
                >
                  {s.productRow ? (
                    /* All foams side by side on the floor, standing on one line (client, 3 Dec 2026). */
                    <div
                      className="absolute flex items-end"
                      style={{ left: s.productRow.left, right: s.productRow.right, bottom: s.productRow.bottom, gap: s.productRow.gap || "1.4vw" }}
                    >
                      {s.products.map((it, idx) => (
                        <motion.div
                          key={it.src}
                          initial={false}
                          animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                          transition={{ duration: 0.7, delay: on ? 0.25 + idx * 0.14 : 0, ease: [0.22, 1, 0.36, 1] }}
                          className="relative"
                          style={{ height: it.rowH || s.productRow.height, aspectRatio: `${it.w} / ${it.h}`, marginBottom: it.drop ? `calc(-1 * ${it.drop})` : undefined }}
                        >
                          {it.reflect ? (
                            /* A seat whose base is not level: its reflection is baked into the picture,
                               mirrored along the seat's own bottom edge, so it meets the seat with no gap. */
                            <div className="absolute inset-x-0 top-0" style={{ aspectRatio: `${it.w} / ${it.reflect.h}` }}>
                              <Image src={it.reflect.src} alt="" fill sizes="20vw" className="object-contain object-top" />
                            </div>
                          ) : (
                          <>
                          <Image
                            src={it.src}
                            alt=""
                            fill
                            sizes="20vw"
                            className="relative z-[1] object-contain object-bottom"
                            style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.28))" }}
                          />
                          <div
                            className="absolute inset-x-[2%] bottom-[-1.5%] h-[4%]"
                            style={{ background: "radial-gradient(50% 50% at 50% 50%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.1) 60%, rgba(0,0,0,0) 100%)" }}
                          />
                          {/* Glossy floor mirror under each foam, fading out downwards. */}
                          <div
                            className="pointer-events-none absolute left-0 top-full h-[60%] w-full overflow-hidden"
                            style={{
                              WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.5), rgba(0,0,0,0.18) 40%, transparent 80%)",
                              maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.5), rgba(0,0,0,0.18) 40%, transparent 80%)",
                            }}
                          >
                            <div className="absolute inset-x-0 top-0" style={{ aspectRatio: `${it.w} / ${it.h}`, transform: "scaleY(-1)" }}>
                              <Image src={it.src} alt="" fill sizes="20vw" className="object-contain object-bottom" />
                            </div>
                          </div>
                          </>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <ProductCycler items={s.products} place={s.productPlace || { width: "18vw", left: "6vw", bottom: "9%" }} active={on} every={s.productMs || 2900} />
                  )}
                </motion.div>
              ) : null}
              {s.veil ? (
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ opacity: on ? 1 : 0 }}
                  transition={fadeMs}
                  className="pointer-events-none absolute inset-0 bg-black/32"
                />
              ) : null}
              {overlayBg(s.overlay) ? (
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ opacity: on ? 1 : 0 }}
                  transition={fadeMs}
                  className="pointer-events-none absolute inset-0"
                  style={overlayBg(s.overlay)}
                />
              ) : null}
              {/* The offer slide shows its photo at full brightness, as in the post: no title veil. */}
              {titleCard && s.offerBand ? null : titleCard ? (
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ opacity: on ? 1 : 0 }}
                  transition={fadeMs}
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      veilPercent != null
                        ? mattressTitleOverlay(right ? "right" : "center", veilPercent)
                        : s.titleOverlay ||
                          (right
                            ? "linear-gradient(to left, rgba(11,21,40,0.48) 0%, rgba(11,21,40,0.22) 40%, rgba(11,21,40,0.10) 100%)"
                            : "linear-gradient(to top, rgba(11,21,40,0.72) 0%, rgba(11,21,40,0.32) 45%, rgba(11,21,40,0.22) 100%)"),
                  }}
                />
              ) : !light ? (
                <>
                  <motion.span
                    aria-hidden
                    initial={false}
                    animate={{ opacity: on ? 1 : 0 }}
                    transition={fadeMs}
                    className={`pointer-events-none absolute inset-0 hidden md:block ${
                      center
                        ? "bg-gradient-to-b from-black/25 via-transparent to-black/40"
                        : right
                          ? "bg-gradient-to-l from-[#0c0c0c]/55 via-transparent to-transparent"
                          : "bg-gradient-to-r from-[#0b1528]/40 via-transparent to-transparent"
                    }`}
                  />
                  <motion.span
                    aria-hidden
                    initial={false}
                    animate={{ opacity: on ? 1 : 0 }}
                    transition={fadeMs}
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1528]/75 via-[#0b1528]/35 to-transparent md:hidden"
                  />
                </>
              ) : null}
              {s.offerBand ? <OfferBand on={on} reduce={reduce} side={s.offerSide} ribbon={s.offerRibbon} /> : null}
              {/* A cut-out product that glides in from the left and settles on the slide, above the
                  shade so it stays bright (footwear shoe on the Karmo foam, client, 5 Dec 2026). */}
              {load && s.flyIn ? <HeroFlyIn f={s.flyIn} on={on} reduce={reduce} priority={i === 0} /> : null}
              {/* Full-bleed stage — do NOT put `.shell` on `absolute inset-0`
                  (max-width + left:0 pins copy left on wide monitors and makes
                  the hero feel “small” on live). Shell only wraps the copy. */}
              <div
                className={`pointer-events-none absolute inset-0 z-[1] ${
                  on ? "" : "invisible"
                }`}
                aria-hidden={!on}
              >
                <div
                  className={`shell flex h-full ${
                    middle
                      ? "items-center justify-center"
                      : center
                      ? "items-start justify-center pt-[min(30vh,22vw)] md:pt-[min(32vh,15rem)]"
                      : titleCard && right
                        ? "items-center justify-end"
                      : s.valign === "top"
                        ? `items-start pt-[18vh] md:pt-[16vh] ${
                            right ? "md:justify-end" : ""
                          }`
                      : `items-end pb-16 md:items-center md:pb-0 ${
                          right ? "md:justify-end" : ""
                        }`
                  } ${bannerOnPhone ? (center ? "max-md:pt-[9vw]!" : `max-md:items-center! ${sells ? "max-md:pt-0! max-md:pb-0!" : "max-md:pb-[5vw]!"}`) : ""}`}
                  /* topPad: a slide's own distance from the top, for valign "top" (e.g. "26vh"). */
                  style={s.valign === "top" && s.topPad ? { paddingTop: s.topPad } : undefined}
                >
                  <motion.div
                    key={`${s.id}-${on ? "on" : "off"}`}
                    initial={titleCard || reduce ? false : "hidden"}
                    animate={
                      titleCard || (reduce && on)
                        ? "show"
                        : on && !reduce
                          ? "show"
                          : "hidden"
                    }
                    variants={titleCard ? undefined : copyContainer}
                    className={`${
                      titleCard && right
                        ? "ml-auto w-auto max-w-[min(92vw,40rem)] text-right"
                        : titleCard && (center || middle)
                          ? "w-full max-w-none text-center"
                          : center
                            ? "w-full max-w-[min(94vw,52rem)] text-center"
                            : `w-full max-w-[min(92vw,24rem)] sm:max-w-[min(90vw,36rem)] ${
                                copyStart
                                  ? "lg:max-w-[min(40vw,32rem)]"
                                  : "lg:max-w-[min(55vw,46rem)]"
                              } ${copyEnd ? "md:text-right" : "text-left"}`
                    } ${bannerOnPhone && sells && !center && !middle ? "max-md:max-w-[58vw]!" : ""} ${on ? "pointer-events-auto" : "pointer-events-none"} ${s.copyClassName || ""}`}
                  >
                    {titleCard && s.spec ? (
                      <HeroSpec spec={s.spec} on={on} reduce={reduce} Heading={Heading} />
                    ) : titleCard ? (
                      <motion.div
                        initial={reduce ? false : { opacity: 0, y: 26 }}
                        animate={
                          on ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }
                        }
                        transition={{
                          duration: reduce ? 0 : 0.72,
                          ease: EASE,
                          delay: reduce || !on ? 0 : 0.14,
                        }}
                      >
                        <Heading
                          className={`display hero-heading title-card-line whitespace-normal [text-wrap:balance] uppercase text-white sm:whitespace-nowrap ${bannerOnPhone ? "max-sm:text-[clamp(0.9rem,4.5vw,1.3rem)]! max-sm:tracking-[0.08em]!" : ""} ${bannerOnPhone && !center && !middle ? "max-sm:max-w-[54vw]!" : ""} ${
                            right ? "text-right" : middle || center ? "text-center" : ""
                          } ${s.headingClassName || ""}`}
                          style={{
                            fontSize:
                              s.headingScale && Number(s.headingScale) !== 100
                                ? `calc(clamp(1.12rem, 0.92rem + 1.45vw, 2.4rem) * ${Number(s.headingScale) / 100})`
                                : "clamp(1.12rem, 0.92rem + 1.45vw, 2.4rem)",
                            fontWeight: 350,
                            fontVariationSettings: '"wght" 350',
                            letterSpacing: "0.12em",
                            lineHeight: 1.1,
                            textShadow: "0 2px 28px rgba(0,0,0,0.55)",
                            ...(s.headingStyle || {}),
                          }}
                        >
                          {s.headingLead}
                        </Heading>
                        {s.sub ? (
                          <p className="mt-3 text-[12px] font-medium leading-snug tracking-[0.04em] text-white [text-shadow:0_1px_14px_rgba(0,0,0,0.7)] sm:text-[15px]">
                            {s.sub}
                          </p>
                        ) : null}
                        {on ? <HeroButton line={s.line} className="mt-5 max-md:mt-2.5" /> : null}
                      </motion.div>
                    ) : (
                      <>
                        {!titleCard && (s.eyebrowStart || s.eyebrowEnd) && (
                          <motion.div
                            variants={copyItem}
                            className={`mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:mb-4 sm:gap-x-3 ${
                              copyEnd ? "md:justify-end" : "justify-start"
                            }`}
                          >
                            {s.eyebrowStart ? (
                              <span
                                className={`text-[12px] font-bold uppercase tracking-[0.1em] sm:text-[15px] ${
                                  light ? "text-ink" : "text-white"
                                }`}
                              >
                                {s.eyebrowStart}
                              </span>
                            ) : null}
                            {s.badge ? (
                              <Image
                                src={s.badge.src}
                                alt=""
                                width={s.badge.width ?? 420}
                                height={s.badge.height ?? 330}
                                sizes="88px"
                                quality={70}
                                className="h-8 w-auto shrink-0 -translate-y-[8%] sm:h-11"
                              />
                            ) : null}
                            {s.eyebrowEnd ? (
                              <span
                                className={`text-[12px] font-bold uppercase tracking-[0.1em] sm:text-[15px] ${
                                  light ? "text-ink" : "text-white"
                                }`}
                              >
                                {s.eyebrowEnd}
                              </span>
                            ) : null}
                          </motion.div>
                        )}
                        <motion.div variants={copyItem}>
                          <Heading
                            className={`display hero-heading title-card-line uppercase text-white ${
                              center
                                ? "text-[1.25rem] leading-[1.1] sm:text-[1.65rem] lg:text-[1.95rem]"
                                : "text-[1.25rem] leading-[1.1] sm:text-[1.65rem] lg:text-[2rem]"
                            }`}
                            style={{
                              fontWeight: 350,
                              fontVariationSettings: '"wght" 350',
                            }}
                          >
                            <span className="inline whitespace-nowrap max-md:whitespace-normal">
                              {s.headingLead}
                            </span>{" "}
                            {hasAccent ? (
                              <span className="inline whitespace-nowrap text-brand max-md:block">
                                {s.headingAccent}
                              </span>
                            ) : null}
                          </Heading>
                        </motion.div>
                        {s.kicker ? (
                          <motion.p
                            variants={copyItem}
                            className={`mt-2.5 text-[11px] font-semibold uppercase leading-snug tracking-[0.22em] text-white/80 sm:text-[12px] sm:tracking-[0.3em] ${
                              copyStart
                                ? "max-w-[34ch]"
                                : "max-w-[28ch] sm:max-w-none"
                            }`}
                          >
                            {s.kicker}
                          </motion.p>
                        ) : null}
                        {sells && on ? <HeroButton line={s.line} className="mt-5 max-md:mt-2.5" /> : null}
                        {primary && !sells ? (
                          <motion.div variants={copyItem}>
                            <Link
                              href={primary.href}
                              tabIndex={on ? 0 : -1}
                              className="mt-5 inline-flex h-[44px] items-center gap-2 bg-brand px-7 text-[12px] font-bold uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-brand-dark sm:h-[48px] sm:px-8"
                            >
                              {primary.label}
                              <FiArrowRight className="text-[15px]" />
                            </Link>
                          </motion.div>
                        ) : null}
                      </>
                    )}
                  </motion.div>
                </div>
              </div>
            </div>
          );
        })}

        {multi ? (
          <div className={`absolute inset-x-0 z-[2] flex items-center justify-center gap-3 sm:gap-4 lg:bottom-6 ${bannerOnPhone ? "max-md:top-full max-md:h-6 max-md:gap-1.5 md:bottom-3" : "bottom-3"}`}>
            <button
              type="button"
              onClick={() => go(active - 1)}
              aria-label="Previous slide"
              className={`flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white ${bannerOnPhone ? "max-md:h-6 max-md:text-ink/50" : ""}`}
            >
              <FiChevronLeft className={bannerOnPhone ? "text-[13px] md:text-[18px]" : "text-[18px]"} />
            </button>
            <div className={`flex items-center gap-2 ${bannerOnPhone ? "max-md:gap-1" : ""}`}>
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Go to slide ${i + 1}`}
                  aria-current={i === active}
                  className={`h-[3px] rounded-full transition-all duration-500 ${
                    i === active
                      ? `w-8 bg-brand ${bannerOnPhone ? "max-md:w-4" : ""}`
                      : `w-5 bg-white/45 hover:bg-white/80 ${bannerOnPhone ? "max-md:w-2 max-md:bg-ink/20" : ""}`
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => go(active + 1)}
              aria-label="Next slide"
              className={`flex h-8 w-8 items-center justify-center text-white/70 transition-colors hover:text-white ${bannerOnPhone ? "max-md:h-6 max-md:text-ink/50" : ""}`}
            >
              <FiChevronRight className={bannerOnPhone ? "text-[13px] md:text-[18px]" : "text-[18px]"} />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
