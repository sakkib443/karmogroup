"use client";

import { useId } from "react";

/**
 * The turning "NO FILLER" seal, drawn once for every place that shows it: the room band on the
 * foam detail pages, and the green chair on Furniture & Upholstery (client, 13 Dec 2026).
 * It fills its parent's width; the parent sets the size and the spot. The turning is
 * .foam-seal-spin in globals.css.
 */
export default function NoFillerRing() {
  /* Its own id, so two seals on one page never share a ring. */
  const ringId = useId();
  return (
    <svg viewBox="0 0 200 200" className="block h-auto w-full" style={{ filter: "drop-shadow(0 2px 10px rgba(0,0,0,0.75))" }}>
      <defs>
        {/* The ring the words run along, starting at the top and going clockwise. */}
        <path id={ringId} fill="none" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0" />
      </defs>
      <g className="foam-seal-spin">
        <text fill="#ffffff" style={{ fontFamily: "var(--font-heading), sans-serif", fontSize: 20, fontWeight: 600, letterSpacing: "0.14em" }}>
          {/* textLength pins the three turns to the ring exactly, whatever face is loaded. */}
          <textPath href={`#${ringId}`} startOffset="0" textLength="462" lengthAdjust="spacingAndGlyphs">
            NO FILLER • NO FILLER • NO FILLER •
          </textPath>
        </text>
      </g>
      {/* The arrow stands still while the words turn around it. */}
      <g stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1="76" y1="100" x2="122" y2="100" />
        <polyline points="107,85 122,100 107,115" />
      </g>
    </svg>
  );
}
