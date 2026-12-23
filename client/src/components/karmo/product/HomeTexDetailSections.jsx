"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiChevronLeft, FiChevronRight, FiMinus, FiPlus, FiShoppingCart } from "react-icons/fi";
import { toast } from "react-hot-toast";

import { useAppDispatch } from "@/redux";
import { addToCart, removeFromCart } from "@/redux/slices/cartSlice";
import { formatTaka } from "@/components/karmo/product/productDetailData";
import { HoverChrome } from "@/components/karmo/product/ProductBuildAside";
import { useTrackViewItem } from "@/lib/useTrackViewItem";

/* Sections shared by the pillow and comforter detail pages. */

export const MAX_QTY = 99;

/* Same lettering as the Home / HomeTex / Pillow hero headings. */
const TITLE = {
  fontSize: "clamp(1.12rem, 0.92rem + 1.45vw, 2.4rem)",
  fontWeight: 350,
  fontVariationSettings: '"wght" 350',
  letterSpacing: "0.12em",
  lineHeight: 1.2,
};

/* Quantity, add to cart and order now, for a cart line given without its quantity. */
export function useBuy(cart) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const item = () => ({ ...cart, quantity: qty });
  // Every HomeTex product page (bed sheet, pillow, comforter…) buys through here: ViewContent once.
  useTrackViewItem({ id: cart.productId || cart.id, name: cart.name, price: Number(cart.price) || 0, category: cart.category });

  const onAdd = () => {
    dispatch(addToCart(item()));
    toast.success("Added to cart", { style: { borderRadius: "0", background: "var(--color-brand)", color: "#fff" } });
  };
  const onOrder = () => {
    dispatch(removeFromCart(cart.id));
    dispatch(addToCart(item()));
    try { localStorage.setItem("karmogroup_selected_cart", JSON.stringify([cart.id])); } catch { /* checkout reads the cart */ }
    router.push("/checkout");
  };
  return { qty, setQty, onAdd, onOrder };
}

/**
 * Photos on the left, name / price / choices / facts / buttons on the right.
 * `cart` is the cart line without its quantity; `children` is the size or print picker.
 */
export function BuyBox({ crumb, title, price, was, summary, photos, specs, cart, children }) {
  const { qty, setQty, onAdd, onOrder } = useBuy(cart);
  const [at, setAt] = useState(0);
  const step = (dir) => setAt((i) => (i + dir + photos.length) % photos.length);

  const arrow = "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm transition-opacity hover:text-brand focus-visible:opacity-100 lg:opacity-0 lg:group-hover/main:opacity-100";

  return (
    <section className="bg-white">
      <div className="mx-auto w-full max-w-[1600px] px-5 pb-12 pt-10 sm:px-8 lg:px-12 lg:pb-16">
        <nav aria-label="Breadcrumb" className="mb-5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink/55">
          <Link href="/" className="hover:text-brand">Home</Link>
          <span className="mx-2">/</span>
          <Link href="/hometex" className="hover:text-brand">HomeTex</Link>
          <span className="mx-2">/</span>
          <Link href={crumb.href} className="hover:text-brand">{crumb.label}</Link>
        </nav>

        <div className="grid gap-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-14 xl:gap-20">
          <div className="mx-auto flex w-full flex-col-reverse gap-2.5 sm:flex-row lg:max-w-[calc(100svh-150px)]">
            <ul className="flex shrink-0 gap-2.5 sm:w-[76px] sm:flex-col">
              {photos.map((photo, i) => (
                <li key={photo.src} className="w-[68px] sm:w-full">
                  <button type="button" aria-label={`Photo ${i + 1}`} aria-pressed={at === i} onClick={() => setAt(i)} className={`relative block aspect-square w-full overflow-hidden border transition-colors ${at === i ? "border-brand" : "border-ink/12 hover:border-ink/40"}`}>
                    <Image src={photo.src} alt="" fill sizes="76px" className={photo.contain ? "object-contain p-1.5" : "object-cover"} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="group/main relative aspect-square min-w-0 flex-1 overflow-hidden border border-ink/8 bg-white">
              {photos.map((photo, i) => (
                <Image key={photo.src} src={photo.src} alt={at === i ? photo.alt : ""} aria-hidden={at !== i} fill priority={i === 0} sizes="(min-width: 1024px) 50vw, 100vw" className={`${photo.contain ? "object-contain p-[8%]" : "object-cover"} transition-opacity duration-500 ${at === i ? "opacity-100" : "opacity-0"}`} />
              ))}
              <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className={`${arrow} left-3`}><FiChevronLeft size={19} /></button>
              <button type="button" aria-label="Next photo" onClick={() => step(1)} className={`${arrow} right-3`}><FiChevronRight size={19} /></button>
            </div>
          </div>

          <div className="w-full max-w-[580px]">
            <h1 className="display uppercase text-ink" style={{ ...TITLE, letterSpacing: "0.05em", fontSize: "clamp(1.5rem, 1.1rem + 1.35vw, 2.3rem)" }}>{title}</h1>
            <p className="display mt-4 flex items-baseline gap-3 text-[1.9rem] font-medium tabular-nums text-brand">
              {formatTaka(price)}
              {was > price ? <s className="text-[1.15rem] font-normal text-ink/45">{formatTaka(was)}</s> : null}
            </p>
            <p className="body-copy mt-4 text-[15.5px] leading-[1.7] text-ink/65">{summary}</p>

            {children}

            <dl className="mt-7 border-t border-ink/10">
              {specs.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 border-b border-ink/10 py-3 text-[14.5px]">
                  <dt className="text-ink/55">{label}</dt>
                  <dd className="text-right font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-7 grid grid-cols-[auto_1fr] gap-2.5">
              <div className="flex h-[52px] border border-ink/15">
                <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex w-11 items-center justify-center text-ink/70 hover:text-brand"><FiMinus size={14} /></button>
                <span aria-live="polite" className="flex w-9 items-center justify-center text-[16px] font-semibold tabular-nums">{qty}</span>
                <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} className="flex w-11 items-center justify-center text-ink/70 hover:text-brand"><FiPlus size={14} /></button>
              </div>
              <button type="button" onClick={onOrder} className="h-[52px] bg-brand text-[14px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-brand-dark">Order now</button>
              <button type="button" onClick={onAdd} className="col-span-2 flex h-[52px] items-center justify-center gap-2.5 border border-ink/20 text-[14px] font-medium uppercase tracking-[0.1em] text-ink transition-colors hover:border-ink">
                <FiShoppingCart size={16} /> Add to cart
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Full-width picture, with an optional two-line title on its empty side. */
export function Banner({ image, title, right = false, ratio = "aspect-[4/5] sm:aspect-[1916/821]" }) {
  return (
    <section aria-label={title ? title.join(" ") : image.alt} className={`relative my-1.5 w-full overflow-hidden ${ratio}`}>
      <Image src={image.src} alt={image.alt} fill sizes="100vw" className={`object-cover ${image.position}`} />
      {title ? (
        <>
          <span aria-hidden className={`absolute inset-0 bg-gradient-to-b from-black/50 via-black/10 to-transparent sm:from-black/55 sm:via-black/20 ${right ? "sm:bg-gradient-to-l" : "sm:bg-gradient-to-r"}`} />
          <h2 className={`display absolute left-[6%] top-[9%] uppercase text-white sm:top-1/2 sm:-translate-y-1/2 ${right ? "sm:left-auto sm:right-[6%] sm:text-right" : ""}`} style={{ ...TITLE, textShadow: "0 2px 28px rgba(0,0,0,0.55)" }}>
            {title[0]}<br />{title[1]}
          </h2>
        </>
      ) : null}
    </section>
  );
}

/* Three tall pictures under a title strip, like the mattress page's test band. `square` keeps square art whole. */
export function TestBand({ lead, accent, tests, square = false }) {
  return (
    <section aria-label="Comfort tests" className="my-1.5 bg-[#f7f3ee]">
      <div className="relative overflow-hidden px-6 py-9 text-center lg:py-11">
        <Image src="/products/mattress/mosaic/karmo-pattern-texture.webp" alt="" aria-hidden fill sizes="100vw" className="object-cover opacity-[0.07]" />
        <h2 className="display relative uppercase text-ink" style={TITLE}>
          {lead} <span className="text-brand">{accent}</span>
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {tests.map((t) => (
          <div key={t.src} className={`group relative overflow-hidden bg-stone-200 ${square ? "aspect-square" : "aspect-[4/5] sm:aspect-auto sm:h-[calc(100svh-72px)]"}`}>
            <Image src={t.src} alt={t.alt} fill sizes="(min-width: 640px) 34vw, 100vw" className={`object-cover ${t.position || "object-center"} transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]`} />
            <HoverChrome label={t.label} />
          </div>
        ))}
      </div>
    </section>
  );
}
