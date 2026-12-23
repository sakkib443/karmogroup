"use client";

/**
 * Pillow detail: the copy block and fact cards its bands are built from. Its own copies, so a change
 * on the Comforter or Foam pages never moves the pillow page (client, 14 Dec 2026).
 */
import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";

export const BAND_H = "lg:h-[calc(100svh-32px)]";

/* Counts the first number in a value up from 0; values with no number show as they are. */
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

export function Rows({ rows, light = false, clear = false, glass = false, compact = false }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  if (glass) {
    /* Small frosted cards sized in screen-width units (vw) from tablet up, so they keep the size
       and spot the client marked over the rug at any screen width (client, 28 Nov 2026). */
    return (
      <dl ref={ref} className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-[4.2%]">
        {rows.map(([label, value, Icon], i) => {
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
      {rows.map(([label, value, Icon], i) => {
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
