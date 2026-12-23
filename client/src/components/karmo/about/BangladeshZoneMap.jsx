"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { BD_DHAKA, BD_VIEWBOX, BD_ZONES } from "@/components/karmo/about/bangladeshZones";

/**
 * Bangladesh, drawn from the real division borders (geoBoundaries, CC0) and split
 * into Karmo's eight sales zones. A raised slab: the country is extruded downward
 * with a soft ground shadow, each zone has its own muted tone, white seams between
 * them, and light falling from the top left. The active zone (hover, or the chip
 * hovered beside the map) lifts and turns brand red. Routes run from the Dhaka
 * head office to every zone.
 */
const TONES = {
  rangpur: ["#EEE9DF", "#DCD4C5"],
  rajshahi: ["#E9E6DC", "#D5D0C1"],
  mymensingh: ["#E7EBE3", "#CFD6CB"],
  sylhet: ["#E3EAE6", "#C9D5CF"],
  dhaka: ["#F1E4E1", "#E2CBC6"],
  khulna: ["#E6E9E4", "#CCD3CA"],
  barishal: ["#E4E7EA", "#C9D0D6"],
  chattogram: ["#EDE6E1", "#D8CDC4"],
};
const DEPTH = 16;
const [, , W, H] = BD_VIEWBOX;

/* Where each zone's name sits, nudged off the centre where the shape needs it. */
const LABEL_SHIFT = { dhaka: [-30, 40], chattogram: [10, -30], barishal: [0, 0], khulna: [-10, 0], sylhet: [10, -20] };
const labelOf = (z) => {
  const [dx, dy] = LABEL_SHIFT[z.id] || [0, 0];
  return [z.label[0] + dx, z.label[1] + dy];
};

function route([x1, y1], [x2, y2]) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * 0.28;
  return `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
}

export default function BangladeshZoneMap({ active, onActive, className = "" }) {
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const [hx, hy] = BD_DHAKA;

  return (
    <svg
      viewBox={`-40 -40 ${W + 80} ${H + DEPTH + 120}`}
      className={className}
      role="img"
      aria-label="Map of Bangladesh divided into Karmo's eight sales zones, with routes from the Dhaka head office to each zone"
      onMouseLeave={() => onActive?.(null)}
    >
      <defs>
        <filter id={`${uid}-ground`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id={`${uid}-lift`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#7a1f22" floodOpacity="0.28" />
        </filter>
        <linearGradient id={`${uid}-light`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={`${uid}-active`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E25A5F" />
          <stop offset="1" stopColor="#B93A3F" />
        </linearGradient>
        {Object.entries(TONES).map(([id, [a, b]]) => (
          <linearGradient key={id} id={`${uid}-${id}`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
        ))}
        <clipPath id={`${uid}-land`}>
          {BD_ZONES.map((z) => <path key={z.id} d={z.d} />)}
        </clipPath>
      </defs>

      {/* Ground shadow under the slab. */}
      <g transform={`translate(18 ${DEPTH + 26})`} opacity="0.22" filter={`url(#${uid}-ground)`}>
        {BD_ZONES.map((z) => <path key={z.id} d={z.d} fill="#3b3330" />)}
      </g>

      {/* The slab's side: the outline stacked downward. */}
      {Array.from({ length: DEPTH / 2 }, (_, i) => DEPTH - i * 2).map((dy) => (
        <g key={dy} transform={`translate(0 ${dy})`}>
          {BD_ZONES.map((z) => (
            <path key={z.id} d={z.d} fill={dy > 4 ? "#a79d94" : "#bcb2a8"} stroke={dy > 4 ? "#a79d94" : "#bcb2a8"} strokeWidth="2" />
          ))}
        </g>
      ))}

      {/* Zones. */}
      <g>
        {BD_ZONES.map((z) => {
          const on = active === z.id;
          return (
            <motion.path
              key={z.id}
              d={z.d}
              fill={on ? `url(#${uid}-active)` : `url(#${uid}-${z.id})`}
              stroke="#fff"
              strokeWidth="3"
              strokeLinejoin="round"
              filter={on ? `url(#${uid}-lift)` : undefined}
              animate={reduceMotion ? undefined : { y: on ? -8 : 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              onMouseEnter={() => onActive?.(z.id)}
              onFocus={() => onActive?.(z.id)}
              tabIndex={0}
              aria-label={`${z.name} zone`}
              className="cursor-pointer outline-none"
            />
          );
        })}
        {/* Light across the whole country, under the labels. */}
        <rect x="0" y="0" width={W} height={H} fill={`url(#${uid}-light)`} clipPath={`url(#${uid}-land)`} pointerEvents="none" />
      </g>

      {/* Routes from the head office. */}
      <g fill="none" pointerEvents="none">
        {BD_ZONES.filter((z) => z.id !== "dhaka").map((z, i) => {
          const on = active === z.id;
          const [lx, ly] = labelOf(z);
          return (
            <motion.path
              key={z.id}
              d={route([hx, hy], [lx, ly + 26])}
              stroke={on ? "#D44348" : "#222"}
              strokeOpacity={on ? 0.95 : 0.45}
              strokeWidth={on ? 3.5 : 2.2}
              strokeDasharray="7 7"
              initial={reduceMotion ? false : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.1, delay: 0.25 + i * 0.08, ease: "easeOut" }}
            />
          );
        })}
      </g>

      {/* Zone names with a pin. */}
      <g pointerEvents="none">
        {BD_ZONES.map((z) => {
          const on = active === z.id;
          const [lx, ly] = labelOf(z);
          return (
            <g key={z.id} transform={`translate(${lx} ${ly})`}>
              {z.id !== "dhaka" && <circle cx="0" cy="26" r={on ? 9 : 7} fill={on ? "#fff" : "#D44348"} stroke={on ? "#D44348" : "#fff"} strokeWidth="3" />}
              <text
                textAnchor="middle"
                className="display"
                fontSize={on ? 34 : 28}
                fontWeight="700"
                letterSpacing="2"
                fill={on ? "#fff" : "#2a2422"}
                stroke={on ? "none" : "rgba(255,255,255,0.7)"}
                strokeWidth="5"
                paintOrder="stroke"
              >
                {z.name.toUpperCase()}
              </text>
            </g>
          );
        })}
      </g>

      {/* Head office in Dhaka. */}
      <g transform={`translate(${hx} ${hy})`} pointerEvents="none">
        {!reduceMotion && (
          <motion.circle
            r="16"
            fill="#D44348"
            initial={{ scale: 0.6, opacity: 0.55 }}
            animate={{ scale: 2.6, opacity: 0 }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
          />
        )}
        <path d="M0,0 C-4,-14 -22,-24 -22,-44 a22,22 0 1 1 44,0 C22,-24 4,-14 0,0Z" fill="#D44348" stroke="#fff" strokeWidth="3" />
        <circle cx="0" cy="-44" r="8" fill="#fff" />
      </g>
    </svg>
  );
}
