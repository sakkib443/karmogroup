/**
 * Brings the brand fonts (src/config/brand.ts) from Google Fonts into our own site, so a page does not wait
 * for two other servers before it can show text. Same files, same look.
 *
 *   node scripts/fetch-brand-fonts.mjs
 *
 * Run it after changing BRAND_FONT, BRAND_FONT_HEADING or BRAND_FONT_BANGLA.
 * Writes public/fonts/brand/*.woff2 and src/app/brand-fonts.css.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const brand = readFileSync("src/config/brand.ts", "utf8");
const get = (name) => brand.match(new RegExp(`const ${name} = '([^']+)'`))[1];
const families = [...new Set(["BRAND_FONT", "BRAND_FONT_HEADING", "BRAND_FONT_BANGLA"].map(get))];
const query = families.map((f) => `family=${f.replace(/\s+/g, "+")}:wght@${get("FONT_WEIGHTS")}`).join("&");

const agent = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36" };
const ok = (r) => { if (!r.ok) throw new Error(`${r.status} ${r.url}`); return r; };
let css = await fetch(`https://fonts.googleapis.com/css2?${query}&display=swap`, { headers: agent }).then(ok).then((r) => r.text());

/* Every price has a ৳, and that one sign pulled in the whole Bangla font (70 KB a weight). A font holding just
   the ৳ comes after it and wins for that sign. */
const bangla = get("BRAND_FONT_BANGLA");
const taka = await fetch(`https://fonts.googleapis.com/css2?family=${bangla.replace(/\s+/g, "+")}:wght@${get("FONT_WEIGHTS")}&text=${encodeURIComponent("৳")}&display=swap`, { headers: agent }).then(ok).then((r) => r.text());
css += taka.replaceAll("@font-face {", "/* taka */\n@font-face {");

rmSync("public/fonts/brand", { recursive: true, force: true });
mkdirSync("public/fonts/brand", { recursive: true });
const names = new Map();
for (const [, subset, family, weight, url] of css.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face \{\s*font-family: '([^']+)';[^}]*?font-weight: (\d+);[^}]*?url\(([^)]+)\)/g)) {
  if (!names.has(url)) names.set(url, `${family.toLowerCase().replace(/\s+/g, "-")}-${subset}-${weight}.woff2`);
}
await Promise.all([...names].map(async ([url, file]) => {
  writeFileSync(`public/fonts/brand/${file}`, Buffer.from(await fetch(url).then(ok).then((r) => r.arrayBuffer())));
  css = css.replaceAll(url, `/fonts/brand/${file}`);
}));
if (css.includes("gstatic")) throw new Error("A font was left on Google's server");
writeFileSync("src/app/brand-fonts.css", `/* Made by scripts/fetch-brand-fonts.mjs. Do not edit by hand. */\n${css}`);
console.log(families.join(", "), "-", names.size, "files");
