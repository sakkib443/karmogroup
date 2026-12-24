/**
 * Phone cuts of the hero pictures: the same picture at the same scale, only the part a phone shows.
 *
 *   node scripts/make-phone-crops.mjs
 *
 * A hero is a wide photo in a tall frame on a phone, so the phone shows a middle slice and throws the
 * rest away: more than half of the download was never seen. For each picture below this writes that
 * slice, cut from the very copies scripts/make-image-sizes.mjs makes (same scale, same quality), under
 * public/_sizes/ as <name>-<ext>-p<x>-<480|828|1200|full>.webp, and lists them in src/data/phoneCrops.json.
 * src/lib/phoneCrop.js reads that list; <HeroImage> offers the slice to phones only.
 *
 * x is where the picture is held when the sides are cropped (0 left, 50 centre, 100 right): it must be the
 * same number the page uses, or the slice is not used at all and the phone simply gets the whole picture.
 * The slice is as wide as it is tall (ASPECT), which covers every phone frame the heroes have
 * (see PHONE_MEDIA in src/lib/phoneCrop.js).
 *
 * Run make-image-sizes.mjs first, then this, after changing a hero picture or its x.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const HEROES = [
  /* Home slider: x from src/cms/pages/home.js */
  ["/pages/home/hero/home-hero-foam-1965-v3-lite.webp", 19],
  ["/pages/home/hero/home-hero-mattress-nakshi-kolos-lite.webp", 48],
  ["/pages/home/hero/home-hero-high-resilience-foam-v12.webp", 95],
  ["/pages/home/hero/home-hero-comforter-ivory-mosaic-lite.webp", 88],
  ["/pages/home/hero/home-hero-pillow-airflow-v3.webp", 51],
  ["/pages/home/hero/home-hero-chemicals-warehouse-v3-lite.webp", 84],
  /* Mattress slider: src/data/divisions/mattress.js (centre) */
  ["/pages/mattress/hero/mattress-by-the-serene-shore-v1.webp", 50],
  ["/pages/mattress/hero/mattress-rose-floral-red-bedroom-zoomed.webp", 50],
  /* HomeTex banner: src/data/divisions/hometex.js (centre) */
  ["/pages/hometex/orange-patchwork-comforter-bedroom.webp", 50],
  ["/pages/hometex/hometex-first-sub/woman-asleep-aqua-comforter.webp", 50],
  /* Foam hero: src/components/karmo/division/BedAutomotiveHero.jsx (centre) */
  ["/pages/foam/bed-automotive/hero-final-karmo-bedroom.webp", 50],
];

const PUBLIC = "public";
const OUT = "public/_sizes";
const WIDTHS = [480, 828, 1200]; /* the same as in make-image-sizes.mjs and src/lib/imageLoader.ts */
const TALL = 0.85; /* the same as in make-image-sizes.mjs */
const ASPECT = 1; /* slice width / height */
const FULL_QUALITY = 82; /* the pictures themselves were saved at 74 to 80: a little above, so the slice loses nothing more */

const sizes = JSON.parse(readFileSync("src/data/imageSizes.json", "utf8"));
const list = {};
let bytes = 0;
let whole = 0;

for (const [src, x] of HEROES) {
  const file = PUBLIC + src;
  const meta = await sharp(file).metadata();
  const ratio = meta.width / meta.height;
  const cut = src.lastIndexOf("/") + 1;
  const made = sizes[src.slice(0, cut)]?.[src.slice(cut)] ?? 0;
  const base = OUT + src.replace(/\.\w+$/, "") + "-" + path.extname(src).slice(1).toLowerCase();
  let bits = 0;

  /* One slice for each copy the loader can hand out, and one of the picture itself ("full"). */
  for (const width of [...WIDTHS, "full"]) {
    const i = WIDTHS.indexOf(width);
    if (i >= 0 && !(made & (1 << i))) continue;
    const W = i < 0 ? meta.width : Math.min(meta.width, Math.round(ratio > 3 || /logo/i.test(src) ? width : Math.max(width, width * TALL * ratio)));
    const H = Math.round(W / ratio);
    /* The slice starts on a whole pixel: its width grows a little until (W - cw) * x / 100 is a whole number. */
    let cw = Math.ceil(H * ASPECT);
    while (cw < W && ((W - cw) * x) % 100 !== 0) cw++;
    if (cw > W * 0.9) continue; /* hardly narrower than the picture: no use */
    const left = ((W - cw) * x) / 100;
    const out = `${base}-p${x}-${width}.webp`;
    if (!existsSync(out) || statSync(out).mtimeMs < statSync(file).mtimeMs) {
      mkdirSync(path.dirname(out), { recursive: true });
      const img = sharp(file).rotate();
      if (i >= 0) img.resize({ width: W });
      await img
        .extract({ left, top: 0, width: cw, height: H })
        .webp({ quality: i < 0 ? FULL_QUALITY : width === 1200 ? 78 : 72, effort: i < 0 ? 6 : 5, smartSubsample: i < 0 })
        .toFile(out);
    }
    bits |= 1 << (i < 0 ? WIDTHS.length : i); /* the last bit is the "full" slice */
    bytes += statSync(out).size;
    whole += i < 0 ? statSync(file).size : statSync(`${base}-${width}.webp`).size;
  }
  list[src] = [x, bits];
}

writeFileSync("src/data/phoneCrops.json", `{\n${Object.entries(list).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
console.log(`${Object.keys(list).length} hero pictures, phone slices ${(bytes / 1024).toFixed(0)} KB against ${(whole / 1024).toFixed(0)} KB for the whole pictures`);
