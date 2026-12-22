/**
 * Smaller copies of the site's big pictures, so a phone does not download a 2000px file.
 *
 *   node scripts/make-image-sizes.mjs
 *
 * Looks at every picture in public/ that the code mentions and that is heavier than 20 KB, writes a 480, an
 * 828 and a 1200px webp (where the original is clearly wider) under public/_sizes/, and lists them in src/data/imageSizes.json.
 * src/lib/imageLoader.ts reads that list; a picture that is not in it is simply served as it is.
 * Run again after adding pictures: copies that are newer than their original are left alone.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import sharp from "sharp";

const PUBLIC = "public";
const OUT = "public/_sizes";
const WIDTHS = [480, 828, 1200]; /* the same as deviceSizes in next.config.ts */

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const code = walk("src").filter((f) => /\.(jsx?|tsx?|css|json)$/.test(f) && !f.endsWith("imageSizes.json")).map((f) => readFileSync(f, "utf8")).join("\n");

const pictures = walk(PUBLIC)
  .map((f) => f.replaceAll("\\", "/"))
  .filter((f) => !f.startsWith(OUT) && /\.(webp|jpe?g|png)$/i.test(f) && statSync(f).size > 20 * 1024 && code.includes(path.basename(f)));

const TALL = 0.85;
const list = {};
const queue = [...pictures];
let bytes = 0;
async function worker() {
  for (let file; (file = queue.shift()); ) {
    const meta = await sharp(file).metadata();
    if ((meta.pages || 1) > 1 ) continue;
    const src = file.slice(PUBLIC.length);
    const base = OUT + src.replace(/\.\w+$/, "") + "-" + path.extname(src).slice(1).toLowerCase();
    const kept = [];
    for (const width of WIDTHS) {
      /* A wide photo is often cropped to a tall box on a phone, so its height counts too: the copy for a
         480px slot is at least 480 wide AND 408 tall. Long strips (over 3:1) and logos are never cropped that way.
         Where the original is hardly bigger, the phone copy is the same size but packed tighter. */
      const ratio = meta.width / meta.height;
      const px = Math.min(meta.width, Math.round(ratio > 3 || /logo/i.test(src) ? width : Math.max(width, width * TALL * ratio)));
      if (width === 1200 && meta.width < px * 1.2) continue;
      const out = `${base}-${width}.webp`;
      if (!existsSync(out) || statSync(out).mtimeMs < statSync(file).mtimeMs) {
        mkdirSync(path.dirname(out), { recursive: true });
        await sharp(file).rotate().resize({ width: px }).webp({ quality: width === 1200 ? 78 : 72, effort: 5 }).toFile(out);
      }
      /* A copy that is hardly lighter than the original is no use. */
      if (statSync(out).size < statSync(file).size * 0.8) { kept.push(width); bytes += statSync(out).size; } else rmSync(out);
    }
    if (kept.length) list[src] = kept;
  }
}
await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 2) }, worker));
/* { folder: { "name.webp": 5 } }: a bit for each width that has a copy. Kept short, because every page carries it. */
const folders = {};
for (const [src, kept] of Object.entries(list).sort()) {
  const cut = src.lastIndexOf("/") + 1;
  (folders[src.slice(0, cut)] ??= {})[src.slice(cut)] = kept.reduce((bits, w) => bits | (1 << WIDTHS.indexOf(w)), 0);
}
writeFileSync("src/data/imageSizes.json", `{\n${Object.entries(folders).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
console.log(`${Object.keys(list).length} pictures, ${(bytes / 1048576).toFixed(1)} MB of small copies`);
