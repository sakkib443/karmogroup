"use client";

import { useEffect, useState } from "react";

/** From a mark to the two points where the edges of its beam just touch the circle. */
export function beamOf(mx, my, cx, cy, r) {
  const d = Math.hypot(cx - mx, cy - my);
  if (d <= r) return null;
  const to = Math.atan2(cy - my, cx - mx);
  const half = Math.asin(r / d);
  const len = Math.sqrt(d * d - r * r);
  const at = (a) => [mx + len * Math.cos(a), my + len * Math.sin(a)];
  return { up: at(to - half), down: at(to + half) };
}

/** The target dot: red centre, white band, thin outer ring. Lay it where the beam starts. */
export function TargetDot({ dotRef, className = "", style }) {
  return (
    <span ref={dotRef} aria-hidden style={style} className={`pointer-events-none absolute z-[3] h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/90 ${className}`}>
      <span className="absolute inset-0 animate-ping rounded-full border-2 border-white [animation-duration:2.4s] motion-reduce:animate-none" />
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
        <span className="h-2.5 w-2.5 rounded-full bg-brand" />
      </span>
    </span>
  );
}

/** A fine line from the dot to a small white pointer standing on the circle's edge. */
function Pointer({ mx, my, cx, cy, r }) {
  const to = Math.atan2(my - cy, mx - cx);
  const at = (a, d) => [cx + d * Math.cos(a), cy + d * Math.sin(a)].join(" ");
  return (
    <g>
      <path d={`M${mx} ${my}L${at(to, r * 1.22)}`} stroke="#fff" strokeOpacity="0.85" strokeWidth="1.5" />
      <path d={`M${at(to, r * 1.24)}L${at(to - 0.2, r * 0.97)}L${at(to + 0.2, r * 0.97)}Z`} fill="#fff" />
    </g>
  );
}

/**
 * Beams of light over a dark banner, each from its dot to its round close view. `pairs` is a steady
 * array of { dot, lens } refs inside `stageRef`, which must be positioned. `thin` draws a fine line
 * with a small pointer on the circle instead of a wide beam. Shown from 1024px up.
 */
export default function FoamBeams({ id, stageRef, pairs, thin = false }) {
  const [geo, setGeo] = useState(null);
  /* Not a layout effect: the stage is the parent, and its ref is set after the child's layout effects. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const read = () => {
      const s = stage.getBoundingClientRect();
      const beams = pairs.map(({ dot, lens }) => {
        const d = dot.current?.getBoundingClientRect();
        const l = lens.current?.getBoundingClientRect();
        if (!d?.width || !l?.width) return null;
        const mx = d.left + d.width / 2 - s.left;
        const my = d.top + d.height / 2 - s.top;
        const r = l.width / 2;
        const cx = l.left + r - s.left;
        const cy = l.top + r - s.top;
        const beam = beamOf(mx, my, cx, cy, r - 1);
        return beam && { mx, my, cx, cy, r, ...beam };
      });
      setGeo({ W: s.width, H: s.height, beams });
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(stage);
    pairs.forEach(({ dot, lens }) => [dot, lens].forEach((el) => el.current && ro.observe(el.current)));
    /* Measured again each time the banner comes on screen, so a late font or picture never leaves it off. */
    const io = new IntersectionObserver(read, { threshold: [0, 0.25, 0.5, 0.75] });
    io.observe(stage);
    window.addEventListener("load", read);
    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("load", read);
    };
  }, [stageRef, pairs]);

  if (!geo) return null;
  return (
    <svg aria-hidden viewBox={`0 0 ${geo.W} ${geo.H}`} className={`pointer-events-none absolute inset-0 z-[2] hidden h-full w-full lg:block`}>
      {geo.beams.map((b, i) => b && (thin ? <Pointer key={i} {...b} /> : (
        <g key={i}>
          <defs>
            <linearGradient id={`${id}-${i}`} gradientUnits="userSpaceOnUse" x1={b.mx} y1={b.my} x2={b.cx} y2={b.cy}>
              <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.14" />
            </linearGradient>
          </defs>
          <path d={`M${b.mx} ${b.my}L${b.up.join(" ")}L${b.down.join(" ")}Z`} fill={`url(#${id}-${i})`} stroke="#fff" strokeOpacity="0.45" strokeWidth="1" strokeLinejoin="round" />
        </g>
      )))}
    </svg>
  );
}
