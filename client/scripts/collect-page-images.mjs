/**
 * Lists the content pictures of every page in the sitemap, for Google's image sitemap.
 * Run it against a running production build after pictures change:
 *   node scripts/collect-page-images.mjs http://localhost:3000
 * A picture counts when it has alt text and is not in the header or footer.
 * Pages that fail a basic check (status, title, description, canonical, one h1, schema) are printed.
 */
import { writeFileSync } from "node:fs";

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const paths = [...new Set([...xml.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1] || "/"))];

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
const pick = (html, re) => decode(html.match(re)?.[1] || "");
const attr = (tag, name) => pick(tag, new RegExp(`\\s${name}="([^"]*)"`));

const out = {};
const seen = new Map(); // picture -> number of pages it is on
const titles = new Map();
let problems = 0;
for (const path of paths) {
  const res = await fetch(base + path, { redirect: "manual" });
  const html = await res.text();
  const body = html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<header[\s\S]*?<\/header>/g, "")
    .replace(/<footer[\s\S]*?<\/footer>/g, "");
  const images = [...body.matchAll(/<img\b[^>]*>/g)].map(([tag]) => ({ src: attr(tag, "src"), alt: attr(tag, "alt") }));
  const content = [...new Set(images.filter((i) => i.alt && i.src.startsWith("/") && !i.src.startsWith("/_next")).map((i) => i.src.split("?")[0]))];
  if (content.length) out[path] = content;
  content.forEach((src) => seen.set(src, (seen.get(src) || 0) + 1));

  const title = pick(html, /<title>([^<]*)<\/title>/);
  const description = pick(html, /<meta name="description" content="([^"]*)"/);
  const canonical = pick(html, /<link rel="canonical" href="([^"]*)"/).replace(/^https?:\/\/[^/]+/, "") || "";
  const notes = [];
  if (res.status !== 200) notes.push(`status ${res.status}`);
  if (!title || title.length > 60) notes.push(`title ${title.length}`);
  if (titles.has(title)) notes.push(`same title as ${titles.get(title)}`);
  titles.set(title, path);
  if (!description || description.length > 155) notes.push(`description ${description.length}`);
  if (canonical !== (path === "/" ? "" : path)) notes.push(`canonical "${canonical}"`);
  const h1 = (body.match(/<h1\b/g) || []).length;
  if (h1 !== 1) notes.push(`h1 ${h1}`);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])["@type"]);
  if (!schemas.length) notes.push("no schema");
  const long = images.filter((i) => i.alt.length > 125).length;
  if (long) notes.push(`${long} long alt`);
  if (notes.length) problems += 1;
  console.log(`${notes.length ? "!" : " "} ${path} | ${title} | ${content.length} pictures | ${schemas.join(",")}${notes.length ? ` | ${notes.join("; ")}` : ""}`);
}
// The certificate seals sit on every page; list them for the homepage only.
for (const path of Object.keys(out)) {
  if (path !== "/") out[path] = out[path].filter((src) => seen.get(src) < paths.length * 0.9);
  if (!out[path].length) delete out[path];
}
writeFileSync(new URL("../src/data/seo/pageImages.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`${paths.length} pages, ${problems} with notes, ${Object.values(out).flat().length} pictures`);
