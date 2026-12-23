"use client";

/**
 * Comforter detail hero (client, 14 Dec 2026): the usual shop layout, as wide as the header.
 * Thumbnails down the far left, one big square photo, and the buy details on plain white to the right.
 */
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiArrowRight, FiChevronLeft, FiChevronRight, FiMinus, FiPlus, FiShoppingCart } from "react-icons/fi";
import { LuFeather, LuPackage, LuSunSnow } from "react-icons/lu";

import { MAX_QTY, useBuy } from "@/components/karmo/product/HomeTexDetailSections";
import { formatTaka } from "@/components/karmo/product/productDetailData";
import { comforterCatalogue } from "@/components/karmo/product/comforter/comforterDetailData";

const EASE = [0.22, 1, 0.36, 1];
const ARROW = "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm transition-opacity hover:text-brand focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100";
const FACTS = [
  [LuFeather, "Filling", "220 GSM"],
  [LuSunSnow, "Season", "All year"],
  [LuPackage, "In the pack", "1 piece"],
];

/* This print first, then the five after it. */
function printsFrom(slug) {
  const at = Math.max(0, comforterCatalogue.findIndex((p) => p.slug === slug));
  return Array.from({ length: 6 }, (_, i) => comforterCatalogue[(at + i) % comforterCatalogue.length]);
}

export default function ComforterHero({ product, photos, cart }) {
  const reduce = useReducedMotion();
  const { qty, setQty, onAdd, onOrder } = useBuy(cart);
  const [at, setAt] = useState(0);
  const step = (dir) => setAt((i) => (i + dir + photos.length) % photos.length);
  const off = product.mrp > product.price ? Math.round((1 - product.price / product.mrp) * 100) : 0;
  const rise = (delay) => (reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE, delay } });

  return (
    <section className="bg-white">
      {/* The fixed header hangs 32px over the page top, so the breadcrumb starts well below it. */}
      <div className="mx-auto w-full max-w-[1840px] px-4 pb-10 pt-[52px] sm:px-6 xl:px-8 lg:pb-14">
        <nav aria-label="Breadcrumb" className="mb-4 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink/65">
          <Link href="/" className="hover:text-brand">Home</Link>
          <span className="mx-2 text-ink/35">/</span>
          <Link href="/hometex/comforter" className="hover:text-brand">Comforter</Link>
          <span className="mx-2 text-ink/35">/</span>
          <span className="text-brand">{product.print}</span>
        </nav>

        {/* --h: the photo's side: nearly the whole screen, and never more than 45% of its width. */}
        <div className="grid gap-8 [--h:clamp(420px,calc(100svh-130px),45vw)] lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-[clamp(2rem,4vw,5rem)]">
          <div className="flex min-w-0 flex-col-reverse gap-2.5 lg:flex-row lg:items-start lg:gap-3">
            <ul className="flex shrink-0 gap-2.5 lg:w-[clamp(72px,5.6vw,100px)] lg:flex-col lg:gap-3">
              {photos.map((photo, i) => (
                <li key={photo.src} className="w-[72px] lg:w-full">
                  <button type="button" aria-label={`Photo ${i + 1}`} aria-pressed={at === i} onClick={() => setAt(i)} className={`relative block aspect-square w-full overflow-hidden border-2 transition-colors ${at === i ? "border-brand" : "border-ink/10 hover:border-ink/40"}`}>
                    <Image src={photo.src} alt="" fill sizes="100px" className={photo.contain ? "object-contain p-1.5" : "object-cover"} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="group relative aspect-square w-full overflow-hidden bg-[#f6f3ee] lg:w-[var(--h)]">
              {photos.map((photo, i) => (
                <Image key={photo.src} src={photo.src} alt={at === i ? photo.alt : ""} aria-hidden={at !== i} fill priority={i === 0} sizes="(min-width: 1024px) 45vw, 100vw" className={`${photo.contain ? "object-contain p-[7%]" : "object-cover"} transition-opacity duration-500 ${at === i ? "opacity-100" : "opacity-0"}`} />
              ))}
              <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className={`${ARROW} left-3`}><FiChevronLeft size={19} /></button>
              <button type="button" aria-label="Next photo" onClick={() => step(1)} className={`${ARROW} right-3`}><FiChevronRight size={19} /></button>
            </div>
          </div>

          <div className="min-w-0 lg:pt-1 2xl:pt-6">
            <div className="w-full max-w-[680px]">
              <motion.div {...rise(0)}>
                <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-brand">Karmo comforter <span className="text-ink/45">· Since 1965</span></p>
                <h1 className="display mt-3 uppercase text-ink" style={{ fontSize: "clamp(1.7rem, 1rem + 2vw, 3.1rem)", fontWeight: 350, fontVariationSettings: '"wght" 350', letterSpacing: "0.05em", lineHeight: 1.08 }}>
                  {product.print}
                </h1>
                <div className="mt-3.5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                  <span className="display text-[2rem] font-semibold leading-none tabular-nums text-brand xl:text-[2.3rem]">{formatTaka(product.price)}</span>
                  {off ? <s className="text-[1.1rem] tabular-nums text-ink/45">{formatTaka(product.mrp)}</s> : null}
                  {off ? <span className="self-center bg-brand px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white">Save {off}%</span> : null}
                </div>
                <p className="body-copy mt-4 max-w-[36rem] text-[15px] leading-[1.65] text-ink/70 xl:text-[16px]">Soft, light and warm. A quilted microfiber comforter for winter nights and air-conditioned rooms.</p>
              </motion.div>

              <motion.div {...rise(0.1)} className="mt-6">
                <p className="flex items-center justify-between gap-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/55">
                  <span>Choose your design</span>
                  <Link href="/hometex/comforter#hometex-offers" className="inline-flex items-center gap-1.5 text-ink/70 hover:text-brand">All {comforterCatalogue.length} <FiArrowRight aria-hidden /></Link>
                </p>
                <ul className="mt-2.5 grid grid-cols-6 gap-2">
                  {printsFrom(product.slug).map((p) => {
                    const on = p.slug === product.slug;
                    return (
                      <li key={p.slug}>
                        <Link href={`/hometex/comforter/${p.slug}`} aria-label={p.print} aria-current={on ? "page" : undefined} title={p.print} className={`relative block aspect-square overflow-hidden border-2 bg-white transition-colors ${on ? "border-brand" : "border-ink/10 hover:border-ink/40"}`}>
                          <Image src={p.image} alt="" fill sizes="90px" className="object-cover" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </motion.div>

              <motion.dl {...rise(0.18)} className="mt-6 grid grid-cols-3 border-y border-ink/12 py-3.5">
                {FACTS.map(([Icon, label, value], i) => (
                  <div key={label} className={`flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3 ${i ? "border-l border-ink/12 pl-3 sm:pl-5" : ""}`}>
                    <Icon aria-hidden className="h-6 w-6 shrink-0 text-brand" strokeWidth={1.5} />
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/50">{label}</dt>
                      <dd className="display text-[15px] font-semibold text-ink">{value}</dd>
                    </div>
                  </div>
                ))}
              </motion.dl>

              <motion.div {...rise(0.26)} className="mt-6 grid grid-cols-[auto_1fr] gap-2 2xl:grid-cols-[auto_1.3fr_1fr]">
                <div className="flex h-[52px] border border-ink/15 bg-white">
                  <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex w-11 items-center justify-center text-ink/70 hover:text-brand"><FiMinus size={14} /></button>
                  <span aria-live="polite" className="flex w-9 items-center justify-center text-[16px] font-semibold tabular-nums">{qty}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} className="flex w-11 items-center justify-center text-ink/70 hover:text-brand"><FiPlus size={14} /></button>
                </div>
                <button type="button" onClick={onOrder} className="h-[52px] bg-brand text-[14px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-brand-dark">Order now</button>
                <button type="button" onClick={onAdd} className="col-span-2 flex h-[50px] items-center justify-center gap-2.5 border border-ink bg-transparent text-[13px] font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-white 2xl:col-span-1 2xl:h-[52px]">
                  <FiShoppingCart size={16} /> Add to cart
                </button>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
