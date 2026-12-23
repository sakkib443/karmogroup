"use client";

/**
 * Karmo Foam detail — the sections under the buy box, in the homepage's language:
 * full-bleed screen-tall bands, 6px white gutters between bands and between photos,
 * no boxed cards, copy set like DivisionEditorials (eyebrow, two-line heading,
 * leaf rule, body) and photo titles set on the photo like ExploreSplit.
 */
import Image from "next/image";
import { useEffect, useRef } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import {
  LuArmchair,
  LuArrowDownToLine,
  LuBedDouble,
  LuFeather,
  LuMoveHorizontal,
  LuPackage,
  LuRuler,
  LuShieldCheck,
  LuSofa,
  LuWeight,
  LuWind,
} from "react-icons/lu";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import NoFillerRing from "@/components/karmo/product/foam/NoFillerRing";
import FoamFeatureTriplet from "@/components/karmo/product/foam/FoamFeatureTriplet";
import FoamTestingBand from "@/components/karmo/product/foam/FoamTestingBand";
import { bandOf } from "@/components/karmo/product/productBands";

/* Same band height and gutter as the homepage. */
export const BAND_H = "lg:h-[calc(100svh-32px)]";
const GAP = "gap-1.5";
const SHELL_L = "lg:pl-[max(4rem,calc((100vw-1600px)/2+4rem))]";
const SHELL_R = "lg:pr-[max(4rem,calc((100vw-1600px)/2+4rem))]";

const PHOTO_TITLE = {
  fontSize: "clamp(1.5rem, 1.08rem + 1.45vw, 2.25rem)",
  fontWeight: 350,
  fontVariationSettings: '"wght" 350',
  lineHeight: 1.08,
  letterSpacing: "-0.015em",
};

function useReveal() {
  const reduce = useReducedMotion();
  return reduce ? {} : { variants: group, initial: "hidden", whileInView: "show", viewport: VIEWPORT };
}

/* Eyebrow, two-line heading, leaf rule — the homepage's copy block. `light` on photos. */
export function Copy({ eyebrow, note, line1, line2, tagline, light = false, oneLine = false, children }) {
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={`display text-[1.15rem] font-bold leading-none tracking-[-0.01em] sm:text-[1.3rem] ${light ? "text-white" : "text-brand"}`}>{eyebrow}</span>
        <span className={`text-[11px] font-semibold uppercase tracking-[0.3em] ${light ? "text-white/70" : "text-ink/45"}`}>{note}</span>
      </p>
      <h2
        className={`display section-heading title-card-line mt-3 uppercase ${oneLine ? "whitespace-nowrap" : ""} ${light ? "text-white" : "text-ink"}`}
        style={oneLine ? { fontSize: "clamp(1.6rem, 2.6vw, 3rem)" } : undefined}
      >
        <span className={oneLine ? "whitespace-nowrap" : "block"}>{line1}</span>
        {oneLine ? " " : null}
        <span className={oneLine ? "whitespace-nowrap text-brand" : "block text-brand"}>{line2}</span>
      </h2>
      <span className="mt-4 flex items-center gap-3">
        <span className="h-px w-10 bg-brand" />
        <span className={`text-[11px] font-semibold uppercase tracking-[0.22em] ${light ? "text-white/70" : "text-ink/45"}`}>{tagline}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="shrink-0" aria-hidden>
          <path d="M20.5 3.5C20.5 3.5 8.8 2.2 5.4 8.2c-2.6 4.6.6 9.4 4.6 10.3 4.6 1 8.6-2.4 9.6-7.3.6-3.1.9-7.7.9-7.7Z" fill="#FF9A1F" />
          <path d="M18.6 5.6C14.4 8.4 9.9 12.6 6.7 19.8" stroke="#B4651A" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </span>
      {children}
    </>
  );
}

export function Body({ light = false, children }) {
  return <p className={`body-copy mt-5 max-w-xl text-[16px] leading-[1.7] lg:text-[17px] ${light ? "text-white/80" : "text-ink/55"}`}>{children}</p>;
}

/* One icon per measure, matched on the label's first word. */
const MEASURE_ICON = {
  Density: LuWeight,
  "IFD 25%": LuFeather,
  "IFD 65%": LuArrowDownToLine,
  Tensile: LuShieldCheck,
  Elongation: LuMoveHorizontal,
  Air: LuWind,
  Size: LuRuler,
  Sold: LuPackage,
  Sit: LuArmchair,
  Seat: LuArmchair,
  Back: LuSofa,
  Bed: LuBedDouble,
};
const iconFor = (label) =>
  MEASURE_ICON[label] || MEASURE_ICON[String(label).split(" ")[0]] || LuRuler;

/* Counts the first number in a value up from 0 (like the homepage counters), keeping
   the rest — "25 (±) kg/m³", "58.5 lbs", "111%". Values with no number show as they are. */
function CountValue({ value, inView, delay = 0 }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const text = String(value ?? "");
  const m = text.match(/\d+(?:\.\d+)?/);
  const target = m ? Number(m[0]) : 0;
  const decimals = m && m[0].includes(".") ? m[0].split(".")[1].length : 0;
  const before = m ? text.slice(0, m.index) : text;
  const after = m ? text.slice(m.index + m[0].length) : "";

  useEffect(() => {
    if (!m || !ref.current) return;
    if (reduce) {
      ref.current.textContent = target.toFixed(decimals);
      return;
    }
    if (!inView) return;
    const controls = animate(0, target, {
      duration: 1.8,
      delay,
      ease: [0.25, 0.6, 0.3, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = v.toFixed(decimals);
      },
    });
    return () => controls.stop();
  }, [inView, target, decimals, delay, reduce, m]);

  if (!m) return <>{text}</>;
  return (
    <>
      {before}
      <span className="relative inline-grid">
        <span aria-hidden className="invisible col-start-1 row-start-1">{target.toFixed(decimals)}</span>
        <span ref={ref} className="col-start-1 row-start-1 text-left">{(0).toFixed(decimals)}</span>
      </span>
      {after}
    </>
  );
}

/* Measures as see-through glass tiles over the photo (the homepage counters' look):
   icon, label, a big value that counts up when the tiles come into view. */
/* A row is [label, value] or [label, value, Icon]. */
/* `clear`: see-through tiles, only a faint dark tint and a thin border (client, 28 Nov 2026). */
/* `glass`: frosted see-through tiles with white type, for a bright photo (client, 28 Nov 2026). */
export function Rows({ rows, light = false, clear = false, glass = false, compact = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  if (glass) {
    /* Small frosted cards sized in screen-width units (vw) from tablet up, so they keep the size
       and spot the client marked over the rug at any screen width (client, 28 Nov 2026). */
    return (
      <dl ref={ref} className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-[4.2%]">
        {rows.map(([label, value, RowIcon], i) => {
          const Icon = RowIcon || iconFor(label);
          return (
            <div
              key={label}
              className="relative flex flex-col overflow-hidden rounded-2xl border border-white/40 bg-[#1a2230]/[0.45] px-4 py-4 shadow-[0_12px_32px_rgba(0,0,0,0.18)] backdrop-blur-md backdrop-saturate-150 odd:last:col-span-2 md:rounded-[0.9vw] md:px-[1vw] md:py-[1vw] md:odd:last:col-span-1"
            >
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent" />
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white md:h-[1.9vw] md:w-[1.9vw]">
                <Icon className="h-[18px] w-[18px] md:h-[0.95vw] md:w-[0.95vw]" aria-hidden />
              </span>
              {/* A card with no size under it carries its name at the size's weight. */}
              <dt className={value ? "mt-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.45)] md:mt-[0.6vw] md:text-[max(9px,0.6vw)]" : "display mt-auto pt-2.5 text-[1.05rem] font-bold uppercase leading-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.45)] md:pt-[0.6vw] md:text-[1.05vw]"}>{label}</dt>
              {value ? (
                <dd className="display mt-1 whitespace-nowrap text-[1.05rem] font-bold leading-tight tabular-nums text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.45)] md:mt-[0.2vw] md:text-[1.05vw]">
                  <CountValue value={value} inView={inView} delay={0.25 + i * 0.08} />
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
    );
  }
  return (
    <dl ref={ref} className="mt-8 grid max-w-2xl grid-cols-2 gap-1.5 sm:grid-cols-3">
      {rows.map(([label, value, RowIcon], i) => {
        const Icon = RowIcon || iconFor(label);
        return (
          <div
            key={label}
            className={`relative flex flex-col overflow-hidden rounded-xl border px-4 ${clear ? (light ? "border-white/25 bg-black/20" : "border-ink/15 bg-ink/[0.09] backdrop-blur-[2px]") : `${light ? "border-white/20 bg-[#0b1a33]/35" : "border-ink/10 bg-white/25"} shadow-[0_6px_20px_rgba(11,26,51,0.08)] backdrop-blur-[6px]`} py-4 ${compact ? "sm:px-3 sm:py-4" : "sm:px-5 sm:py-5"}`}
          >
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent" />
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white">
              <Icon size={20} aria-hidden />
            </span>
            <dt className={`mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] ${light ? "text-white/75" : clear ? "text-ink/75" : "text-ink/55"}`}>{label}</dt>
            <dd className={`display mt-1 whitespace-nowrap font-bold leading-tight tabular-nums ${compact ? "text-[0.92rem] 2xl:text-[1.15rem]" : "text-[1.25rem] sm:text-[1.4rem]"} ${light ? "text-white" : "text-ink"}`}>
              <CountValue value={value} inView={inView} delay={0.25 + i * 0.08} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/* 1 — Photo left, the grade's catalogue numbers right on the foam texture. */
/* Which grade photo stands in the "Know your foam" room for each foam page. */
const FOAM_GRADE_PIC = {
  poly: "poly",
  "combo-280": "280",
  "combo-2001": "2001",
  hd: "hd",
  "combo-4g": "4g",
  "combo-1965": "1965",
  "combo-signature": "signature",
};

/* Each foam page gets the room painted in its own grade colour, the same colour as its
   column on the furniture page (client, 7 Dec 2026). Poly keeps the red room.
   10 Dec 2026 (client): each grade moves to a room from the client's own pictures — 1965 to the
   sunlit yellow room, 2001 to the purple-wall one, 280 to the red-wall lounge, poly to the teal
   room with the leaf shadows, HD to the emerald green one, 4G to the olive-wall lounge. The rooms
   they left stay in the folder.
   Later the same day (client): poly moves again, to the dark charcoal-wall interior.
   12 Dec 2026 (client): signature takes the blue-walled nook, matching its blue column. */
const FOAM_ROOM = {
  poly: "/products/foam/know-your-foam-room-charcoal.webp",
  "combo-280": "/products/foam/know-your-foam-room-red-lounge.webp",
  "combo-2001": "/products/foam/know-your-foam-room-purple-armchair.webp",
  hd: "/products/foam/know-your-foam-room-emerald.webp",
  "combo-4g": "/products/foam/know-your-foam-room-olive.webp",
  "combo-1965": "/products/foam/know-your-foam-room-sunlit-yellow.webp",
  "combo-signature": "/products/foam/know-your-foam-room-blue-nook.webp",
};
/* Wall colour of each room, for its alt text. */
const FOAM_ROOM_WALL = {
  poly: "charcoal",
  "combo-280": "red",
  "combo-2001": "purple",
  hd: "green",
  "combo-4g": "olive green",
  "combo-1965": "yellow",
  "combo-signature": "blue",
};

/* Where the seal sits on each page: its centre and width, in % of the ROOM PICTURE (not of the band), so it
   stays on the same spot of the chair at every screen size. The client picked the 280 page as the right
   one (14 Dec 2026): just under the corner of the right arm. The others are that same spot measured
   against their own chair. */
const SEAL_POS = {
  "combo-280": { left: "64.85%", top: "64.06%", width: "5.83%" },
  poly: { left: "65.94%", top: "62.33%", width: "5.85%" },
  hd: { left: "65.53%", top: "62.88%", width: "5.75%" },
  "combo-2001": { left: "67.14%", top: "64.54%", width: "5.94%" },
  "combo-4g": { left: "66.66%", top: "63.60%", width: "5.86%" },
  "combo-1965": { left: "66.57%", top: "63.88%", width: "5.93%" },
  "combo-signature": { left: "66.25%", top: "64.39%", width: "6.02%" },
};
/* The room pictures are all 1915 x 821 and cover the band from 52% across (see KnowYourFoam). */
const ROOM_RATIO = 1915 / 821;

/* A turning seal on the right arm of the chair, where the client marked it: "NO FILLER" three
   times round a ring with an arrow in the middle, in white (client, 10 Dec 2026). It only shows on
   a grade the catalogue marks as having no filler. The chair is pale cream in every room, so the
   seal carries a deep drop shadow to hold the white against it. Desktop only: below lg the band is
   one column and the seal would land on the words. */
function NoFillerSeal({ slug }) {
  const pos = SEAL_POS[slug] || SEAL_POS.poly;
  const w = `max(100cqw, ${ROOM_RATIO} * 100cqh)`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[2] hidden overflow-hidden lg:block" style={{ containerType: "size" }}>
      {/* A box laid exactly over the room picture: the same "cover" size and the same 52% / 50% anchor. */}
      <div
        className="absolute"
        style={{ width: w, aspectRatio: ROOM_RATIO, left: `calc((100cqw - ${w}) * 0.52)`, top: `calc((100cqh - ${w} / ${ROOM_RATIO}) / 2)` }}
      >
        <div className="absolute -translate-x-1/2 -translate-y-1/2" style={pos}>
          <NoFillerRing />
        </div>
      </div>
    </div>
  );
}

/* A contour seat on the floor. Its base is slanted, so the reflection and shade are a picture of
   their own that follows it; a plain flipped copy would not touch the foam. */
function ContourSeat({ contour, sizes, alt = "" }) {
  return (
    <>
      <Image src={contour.floor} alt="" aria-hidden width={1100} height={1330} sizes={sizes} className="absolute left-0 top-0 block h-auto w-full" />
      <Image src={contour.cutout} alt={alt} width={1100} height={1023} sizes={sizes} className="relative block h-auto w-full" />
    </>
  );
}

function KnowYourFoam({ product }) {
  const reveal = useReveal();
  const b = bandOf(product, "foam", "knowFoam");
  const c = product.catalogue || {};
  const rows = c.technical?.length
    ? c.technical.map((r) => [r.label, r.value])
    : [c.piece && ["Size", c.piece], ["Sold as", "1 piece"]].filter(Boolean);

  return (
    /* Laid out like the Mattress page's "Our mattress brands" band (client, 2 Dec 2026): one full-width
       room picture; the heading and numbers sit on a soft dark wash on the left, the room shows clear
       on the right. Before: black Poly close-up on the left, numbers on a texture on the right. */
    <section className={`relative mb-[6px] overflow-hidden ${BAND_H}`} aria-label="Know your foam">
      {/* Room slid a little to the right (client, 2 Dec 2026). Was object-[60%_center]. */}
      <Image src={FOAM_ROOM[product.gradeSlug] || FOAM_ROOM.poly} alt={`Cream armchair and wooden side table in front of a ${FOAM_ROOM_WALL[product.gradeSlug] || FOAM_ROOM_WALL.poly} wall`} fill sizes="100vw" className="object-cover object-[52%_center]" />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-l from-black/30 via-black/10 to-black/5" />
      {/* This page's own foam standing on the rug in front of the chair, with a soft contact shadow
          (client, 2 Dec 2026). Desktop and tablet. */}
      {/* Far right, on the bare wood floor in front (no rug), small, with a glossy mirror under it
          (client, 2 Dec 2026). */}
      {/* Signature has no catalogue entry of its own, but it is pure Karmo foam and the client wants
         the seal on it too (client, 12 Dec 2026). */}
      {product.noFiller ? <NoFillerSeal slug={product.gradeSlug} /> : null}
      {/* 10 Dec 2026 (client): the stack stands bigger. Was 17vw. */}
      <div aria-hidden className="pointer-events-none absolute bottom-[4%] right-[2%] z-[1] hidden w-[17vw] md:block lg:w-[22vw]">
        {product.contour ? <ContourSeat contour={product.contour} sizes="22vw" /> : (() => {
          const pic = `/pages/foam/furniture/grades/foam-${FOAM_GRADE_PIC[product.slug] || "poly"}-orig.webp`;
          return (
            <>
              <span className="absolute inset-x-[10%] bottom-[-1%] h-[4%] rounded-[50%] bg-black/35 blur-[3px]" />
              <Image src={pic} alt="" width={800} height={605} sizes="18vw" className="relative block h-auto w-full" />
              <Image
                src={pic}
                alt=""
                width={800}
                height={605}
                sizes="18vw"
                className="absolute left-0 top-[97%] block h-auto w-full"
                style={{
                  transform: "scaleY(-1)",
                  opacity: 0.35,
                  WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 40%)",
                  maskImage: "linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 40%)",
                }}
              />
            </>
          );
        })()}
      </div>
      {/* Same build as the Mattress brands band: a dark see-through layer on the left third, straight
          edge, the copy and numbers inside it; the room clear on the right (client, 2 Dec 2026). */}
      <div className="relative grid min-h-[min(72svh,620px)] lg:h-full lg:min-h-0 lg:grid-cols-[minmax(25rem,0.78fr)_minmax(0,1.55fr)]">
        <motion.aside {...reveal} className="relative flex flex-col justify-center px-7 py-10 text-white sm:px-9 lg:px-10 lg:py-12 xl:px-14">
          <span aria-hidden className="absolute inset-0 bg-black/50" />
          <motion.div variants={fade} className="relative w-full">
            <Copy light oneLine eyebrow={c.grade || "Karmo Foam"} note={c.color || "Catalogue"} line1={b.line1} line2={b.line2} tagline={b.tagline}>
              <Body light>
                {c.note ||
                  `${product.title || product.name} is ${c.grade ? c.grade.toLowerCase() : "Karmo"} foam${c.noFiller ? " with no filler" : ""}. Every number below comes from the Karmo Foam Catalogue.`}
              </Body>
            </Copy>
            <Rows light compact rows={rows} />
          </motion.div>
        </motion.aside>
        <div aria-hidden />
      </div>
    </section>
  );
}

/* Full-bleed photo banner, copy over a soft wash (left by default; copyRight puts it on the right).
   aside: an optional foam picture standing on the floor, on the side away from the copy (desktop and tablet). */
/* soft: only a light shade, and the glass cards pinned low over the rug, where the client marked them (client, 28 Nov 2026). */
function Banner({ src, alt, label, aside, copyRight = false, soft = false, children }) {
  const reveal = useReveal();
  const reduceMotion = useReducedMotion();
  const wash = soft
    ? "bg-gradient-to-l from-black/30 via-black/10 to-transparent"
    : copyRight
      ? "bg-gradient-to-l from-shade-deep/80 via-shade-deep/45 to-transparent"
      : "bg-gradient-to-r from-shade-deep/80 via-shade-deep/45 to-transparent";
  return (
    <section className={`relative mb-[6px] flex min-h-[78svh] items-center overflow-hidden ${BAND_H}`} aria-label={label}>
      <Image src={src} alt={alt} fill sizes="100vw" className={`object-cover ${soft ? "object-[22%_center]" : "object-center"}`} />
      <span aria-hidden className={`pointer-events-none absolute inset-0 ${wash}`} />
      {aside ? (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className={`pointer-events-none absolute bottom-[5%] z-[1] hidden w-[33vw] max-w-[640px] md:block ${copyRight ? "left-[15%]" : "right-[4%] lg:right-[5%]"}`}
        >
          {/* soft floor shadow under the foam */}
          <span aria-hidden className="absolute -bottom-[3%] left-[8%] right-[4%] h-[14%] rounded-[50%] bg-black/45 blur-2xl" />
          <Image src={aside.src} alt={aside.alt} width={1200} height={855} sizes="40vw" className="relative h-auto w-full drop-shadow-[0_24px_30px_rgba(0,0,0,0.35)]" />
        </motion.div>
      ) : null}
      <motion.div
        {...reveal}
        className={
          soft
            ? "absolute inset-x-6 top-8 z-[1] md:inset-x-auto md:top-auto md:bottom-[8.5%] md:left-[45.7%] md:w-[40.8%]"
            : `relative z-[1] flex w-full px-6 py-14 md:px-14 ${copyRight ? `md:justify-end ${SHELL_R}` : SHELL_L}`
        }
      >
        <motion.div variants={fade} className={soft ? "w-full" : "max-w-2xl"}>{children}</motion.div>
      </motion.div>
    </section>
  );
}

/* Two photos side by side, full width, titles on the photos. */
function PhotoPair({ shots }) {
  return (
    <section className={`mb-[6px] grid md:grid-cols-2 ${GAP}`} aria-label="Karmo Foam up close">
      {shots.map((shot) => (
        <div key={shot.src} className="group relative aspect-[4/3] overflow-hidden md:aspect-auto md:h-[calc(100svh-32px)]">
          <span className="absolute inset-0 transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]">
            <Image src={shot.src} alt={shot.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </span>
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-shade-deep/30" />
          <div className="relative z-[1] p-7 pt-14 sm:p-9 sm:pt-20 lg:p-12 lg:pt-28">
            <h3 className="display title-card-line uppercase text-white" style={PHOTO_TITLE}>
              <span className="block">{shot.line1}</span>
              <span className="block">{shot.line2}</span>
            </h3>
            <p className="body-copy mt-3 max-w-sm text-[15px] leading-[1.6] text-white/85">{shot.note}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

const STANDARD_SET = ["22″ × 22″ × 4″ — 5 sit pieces", "22″ × 18″ × 3″ — 5 back pieces"];
const STANDARD_BED = ["72″ × 36″ × 4″", "72″ × 36″ × 3″", "72″ × 36″ × 2″", "72″ × 36″ × 1″", "72″ × 36″ × ½″"];

/* The sofa picture beside each grade's close-up: three rooms across the seven pages, shared out
   by the client (14 Dec 2026). `fit` frames it: the phone box is tall and narrow, so it is aimed
   at the sofa there. */
const ROOMS = "/pages/foam/furniture/rooms";
const ROOM_CREAM = { src: `${ROOMS}/cream-sofa-set-olive-rust-cushions.webp`, alt: "A cream sofa set with olive and rust cushions in a sunlit living room", fit: "object-cover object-[66%_center] md:object-center" };
const ROOM_SHELF = { src: `${ROOMS}/cream-corner-sofa-plant-shelf.webp`, alt: "A cream corner sofa with a knitted throw, a wood coffee table and a plant shelf", fit: "object-cover object-[65%_center] md:object-right" };
const ROOM_SUNLIT = { src: `${ROOMS}/room-sunlit-sectional-clear.webp`, alt: "A cream sectional sofa in a sunlit living room", fit: "object-cover object-[30%_center] md:object-left" };
const SIZE_ROOM = {
  poly: ROOM_CREAM,
  "combo-280": ROOM_SHELF,
  "combo-2001": ROOM_SUNLIT,
  hd: ROOM_CREAM,
  "combo-4g": ROOM_SUNLIT,
  "combo-1965": ROOM_SHELF,
  "combo-signature": ROOM_SUNLIT,
};

/* 2 — Two parts: this page's own foam close up at an angle, and the sizes on the sofa room. */
function MadeToFit({ product }) {
  const reveal = useReveal();
  const catalogue = product.catalogue;
  const contour = product.contour;
  const grade = FOAM_GRADE_PIC[product.slug] || "poly";
  const room = SIZE_ROOM[product.gradeSlug] || ROOM_CREAM;
  /* A grade with no catalogue entry (Signature) still sells the standard set, the one its buy box shows. */
  const setSizes = (catalogue?.setSizes || STANDARD_SET).filter((s) => s.includes("×"));
  const bedSizes = (catalogue?.bedSizes || STANDARD_BED).filter((s) => s !== "Any size on request");
  if (!contour && !setSizes.length && !bedSizes.length) return null;

  const rows = contour ? [["Design", contour.design], ["Seat foam", ""], ["Back foam", ""]] : [
    ...setSizes.map((line, i) => {
      const [measure] = String(line).split(" — ");
      return [i === 0 ? "Seat foam · 5 pieces" : "Back foam · 5 pieces", measure];
    }),
    ...(bedSizes.length ? [["Bed sheet 72″ × 36″", bedSizes.map((s) => String(s).split("×").pop().trim()).join(" / ")]] /* its sizes back, on every foam (client, 14 Dec 2026) */ : []),
  ];

  return (
    /* Split in two (client, 13 Dec 2026). Left: the page's own foam, cut at an angle from its
       catalogue stack photo, like the Poly slide on the Furniture hero. Right: the grade's
       sofa picture (SIZE_ROOM) with the frosted size cards low over it; on a phone the cards go up
       on the wall so the sofa stays clear. Before: one full-width banner,
       rooms/room-sunlit-sectional-2001.webp. */
    <section className={`mb-[6px] grid gap-[6px] md:grid-cols-[44.5fr_55.5fr] ${BAND_H}`} aria-label="Sizes">
      {contour ? (
        /* The seat itself on a ground in its own colour. */
        <div
          className="relative flex aspect-[4/3] items-center justify-center overflow-hidden md:aspect-auto"
          style={{ background: `linear-gradient(180deg, ${contour.tint[0]} 0%, #fff 58%, ${contour.tint[0]} 59%, ${contour.tint[1]} 130%)` }}
        >
          <div className="relative w-[58%] md:w-[min(78%,72svh)]">
            <ContourSeat contour={contour} sizes="(min-width: 768px) 36vw, 60vw" alt={product.imageAlt} />
          </div>
        </div>
      ) : (
        <div className="relative aspect-[4/3] overflow-hidden md:aspect-auto">
            <Image
              src={`/pages/foam/detail/angle/karmo-${grade}-foam-embossed-blocks.webp`}
              alt={`Close-up of stacked Karmo ${product.name.replace(/\s*Combo Offer$/i, "")} blocks embossed with the Karmo name`}
              fill
              sizes="(min-width: 768px) 45vw, 100vw"
              className="object-cover object-center"
            />
        </div>
      )}
      <div className="relative min-h-[70svh] overflow-hidden lg:min-h-0">
        <Image
          src={room.src}
          alt={room.alt}
          fill
          sizes="(min-width: 768px) 56vw, 100vw"
          className={room.fit}
        />
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-l from-black/30 via-black/10 to-transparent" />
        <motion.div {...reveal} className="absolute inset-x-6 top-8 z-[1] md:inset-x-auto md:top-auto md:bottom-[8.5%] md:left-[5%] md:w-[76%]">
          <motion.div variants={fade}>
            <Rows glass rows={rows} />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

/* 3 — Two close-ups side by side, then the features on a banner. */
function BuiltToLast({ catalogue }) {
  const features = catalogue?.features || [];
  if (!features.length) return null;
  return (
    <>
      {/* "Dense by design" / "Open airflow" photo pair removed (client, 24 Nov 2026). */}
      <Banner src="/pages/foam/furniture/hero/karmo-embossed-charcoal-foam-layers.webp" alt="Charcoal Karmo Foam layers embossed with the Karmo name" label="Features">
        <Copy light eyebrow="No filler" note="Inside the foam" line1="Built to" line2="last" tagline="Why it lasts">
          {catalogue.use ? <Body light>{catalogue.use}</Body> : null}
        </Copy>
        <ol className="mt-8 grid max-w-2xl gap-x-10 sm:grid-cols-2">
          {features.map((f, i) => (
            <li key={f} className="flex items-baseline gap-4 border-b border-white/20 py-3">
              <span className="text-[12px] font-bold tabular-nums text-white/70">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-[15px] font-semibold text-white">{f}</span>
            </li>
          ))}
        </ol>
      </Banner>
    </>
  );
}

export default function FoamDetailSections({ product }) {
  return (
    <>
      <KnowYourFoam product={product} />
      <FoamFeatureTriplet product={product} />
      <MadeToFit product={product} />
      {/* The "Built to last" banner was taken off the foam pages (client, 28 Nov 2026): <BuiltToLast catalogue={c} /> */}
      {/* In its place, the mattress page's "Inside every Karmo" band in foam: heading + five test clips (client, 28 Nov 2026). */}
      <FoamTestingBand product={product} />
    </>
  );
}
