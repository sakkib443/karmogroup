"use client";

/**
 * Pillow page, the product grid: three across, set like the Comforter page's
 * but its own component, so either page can change alone (client, 14 Dec 2026).
 */
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";

const ORANGE = "#FF9A1F";

function PillowOfferCard({ item }) {
  const href = item.href || "/contact";

  return (
    <motion.article
      variants={fade}
      className="group flex h-full flex-col bg-white shadow-[0_16px_40px_rgba(11,26,51,0.08)] ring-1 ring-ink/[0.06] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_24px_52px_rgba(11,26,51,0.14)]"
    >
      <Link
        href={href}
        className="relative block aspect-[5/4] shrink-0 overflow-hidden bg-white focus-visible:outline-none"
      >
        <Image
          src={item.image}
          alt={item.alt || item.name}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover object-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
        />
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent" />
      </Link>

      <div className="flex min-h-0 flex-1 flex-col px-5 pb-5 pt-3.5 sm:px-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand">
          Karmo {item.brand}
        </p>
        <h3 className="mt-1.5 text-[1.25rem] font-bold leading-tight tracking-tight text-ink sm:text-[1.35rem]">
          <Link href={href} className="transition-colors hover:text-brand">
            {item.name}
          </Link>
        </h3>
        {item.line ? (
          <p className="mt-2 text-[13px] leading-relaxed text-ink/55">{item.line}</p>
        ) : null}

        <div className="mt-4 flex items-end justify-between gap-3">
          <p className="flex items-baseline gap-2.5">
            <span className="text-[1.55rem] font-bold tabular-nums leading-none text-brand">
              {item.now}
            </span>
          </p>
          <p className="mb-1 flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink/45">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#2F9E44]" />
            In stock
          </p>
        </div>

        <ul className="mt-4 grid grid-cols-3 bg-[#f6f3ee]">
          {item.facts.map((fact) => (
            <li
              key={fact}
              className="border-r border-white px-1.5 py-3 text-center last:border-r-0"
            >
              <span className="block text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-ink/70">
                {fact}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-4">
          <Link
            href={href}
            className="group/cta inline-flex h-12 w-full items-center justify-center gap-2.5 bg-brand text-[12px] font-bold uppercase tracking-[0.14em] text-white transition-colors duration-300 hover:bg-brand-dark"
          >
            <Image
              src="/shared/trust/order-cartoon/cart-v2.webp"
              alt=""
              aria-hidden
              width={22}
              height={22}
              className="h-[22px] w-[22px] object-contain transition-transform duration-300 group-hover/cta:scale-110"
            />
            <span>Order Now</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden
              className="transition-transform duration-300 group-hover/cta:translate-x-0.5"
            >
              <path
                d="M5 12h14M13 6l6 6-6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

export default function PillowProducts({ items }) {
  const reduce = useReducedMotion();
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <section id="pillow-offers" className="relative scroll-mt-[7.5rem] overflow-x-clip overflow-y-visible bg-white pb-16 pt-4 lg:pb-24 lg:pt-6">
      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="shell relative z-[1] mb-8 text-center lg:mb-10">
        <motion.div variants={fade}>
          <span className="text-[12px] font-semibold uppercase tracking-[0.3em] text-brand">Best price</span>
          <h2 className="display section-heading title-card-line mt-4 uppercase text-ink">
            Hot offer <span className="text-brand">for you</span>
          </h2>
          <span aria-hidden className="mt-6 flex items-center justify-center gap-3">
            <span className="h-px w-16 sm:w-20" style={{ backgroundColor: ORANGE }} />
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0">
              <path
                d="M20.5 3.5C20.5 3.5 8.8 2.2 5.4 8.2c-2.6 4.6.6 9.4 4.6 10.3 4.6 1 8.6-2.4 9.6-7.3.6-3.1.9-7.7.9-7.7Z"
                fill={ORANGE}
              />
              <path
                d="M18.6 5.6C14.4 8.4 9.9 12.6 6.7 19.8"
                stroke="#B4651A"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
            <span className="h-px w-16 sm:w-20" style={{ backgroundColor: ORANGE }} />
          </span>
        </motion.div>
      </motion.div>

      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="relative z-[1] mx-auto grid w-full max-w-[1540px] grid-cols-1 items-stretch gap-5 px-5 pt-4 sm:grid-cols-2 sm:gap-6 sm:pt-6 md:px-8 lg:grid-cols-3 lg:gap-8 lg:px-10">
        {items.map((item) => <PillowOfferCard key={item.id} item={item} />)}
      </motion.div>

      <motion.div
        variants={group}
        {...reveal}
        viewport={VIEWPORT}
        className="relative z-[1] mt-10 text-center lg:mt-12"
      >
        <motion.p variants={fade} className="body-copy text-[14px] text-ink/50">
          Need a custom size?{" "}
          <Link
            href="tel:+8801713483284"
            className="font-semibold text-ink underline decoration-ink/20 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
          >
            Call 01713 483 284
          </Link>
          {" · "}
          <Link
            href="/contact"
            className="font-semibold text-ink underline decoration-ink/20 underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
          >
            Send a message
          </Link>
        </motion.p>
      </motion.div>
    </section>
  );
}
