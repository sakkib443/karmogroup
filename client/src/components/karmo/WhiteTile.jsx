"use client";

import { useEffect, useRef, useState } from "react";

import LazyBackground from "@/components/karmo/LazyBackground";

/**
 * The client's four white fabric pictures as a faint repeating background (29 Dec 2026).
 * The pictures are small, and the sections they sit behind are tall: stretched to cover, the
 * pattern blew up and went soft. Here each is a mirrored tile that repeats at its own size.
 * The parent must be `relative`; put a white wash over it where the section needs one.
 *
 * The repeat is counted from the top of the page, not from the top of each section: two sections
 * with the same fabric, one under the other, then carry one unbroken pattern. Counted from each
 * section's own top, the pattern restarted at the line between them and the join showed
 * (client, 30 Dec 2026).
 */
export const WHITE_TILES = {
  hearts: { src: "/shared/divisions/karmo-white-heart-fleece-tile.webp", size: 1100 },
  quilt: { src: "/shared/divisions/karmo-white-quilt-stitch-tile.webp", size: 900 },
  pebbles: { src: "/shared/divisions/karmo-white-pebble-tile.webp", size: 900 },
  waves: { src: "/shared/divisions/karmo-white-wave-tile.webp", size: 1300 },
};

export default function WhiteTile({ pattern = "quilt", opacity = 0.6, className = "absolute inset-0" }) {
  const t = WHITE_TILES[pattern] || WHITE_TILES.quilt;
  const ref = useRef(null);
  const [top, setTop] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    /* Where this box starts on the page. Sections above grow as their pictures arrive, so it is
       measured again whenever the page changes height. */
    const measure = () => setTop(Math.round(el.getBoundingClientRect().top + window.scrollY));
    measure();
    window.addEventListener("resize", measure);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(document.body);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className={className}>
      <LazyBackground
        src={t.src}
        need={() => t.size}
        className="absolute inset-0"
        style={{
          backgroundSize: `min(${t.size}px, 130vw) auto`,
          backgroundPosition: `center ${-top}px`,
          backgroundRepeat: "repeat",
          opacity,
        }}
      />
    </div>
  );
}
