"use client";

/**
 * Karmo Foam — product hero. Built on the Matrexx buy box's frame and measures
 * (same 1760px stage, square gallery, sticky left column, bordered calculator box,
 * square corners, one quiet texture behind every product), with the foam's
 * specs. A combo is bought three ways (client, 13 Dec 2026): the whole set, single sit and
 * back pieces, or the customer's own sizes — those carry no price; the desk calls back with it.
 * The contour foams are bought the same three ways since their prices came (client, 30 Dec 2026).
 *
 * The buy box was re-set the same day: the three ways are one tab strip, the sit and back lines a
 * small table, and a custom size is one short row of three inch boxes per piece.
 */
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiChevronLeft, FiChevronRight, FiMinus, FiPlus, FiShoppingCart } from "react-icons/fi";
import { toast } from "react-hot-toast";

import { useAppDispatch } from "@/redux";
import { addToCart, removeFromCart } from "@/redux/slices/cartSlice";
import { formatTaka } from "@/components/karmo/product/productDetailData";
import { getFoamPricingRule } from "@/components/karmo/product/foamPricing";
import { FOAM_PIECES, FOAM_SET_PARTS, foamPieceLabel, foamPieceName, foamSetDims, foamSetLabel, hasFoamPieces, quoteFoamPiece, quoteFoamUnit } from "@/components/karmo/product/catalogueQuote";
import FoamCustomOrder from "@/components/karmo/product/foam/FoamCustomOrder";
import { useTrackViewItem } from "@/lib/useTrackViewItem";
import TwoTone from "@/components/karmo/TwoTone";

const EASE = [0.22, 1, 0.36, 1];

/* Catalogue colour names → a dot beside the grade. */
export const FOAM_COLOR_HEX = {
  Ash: "#b9b6b0",
  Pink: "#f2a7b8",
  Purple: "#8e6bb8",
  "Lime green": "#a6cf4a",
  Olive: "#8a8d3f",
  "Bright yellow": "#f5d13b",
};

const MAX_QTY = 99;

const BUY_OPTIONS = [
  { id: "set", label: "1 Set Foam" },
  { id: "single", label: "Single Pieces" },
  { id: "custom", label: "Custom Size" },
];

/* A contour foam with no price yet: the set or the customer's own size, both as a request. */
const ASK_OPTIONS = BUY_OPTIONS.filter((o) => o.id !== "single");

const SET_ROWS = [
  { name: "Sit", ...FOAM_SET_PARTS.sit },
  { name: "Back", ...FOAM_SET_PARTS.back },
];
const PIECE_IDS = Object.keys(FOAM_PIECES);
const inches = (p) => `${p.length}″ × ${p.width}″ × ${p.height}″`;

/** − 1 + */
function Stepper({ value, onChange, min = 1, name, small = false }) {
  const btn = `flex ${small ? "h-9 w-9" : "h-11 w-10"} items-center justify-center bg-[#f3f4f6] text-[#555] transition-colors hover:bg-[#e5e7eb] disabled:cursor-not-allowed disabled:opacity-40`;
  return (
    <div className="inline-flex shrink-0 overflow-hidden border border-[#e5e7eb]" role="group" aria-label={name}>
      <button type="button" aria-label={`Decrease ${name}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={btn}>
        <FiMinus size={14} />
      </button>
      <span aria-live="polite" className={`flex ${small ? "h-9 text-[15px]" : "h-11 text-[17px]"} min-w-[2.75rem] items-center justify-center bg-white font-bold tabular-nums text-[#222]`}>{value}</span>
      <button type="button" aria-label={`Increase ${name}`} disabled={value >= MAX_QTY} onClick={() => onChange(Math.min(MAX_QTY, value + 1))} className={btn}>
        <FiPlus size={14} />
      </button>
    </div>
  );
}

/** `alt` names the picture for image search; a screen reader hears the button's own `label`. */
function ThumbButton({ src, active, onClick, label, alt = "", className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`relative block overflow-hidden border transition-colors ${active ? "border-brand" : "border-ink/10 hover:border-ink/30"} ${className}`}
    >
      <Image src={src} alt={alt} fill sizes="120px" className="object-contain bg-[#f3f1ec]" />
    </button>
  );
}

export default function FoamHero({ product }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const reduce = useReducedMotion();

  const rule = getFoamPricingRule(product.slug, product.pricing);
  const fixedPrice = !rule;
  const realGallery = product.realGallery?.length ? product.realGallery : product.gallery || [];
  const cover = product.cover || realGallery[0];
  const title = product.title || product.name;
  const combo = product.offer === "combo";
  /* Cover photo first in the left strip, then K-A-R-M-O, so the cover can always be clicked back (client, 2 Dec 2026). */
  const letterGallery = product.letterGallery?.length ? [cover, ...product.letterGallery].filter(Boolean) : [];
  /* The big picture and every thumbnail are named after what they show. The big picture already
     carries the cover's alt, so the cover's thumbnail stays silent. */
  const altOf = (src) => product.imageAlts?.[src] || product.imageAlt || product.name;
  const thumbAlt = (src) => (src === cover ? "" : altOf(src));
  const catalogue = product.catalogue;
  const textureSrc = product.textureSrc || "/products/foam/foam-pore-texture.webp";
  const buyboxIcons = product.buyboxIcons || [];

  const [mainSrc, setMainSrc] = useState(cover);
  const [qty, setQty] = useState(1);
  const [option, setOption] = useState("set");
  const ask = Boolean(product.askPrice);
  const shaped = Boolean(product.contour);
  const showOptions = ask || hasFoamPieces(product);
  const pieceName = (id) => foamPieceName(id, product);
  const single = showOptions && option === "single";
  const custom = showOptions && option === "custom";
  /* Single pieces: how many of each. */
  const [pieces, setPieces] = useState({ sit_pc: 1, back_pc: 1 });
  /* Custom size starts from the set's own sit and back sizes. */
  const [cuts, setCuts] = useState(() => Object.fromEntries(PIECE_IDS.map((id) => {
    /* A contour piece is a shape with no sizes of its own to start from. */
    const p = product.contour ? { length: "", width: "", height: "" } : FOAM_PIECES[id];
    return [id, { length: String(p.length), width: String(p.width), height: String(p.height), qty: 1 }];
  })));
  const setCut = (id, patch) => setCuts((c) => ({ ...c, [id]: { ...c[id], ...patch } }));
  const [asking, setAsking] = useState(false);

  /* Thumbnail row scrolls with arrows, never a scrollbar. */
  const thumbsRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = thumbsRef.current;
    if (!el) return undefined;
    const read = () => setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    el.addEventListener("scroll", read, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener("scroll", read); };
  }, []);
  const slideThumbs = (dir) => thumbsRef.current?.scrollBy({ left: dir * thumbsRef.current.clientWidth * 0.8, behavior: "smooth" });

  const step = (dir) => {
    const at = Math.max(0, realGallery.indexOf(mainSrc));
    setMainSrc(realGallery[(at + dir + realGallery.length) % realGallery.length]);
  };

  // Cheap to work out on every render. The same quotes the order server checks against.
  const setDims = foamSetDims(product);
  const quote = quoteFoamUnit(product, setDims);
  const pieceQuotes = Object.fromEntries(PIECE_IDS.map((id) => [id, quoteFoamPiece(product, id)]));
  const piecesTotal = PIECE_IDS.reduce((sum, id) => sum + pieceQuotes[id].total * pieces[id], 0);

  const unitPrice = quote.total || 0;
  // ViewContent for Meta, TikTok and GA4, at the price shown when the page opened.
  useTrackViewItem({ id: product.slug, name: product.name, price: unitPrice, category: product.division });
  const mrpUnit = quote.base || unitPrice;
  const lineTotal = single ? piecesTotal : unitPrice * qty;
  const lineMrp = single ? piecesTotal : mrpUnit * qty;
  const savePct = !single && quote.ok && mrpUnit > unitPrice ? Math.round(((mrpUnit - unitPrice) / mrpUnit) * 100) : 0;
  const ready = single ? piecesTotal > 0 : quote.ok;
  /* Single pieces without a price yet are asked for, like a custom size. */
  const piecesAsk = single && !PIECE_IDS.every((id) => pieceQuotes[id].ok);
  const wantedPieces = PIECE_IDS.filter((id) => pieces[id] > 0);

  const cutOk = (c) => ["length", "width", "height"].every((k) => Number(c[k]) > 0 && Number(c[k]) <= 999);
  const cftOfCut = (c) => (cutOk(c) ? ((Number(c.length) * Number(c.width) * Number(c.height) * c.qty) / 1728).toFixed(2) : null);
  const wantedCuts = PIECE_IDS.filter((id) => cuts[id].qty > 0);
  const customReady = wantedCuts.length > 0 && wantedCuts.every((id) => cutOk(cuts[id]));

  /* The cart lines of what is chosen: the set is one line, single pieces are a line each. */
  const cartItems = () => {
    const base = { productId: product.slug, image: cover || mainSrc, category: product.division };
    if (single) {
      return PIECE_IDS.filter((id) => pieces[id] > 0).map((id) => ({
        ...base,
        id: `${product.slug}_${id}`,
        /* A single piece is never part of the combo. */
        name: product.offers?.set.title || product.name,
        image: product.offers?.set.cover || base.image,
        price: pieceQuotes[id].total,
        mrp: pieceQuotes[id].base,
        quantity: pieces[id],
        size: foamPieceLabel(id, product),
        option: id,
      }));
    }
    return [{
      ...base,
      id: `${product.slug}_${showOptions ? (combo ? "combo" : "set") : "std"}`,
      name: title,
      price: unitPrice,
      mrp: mrpUnit || unitPrice,
      quantity: qty,
      size: showOptions ? foamSetLabel(combo, product) : product.pack || "Standard",
      /* The order server re-quotes the price from these (see catalogueQuote). */
      dims: fixedPrice ? undefined : setDims,
    }];
  };

  const onAdd = () => {
    cartItems().forEach((item) => dispatch(addToCart(item)));
    toast.success("Added to cart", { style: { borderRadius: "0", background: "var(--color-brand)", color: "#fff" } });
  };

  /* Order now: straight to checkout with just this product, in exactly this quantity.
     A custom size has no price yet, so it goes to the desk as a request instead. */
  const onOrder = () => {
    if (custom || ask || piecesAsk) { setAsking(true); return; }
    const items = cartItems();
    items.forEach((item) => {
      dispatch(removeFromCart(item.id));
      dispatch(addToCart(item));
    });
    try { localStorage.setItem("karmogroup_selected_cart", JSON.stringify(items.map((i) => i.id))); } catch { /* whole cart then */ }
    router.push("/checkout");
  };

  const fade = reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease: EASE } };
  const fadeIn = reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.5, ease: EASE } };

  /* One line of the small table: name, what it is, and the count or stepper at the right. */
  const rowName = "w-11 shrink-0 text-[12px] font-bold uppercase tracking-[0.1em] text-ink";
  const rowText = "min-w-0 flex-1 text-[14px] tabular-nums leading-snug text-[#444]";
  const shapeText = shaped ? `${product.contour.design} shape` : "";

  return (
    <section className="relative overflow-x-clip border-b border-ink/8 bg-white">
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
        <Image src={textureSrc} alt="" fill sizes="100vw" className="object-cover object-center opacity-[0.2]" priority={false} />
        <span className="absolute inset-0 bg-white/55" />
      </div>

      <div className="relative z-[1] mx-auto w-full max-w-[1760px] px-5 pt-3 pb-8 max-md:pt-9 sm:px-8 md:px-10 lg:px-12 lg:pt-4 lg:pb-12">
        {/* Phone: the header is taller than the page's top gap, so the path starts lower and stays on one line. */}
        <motion.nav {...fade} className="mb-5 text-[11px] max-md:mb-3 max-md:truncate max-md:text-[10px] max-md:tracking-[0.08em] font-semibold uppercase tracking-[0.14em] text-ink/55">
          <Link href="/" className="hover:text-brand">Home</Link>
          <span className="mx-2">/</span>
          <Link href="/foam" className="hover:text-brand">Foam</Link>
          <span className="mx-2">/</span>
          {product.contour
            ? <Link href="/foam/bed-automotive#foam-offers" className="hover:text-brand">Bed &amp; Automotive</Link>
            : <Link href="/foam/furniture" className="hover:text-brand">Furniture</Link>}
          <span className="mx-2">/</span>
          <span className="text-ink/70">{title}</span>
        </motion.nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10 xl:gap-12">
          {/* 1 — Gallery (same frame as the mattress page) */}
          <div className="h-fit lg:sticky lg:top-[128px] lg:col-span-6 lg:z-[1]">
            <motion.div {...fadeIn}>
              {/* K-A-R-M-O strip down the left, as on the mattress pages (client, 2 Dec 2026). */}
              <div className="flex items-start gap-3">
              {letterGallery.length ? (
                <ul className="hidden w-[68px] shrink-0 flex-col gap-2 xl:flex xl:w-[76px]">
                  {letterGallery.map((src) => (
                    <li key={`letter-${src}`}>
                      <ThumbButton src={src} active={mainSrc === src} onClick={() => setMainSrc(src)} label={altOf(src)} alt={thumbAlt(src)} className="aspect-square w-full" />
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="min-w-0 flex-1">
              <div className="mx-auto" style={{ width: "min(100%, calc(100svh - 14rem))", maxWidth: "100%" }}>
                <div className="min-w-0">
                  <div className="group/main relative overflow-hidden bg-[#f3f1ec]">
                    <div className="relative w-full" style={{ paddingTop: "100%" }}>
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={mainSrc}
                          initial={reduce ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={reduce ? undefined : { opacity: 0 }}
                          transition={{ duration: 0.28 }}
                          className="absolute inset-0"
                        >
                          {mainSrc ? (
                            <Image src={mainSrc} alt={altOf(mainSrc)} fill priority quality={90} sizes="(min-width: 1024px) 48vw, 100vw" className="object-contain object-center" />
                          ) : null}
                        </motion.div>
                      </AnimatePresence>
                      {/* "% off" badge on the picture removed (client, 2 Dec 2026); the price line still shows it. */}
                      {realGallery.length > 1 ? (
                        <>
                          <button type="button" aria-label="Previous photo" onClick={() => step(-1)}
                            className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-white/90 text-ink shadow-sm transition-opacity hover:bg-white lg:opacity-0 lg:group-hover/main:opacity-100">
                            <FiChevronLeft size={18} />
                          </button>
                          <button type="button" aria-label="Next photo" onClick={() => step(1)}
                            className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-white/90 text-ink shadow-sm transition-opacity hover:bg-white lg:opacity-0 lg:group-hover/main:opacity-100">
                            <FiChevronRight size={18} />
                          </button>
                          <span className="absolute bottom-3 right-3 bg-ink/75 px-2.5 py-1 text-[11px] font-semibold tabular-nums tracking-[0.08em] text-white">
                            {Math.max(0, realGallery.indexOf(mainSrc)) + 1} / {realGallery.length}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Narrower screens: the K-A-R-M-O strip lies in one row under the picture (owner, 28 Dec 2026). */}
                  {letterGallery.length ? (
                    <ul className="mt-2 grid gap-1.5 xl:hidden" style={{ gridTemplateColumns: `repeat(${letterGallery.length}, minmax(0, 1fr))` }}>
                      {letterGallery.map((src) => (
                        <li key={`letter-row-${src}`}>
                          <ThumbButton src={src} active={mainSrc === src} onClick={() => setMainSrc(src)} label={altOf(src)} className="aspect-square w-full" />
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {realGallery.length > 1 ? (
                    <div className="relative mt-3">
                      <ul ref={thumbsRef} className="flex justify-start gap-2 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {realGallery.map((src) => (
                          <li key={`real-${src}`} className="w-[64px] shrink-0 sm:w-[72px] xl:w-[80px]">
                            <ThumbButton src={src} active={mainSrc === src} onClick={() => setMainSrc(src)} label={altOf(src)} className="aspect-square w-full" />
                          </li>
                        ))}
                      </ul>
                      {edges.left ? (
                        <button type="button" aria-label="Earlier photos" onClick={() => slideThumbs(-1)}
                          className="absolute left-0 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_8px_rgba(0,0,0,0.18)] hover:text-brand">
                          <FiChevronLeft size={16} />
                        </button>
                      ) : null}
                      {edges.right ? (
                        <button type="button" aria-label="More photos" onClick={() => slideThumbs(1)}
                          className="absolute right-0 top-1/2 flex h-8 w-8 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_8px_rgba(0,0,0,0.18)] hover:text-brand">
                          <FiChevronRight size={16} />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
              </div>
              </div>
            </motion.div>
          </div>

          {/* 2 — Buy box */}
          <motion.div {...fade} className="lg:col-span-6">
            {/* Brand · grade on one line, SKU at the end */}
            <div className="flex items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.22em] text-brand">
                {catalogue?.color ? (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink/15" style={{ background: FOAM_COLOR_HEX[catalogue.color] || "#ccc" }} aria-hidden />
                ) : null}
                <span className="truncate">{product.brand || "Karmo Foam"}{catalogue?.grade ? <span className="text-ink/50"> · {catalogue.grade}</span> : null}</span>
              </p>
              {product.sku ? <span className="shrink-0 text-[12px] font-medium tracking-[0.06em] text-ink/45">SKU {product.sku}</span> : null}
            </div>

            <h1 className="display mt-2 text-[1.7rem] font-light uppercase leading-[1.08] tracking-[0.01em] text-ink sm:text-[2.1rem]">
              <TwoTone>{title}</TwoTone>
            </h1>

            {/* Rating removed; the catalogue's "NO FILLER" seal instead (client, 2 Dec 2026): a red
                no-sign with the words across it, and "NO FILLER USED" beside it. */}
            {product.noFiller ? (
              <div className="mt-3 flex items-center gap-3">
                <svg width="58" height="58" viewBox="0 0 100 100" aria-hidden className="shrink-0">
                  <circle cx="50" cy="50" r="43" fill="#fff" stroke="#E53126" strokeWidth="9" />
                  <line x1="22" y1="22" x2="78" y2="78" stroke="#E53126" strokeWidth="8" />
                  <g transform="rotate(32 50 50)" fontFamily="'Hind Siliguri', 'Josefin Sans', sans-serif" fontWeight="700" fill="#03040A" textAnchor="middle">
                    <text x="50" y="44" fontSize="21" stroke="#fff" strokeWidth="5" paintOrder="stroke">NO</text>
                    <text x="50" y="68" fontSize="21" stroke="#fff" strokeWidth="5" paintOrder="stroke">FILLER</text>
                  </g>
                </svg>
                <span className="display text-[15px] font-bold uppercase leading-tight tracking-[0.08em] text-ink sm:text-[16px]">
                  No filler <span className="text-[#E53126]">used</span>
                  <span className="mt-0.5 block text-[11px] font-semibold tracking-[0.14em] text-ink/50">{catalogue?.noFiller ? "Pure foam, as in the Karmo catalogue" : "Pure Karmo foam"}</span>
                </span>
              </div>
            ) : null}

            {/* Three facts, one hairline row */}
            {product.specs?.length ? (
              <div className="mt-5 grid border-y border-ink/10 py-3.5" style={{ gridTemplateColumns: `repeat(${Math.min(3, product.specs.length)}, minmax(0, 1fr))` }}>
                {product.specs.slice(0, 3).map((s, i) => (
                  <div key={s} className={`px-3 ${i > 0 ? "border-l border-ink/10" : "pl-0"}`}>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/45">{product.specLabels?.[i] || "Spec"}</p>
                    <p className="display mt-1 text-[15px] font-semibold text-ink">{s}</p>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Buy box */}
            <div className="mt-4 border border-[#e5e7eb] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              {showOptions ? (
                <div
                  role="radiogroup"
                  aria-label="How to buy"
                  className={`grid gap-1 border-b border-[#e5e7eb] bg-[#f6f6f7] p-1 ${ask ? "grid-cols-2" : "grid-cols-3"}`}
                >
                  {(ask ? ASK_OPTIONS : BUY_OPTIONS).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={option === o.id}
                      onClick={() => setOption(o.id)}
                      className={`h-10 px-1.5 text-[13px] font-semibold leading-tight transition-colors sm:text-[14px] ${option === o.id ? "bg-brand text-white shadow-[0_1px_3px_rgba(0,0,0,0.18)]" : "text-[#555] hover:bg-white hover:text-ink"}`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="p-4 sm:p-5">
              {custom ? (
                <div>
                  <p className="mb-2.5 text-[12px] font-medium text-[#666]">Length × width × height, in inches</p>
                  <div className="space-y-2.5">
                  {PIECE_IDS.map((id) => {
                    const c = cuts[id];
                    const label = pieceName(id);
                    const off = c.qty === 0;
                    return (
                      <fieldset key={id} className="min-w-0 border border-[#ececec] bg-[#fafafa] p-2.5 sm:p-3">
                        <legend className="sr-only">{label} custom size</legend>
                        <div className="flex items-center gap-3">
                          <span className={rowName}>{label}</span>
                          <span className="min-w-0 flex-1 text-right text-[12px] font-medium tabular-nums text-[#666]">{!off && cftOfCut(c) ? `≈ ${cftOfCut(c)} CFT` : ""}</span>
                          <Stepper small min={0} name={`${label} pieces`} value={c.qty} onChange={(n) => setCut(id, { qty: n })} />
                        </div>
                        <div className={`mt-2 grid grid-cols-3 gap-2 transition-opacity ${off ? "opacity-40" : ""}`}>
                          {[["L", "length"], ["W", "width"], ["H", "height"]].map(([short, key]) => (
                            <label key={key} className="flex h-10 min-w-0 items-center border border-[#d1d5db] bg-white focus-within:border-brand">
                              <span aria-hidden className="pl-2.5 text-[11px] font-bold text-[#888]">{short}</span>
                              <input
                                type="number"
                                inputMode="decimal"
                                min="1"
                                max="999"
                                step="any"
                                disabled={off}
                                aria-label={`${label} ${key}, inch`}
                                value={c[key]}
                                onChange={(e) => setCut(id, { [key]: e.target.value })}
                                className="h-full w-full min-w-0 bg-transparent px-2 text-[16px] font-semibold tabular-nums text-[#222] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                              />
                              <span aria-hidden className="pr-2.5 text-[11px] text-[#999]">in</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    );
                  })}
                  </div>
                  <p lang="bn" className="mt-3 text-[14px] leading-[1.6] text-[#333]" style={{ fontFamily: "var(--font-bangla)" }}>
                    কাস্টম সাইজের দাম আমরা আপনাকে কল করে জানিয়ে দেব।
                  </p>
                </div>
              ) : (
                <>
                  {showOptions ? (
                    <ul className="divide-y divide-[#ececec] border border-[#ececec] bg-[#fafafa]">
                      {single
                        ? PIECE_IDS.map((id) => (
                            <li key={id} className="flex items-center gap-3 px-3 py-2">
                              <span className={rowName}>{pieceName(id)}</span>
                              <span className={rowText}>
                                {shaped ? shapeText : inches(FOAM_PIECES[id])}
                                {pieceQuotes[id].ok ? <span className="block text-[12px] font-semibold text-brand">{formatTaka(pieceQuotes[id].total)} / pc</span> : null}
                              </span>
                              <Stepper small min={0} name={`${pieceName(id)} pieces`} value={pieces[id]} onChange={(n) => setPieces((p) => ({ ...p, [id]: n }))} />
                            </li>
                          ))
                        : SET_ROWS.map((r, i) => (
                            <li key={r.name} className="flex items-center gap-3 px-3 py-2.5">
                              <span className={rowName}>{shaped ? pieceName(PIECE_IDS[i]) : r.name}</span>
                              <span className={rowText}>{shaped ? shapeText : inches(r)}</span>
                              <span className="shrink-0 text-[14px] font-semibold tabular-nums text-ink">{r.pieces * qty} pcs</span>
                            </li>
                          ))}
                    </ul>
                  ) : null}

                  {ask || piecesAsk ? (
                    <div className="mt-4">
                      <p className="text-[1.5rem] font-bold leading-none tracking-tight text-brand sm:text-[1.7rem]">Price on call</p>
                      <p lang="bn" className="mt-2 text-[14px] leading-[1.6] text-[#333]" style={{ fontFamily: "var(--font-bangla)" }}>
                        অর্ডার দিন, আমরা আপনাকে কল করে দাম জানিয়ে দেব।
                      </p>
                    </div>
                  ) : (
                  <div className={showOptions ? "mt-4" : ""}>
                    {savePct > 0 && lineMrp > lineTotal ? <s className="block text-[16px] tabular-nums text-[#9ca3af]">{formatTaka(lineMrp)}</s> : null}
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={lineTotal}
                          initial={reduce ? false : { opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="text-[1.65rem] font-bold leading-none tabular-nums tracking-tight text-brand sm:text-[1.85rem]"
                        >
                          {ready ? formatTaka(lineTotal) : "৳ —"}
                        </motion.span>
                      </AnimatePresence>
                      {savePct > 0 ? <span className="text-[15px] font-bold text-[#16a34a]">({savePct}% OFF)</span> : null}
                    </div>
                    <p className="mt-1.5 text-[13px] text-[#555]">
                      {single
                        ? ready
                          ? wantedPieces.map((id) => `${pieces[id]} × ${pieceName(id)}`).join(" + ")
                          : "Choose at least one piece"
                        : `${formatTaka(unitPrice)} per ${showOptions || product.contour ? "set" : "piece"}`}
                    </p>
                  </div>
                  )}
                </>
              )}

              <div className="mt-4 flex items-stretch gap-2.5">
                {single || custom ? null : <Stepper name="quantity" value={qty} onChange={setQty} />}
                <button type="button" onClick={onOrder} disabled={custom ? !customReady : piecesAsk ? !wantedPieces.length : !ask && !ready}
                  className="inline-flex h-11 flex-1 items-center justify-center bg-brand text-[15px] font-bold uppercase tracking-[0.06em] text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50">
                  Order now
                </button>
              </div>

              {/* No cart for a custom size: it has no price until the desk calls. */}
              {custom || ask || piecesAsk ? null : (
                <button type="button" onClick={onAdd} disabled={!ready}
                  className="mt-2.5 inline-flex h-10 w-full items-center justify-center gap-2 border border-[#d1d5db] bg-white text-[14px] font-semibold uppercase tracking-[0.08em] text-[#444] transition-colors hover:border-ink/30 hover:bg-[#fafafa] disabled:cursor-not-allowed disabled:opacity-50">
                  <FiShoppingCart size={14} />
                  Add to cart
                </button>
              )}
              </div>
            </div>

            {buyboxIcons.length ? (
              <ul className="mt-5 grid grid-cols-4 gap-2" aria-label="Product highlights">
                {buyboxIcons.map((item) => (
                  <li key={item.label} className="flex min-w-0 flex-col items-center text-center">
                    <span className="relative flex h-9 w-9 items-center justify-center">
                      <Image src={item.src} alt="" width={36} height={36} className="h-full w-full object-contain" />
                    </span>
                    <span className="mt-1.5 text-[11px] font-semibold leading-[1.2] text-ink/70">{item.label}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </motion.div>
        </div>
      </div>

      {asking ? (
        <FoamCustomOrder
          product={product}
          cuts={custom ? wantedCuts.map((id) => ({ label: pieceName(id), ...cuts[id] })) : piecesAsk ? wantedPieces.map((id) => ({ ...FOAM_PIECES[id], qty: pieces[id] })) : []}
          sets={custom || piecesAsk ? 0 : qty}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </section>
  );
}
