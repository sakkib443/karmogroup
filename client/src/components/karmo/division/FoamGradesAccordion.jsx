"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";

/**
 * Foam page — the seven Karmo set-foam grades as an expanding row, built after the
 * client's "Spider-Verse PowerPoint" reel (first five seconds):
 *   • all seven colour columns equal at rest;
 *   • the one under the pointer swells to about half the row, the rest narrow;
 *   • each column carries a big white condensed name, a small letter-spaced word under
 *     it, and the product standing at the bottom — the name grows with its column and sits
 *     BEHIND the product, so the product overlaps the letters;
 *   • columns are painted in a vertical gradient (deeper at the top, lighter at the bottom).
 * Each column is the grade's own foam colour (Karmo Foam Catalogue, pages 6–12).
 * On touch screens the first tap opens a column, the next follows its link. Stacks on phones.
 */

const condensed = localFont({
  src: [
    { path: "../../../fonts/barlow-condensed-400.woff2", weight: "400", style: "normal" },
    { path: "../../../fonts/barlow-condensed-600.woff2", weight: "600", style: "normal" },
    { path: "../../../fonts/barlow-condensed-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: "Arial",
});
/* The outline word "KARMO" is set in Poppins — round and solid, not tall and narrow. */
const poppins = localFont({
  src: [
    { path: "../../../fonts/poppins-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: "Arial",
});

/* The site's global type rules win over a plain class, so the condensed face is forced here
   (same trick as the homepage divisions row). */
const TYPE_CSS = `.foam-grade-type,.foam-grade-type *{font-family:${condensed.style.fontFamily} !important}.foam-grade-type .foam-grade-outline{font-family:${poppins.style.fontFamily} !important}.foam-grade-type .foam-grade-site{font-family:var(--font-heading) !important}@keyframes foam-grade-rise{0%{transform:translateY(110%);opacity:0}100%{transform:translateY(0);opacity:1}}.foam-grade-rise{animation:foam-grade-rise 700ms cubic-bezier(0.22,1,0.36,1) 350ms both}@keyframes foam-grade-fade{0%{opacity:0}100%{opacity:1}}.foam-grade-fade{animation:foam-grade-fade 450ms ease-out both}@media (prefers-reduced-motion:reduce){.foam-grade-rise,.foam-grade-fade{animation:none}}`;

const IMG = "/pages/foam/furniture/grades";

/* Catalogue order: Poly, 280, 2001, HD, 4G, 1965, Signature (480 taken off, blue Signature added — client, 24 Nov 2026; Signature moved to the very end, after 1965 — client, 7 Dec 2026). top / bottom = the column's gradient —
   a colour OPPOSITE to the foam (client, 23 Nov 2026), so the foam stands out: grey on red,
   coral on teal, brown on sky blue, purple on yellow, green on magenta, sage on orange,
   yellow on navy. Since 2 Dec 2026 each pair is a PURE colour (client): pure red, teal, yellow, pink,
   orange, brown, blue, a little lighter at the foot. */
/* Since 9 Dec 2026 (client) the column no longer fights the foam: each grade stands on a deep
   gradient of its OWN colour family (grad), the darkest at the top so the white name reads, with a
   soft glow behind the stack. Poly charcoal-graphite, 280 coral-red, 2001 royal purple, HD sage
   green, 4G earth olive, 1965 golden amber, Signature ocean blue. The client's opposite-colour
   gradient pictures (bg, 7 Dec 2026) stay in the folder, unused; grad wins over bg. top / bottom remain the plain fallback. */
const GRADES = [
  { id: "poly", lift: 3.5, name: "Poly", sub: "Karmo", colour: "Ash", grad: "radial-gradient(88% 52% at 50% 70%, rgba(150,158,168,0.45) 0%, rgba(150,158,168,0) 72%), linear-gradient(180deg, #0b0d0f 0%, #23282d 70%, #15181b 100%)", grade: "Standard Grade", density: "25", top: "#e10600", bottom: "#ff3b30", href: "/foam/poly", src: `${IMG}/foam-poly-orig.webp`, w: 800, h: 605 },
  { id: "280", name: "280", sub: "Karmo", colour: "Pink", grad: "radial-gradient(88% 52% at 50% 70%, rgba(255,92,78,0.40) 0%, rgba(255,92,78,0) 72%), linear-gradient(180deg, #2a0306 0%, #94131d 70%, #5c0710 100%)", grade: "Semi Rubber Grade", density: "30", top: "#24033d", bottom: "#6a1b9a", href: "/foam/combo-280", src: `${IMG}/foam-280-orig.webp`, w: 800, h: 608 },
  { id: "2001", lift: 4.5, name: "2001", sub: "Karmo", colour: "Purple", grad: "radial-gradient(88% 52% at 50% 70%, rgba(176,106,255,0.40) 0%, rgba(176,106,255,0) 72%), linear-gradient(180deg, #19052f 0%, #561a95 70%, #2e0a57 100%)", grade: "Full Rubber Grade", density: "37", top: "#c98f05", bottom: "#ffd83a", href: "/foam/combo-2001", src: `${IMG}/foam-2001-orig.webp`, w: 800, h: 599 },
  { id: "hd", lift: 1.8, name: "HD", sub: "Karmo", colour: "Lime Green", grad: "radial-gradient(88% 52% at 50% 70%, rgba(86,214,126,0.34) 0%, rgba(86,214,126,0) 72%), linear-gradient(180deg, #03140a 0%, #10682f 70%, #07351a 100%)", grade: "Full Rubber Grade", density: "40", top: "#010d05", bottom: "#0f7a2e", href: "/foam/hd", src: `${IMG}/foam-hd-orig.webp`, w: 800, h: 616 },
  { id: "4g", lift: 3.8, name: "4G", sub: "Karmo", colour: "Olive", grad: "radial-gradient(88% 52% at 50% 70%, rgba(198,206,104,0.32) 0%, rgba(198,206,104,0) 72%), linear-gradient(180deg, #11150a 0%, #46551b 70%, #262e0f 100%)", grade: "Pure Rubber Grade", density: "45", top: "#a51d01", bottom: "#ff9a1f", href: "/foam/combo-4g", src: `${IMG}/foam-4g-orig.webp`, w: 800, h: 600 },
  { id: "1965", name: "1965", sub: "Karmo", colour: "Bright Yellow", grad: "radial-gradient(88% 52% at 50% 70%, rgba(255,198,66,0.40) 0%, rgba(255,198,66,0) 72%), linear-gradient(180deg, #241500 0%, #9a6505 70%, #533500 100%)", grade: "Full Rubber Grade", density: "50", top: "#010119", bottom: "#2f74ff", href: "/foam/combo-1965", src: `${IMG}/foam-1965-orig.webp`, w: 800, h: 607 },
  { id: "signature", name: "Signature", nameScale: 0.48, sub: "Karmo", colour: "Blue", grad: "radial-gradient(88% 52% at 50% 70%, rgba(96,178,255,0.42) 0%, rgba(96,178,255,0) 72%), linear-gradient(180deg, #021128 0%, #0a5ea8 70%, #03305c 100%)", grade: "Premium Grade", density: "55", top: "#08090b", bottom: "#0f6b74", href: "/foam/combo-signature", src: `${IMG}/foam-signature-orig.webp`, w: 800, h: 637 },
];

/* Bed & Automotive: the five contour designs of the menu, in the menu's order and colours, each on the
   ground of its own foam colour. `whole`: the seat always shows complete, never cut by the
   column. `floor`: its own reflection and shadow, which follow the slanted base of the seat. */
const CIMG = "/pages/foam/bed-automotive/contour";
/* Shapes and colours follow the client's own contour sheet (14 Dec 2026): Dhaka in purple, Karmo with
   its straight back (it had the Catalogue design's slanted one), Catalogue in olive. `file`: the floor
   picture, when it is not named after the design. `mates`: the design's other foams, as listed in
   data/divisions/foamContour.js. When the column opens they slide in from the right one after another, the
   way the foams do in the page's contour film (client, 18 Dec 2026). Order = order of arrival: the first
   stands in front, the others behind it. Pictures: [grade, colour, height, floor height], all 640 wide. */
const mates = (id, list) =>
  list.map(([grade, colour, h, floorH]) => {
    const src = `${CIMG}/range/karmo-contour-foam-${id}-${grade}`;
    return { id: grade, colour, src: `${src}.webp`, w: 640, h, floor: { src: `${src}-floor.webp`, h: floorH } };
  });
/* The same foams in full size, for a design whose foams take turns as the big one (wheel). `mirror`: that
   photo was taken facing the other way. [grade, colour, height, floor height, mirror], all 1100 wide. */
const bigMates = (id, list) =>
  list.map(([grade, colour, h, floorH, mirror]) => {
    const src = `/products/foam/contour/${id}-${grade}`;
    return { id: grade, colour, src: `${src}.webp`, w: 1100, h, mirror, floor: { src: `${src}-floor.webp`, h: floorH } };
  });
const contour = (id, name, colour, nameScale, h, floorH, { file = id, alt, ...bg }) => ({
  id, name, colour, nameScale, whole: true, kicker: "Contour", grade: "Design Foam",
  label: `Contour Design Foam, ${name} Design`, alt: alt || `Karmo contour sofa seat and back foam ${name} design`,
  href: `#contour-${id}`, src: `${CIMG}/karmo-contour-sofa-foam-${id}.webp`, w: 1100, h, floor: { src: `${CIMG}/${file}-floor.webp`, h: floorH }, ...bg,
});
/* Each design stands on the Furniture background of its own foam colour, as the grades do there (client,
   18 Dec 2026): red on 280, purple on 2001, yellow on 1965, olive on 4G; Sylhet, purple too, on Poly. From GRADES, so the two
   pages always match. */
const gradeGround = (id) => GRADES.find((g) => g.id === id).grad;
const CONTOUR_DESIGNS = [
  contour("chattogram", "Chattogram", "Red", 0.4, 1066, 1386, { wheel: true, mates: bigMates("chattogram", [["2001", "Purple", 1068, 1388], ["ash", "Ash", 1066, 1386, true], ["4g", "Olive", 1034, 1344]]), grad: gradeGround("280") }),
  contour("sylhet", "Sylhet", "Purple", 0.7, 968, 1258, { mates: mates("sylhet", [["280", "Pink", 592, 770], ["ash", "Ash", 589, 766]]), grad: gradeGround("poly") }),
  contour("dhaka", "Dhaka", "Purple", 0.7, 955, 1242, { file: "dhaka-purple", mates: mates("dhaka", [["280", "Pink", 645, 838], ["ash", "Ash", 588, 764]]), grad: gradeGround("2001") }),
  contour("karmo", "Karmo", "Yellow", 0.7, 1022, 1329, { file: "karmo-straight", alt: "Karmo exclusive contoured sofa foam set", mates: mates("karmo", [["2001", "Purple", 610, 794], ["4g", "Olive", 595, 773]]), grad: gradeGround("1965") }),
  contour("catalogue", "Catalogue", "Olive", 0.44, 1022, 1329, { file: "catalogue-olive", alt: "Karmo custom contour sofa foam designs catalogue", mates: mates("catalogue", [["1965", "Bright Yellow", 596, 776], ["2001", "Purple", 598, 777]]), grad: gradeGround("4g") }),
];
const SETS = {
  grades: { items: GRADES, label: "Karmo set foam grades" },
  contour: { items: CONTOUR_DESIGNS, label: "Karmo contour design foam" },
};

/* A calm, even swell (about 1.1 s, soft at both ends). */
const EASE = "cubic-bezier(0.45,0,0.2,1)";
const MS = 1000;
/* The open column against a closed one: about half the row for the open one. */
const OPEN_GROW = 4;

/* Sizes the sideways grade line so its length is exactly the height of the heading block
   beside it, and keeps it so while the column (and so the heading) grows. */
function useFitToHeight(active) {
  const textRef = useRef(null);
  const blockRef = useRef(null);
  useLayoutEffect(() => {
    if (!active) return undefined;
    const text = textRef.current;
    const block = blockRef.current;
    if (!text || !block) return undefined;
    /* Measure the line's length once at 10px; after that each frame is one read + one write. */
    text.style.fontSize = "10px";
    const len10 = text.getBoundingClientRect().height;
    const fit = () => {
      const h = block.getBoundingClientRect().height;
      if (len10 > 0 && h > 0) text.style.fontSize = `${(10 * h) / len10}px`;
    };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(block);
    return () => ro?.disconnect();
  }, [active]);
  return { textRef, blockRef };
}

/* Where the foam ends up for a given column width, worked out from the same rules the CSS
   uses for the title, so the foam can travel straight to that spot in ONE transition that runs
   alongside the column's own (same duration, same easing) — it never zooms first and slides
   after. pw / H: the column's width and height in px; vw: 1% of the viewport width. */
function foamTarget(item, pw, H, vw, open) {
  if (open && item.mates) {
    /* A little smaller and left of the middle; its mates stand at the top right. */
    const nameFs = Math.min(144, 0.154 * pw) * item.nameScale;
    const room = H * 0.89 - (0.09 * H + Math.min(27.2, 0.075 * pw) * 1.2 + nameFs + 40);
    const width = Math.max(60, Math.min(0.47 * pw, 0.92 * ((room * item.w) / item.h)));
    return { width, right: pw * 0.62 - width / 2 };
  }
  if (item.whole) {
    /* The whole seat, centred in its column; open, as big as the height under the name allows. */
    const nameFs = Math.min(144, 0.26 * pw) * item.nameScale;
    const room = H * 0.89 - (0.09 * H + Math.min(27.2, 0.075 * pw) * 1.2 + nameFs + 40);
    const width = Math.max(60, Math.min(0.86 * pw, (room * item.w) / item.h));
    return { width, right: (pw - width) / 2 };
  }
  const fit = item.fit || 1;
  let width = 20.5 * vw + 0.258 * pw; /* the design's size: grows a little with the column */
  /* Keep a hair of a gap under the outline name's letters. */
  const karmo = Math.min(27.2, 0.075 * pw);
  const nameFs = Math.min(144, 0.26 * pw);
  const lettersBottom = 0.09 * H + karmo + nameFs * (1 + 0.04 - 0.16);
  const room = H * 0.95 - lettersBottom - 6;
  width = Math.max(60, Math.min(width, (room * item.w) / item.h / fit));
  /* Pinned by the right edge: at rest past the column's edge (cut on the right, a little room
     on the left); open, just inside it (whole, right-aligned). */
  const right = 0.53 * pw - 19.1 * vw;
  return { width, right };
}

/* Where the mates stand in the OPEN column: top right, beside the name (client, 18 Dec 2026). Shares of
   the group's scale: x from the group's left, t from its top. First the front one, then those behind it. */
const MATE_SPOTS = {
  2: { width: 0.355, spots: [{ x: 0, w: 0.205, t: 0.075, z: 3 }, { x: 0.175, w: 0.18, t: 0, z: 1 }] },
  3: { width: 0.365, spots: [{ x: 0.08, w: 0.2, t: 0.09, z: 3 }, { x: 0, w: 0.17, t: 0, z: 1 }, { x: 0.195, w: 0.17, t: 0, z: 1 }] },
};
/* On a phone the name takes the whole width, so the group stands just under it, a little bigger. */
function matesBox(item, pw, H, phone) {
  const { width, spots } = MATE_SPOTS[item.mates.length];
  const scale = phone ? pw * 1.25 : Math.min(pw, H * 1.35);
  const left = pw * 0.98 - width * scale;
  const top = H * (phone ? (item.nameScale > 0.5 ? 0.31 : 0.26) : 0.045);
  return { left, top, width: width * scale, spots: spots.map((s) => ({ left: left + s.x * scale, width: s.w * scale, top: top + s.t * scale, z: s.z })) };
}
/* The film's own move, in from the right edge one after another, but long and soft (client, 18 Dec 2026).
   Only transform and opacity move, so it stays smooth on a weak computer. */
const MATE_IN = "cubic-bezier(0.22,1,0.36,1)";
const MATE_DELAY = 180;
const MATE_STEP = 160;

/* wheel: while the column is open its four foams go round like a clock hand (client, 20 Dec 2026). The big
   one at the bottom left rises to the top and gets small, that one moves on to the top right, the next one
   down to the second big place, and from there to the big place itself. One round only: it ends when the
   first foam is back in its own place, and plays again at the next hover. Places in that order, 0 = the big
   one: left edge and foot in px, width in px. */
const WHEEL_FIRST = 1500; /* the foams have come in by then */
const WHEEL_EVERY = 2600;
const WHEEL_MOVE = 1500;
function wheelSpots(item, pw, H, vw, phone) {
  if (phone) {
    return [
      { x: 0.04 * pw, foot: 0.89 * H, w: 0.58 * pw },
      { x: 0.5 * pw, foot: 0.43 * H, w: 0.21 * pw },
      { x: 0.755 * pw, foot: 0.43 * H, w: 0.21 * pw },
      { x: 0.67 * pw, foot: 0.75 * H, w: 0.295 * pw },
    ];
  }
  const big = foamTarget(item, pw, H, vw, true);
  const u = Math.min(pw, H * 1.35);
  const topFoot = 0.045 * H + 0.165 * u;
  return [
    /* In line with the name's left edge (client, 20 Dec 2026). */
    { x: 0.07 * pw, foot: 0.89 * H, w: big.width },
    { x: 0.98 * pw - 0.365 * u, foot: topFoot, w: 0.17 * u },
    { x: 0.98 * pw - 0.17 * u, foot: topFoot, w: 0.17 * u },
    /* Raised off the big one's floor line, and a little smaller (client, 20 Dec 2026). */
    { x: 0.948 * pw - 0.28 * u, foot: 0.89 * H - Math.min(0.2 * H, 0.35 * big.width), w: 0.28 * u },
  ];
}
/* Sideways and up/down run on slightly different curves, so the foams travel in an arc, not in a straight
   line: LEAD gets going first, LATE follows. Per place reached: [sideways, up/down and size]. */
const LEAD = "cubic-bezier(0.4,0,0.2,1)";
const LATE = "cubic-bezier(0.65,0,0.3,1)";
const WHEEL_EASE = [[LEAD, LATE], [LEAD, LEAD], [LEAD, LATE], [LATE, LEAD]];
const WHEEL_Z = [3, 1, 1, 2];

function Panel({ item, count, active, mode, geo, near, wide, onOpen, onClose }) {
  const { textRef, blockRef } = useFitToHeight(active);

  /* wheel: how many places the foams have moved on since the column opened. */
  const [turn, setTurn] = useState(0);
  const turns = item.wheel && active ? item.mates.length + 1 : 0;
  useEffect(() => {
    if (!turns || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let done = 0;
    let timer = window.setTimeout(function next() {
      done += 1;
      setTurn(done);
      if (done < turns) timer = window.setTimeout(next, WHEEL_EVERY);
    }, WHEEL_FIRST);
    return () => {
      window.clearTimeout(timer);
      setTurn(0);
    };
  }, [turns]);

  /* Target column width for this state (the flex-grow shares). */
  let foamStyle;
  if (geo && geo.W >= 768) {
    const n = count;
    const pw =
      mode === "rest" ? geo.W / n : active ? (geo.W * OPEN_GROW) / (OPEN_GROW + n - 1) : geo.W / (OPEN_GROW + n - 1);
    const t = foamTarget(item, pw, geo.H, geo.vw, active);
    foamStyle = {
      left: "auto",
      width: `${t.width}px`,
      right: `${t.right}px`,
      transition: `width ${MS}ms ${EASE}, right ${MS}ms ${EASE}`,
    };
  }
  const openW = !geo ? 0 : geo.W >= 768 ? (geo.W * OPEN_GROW) / (OPEN_GROW + count - 1) : geo.W;
  /* Phone: an open card is 4 : 5, whatever the height of the whole grid. */
  const mateBox = item.mates && !item.wheel && geo ? matesBox(item, openW, geo.W >= 768 ? geo.H : openW * 1.25, geo.W < 768) : null;
  const fitT = item.fit ? `translateY(${item.drop || 0}%) scale(${item.fit})` : "";
  if (!foamStyle) {
    /* Phone: a card in a two-column grid. The foam stands centred at the bottom and swells a
       little when the card is tapped open. */
    foamStyle = {
      /* A whole seat is taller than a stack: a little smaller, so it stays clear of the words. */
      left: wide && !active ? "48%" : item.whole ? "15%" : "6%",
      width: wide && !active ? "48%" : item.whole ? "70%" : "88%",
      transform: `${fitT} scale(${active ? 1.08 : 1})`.trim(),
      transformOrigin: "50% 100%",
      transition: `transform 600ms ${EASE}`,
    };
    if (active && mateBox) {
      foamStyle = { ...foamStyle, left: "4%", width: "58%", transform: "none" };
    }
  } else if (item.fit) {
    foamStyle = { ...foamStyle, transform: fitT, transformOrigin: "100% 100%" };
  }

  /* wheel: every foam is laid out at the big size and only moved and scaled (no width changes), so it stays
     sharp and runs on the graphics card. k: 0 = the foam shown at rest, then the mates. */
  const phone = Boolean(geo) && geo.W < 768;
  const spots = item.wheel && geo ? wheelSpots(item, openW, phone ? openW * 1.25 : geo.H, geo.vw, phone) : null;
  const wheelStyle = (k) => {
    const H = phone ? openW * 1.25 : geo.H;
    const base = spots[0].w;
    const start = k === 0 ? 0 : spots.length - k;
    const at = active ? (start + turn) % spots.length : start;
    const spot = spots[at];
    let { x, w } = spot;
    let up = spot.foot - 0.89 * H;
    let transition;
    if (active && turn > 0) {
      const [side, rest] = WHEEL_EASE[at];
      transition = `translate ${WHEEL_MOVE}ms ${side}, transform ${WHEEL_MOVE}ms ${rest}`;
    } else if (k === 0) {
      if (!active) {
        /* Closed: the foam alone, in the middle of its column, as in the other columns. */
        const pw = phone ? (geo.W - 6) / 2 : mode === "rest" ? geo.W / count : geo.W / (OPEN_GROW + count - 1);
        const t = phone ? { width: 0.7 * pw, right: 0.15 * pw } : foamTarget(item, pw, geo.H, geo.vw, false);
        w = t.width;
        x = pw - t.right - t.width;
        up = 0;
      }
      transition = `translate ${phone ? 600 : MS}ms ${EASE}, transform ${phone ? 600 : MS}ms ${EASE}`;
    } else {
      const wait = MATE_DELAY + (k - 1) * MATE_STEP;
      if (!active) x = openW + 40;
      transition = active
        ? `translate 1300ms ${MATE_IN} ${wait}ms, transform 1300ms ${MATE_IN} ${wait}ms, opacity 600ms ease-out ${wait}ms`
        : `translate 700ms ${EASE}, transform 700ms ${EASE}, opacity 350ms ease-out`;
    }
    return {
      left: 0,
      right: "auto",
      width: `${base}px`,
      translate: `${x}px 0`,
      transform: `translateY(${up}px) scale(${w / base})`,
      transformOrigin: "0 100%",
      zIndex: active ? WHEEL_Z[at] : k === 0 ? 2 : 1,
      opacity: k === 0 || active ? 1 : 0,
      willChange: "translate, transform",
      transition,
    };
  };
  if (spots) foamStyle = wheelStyle(0);

  /* Touch screens have no hover: the first tap opens the column, the next one follows the link. */
  /* Phones / touch: a tap never leaves the page — it opens the card big (full row, taller)
     and a second tap closes it again (client, 23 Nov 2026). */
  /* A tap also sends mouse-enter and focus just before its click; they must not open the card, or the
     click that follows would find it open and close it at once. */
  const openOnHover = () => {
    if (!window.matchMedia("(hover: none)").matches) onOpen();
  };
  const onClick = (e) => {
    if (typeof window !== "undefined" && window.matchMedia("(hover: none)").matches) {
      e.preventDefault();
      if (active) onClose?.();
      else {
        onOpen();
        const el = e.currentTarget;
        window.setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
      }
    }
  };

  /* The title's two arrangements ease into each other (no snap): the sideways grade slides
     open beside the rule while the grade line under the name folds away, and back. */
  const T = `${Math.round(MS * 0.7)}ms ${EASE}`;

  return (
    <Link
      data-tap-opens=""
      href={item.href}
      onMouseEnter={openOnHover}
      onFocus={openOnHover}
      onClick={onClick}
      aria-label={item.aria || item.label || `Karmo ${item.name} foam — ${item.grade}, ${item.colour}, ${item.density} kg/m³`}
      className={`@container relative block min-w-0 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white md:col-span-1 md:aspect-auto md:h-auto md:min-h-0 md:[flex-basis:0%] md:[flex-grow:var(--fg)] ${active ? "col-span-2 aspect-[4/5]" : wide ? "col-span-2 aspect-[16/10]" : "aspect-[3/4]"}`}
      style={{
        /* Full colour top to bottom: deep at the top, a little lighter at the foot, never white (client, 24 Nov 2026). */
        /* Stronger fall (client, 24 Nov 2026): a deeper top, a clearly lighter — still coloured — foot. */
        /* Pure colours, darker (client, 2 Dec 2026): the hue's 900 shade at the top fading to its 400 shade at the foot (was 600). */
        /* One shade deeper at the top and one shade lighter at the foot (client, 2 Dec 2026). */
        /* A grade with its own picture (bg) shows the whole of it, edge to edge, at every column width;
           bgFit, when set, places it instead, so a narrow column never squeezes the picture into streaks
           (the glow of each picture is kept in view: 280 left of middle, HD to the right, Signature to the left). */
        /* grad: a plain gradient of its own (comforter rolls). shade: a deeper top over a bright
           picture, so the white name reads. */
        background: item.grad ? item.grad : item.bg ? `${item.shade ? `${item.shade}, ` : ""}url(${item.bg}) ${item.bgFit || "center / 100% 100%"} no-repeat ${item.top}` : `linear-gradient(180deg, color-mix(in srgb, ${item.top} 84%, #000000) 0%, color-mix(in srgb, ${item.bottom} 80%, #ffffff) 100%)`,
        /* Desktop only (md:): the open column swells, the rest narrow. */
        ["--fg"]: active ? OPEN_GROW : 1,
        transition: `flex-grow ${MS}ms ${EASE}`,
      }}
    >
      {/* On a phone the last (wide) card keeps its title to the left half, sized to that half,
          so the foam can stand on the right. */}
      <span className={wide && !active ? "pointer-events-none absolute inset-y-0 left-0 z-[1] block w-1/2 @container md:w-full" : "contents"}>
      {/* Title, top-left, behind the foam. Sizes are shares of the column width (cqw), so they
          grow and shrink in step with it. */}
      <span
        className={`${condensed.className} foam-grade-type pointer-events-none absolute left-[1.6vw] top-[9%] z-[1] flex w-max items-start text-left uppercase text-white`}
        style={{ textShadow: "0 2px 14px rgba(0,0,0,0.18)" }}
      >
        {/* Open: the grade on its side, read bottom-up, as long as the heading is tall. */}
        <span
          className="block self-stretch overflow-hidden"
          style={{ maxWidth: active ? "3em" : "0px", opacity: active ? 1 : 0, transition: `max-width ${T}, opacity ${T}` }}
        >
          <span
            ref={textRef}
            className="block whitespace-nowrap font-semibold text-white/90"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", lineHeight: 1, letterSpacing: "0.2em", fontSize: "min(1.05rem, 4.4cqw)" }}
          >
            {item.grade}
          </span>
        </span>
        <span
          ref={blockRef}
          className="flex flex-col items-start border-l"
          style={{
            fontSize: "min(1.05rem, 4.4cqw)",
            marginLeft: active ? "0.55em" : "0em",
            paddingLeft: active ? "0.6em" : "0em",
            borderLeftColor: active ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0)",
            transition: `margin-left ${T}, padding-left ${T}, border-color ${T}`,
          }}
        >
          <span className="foam-grade-site block whitespace-nowrap" style={{ fontWeight: 700, lineHeight: 1, letterSpacing: "0.14em", fontSize: "min(1.7rem, 7.5cqw)" }}>
            {item.kicker || "Karmo"}
          </span>
          <span
            className="foam-grade-outline block whitespace-nowrap"
            style={{
              fontWeight: 700,
              lineHeight: 1,
              letterSpacing: "0.01em",
              marginTop: "0.04em",
              /* nameScale: a long name (Signature) is set smaller so it stays inside its column. */
              /* With mates beside it, the name keeps to the left 60% of an open column on every desktop width. */
              fontSize: `min(${9 * (item.nameScale || 1)}rem, ${26 * (item.nameScale || 1)}cqw${item.mates && geo?.W >= 768 ? `, ${3.4 * item.nameScale}vw + ${8.6 * item.nameScale}cqw` : ""})`,
              color: "transparent",
              WebkitTextStroke: "0.9px rgba(255,255,255,0.95)",
              /* No soft shadow inside the hollow letters — at most a hair of one. */
              textShadow: "0 1px 2px rgba(0,0,0,0.06)",
            }}
          >
            {item.name}
          </span>
          {/* At rest: the grade on a line under the name; folds away when open. */}
          <span
            className="block overflow-hidden"
            style={{ maxHeight: active ? "0em" : "2.4em", opacity: active ? 0 : 1, transition: `max-height ${T}, opacity ${T}` }}
          >
            <span className="mt-[0.9em] block whitespace-nowrap font-semibold text-white/90" style={{ lineHeight: 1, letterSpacing: "0.22em", fontSize: "min(1.35rem, 5.6cqw)" }}>
              {item.grade}
            </span>
          </span>
        </span>
      </span>
      </span>

      {mateBox && (near || active) && (
        <>
          {item.mates.map((m, i) => {
            const s = mateBox.spots[i];
            const wait = MATE_DELAY + i * MATE_STEP;
            return (
              <span
                key={m.id}
                className="pointer-events-none absolute block motion-reduce:transition-none!"
                style={{
                  left: `${s.left}px`,
                  width: `${s.width}px`,
                  top: `${s.top}px`,
                  zIndex: s.z,
                  transform: active ? "translateX(0)" : `translateX(${openW - s.left + 40}px)`,
                  opacity: active ? 1 : 0,
                  willChange: "transform, opacity",
                  transition: active
                    ? `transform 1300ms ${MATE_IN} ${wait}ms, opacity 600ms ease-out ${wait}ms`
                    : `transform 700ms ${EASE}, opacity 450ms ease-out`,
                }}
              >
                <Image src={m.floor.src} alt="" aria-hidden width={m.w} height={m.floor.h} loading="eager" className="absolute left-0 top-0 block h-auto w-full max-w-none" />
                <Image src={m.src} alt={`${m.colour} Karmo contour foam seat, ${item.name} design`} width={m.w} height={m.h} loading="eager" className="relative block h-auto w-full" />
              </span>
            );
          })}
        </>
      )}

      {spots && (near || active) && item.mates.map((m, i) => (
        <span key={m.id} className="pointer-events-none absolute bottom-[11%] block motion-reduce:transition-none!" style={wheelStyle(i + 1)}>
          <span className="relative block" style={m.mirror ? { transform: "scaleX(-1)" } : undefined}>
            <Image src={m.floor.src} alt="" aria-hidden width={m.w} height={m.floor.h} loading="eager" className="absolute left-0 top-0 block h-auto w-full max-w-none" />
            <Image src={m.src} alt={`${m.colour} Karmo contour foam seat, ${item.name} design`} width={m.w} height={m.h} loading="eager" className="relative block h-auto w-full" />
          </span>
        </span>
      ))}

      {/* The foam, pinned by its right edge, bottom 5%. On desktop its width and right offset are
          set to the end state (see foamTarget) and eased there in one go with the column. */}
      <span
        className={`pointer-events-none absolute left-[1.6vw] z-[2] block w-[84%] ${item.whole ? "bottom-[11%]" : "bottom-[5%]"}`}
        style={foamStyle}
      >
        {item.floor && (
          <Image src={item.floor.src} alt="" aria-hidden width={item.w} height={item.floor.h} sizes="(min-width: 768px) 40vw, 100vw" className="absolute left-0 top-0 block h-auto w-full max-w-none" />
        )}
        <Image
          src={item.src}
          alt={item.alt || `Karmo ${item.name} foam blocks in ${item.colour.toLowerCase()}, stacked and embossed with the Karmo name`}
          width={item.w}
          height={item.h}
          sizes="(min-width: 768px) 40vw, 100vw"
          className="relative z-[1] block h-auto w-full"
          style={item.floor ? undefined : { filter: "drop-shadow(0 6px 6px rgba(0,0,0,0.28))" }}
        />
        {/* Glossy floor: a tight contact shadow right under the stack, and the stack mirrored
            below it, faint, as on a polished surface. */}
        {!item.floor && (<>
        <span
          aria-hidden
          className="absolute inset-x-[2%] h-[9%]"
          style={{
            bottom: `${-3 + (item.lift || 0) / 2}%`,
            background: "radial-gradient(50% 50% at 50% 50%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.12) 55%, rgba(0,0,0,0) 100%)",
          }}
        />
        <Image
          src={item.src}
          alt=""
          aria-hidden
          width={item.w}
          height={item.h}
          sizes="(min-width: 768px) 40vw, 100vw"
          className="absolute left-0 top-full block h-auto w-full"
          style={{
            /* `lift`: % of the picture's height to raise the mirror by, for photos whose stack
               stops short of the picture's bottom edge — no gap between foam and reflection (client, 2 Dec 2026). */
            transform: `translateY(-${item.lift || 0}%) scaleY(-1)`,
            opacity: 0.42,
            WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,0.95) 0%, transparent 38%)",
            maskImage: "linear-gradient(to top, rgba(0,0,0,0.95) 0%, transparent 38%)",
          }}
        />
        </>)}
      </span>
    </Link>
  );
}

/* Wheel lock for this full-height band (client, 23 Nov 2026). Scrolling down onto it, or up
   back into it, a single wheel notch carries the page so the band sits exactly from the
   header (112px) to the bottom of the screen — no sliver above or below. Once it is flush,
   the next notch leaves it as normal. Runs before the site's SmoothScroll (capture phase)
   and swallows the wheel while the glide is under way. Desktop / fine pointer only. */
const HEADER_H = 112;
function useSnapBand() {
  const sectionRef = useRef(null);
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!fine.matches) return undefined;
    let lockUntil = 0;
    let raf = 0;
    let done = 0;

    const glide = (to) => {
      cancelAnimationFrame(raf);
      const from = window.scrollY;
      const dist = to - from;
      const dur = 650;
      const t0 = performance.now();
      lockUntil = t0 + dur + 120;
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - t, 3);
        window.scrollTo(0, from + dist * e);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      /* Land exactly on the spot even if frames were dropped. */
      window.clearTimeout(done);
      done = window.setTimeout(() => window.scrollTo(0, to), dur + 40);
    };

    const onWheel = (ev) => {
      const el = sectionRef.current;
      if (!el || ev.ctrlKey) return;
      if (performance.now() < lockUntil) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      const rect = el.getBoundingClientRect();
      const y = window.scrollY;
      const snapY = Math.round(rect.top + y - HEADER_H);
      const off = y - snapY; /* < 0: band still below its spot; > 0: band pushed up */
      if (Math.abs(off) < 3) return; /* already flush: let this notch leave the band */
      const vh = window.innerHeight;
      const comingDown = ev.deltaY > 0 && off < 0 && -off < vh - HEADER_H;
      const comingUp = ev.deltaY < 0 && off > 0 && off < rect.height;
      if (!comingDown && !comingUp) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      glide(snapY);
    };

    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(done);
      window.removeEventListener("wheel", onWheel, { capture: true });
    };
  }, []);
  return sectionRef;
}

/* The music bed that played while this band was on screen, and its speaker button, were removed
   at the client's ask (5 Dec 2026). The tracks are kept in karmo-library. */

/* set: "grades" (the seven set-foam grades) or "contour" (the five Bed & Automotive designs).
   items / id / label: another product line can hand the band its own row instead (HomeTex
   comforter rolls, 9 Dec 2026). */
export default function FoamGradesAccordion({ set, items: itemsProp, id = "foam-grades", label: labelProp } = {}) {
  const preset = SETS[set] || SETS.grades;
  const items = itemsProp || preset.items;
  const label = labelProp || preset.label;
  /* None open at rest: all equal until one is hovered. */
  const [active, setActive] = useState(null);
  const sectionRef = useSnapBand();
  /* The band's size, so each column can work out where its foam ends up. */
  const [geo, setGeo] = useState(null);
  useLayoutEffect(() => {
    const el = sectionRef.current;
    if (!el) return undefined;
    const read = () => {
      const r = el.getBoundingClientRect();
      setGeo((g) => (g && Math.abs(g.W - r.width) < 1 && Math.abs(g.H - r.height) < 1 ? g : { W: r.width, H: r.height, vw: window.innerWidth / 100 }));
    };
    read();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(read) : null;
    ro?.observe(el);
    window.addEventListener("resize", read);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", read);
    };
  }, [sectionRef]);
  /* The mates' pictures load shortly before the band comes into view, so they are ready at the first hover. */
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setNear(true);
      io.disconnect();
    }, { rootMargin: "900px" });
    io.observe(el);
    return () => io.disconnect();
  }, [sectionRef]);
  const mode = active == null ? "rest" : "open";

  return (
    <>
    <style>{TYPE_CSS}</style>
    <section
      id={id}
      ref={sectionRef}
      aria-label={label}
      onMouseLeave={() => setActive(null)}
      className="relative mb-1.5 grid w-full grid-cols-2 gap-1.5 overflow-hidden bg-white md:flex md:h-[calc(100svh-112px)] md:min-h-[480px] md:flex-row md:gap-0"
    >
      {items.map((item, i) => (
        <Panel key={item.id} item={item} count={items.length} active={i === active} mode={mode} geo={geo} near={near} wide={i === items.length - 1 && items.length % 2 === 1} onOpen={() => setActive(i)} onClose={() => setActive(null)} />
      ))}
    </section>
    </>
  );
}
