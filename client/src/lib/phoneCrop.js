import crops from "@/data/phoneCrops.json";

/**
 * Phone slices of the hero pictures (made by scripts/make-phone-crops.mjs): the same picture at the same
 * scale, only the part a phone shows.
 *
 * A slice is as wide as it is tall. It is offered only where the hero's frame is never wider than it is
 * tall: a screen up to 450px wide and at least 660px tall. There the hero frames are 520 to 620px tall
 * (home, mattress), or the screen less the header (HomeTex, Foam): at least 450px even while a phone's
 * address bar takes 100px of the screen.
 */
export const PHONE_MEDIA = "(max-width: 450px) and (min-height: 660px)";
export const NOT_PHONE_MEDIA = `not all and ${PHONE_MEDIA}`;

const SLOTS = [480, 828, 1200, "full"]; /* the same as in scripts/make-phone-crops.mjs */

/** The slice of `src` for a wanted width, or null when there is none held at this `x`. */
function sliceUrl(src, x, width) {
  const file = src.split("?")[0];
  const entry = crops[file];
  if (!entry || entry[0] !== x) return null;
  const slot = SLOTS.find((s, i) => (s === "full" || s >= width) && entry[1] & (1 << i));
  if (!slot) return null;
  const dot = file.lastIndexOf(".");
  return `/_sizes${file.slice(0, dot)}-${file.slice(dot + 1).toLowerCase()}-p${x}-${slot}.webp`;
}

/**
 * The phone `srcset` that matches a picture's own: one slice for each width in it, so a phone picks
 * the same sharpness as before and only the unseen sides are left out. Null when a slice is missing.
 */
export function phoneSrcSet(src, x, srcSet) {
  if (typeof src !== "string" || !Number.isFinite(x) || !srcSet) return null;
  const out = [];
  for (const part of srcSet.split(", ")) {
    const width = Number(/ (\d+)w$/.exec(part)?.[1]);
    const url = width ? sliceUrl(src, x, width) : null;
    if (!url) return null;
    out.push(`${url} ${width}w`);
  }
  return out.join(", ");
}

/**
 * Where a hero picture is held when its sides are cropped, as a number (0 left, 50 centre, 100 right).
 * Read from the picture's style ("19% 50%") or its Tailwind class; null when it cannot be told.
 */
export function focusX({ style, position } = {}) {
  if (style?.objectFit === "contain") return null;
  const held = style?.objectPosition;
  if (held != null) {
    if (held === "center") return 50;
    const m = /^(\d+(?:\.\d+)?)% /.exec(held);
    return m ? Number(m[1]) : null;
  }
  return /^object-(center|top|bottom)$/.test(position || "object-center") ? 50 : null;
}
