import sizes from "@/data/imageSizes.json";

const SIZES = sizes as Record<string, Record<string, number>>;
const WIDTHS = [480, 828, 1200]; // the same as in scripts/make-image-sizes.mjs

/**
 * next/image loader: a phone gets the small copy of a picture, a big screen the original.
 * The copies are made ahead by scripts/make-image-sizes.mjs, so the server never resizes anything.
 */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  const file = src.split("?")[0];
  const cut = file.lastIndexOf("/") + 1;
  const bits = SIZES[file.slice(0, cut)]?.[file.slice(cut)] ?? 0;
  const fit = WIDTHS.find((w, i) => w >= width && bits & (1 << i));
  if (!fit) return src;
  const dot = file.lastIndexOf(".");
  return `/_sizes${file.slice(0, dot)}-${file.slice(dot + 1).toLowerCase()}-${fit}.webp`;
}
