"use client";

import React, { useEffect, useRef } from "react";
import { motion, useInView, animate } from "framer-motion";
import { useGetCountersQuery } from "@/redux/api/counterApi";

const DEFAULT_COUNTERS = [
  {
    _id: "default-1",
    title: "Years of Heritage",
    value: 60,
    prefix: "",
    suffix: "+ Years",
    order: 1,
    isActive: true,
  },
  {
    _id: "default-2",
    title: "Annual Production",
    value: 980000,
    prefix: "",
    suffix: "+ MT",
    order: 2,
    isActive: true,
  },
  {
    _id: "default-3",
    title: "Dealer Network",
    value: 750,
    prefix: "",
    suffix: "+ Points",
    order: 3,
    isActive: true,
  },
  {
    _id: "default-4",
    title: "Quality Standard",
    value: 100,
    prefix: "",
    suffix: "%",
    order: 4,
    isActive: true,
  },
];

/* The figure the client circled (5 Dec 2026): always shown, whatever the server's list says.
   30M+ from 6 Dec 2026 (client); was 2M+. Title just "Families Served", no "Every Day" (client, 6 Dec 2026). */
const FAMILIES = { _id: "families", title: "Families Served", value: 30, prefix: "", suffix: "M+", isActive: true };

/* Figures the client set (6 Dec 2026) that win over the server's list, matched by title:
   annual production 9,80,000+ MT (was 50,000+). Quality standard stays 100%. */
const FIXED = { "annual production": { value: 980000, suffix: "+ MT" }, "quality standard": { value: 100, suffix: "%" } };
const withFixed = (c) => ({ ...c, ...(FIXED[String(c.title || "").trim().toLowerCase()] || {}) });

/* Lakh grouping, as the client writes it: 9,80,000. */
const fmt = (n) => n.toLocaleString("en-IN");

/** Single counter card with choreographed rise & smooth slow count animation */
function CounterCard({ item, index, isContainerInView, ready, featured = false }) {
  const numberRef = useRef(null);
  const targetValue = Number(item.value || 0);
  /* 9,80,000 is wide: a size smaller on phones so it stays inside its card. */
  const long = fmt(targetValue).length > 6;
  /* The number on screen, so a late change in the target carries on from it, never from 0. */
  const shownRef = useRef(0);

  useEffect(() => {
    /* Wait until the real figures are in (ready), so the count runs once and never restarts. */
    if (!isContainerInView || !ready || !numberRef.current) return;
    if (shownRef.current === targetValue) return;

    // Card smoothly floats up and settles first (0.75s + stagger), THEN the counter starts
    /* Counts as the card arrives (client, 23 Nov 2026) — no long wait first. */
    const startDelayMs = (0.25 + index * 0.08) * 1000;
    let controls = null;
    let lastShown = -1;

    const timer = setTimeout(() => {
      // Slower, graceful luxury count-up animation (~3.2s)
      controls = animate(shownRef.current, targetValue, {
        /* An even run that eases gently into the final number and stops — the old curve
           crawled through the last digits for over a second, which read as a glitch. */
        duration: 1.8,
        ease: [0.25, 0.6, 0.3, 1],
        onUpdate: (latest) => {
          const next = Math.round(latest);
          if (numberRef.current && next !== lastShown) {
            lastShown = next;
            shownRef.current = next;
            numberRef.current.textContent = fmt(next);
          }
        },
      });
    }, startDelayMs);

    return () => {
      clearTimeout(timer);
      if (controls) controls.stop();
    };
  }, [isContainerInView, targetValue, index, ready]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={
        isContainerInView
          ? { opacity: 1, y: 0 }
          : { opacity: 0, y: 40 }
      }
      transition={{
        delay: index * 0.12,
        duration: 0.75,
        ease: [0.22, 1, 0.36, 1], // gentle, graceful settle into place
      }}
      style={{ willChange: "transform, opacity" }}
      className={`group relative flex flex-col justify-center overflow-hidden rounded-xl ${featured ? "col-span-2 items-center text-center" : ""} border border-white/20 bg-gradient-to-b from-[#0b1a33]/55 to-[#0b1a33]/40 p-5 shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-colors duration-300 hover:border-white/40 hover:from-[#0b1a33]/65 sm:p-6 lg:px-7 lg:py-7`}
    >
      {/* Top delicate frosted glass highlight */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100"
      />

      {/* Subtle brand red ambient glow in the top-right corner */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-60"
        style={{ background: "radial-gradient(circle, rgba(228,82,92,0.28) 0%, rgba(228,82,92,0) 70%)" }}
      />

      {/* Number + Suffix on one line (never wraps) */}
      <div className="relative flex items-baseline whitespace-nowrap leading-none">
        {item.prefix ? (
          <span className="mr-1 text-2xl font-black text-brand sm:text-3xl">
            {item.prefix}
          </span>
        ) : null}
        <span className={`relative inline-grid tabular-nums font-black tracking-tight ${featured ? "text-[#F7931E] text-4xl sm:text-5xl xl:text-[3.4rem]" : long ? "text-white text-[1.35rem] sm:text-4xl xl:text-[2.75rem]" : "text-white text-3xl sm:text-4xl xl:text-[2.75rem]"}`}>
          {/* Final number held invisible, so the box is its full width from the first frame. */}
          <span aria-hidden className="invisible col-start-1 row-start-1">{fmt(targetValue)}</span>
          <span ref={numberRef} className="col-start-1 row-start-1 text-left">0</span>
        </span>
        {item.suffix ? (
          <span className={`ml-1 font-bold tracking-tight ${featured ? "text-[#F7931E] text-3xl sm:text-4xl xl:text-[2.6rem] font-black" : long ? "text-brand text-sm sm:text-2xl xl:text-[1.75rem]" : "text-brand text-xl sm:text-2xl xl:text-[1.75rem]"}`}>
            {item.suffix}
          </span>
        ) : null}
      </div>

      {/* Clean Stat Title */}
      <h3 className="relative mt-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white/90 transition-colors group-hover:text-white sm:text-[13px] xl:text-[14px]">
        {item.title}
      </h3>
    </motion.div>
  );
}

export default function ChemicalCounters() {
  const { data: serverCounters, isLoading } = useGetCountersQuery();
  /* Count only once the server's figures have arrived (or failed): reloading on this band
     used to count the built-in figures, then wipe them and count again a second later. */
  const ready = !isLoading;
  const containerRef = useRef(null);

  // Trigger when user scrolls and the section is nicely in front of them
  const isContainerInView = useInView(containerRef, {
    once: true,
    amount: 0.3,
  });

  const activeCounters =
    serverCounters && serverCounters.length > 0
      ? serverCounters.filter((c) => c.isActive).slice(0, 4).map(withFixed)
      : DEFAULT_COUNTERS;

  return (
    <div
      ref={containerRef}
      className="relative order-1 flex w-full items-center justify-center px-4 py-8 sm:px-6 lg:order-2 lg:h-full lg:p-10"
    >
      {/* Glassmorphism cards: two by two, dead centre of the photo side at every size */}
      <div className="grid w-full max-w-[36rem] grid-cols-2 gap-4 sm:gap-5 lg:gap-6 xl:max-w-[40rem]">
        <CounterCard featured item={FAMILIES} index={0} isContainerInView={isContainerInView} ready={ready} />
        {activeCounters.map((item, index) => (
          <CounterCard
            /* keyed by place, so the cards stay put when the server's figures replace the defaults */
            key={index}
            item={item}
            index={index + 1}
            isContainerInView={isContainerInView}
            ready={ready}
          />
        ))}
      </div>
    </div>
  );
}
