import Image from "next/image";

// Intrinsic size of public/logo.png and its ink cut. These have to match the
// file: next/image derives the aspect ratio from them, so a stale pair
// silently squashes the artwork rather than failing.
const LOGO_W = 384;
const LOGO_H = 53;

/**
 * The Karmo wordmark. Callers set the height through className; keep `w-auto`
 * so the ratio is preserved.
 *
 * `src` exists because the default artwork is reversed — "KARMO" in red but
 * "GROUP", "Since 1965" and the ® set in white — so it only reads on a dark
 * panel. On a light one, half the wordmark disappears. Keep any light-panel
 * variant in /brand/ next to logo.png so both stay in step if the mark is
 * ever redrawn.
 *
 * `width`/`height` default to that wordmark's size but are overridable,
 * because not every Karmo mark shares its 7.25:1 ratio — `/brand/logo-compact.png`,
 * the short "KARMO" with no "GROUP", is 412x120.
 * Passing a file without its matching pair is the one way to misuse this: the
 * ratio would be wrong and `object-contain` would letterbox it inside a box
 * of the wrong shape rather than complain.
 */
export default function Logo({
  className = "h-9 w-auto",
  priority = false,
  src = "/brand/logo.png",
  width = LOGO_W,
  height = LOGO_H,
  quality = 75,
  sizes = "430px",
  /* Empty when the same logo is already read out beside it (the header's scrolled mark). */
  alt = "Karmo Group logo",
  /* For a mark that only shows after scrolling: loading "eager" with fetchPriority "low" fetches it with
     the page, but after the pictures the visitor sees first (React preloads every other eager picture). */
  loading,
  fetchPriority,
}) {
  return (
    <Image
      src={src}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={width}
      height={height}
      quality={quality}
      sizes={sizes}
      preload={priority}
      loading={priority ? undefined : loading}
      fetchPriority={priority ? undefined : fetchPriority}
      // object-contain is the safety net: if a parent ever squeezes the box,
      // the artwork letterboxes instead of stretching. A distorted logo is
      // much worse than a slightly smaller one.
      className={`object-contain ${className}`}
    />
  );
}
