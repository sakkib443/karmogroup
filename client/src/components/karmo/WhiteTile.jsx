"use client";

import LazyBackground from "@/components/karmo/LazyBackground";

/**
 * The client's four white fabric pictures as a faint repeating background (29 Dec 2026).
 * The pictures are small, and the sections they sit behind are tall: stretched to cover, the
 * pattern blew up and went soft. Here each is a mirrored tile that repeats at its own size.
 * The parent must be `relative`; put a white wash over it where the section needs one.
 */
export const WHITE_TILES = {
  hearts: { src: "/shared/divisions/karmo-white-heart-fleece-tile.webp", size: 1100 },
  quilt: { src: "/shared/divisions/karmo-white-quilt-stitch-tile.webp", size: 900 },
  pebbles: { src: "/shared/divisions/karmo-white-pebble-tile.webp", size: 900 },
  waves: { src: "/shared/divisions/karmo-white-wave-tile.webp", size: 1300 },
};

export default function WhiteTile({ pattern = "quilt", opacity = 0.6, className = "absolute inset-0" }) {
  const t = WHITE_TILES[pattern] || WHITE_TILES.quilt;
  return (
    <LazyBackground
      src={t.src}
      need={() => t.size}
      aria-hidden
      className={className}
      style={{
        backgroundSize: `min(${t.size}px, 130vw) auto`,
        backgroundPosition: "center top",
        backgroundRepeat: "repeat",
        opacity,
      }}
    />
  );
}
