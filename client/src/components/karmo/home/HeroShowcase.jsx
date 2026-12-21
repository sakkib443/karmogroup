"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import localFont from "next/font/local";

/**
 * Homepage hero, built on the client's reference (brandmotion.dev "FROTH", 2 Dec 2026).
 *  · Background: the reference's six colours, sampled from the video — dark at the edges, easing
 *    lighter toward the middle, with a soft light glowing behind the product.
 *  · A giant, tall, heavy word centred behind the product, in a lighter tint of the page colour.
 *  · Left: number + kicker, italic serif name, condensed caps tagline, a short line, pill tags, price.
 *  · Right: a glass "Make it yours" card in the slide's colours.
 *  · Bottom: round thumbnails with arrows and "01 —— 06 · Drag to explore".
 *  · Floating bits around the product (one big one out of focus) and a slow shimmer.
 * Product pictures and copy are placeholders the client will swap. The previous CMS slider
 * (Hero.jsx) is kept, just not mounted.
 */

const serif = localFont({
  src: [
    { path: "../../../fonts/instrument-serif-italic-400.woff2", weight: "400", style: "italic" },
  ],
  variable: "--hs-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
const block = localFont({
  src: [
    { path: "../../../fonts/anton-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--hs-block",
  display: "swap",
  adjustFontFallback: "Arial",
});

const P = "/pages/home/showcase";

/* bg: [glow behind the product, middle, edge]. light: dark text on a light page. */
const SLIDES = [
  {
    id: "foam", kicker: "Karmo HD foam", word: "FOAM", name: "Pure Comfort", tagline: "Find your perfect bounce.",
    body: "Full-rubber grade polyurethane, no filler, cut to size and tested one by one for sofas, chairs and beds.",
    tags: ["No filler", "40 kg/m³", "Factory tested"], price: 7650, href: "/foam/hd",
    img: `${P}/foam-hd.webp?v=2`, w: 800, h: 616, size: "min(30vw, 46svh * 1.3)", dy: "5svh", wordScale: 1.35,
    bg: ["#738f3d", "#557030", "#2b421b"], tint: "rgba(214,230,140,0.2)", accent: "#e2ee8f", deep: "#1f3312",
    card: [["Grade", ["Poly", "HD", "4G"], 1], ["Thickness", ['2"', '4"', '6"'], 1], ["Use", ["Sofa", "Bed", "Chair"], 0]],
    extras: ["Cut to size", "Free cover", "Home delivery"],
  },
  {
    id: "chemicals", kicker: "Karmo Adhesive", word: "BOND", name: "Strong Bond", tagline: "Holds what matters.",
    body: "Contact adhesives for foam, wood, leather and rubber, made in our own plant and batch tested.",
    tags: ["Fast grab", "Heat resistant", "Batch tested"], price: 950, href: "/chemicals/karmo-adhesive",
    img: `${P}/chemicals.webp`, w: 1100, h: 593, size: "min(34vw, 48svh * 1.85)", dy: "8svh", wordScale: 1.35,
    bg: ["#8a5730", "#66391c", "#38200f"], tint: "rgba(237,181,118,0.17)", accent: "#edb576", deep: "#2a160a",
    card: [["Grade", ["Super", "Light", "Bond"], 0], ["Pack", ["1 L", "4 L", "15 L"], 1], ["Use", ["Foam", "Wood", "Shoe"], 0]],
    extras: ["Spray nozzle", "Brush kit", "Bulk price"],
  },
  {
    id: "foam-280", kicker: "Karmo 280 foam", word: "COMFORT", name: "Rose Soft", tagline: "Soft on top, firm below.",
    body: "Semi-rubber grade foam in our signature pink-red, light and springy for everyday seating.",
    tags: ["Semi rubber", "30 kg/m³", "No filler"], price: 6150, href: "/foam/combo-280",
    img: `${P}/foam-280.webp?v=2`, w: 800, h: 608, size: "min(25vw, 39svh * 1.32)", dy: "5svh", wordScale: 0.88,
    bg: ["#f07ea0", "#de5585", "#b3305f"], tint: "rgba(255,214,228,0.22)", accent: "#ffe0ea", deep: "#5c0628",
    card: [["Grade", ["280", "2001", "1965"], 0], ["Thickness", ['2"', '4"', '6"'], 1], ["Use", ["Sofa", "Bed", "Chair"], 0]],
    extras: ["Cut to size", "Free cover", "Home delivery"],
  },
  {
    id: "pillow", kicker: "Karmo HomeTex", word: "PILLOW", name: "Cloud Rest", tagline: "Golden hour, every night.",
    body: "Plump, breathable fillings in soft cotton covers, for a fresh, cool night's sleep every season.",
    tags: ["Plush fill", "Cotton cover", "Washable"], price: 1250, href: "/hometex/pillow",
    img: `${P}/hometex.webp`, w: 577, h: 455, size: "min(23vw, 39svh * 1.27)", dy: "5svh",
    bg: ["#ffd987", "#f9bd5a", "#f3ab43"], tint: "rgba(255,240,200,0.4)", accent: "#b9390a", deep: "#5a1e02", light: true,
    card: [["Type", ["Relax", "Plush", "Cushion"], 1], ["Size", ["Small", "Regular", "Large"], 1], ["Fill", ["Soft", "Medium", "Firm"], 1]],
    extras: ["Extra cover", "Gift pack", "Pair offer"],
  },
  {
    id: "mattress", kicker: "Karmo King mattress", word: "SLEEP", name: "Deep Sleep", tagline: "Sink into something dreamy.",
    body: "Quilted top, firm support and breathable fabric, on a bed that is ready the night it arrives.",
    tags: ["Quilted top", "Firm support", "Made in Bangladesh"], price: 38990, href: "/mattress/karmo-king-mattress",
    img: `${P}/bed-king.webp`, w: 1862, h: 1116, size: "min(37vw, 48svh * 1.67)", dy: "5svh",
    bg: ["#6c5ab8", "#50419a", "#2c2165"], tint: "rgba(213,190,255,0.17)", accent: "#e3d6ff", deep: "#1d1550",
    card: [["Size", ["Single", "Queen", "King"], 2], ["Feel", ["Soft", "Medium", "Firm"], 1], ["Height", ['6"', '8"', '10"'], 1]],
    extras: ["Pillow pair", "Mattress cover", "Free delivery"],
  },
  {
    id: "bedsheet", kicker: "Karmo HomeTex", word: "SHEETS", name: "Midnight Bloom", tagline: "Dark, rich, unforgettable.",
    body: "Bedsheets, quilts and comforters in bright prints and soft cotton, made to brighten every room.",
    tags: ["Soft cotton", "Bright prints", "Easy care"], price: 1650, href: "/hometex",
    img: `${P}/bedsheet.webp`, w: 786, h: 630, size: "min(26vw, 46svh * 1.25)",
    bg: ["#5a3a28", "#3c2619", "#180e08"], tint: "rgba(220,183,153,0.16)", accent: "#f6c79d", deep: "#120a05",
    card: [["Type", ["Sheet", "Quilt", "Comforter"], 0], ["Size", ["Single", "Double", "King"], 2], ["Print", ["Floral", "Leaf", "Plain"], 0]],
    extras: ["Pillow covers", "Gift pack", "Free delivery"],
  },
];

const HOLD = 4000;
const EASE = [0.22, 1, 0.36, 1];

function Price({ value }) {
  const ref = useRef(null);
  const prev = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ctl = animate(prev.current, value, {
      duration: 0.9,
      ease: EASE,
      onUpdate: (v) => {
        el.textContent = `৳${Math.round(v).toLocaleString("en-IN")}`;
      },
    });
    prev.current = value;
    return () => ctl.stop();
  }, [value]);
  return <span ref={ref}>৳{value.toLocaleString("en-IN")}</span>;
}

export default function HeroShowcase() {
  const reduce = useReducedMotion();
  const [[i, dir], setState] = useState([0, 1]);
  const [paused, setPaused] = useState(false);
  const s = SLIDES[i];
  const go = (n, d) => setState([(n + SLIDES.length) % SLIDES.length, d]);
  /* First visit to the page: everything plays in (product rises, word letters lift, copy, card and
     picker follow). After that, only the slide changes animate. */
  const first = useRef(true);
  useEffect(() => {
    const t = setTimeout(() => {
      first.current = false;
    }, 1600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (reduce || paused) return undefined;
    const t = setTimeout(() => go(i + 1, 1), HOLD);
    return () => clearTimeout(t);
  }, [i, paused, reduce]);

  /* Gentle depth: the word drifts a little against the mouse, the product a little with it. */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });
  const px = useTransform(sx, (v) => v * -18);
  const py = useTransform(sy, (v) => v * -10);
  const qx = useTransform(sx, (v) => v * 14);
  const qy = useTransform(sy, (v) => v * 8);

  const ink = s.light ? s.deep : "#ffffff";
  const ring = s.light ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.3)";
  /* Card is see-through, so the giant word behind it still shows (client, 2 Dec 2026). */
  const glass = s.light ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  return (
    <section
      aria-label="Karmo products"
      className={`${serif.variable} ${block.variable} relative select-none overflow-hidden`}
      style={{
        height: "calc(100svh - 112px)",
        minHeight: 600,
        color: ink,
        background: `radial-gradient(70% 78% at 50% 46%, ${s.bg[1]} 0%, ${s.bg[1]} 30%, ${s.bg[2]} 100%)`,
        transition: "background 800ms cubic-bezier(0.22,1,0.36,1), color 800ms ease",
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        mx.set(0);
        my.set(0);
      }}
      onMouseMove={(e) => {
        if (reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width - 0.5) * 2);
        my.set(((e.clientY - r.top) / r.height - 0.5) * 2);
      }}
    >
      <style>{`.hs-block,.hs-block *{font-family:var(--hs-block),Impact,sans-serif!important}.hs-serif,.hs-serif *{font-family:var(--hs-serif),Georgia,serif!important}`}</style>

      {/* Light glowing behind the product, breathing slowly */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[45%] h-[56%] w-[36%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: `radial-gradient(closest-side, ${s.bg[0]} 0%, ${s.bg[0]}aa 45%, transparent 100%)`, transition: "background 800ms ease" }}
        animate={reduce ? undefined : { opacity: [0.85, 1, 0.85], scale: [1, 1.04, 1] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Giant word, centred behind the product. It is part of the wall, not drawn on top: a soft-light
          blend of a lighter shade (so it takes the page colour under it), brightest at the top and
          fading out toward the floor, with slightly soft edges. Letters rise in one after another. */}
      {/* Parallax lives on this wrapper; the word inside only handles its own enter/exit, so the
          old word always finishes leaving (a motion value on the same element blocked its exit). */}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ x: px, y: py }}>
      <AnimatePresence>
        <motion.div
          key={`word-${s.id}`}
          aria-hidden
          exit={{ opacity: 0, transition: { duration: 0.22, ease: "easeOut" } }}
          transition={{ duration: 0.6, ease: EASE }}
          className="hs-block pointer-events-none absolute inset-x-0 top-[45%] flex -translate-y-1/2 justify-center whitespace-nowrap uppercase"
          style={{
            fontSize: `calc(min(48svh * ${s.wordScale || 1}, ${Math.round((150 / s.word.length) * (s.wordScale || 1))}vw, ${Math.round(440 * (s.wordScale || 1))}px))`,
            lineHeight: 1.05,
            paddingTop: "0.08em",
            WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 45%, rgba(0,0,0,0.25) 100%)",
            maskImage: "linear-gradient(to bottom, #000 0%, #000 45%, rgba(0,0,0,0.25) 100%)",
          }}
        >
          {s.word.split("").map((ch, k) => (
            <motion.span
              key={k}
              initial={reduce ? false : { y: "35%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.18 + 0.05 * k, ease: EASE }}
              className="inline-block"
              style={{ color: s.tint }}
            >
              {ch}
            </motion.span>
          ))}
        </motion.div>
      </AnimatePresence>
      </motion.div>

      {/* Shimmer: a few tiny points of light drifting up */}
      {!reduce
        ? [12, 27, 41, 58, 71, 86].map((l, k) => (
            <motion.span
              key={`spark-${k}`}
              aria-hidden
              className="pointer-events-none absolute rounded-full"
              style={{ left: `${l}%`, bottom: "8%", width: 4 + (k % 3), height: 4 + (k % 3), background: s.light ? "#ffffff" : s.accent, boxShadow: `0 0 10px 2px ${s.light ? "#ffffff" : s.accent}` }}
              animate={{ y: [0, -260 - k * 30], opacity: [0, 0.9, 0] }}
              transition={{ duration: 6 + k, repeat: Infinity, delay: k * 0.9, ease: "easeOut" }}
            />
          ))
        : null}

      {/* Floating bits; the big one bottom-left is out of focus */}
      <AnimatePresence>
        {[
          { l: "30%", t: "17%", z: 34, r: -18, b: 0 },
          { l: "63%", t: "14%", z: 30, r: 22, b: 0 },
          { l: "65%", t: "62%", z: 24, r: -10, b: 0 },
          { l: "6%", t: "74%", z: 110, r: 30, b: 14 },
        ].map((p, k) => (
          <motion.span
            key={`${s.id}-bit-${k}`}
            aria-hidden
            className="pointer-events-none absolute rounded-[10px]"
            style={{
              left: p.l,
              top: p.t,
              width: p.z,
              height: p.z,
              background: k % 2 ? s.accent : s.bg[0],
              boxShadow: "inset 0 -6px 10px rgba(0,0,0,0.18), 0 12px 24px rgba(0,0,0,0.22)",
              filter: p.b ? `blur(${p.b}px)` : undefined,
            }}
            initial={{ opacity: 0, x: 60, rotate: p.r - 40 }}
            animate={reduce ? { opacity: 0.9, x: 0, rotate: p.r } : { opacity: 0.9, x: 0, rotate: [p.r, p.r + 14, p.r], y: [0, -12, 0] }}
            exit={{ opacity: 0, x: -60 }}
            transition={{ opacity: { duration: 0.6 }, x: { duration: 0.8, ease: EASE }, rotate: { duration: 5 + k, repeat: Infinity, ease: "easeInOut" }, y: { duration: 4 + k, repeat: Infinity, ease: "easeInOut" } }}
          />
        ))}
      </AnimatePresence>

      {/* The product (placeholder pictures) */}
      <motion.div style={{ x: qx, y: qy }} className="pointer-events-none absolute inset-0 flex items-center justify-center pb-[8svh]">
        <AnimatePresence custom={dir}>
          <motion.div
            key={`img-${s.id}`}
            custom={dir}
            variants={{
              enter: (d) => (first.current ? { y: "18%", x: "0%", opacity: 0, scale: 0.8, filter: "blur(8px)" } : { x: d > 0 ? "45%" : "-45%", opacity: 0, scale: 0.94, filter: "blur(4px)" }),
              center: { x: "0%", y: "0%", opacity: 1, scale: 1, filter: "blur(0px)" },
              exit: (d) => ({ x: d > 0 ? "-55%" : "55%", opacity: 0, scale: 0.9, filter: "blur(6px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ x: { type: "spring", stiffness: 70, damping: 16 }, scale: { type: "spring", stiffness: 90, damping: 14 }, opacity: { duration: 0.5 }, filter: { duration: 0.5 } }}
            className="absolute"
            style={{ width: `calc(${s.size})`, top: s.dy ? `calc(50% - 4svh + ${s.dy})` : undefined, translate: s.dy ? "0 -50%" : undefined }}
          >
            <motion.div animate={reduce ? undefined : { y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
              <Image src={s.img} alt={s.kicker} width={s.w} height={s.h} priority={i === 0} sizes="40vw" draggable={false} className="h-auto w-full" style={{ filter: "drop-shadow(0 30px 36px rgba(0,0,0,0.3))" }} />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Left copy */}
      <div className="absolute inset-y-0 left-0 hidden w-[34%] items-center pb-[8svh] pl-[5%] md:flex">
        <AnimatePresence mode="wait">
          <motion.div
            key={`copy-${s.id}`}
            initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
            transition={{ duration: 0.45, ease: EASE }}
            className="max-w-[27rem]"
          >
            <p className="flex items-center gap-3 text-[12px] font-bold uppercase tracking-[0.2em]">
              <span style={{ color: s.accent }}>{String(i + 1).padStart(2, "0")}</span>
              <span className="h-px w-9 bg-current opacity-60" />
              <span className="opacity-85">{s.kicker}</span>
            </p>
            <h1 className="hs-serif mt-3 text-[clamp(3rem,5.4vw,5.6rem)] italic leading-[1.12] tracking-[-0.01em] pt-1">{s.name}</h1>
            <p className="hs-block mt-4 text-[clamp(1.25rem,1.9vw,1.85rem)] uppercase leading-[1.25]" style={{ color: s.accent }}>
              {s.tagline}
            </p>
            <p className="mt-4 max-w-[24rem] text-[15px] leading-relaxed" style={{ opacity: 0.82 }}>{s.body}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {s.tags.map((t) => (
                <span key={t} className="rounded-full border px-3.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em]" style={{ borderColor: ring }}>
                  {t}
                </span>
              ))}
            </div>
            {/* "15% off" on every slide, in place of the price (client, 2 Dec 2026) */}
            <p className="mt-7 flex items-baseline gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em]" style={{ opacity: 0.75 }}>Save</span>
              <span className="hs-block text-[clamp(2.4rem,3.4vw,3.2rem)] leading-[1.1]">15% OFF</span>
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Right card */}
      <div className="absolute inset-y-0 right-0 hidden items-center pb-[8svh] pr-[4%] lg:flex">
        <motion.div
          initial={reduce ? false : { opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, delay: 0.55, ease: EASE }}
          className="w-[19rem] rounded-[24px] border p-5 shadow-[0_24px_60px_rgba(0,0,0,0.12)] xl:w-[20.5rem]"
          style={{ background: glass, borderColor: ring, transition: "background 800ms ease" }}
        >
          <p className="hs-block text-[23px] uppercase">Make it yours</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={`card-${s.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35, ease: EASE }}>
              {s.card.map(([label, opts, on]) => (
                <div key={label} className="mt-3">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em]" style={{ opacity: 0.65 }}>{label}</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl p-1" style={{ background: s.light ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.07)" }}>
                    {opts.map((o, j) => (
                      <span
                        key={o}
                        className="rounded-lg px-1 py-2 text-center text-[13px] font-semibold"
                        style={j === on ? { background: s.accent, color: s.light ? "#ffffff" : s.deep } : undefined}
                      >
                        {o}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <p className="mt-3 text-[10.5px] font-bold uppercase tracking-[0.16em]" style={{ opacity: 0.65 }}>Add-ons</p>
              <ul className="mt-1.5 space-y-1.5">
                {s.extras.map((x) => (
                  <li key={x} className="flex items-center gap-2 text-[13.5px]">
                    <span className="h-3.5 w-3.5 rounded-[4px] border" style={{ borderColor: ring }} />
                    {x}
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex items-center gap-2">
            <span className="flex items-center gap-3 rounded-full px-3 py-2 text-[13px] font-semibold" style={{ background: s.light ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.08)" }}>
              <span>−</span>1<span>+</span>
            </span>
            <Link
              href={s.href}
              className="flex flex-1 items-center justify-between rounded-full px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.08em]"
              style={{ background: s.accent, color: s.light ? "#ffffff" : s.deep }}
            >
              <span>Shop</span>
              <span>→</span>
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Mobile copy */}
      <div className="absolute inset-x-0 bottom-28 px-6 text-center md:hidden">
        <h1 className="hs-serif text-[2.6rem] italic leading-[1.15]">{s.name}</h1>
        <p className="hs-block mt-2 text-[17px] uppercase" style={{ color: s.accent }}>
          {s.tagline}
        </p>
      </div>

      {/* Picker: arrows and round thumbnails, then the counter */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.75, ease: EASE }}
        className="absolute inset-x-0 bottom-[2.6svh] flex flex-col items-center gap-3"
      >
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Previous" onClick={() => go(i - 1, -1)} className="flex h-9 w-9 items-center justify-center rounded-full border text-[18px] leading-none" style={{ borderColor: ring }}>
            ‹
          </button>
          <div className="flex items-center gap-2 rounded-full px-1.5 py-1.5" style={{ background: s.light ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.15)" }}>
            {SLIDES.map((d, k) => (
              <button
                key={d.id}
                type="button"
                aria-label={`Show ${d.kicker}`}
                onClick={() => go(k, k > i ? 1 : -1)}
                className="relative h-[44px] w-[44px] overflow-hidden rounded-full transition-all duration-300"
                style={{
                  background: `radial-gradient(circle at 50% 45%, ${d.bg[0]}, ${d.bg[2]})`,
                  boxShadow: k === i ? `0 0 0 2px ${s.bg[1]}, 0 0 0 4px ${ink}` : "0 2px 6px rgba(0,0,0,0.18)",
                  transform: k === i ? "scale(1.08)" : "scale(1)",
                }}
              >
                <Image src={d.img} alt="" width={d.w} height={d.h} sizes="44px" className="absolute inset-0 m-auto h-[80%] w-[80%] object-contain" />
              </button>
            ))}
          </div>
          <button type="button" aria-label="Next" onClick={() => go(i + 1, 1)} className="flex h-9 w-9 items-center justify-center rounded-full border text-[18px] leading-none" style={{ borderColor: ring }}>
            ›
          </button>
        </div>
        <p className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.2em]">
          <span>{String(i + 1).padStart(2, "0")}</span>
          <span className="relative h-px w-16" style={{ background: ring }}>
            <span className="absolute inset-y-0 left-0" style={{ background: ink, width: `${((i + 1) / SLIDES.length) * 100}%`, transition: "width 600ms ease" }} />
          </span>
          <span style={{ opacity: 0.7 }}>{String(SLIDES.length).padStart(2, "0")}</span>
          <span className="ml-4 hidden sm:inline" style={{ opacity: 0.7 }}>Drag to explore</span>
        </p>
      </motion.div>
    </section>
  );
}
