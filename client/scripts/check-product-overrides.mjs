/**
 * Proof that product overrides (Admin → Products → edit) change nothing until something is
 * saved, and that a saved price change reaches the page, the card and the order quote together.
 *
 *   node scripts/check-product-overrides.mjs snapshot <file>   quote every option, save to <file>
 *   node scripts/check-product-overrides.mjs compare  <file>   quote again (no overrides) and diff
 *   node scripts/check-product-overrides.mjs override          a test override on a throw-away
 *                                                              copy: page, card and quote move together
 *
 * "Every option" = every mattress and foam product × every preset size × every height its rule
 * allows, a few custom sizes, every sit/back piece and half-set, every pillow and comforter — run
 * through the same function /api/catalogue-quote answers the order server with.
 * Also: chemicals section pages, the /chemicals cards, the footwear page, the shared bands
 * ("All <category> pages") and the pillow size chips — unchanged with nothing saved; a saved
 * edit reaches them (override mode).
 * Reads code only; no database, no network.
 */
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "..", "src");
const jiti = createJiti(import.meta.url, { alias: { "@": src }, jsx: true, extensions: [".js", ".mjs", ".cjs", ".ts", ".tsx", ".mts", ".cts", ".json", ".jsx"] });
const load = (p) => jiti.import(path.join(src, p));

const mode = process.argv[2] || "compare";
const file = process.argv[3] || path.join(here, "..", ".product-quote-baseline.json");

const mattressData = await load("components/karmo/product/productDetailData.js");
const foamData = await load("components/karmo/product/foamProductDetailData.js");
const pillowData = await load("components/karmo/product/pillow/pillowDetailData.js");
const comforterData = await load("components/karmo/product/comforter/comforterDetailData.js");
const mattressPricing = await load("components/karmo/product/mattressPricing.js");
const foamPricing = await load("components/karmo/product/foamPricing.js");
const cq = await load("components/karmo/product/catalogueQuote.js");

/* The new shared quote (after the change); absent in the baseline run. */
let lineMod = null;
try { lineMod = await load("components/karmo/product/catalogueQuoteLine.js"); } catch { lineMod = null; }
let ovMod = null;
try { ovMod = await load("components/karmo/product/productOverrides.js"); } catch { ovMod = null; }

/* The quote route's logic as it stood before overrides (app/api/catalogue-quote/route.ts). */
function legacyQuoteLine(line) {
  const slug = String(line?.slug || "");
  const division = String(line?.division || "").toLowerCase();
  const sized = () => ({ width: Number(line.dims?.width) || 0, length: Number(line.dims?.length) || 0, height: Number(line.dims?.height) || 0 });
  if (!division || division === "mattress") {
    const product = mattressData.getMattressProductDetail(slug);
    if (product) {
      const q = cq.quoteMattressUnit(product, sized());
      return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name: product.name, division: product.division, mattress: true };
    }
  }
  if (!division || ["hometex", "fiber_pillow", "pillow", "comforter"].includes(division)) {
    const pillow = pillowData.getPillowProductDetail(slug);
    if (pillow && division !== "comforter") {
      const q = pillowData.quotePillowUnit(pillow);
      return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, weightKg: pillowData.pillowWeightKg(pillow) };
    }
    const comforter = comforterData.getComforterProductDetail(slug);
    if (comforter) {
      const q = comforterData.quoteComforterUnit(comforter);
      return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, weightKg: comforterData.COMFORTER_WEIGHT_KG };
    }
  }
  if (!division || division === "foam") {
    const product = foamData.getFoamProductDetail(slug);
    if (product) {
      const option = String(line.option || "");
      const piece = Object.hasOwn(cq.FOAM_PIECES, option);
      const part = piece || Object.hasOwn(cq.FOAM_SET_PARTS, option) ? option : "";
      const dims = sized();
      const q = piece ? cq.quoteFoamPiece(product, part) : part ? cq.quoteFoamPart(product, part) : cq.quoteFoamUnit(product, dims);
      const weightKg = cq.foamWeightKg(product, part ? { option: part } : dims);
      const combo = !part && String(line.size || "").startsWith(cq.COMBO_LABEL);
      const name = product.offers?.[combo ? "combo" : "set"].title || product.name;
      return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name, division: product.division, weightKg };
    }
  }
  return { ok: false, unit: 0, mrp: 0, name: "", division: "" };
}

const quoteLine = (line, overrides) => (lineMod ? lineMod.quoteCatalogueLine(line, overrides || {}) : legacyQuoteLine(line));

function heightsOf(rule, fallback) {
  if (!rule) return [fallback];
  if (rule.heightFixed != null) return [rule.heightFixed];
  if (rule.heightOptions?.length) return rule.heightOptions;
  const out = [];
  for (let h = rule.heightMin; h <= rule.heightMax; h += 1) out.push(h);
  return out.length ? out : [fallback];
}
const CUSTOM = [[30, 60], [36, 72], [70, 84], [84, 96]];

function allLines() {
  const lines = [];
  for (const slug of mattressData.getMattressProductSlugs()) {
    const p = mattressData.getMattressProductDetail(slug);
    const rule = mattressPricing.getPricingRule(slug);
    for (const h of heightsOf(rule, p.defaultHeight)) {
      for (const s of p.sizes) lines.push({ slug, division: "mattress", dims: { width: s.w, length: s.l, height: h } });
      for (const [w, l] of CUSTOM) lines.push({ slug, division: "mattress", dims: { width: w, length: l, height: h } });
    }
  }
  for (const slug of [...foamData.getFoamProductSlugs(), ...foamData.getContourFoamSlugs()]) {
    const p = foamData.getFoamProductDetail(slug);
    const rule = foamPricing.getFoamPricingRule(slug);
    for (const h of heightsOf(rule, p.defaultHeight || 4)) {
      for (const s of p.sizes || []) lines.push({ slug, division: "foam", dims: { length: s.l, width: s.w, height: h } });
      for (const [w, l] of CUSTOM) lines.push({ slug, division: "foam", dims: { length: l, width: w, height: h } });
    }
    lines.push({ slug, division: "foam", dims: { length: 72, width: 48, height: 4 }, size: `${cq.COMBO_LABEL} 72×48` });
    for (const option of [...Object.keys(cq.FOAM_PIECES), ...Object.keys(cq.FOAM_SET_PARTS)]) lines.push({ slug, division: "foam", option });
  }
  for (const slug of pillowData.getPillowProductSlugs()) lines.push({ slug, division: "fiber_pillow" });
  for (const slug of comforterData.getComforterProductSlugs()) lines.push({ slug, division: "hometex" });
  return lines;
}

const key = (l) => JSON.stringify(l);
const round = (v) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "number" ? Math.round(x * 1e6) / 1e6 : x)));

if (mode === "snapshot") {
  const out = {};
  for (const l of allLines()) out[key(l)] = round(quoteLine(l));
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`Saved ${Object.keys(out).length} quotes to ${file}`);
} else if (mode === "compare") {
  const before = JSON.parse(fs.readFileSync(file, "utf8"));
  const lines = [...new Map(allLines().map((l) => [key(l), l])).values()];
  let diffs = 0;
  for (const l of lines) {
    const now = round(quoteLine(l, {}));
    const was = before[key(l)];
    if (JSON.stringify(now) !== JSON.stringify(was)) {
      diffs += 1;
      if (diffs <= 10) console.log("DIFF", key(l), "\n  before", JSON.stringify(was), "\n  after ", JSON.stringify(now));
    }
  }
  const missing = Object.keys(before).length - lines.length;
  console.log(`${lines.length} quotes compared${lineMod ? " (through catalogueQuoteLine with no overrides)" : ""}: ${diffs} differences${missing ? `, ${missing} lines missing` : ""}`);
  /* The pages: every product object with an empty override is the code's own object. */
  if (ovMod) {
    let pageDiffs = 0;
    const all = [
      ...mattressData.getMattressProductSlugs().map((s) => mattressData.getMattressProductDetail(s)),
      ...[...foamData.getFoamProductSlugs(), ...foamData.getContourFoamSlugs()].map((s) => foamData.getFoamProductDetail(s)),
      ...pillowData.getPillowProductSlugs().map((s) => pillowData.getPillowProductDetail(s)),
      ...comforterData.getComforterProductSlugs().map((s) => comforterData.getComforterProductDetail(s)),
    ];
    for (const p of all) {
      if (JSON.stringify(ovMod.applyProductOverride(p, undefined)) !== JSON.stringify(p)) pageDiffs += 1;
      if (JSON.stringify(ovMod.applyProductOverride(p, {})) !== JSON.stringify(p)) pageDiffs += 1;
    }
    console.log(`${all.length} product pages with no override: ${pageDiffs} differences`);
    if (pageDiffs) process.exitCode = 1;

    /* The pages added on 22 Dec 2026: chemicals sections, the /chemicals cards, the footwear page,
       the shared bands and the pillow size chips — with nothing saved, each is the code's own object. */
    const chem = await load("data/divisions/chemicalSections.js");
    const chemDiv = (await load("data/divisions/chemicals.js")).default;
    const foot = await load("data/divisions/foamFootwear.js");
    const bands = await load("components/karmo/product/productBands.js");
    const pages = [
      ...chem.chemicalSections.map((c) => ["chemicals", c]),
      ["chemicals", { slug: "offers", ...chemDiv.products }],
      ["foam", foot.footwearContent],
      ...all.map((p) => [p.division === "mattress" ? "mattress" : p.division === "foam" ? "foam" : p.family ? "pillow" : "comforter", p]),
    ];
    let extraDiffs = 0;
    for (const [cat, p] of pages) {
      for (const ov of [{}, { "other/thing": { name: "x" } }]) {
        if (ovMod.editedPage(p, ov, cat) !== p) { extraDiffs += 1; console.log("DIFF editedPage", cat, p.slug); }
      }
      if (ovMod.withPillowSizePrices(p, {}) !== p) extraDiffs += 1;
      for (const key of Object.keys(bands.BANDS[cat] || {})) {
        if (JSON.stringify(bands.bandOf(p, cat, key)) !== JSON.stringify(bands.BANDS[cat][key])) { extraDiffs += 1; console.log("DIFF band", cat, key); }
      }
    }
    const layers = await load("components/karmo/product/mattressLayers.js");
    for (const slug of mattressData.getMattressProductSlugs()) if (layers.layersForProduct(slug, undefined) !== layers.layersFor(slug)) extraDiffs += 1;
    console.log(`${pages.length} pages (chemicals, footwear, shared bands, pillow chips) with nothing saved: ${extraDiffs} differences`);
    if (extraDiffs) process.exitCode = 1;
  }
  if (diffs || missing) process.exitCode = 1;
} else if (mode === "override") {
  if (!lineMod || !ovMod) throw new Error("Run after the override change");
  const { applyProductOverride, overrideKey, cardWithOverride } = ovMod;
  const checks = [];
  const check = (label, ok, detail) => { checks.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`); };

  /* Mattress King: new catalogue MRP/offer at Queen, plus a new CFT rate. */
  const king = mattressData.getMattressProductDetail("king");
  const ov = { [overrideKey("mattress", "king")]: { name: "Test King", mrp: 20000, price: 17000, pricing: { cftRate: 1000 } } };
  const page = applyProductOverride(king, ov[overrideKey("mattress", "king")]);
  const queen = page.sizes.find((s) => s.id === "queen");
  const pageQ = cq.quoteMattressUnit(page, { width: queen.w, length: queen.l, height: queen.h });
  const routeQ = quoteLine({ slug: "king", division: "mattress", dims: { width: queen.w, length: queen.l, height: queen.h } }, ov);
  const plainQ = quoteLine({ slug: "king", division: "mattress", dims: { width: queen.w, length: queen.l, height: queen.h } }, {});
  check("mattress page price at Queen = the new offer", pageQ.total === 17000, `page ${pageQ.total}`);
  check("order quote = page price", routeQ.unit === pageQ.total && routeQ.mrp === pageQ.base, `quote ${routeQ.unit}/${routeQ.mrp}`);
  check("order quote carries the new name", routeQ.name === "Test King", routeQ.name);
  check("without the override the quote is back to the code", plainQ.unit !== routeQ.unit, `plain ${plainQ.unit}`);
  const big = { width: 72, length: 80, height: 8 };
  const pageBig = cq.quoteMattressUnit(page, big);
  const routeBig = quoteLine({ slug: "king", division: "mattress", dims: big }, ov);
  check("custom size: page = quote", pageBig.total === routeBig.unit, `${pageBig.total} / ${routeBig.unit}`);
  const card = cardWithOverride({ id: "king", name: king.name, now: king.priceLabel, was: king.wasLabel }, ov[overrideKey("mattress", "king")]);
  check("mattress card shows the new name and price", card.name === "Test King" && card.now === "৳ 17,000" && card.was === "৳ 20,000", `${card.name} ${card.now} ${card.was}`);

  /* A mattress with no list price: the rate itself moves the price. */
  const rateOnly = applyProductOverride(king, { mrp: 0, price: 0, pricing: { cftRate: 1000 } });
  const r1 = cq.quoteMattressUnit(rateOnly, { width: 36, length: 78, height: 6 });
  const r2 = quoteLine({ slug: "king", division: "mattress", dims: { width: 36, length: 78, height: 6 } }, { [overrideKey("mattress", "king")]: { mrp: 0, price: 0, pricing: { cftRate: 1000 } } });
  check("new CFT rate: page = quote", r1.total === r2.unit && r1.ok, `${r1.total} / ${r2.unit}`);
  check("new CFT rate is used (36×78×6 ÷ 1728 × ৳1000, no list price, no discount)", r1.base === Math.round((36 * 78 * 6) / 1728 * 1000), `base ${r1.base}`);

  /* Foam piece price and a foam list price. */
  const fov = { [overrideKey("foam", "combo-280")]: { piecePrices: { sit_pc: 450, back_pc: 300 }, price: 6000, mrp: 7000 } };
  const foam = applyProductOverride(foamData.getFoamProductDetail("combo-280"), fov[overrideKey("foam", "combo-280")]);
  check("foam sit piece: page = quote = 450", cq.quoteFoamPiece(foam, "sit_pc").total === 450 && quoteLine({ slug: "combo-280", division: "foam", option: "sit_pc" }, fov).unit === 450);
  const fq = foam.sizes.find((s) => s.id === "queen");
  const fPage = cq.quoteFoamUnit(foam, { length: fq.l, width: fq.w, height: fq.h });
  const fRoute = quoteLine({ slug: "combo-280", division: "foam", dims: { length: fq.l, width: fq.w, height: fq.h } }, fov);
  check("foam sofa-set size: page = quote = new offer", fPage.total === 6000 && fRoute.unit === 6000, `${fPage.total} / ${fRoute.unit}`);

  /* Pillow and comforter: fixed prices. */
  const pslug = pillowData.getPillowProductSlugs()[0];
  const pov = { [overrideKey("pillow", pslug)]: { price: 999 } };
  const pillow = applyProductOverride(pillowData.getPillowProductDetail(pslug), pov[overrideKey("pillow", pslug)]);
  check("pillow: page = quote = 999", pillow.price === 999 && quoteLine({ slug: pslug, division: "fiber_pillow" }, pov).unit === 999);
  const cslug = comforterData.getComforterProductSlugs()[0];
  const cov = { [overrideKey("comforter", cslug)]: { price: 4444, mrp: 5555 } };
  const cRoute = quoteLine({ slug: cslug, division: "hometex" }, cov);
  check("comforter: quote = 4444 (MRP 5555)", cRoute.unit === 4444 && cRoute.mrp === 5555, `${cRoute.unit}/${cRoute.mrp}`);

  /* Uploaded media: stored as /api/media/<id>, shown from the API. */
  const media = applyProductOverride(king, { cover: "/api/media/0123456789abcdef01234567" });
  check("uploaded cover is served from the database (API media URL)", /\/api\/media\/0123456789abcdef01234567$/.test(media.cover), media.cover);

  /* Shared bands ("<category>/all"): every page of the category, a product's own band edit wins, prices untouched. */
  const { editedPage, withPillowSizePrices } = ovMod;
  const bands = await load("components/karmo/product/productBands.js");
  const layers = await load("components/karmo/product/mattressLayers.js");
  const shared = {
    [overrideKey("mattress", "all")]: { bands: { firmness: { heading: "Pick your feel" }, promise: { items: [{ src: "/x.webp", scale: 1, title: "Free pillow", note: "With every mattress" }] } } },
    [overrideKey("mattress", "prestige")]: { bands: { firmness: { heading: "Prestige feel" } } },
  };
  const kingPage = editedPage(king, shared, "mattress");
  const prestigePage = editedPage(mattressData.getMattressProductDetail("prestige"), shared, "mattress");
  check("all mattress pages: King shows the shared heading", bands.bandOf(kingPage, "mattress", "firmness").heading === "Pick your feel");
  check("all mattress pages: the other firmness words stay", bands.bandOf(kingPage, "mattress", "firmness").eyebrow === "Find your feel");
  check("all mattress pages: promise strip replaced on King", bands.bandOf(kingPage, "mattress", "promise").items[0].title === "Free pillow");
  check("a product's own band edit beats the shared one (Prestige)", bands.bandOf(prestigePage, "mattress", "firmness").heading === "Prestige feel");
  check("Prestige still gets the shared promise strip", bands.bandOf(prestigePage, "mattress", "promise").items[0].title === "Free pillow");
  const kq = quoteLine({ slug: "king", division: "mattress", dims: { width: queen.w, length: queen.l, height: queen.h } }, shared);
  check("shared bands change no price", kq.unit === plainQ.unit && kq.mrp === plainQ.mrp, `${kq.unit}`);
  const foamShared = editedPage(foamData.getFoamProductDetail("combo-280"), { [overrideKey("foam", "all")]: { bands: { testing: { accent: "Made in BD." } } } }, "foam");
  check("all foam pages: the testing band words", bands.bandOf(foamShared, "foam", "testing").accent === "Made in BD." && bands.bandOf(foamShared, "foam", "testing").heading === "Factory tested.");
  const lay = layers.layersForProduct("king", { lead: "New lead", items: [{ title: "Top quilt", note: "" }] });
  check("layer band: new lead and first layer name, drawing kept", lay.lead === "New lead" && lay.layers[0].title === "Top quilt" && lay.layers[0].note === layers.layersFor("king").layers[0].note && lay.layers.length === layers.layersFor("king").layers.length && lay.layers[0].mat === layers.layersFor("king").layers[0].mat);
  check("order & contact band: only filled words replace Site content", JSON.stringify(bands.orderContactOver({ orderTitle: "How to make", sendLabel: "Send" }, { orderTitle: "", sendLabel: "Ask now", hidden: false })) === JSON.stringify({ orderTitle: "How to make", sendLabel: "Ask now" }));

  /* Pillow size chips: a sibling's edited price (as typed in the editor) is on the chip. */
  const pp = pillowData.getPillowProductDetail(pslug);
  const sib = (pp.sizes || []).find((x) => x.slug !== pslug);
  if (sib) {
    const chips = withPillowSizePrices(pp, { [overrideKey("pillow", sib.slug)]: { price: 777 }, [overrideKey("pillow", pslug)]: { price: 999 } });
    check("pillow size chips carry the edited prices (sibling and itself)", chips.sizes.find((x) => x.slug === sib.slug).price === 777 && chips.sizes.find((x) => x.slug === pslug).price === 999);
  }

  /* Chemicals section, /chemicals cards, footwear page. */
  const chem = await load("data/divisions/chemicalSections.js");
  const poly = editedPage(chem.getChemicalSection("polyurethane"), { [overrideKey("chemicals", "polyurethane")]: { banner: { line2: "& more", items: ["TDI"] } } }, "chemicals");
  check("chemicals section: new heading line and chips, picture kept", poly.banner.line2 === "& more" && poly.banner.items.length === 1 && poly.banner.src === chem.getChemicalSection("polyurethane").banner.src);
  const chemDiv = (await load("data/divisions/chemicals.js")).default;
  const offers = editedPage({ slug: "offers", ...chemDiv.products }, { [overrideKey("chemicals", "offers")]: { items: [{ id: "x", category: "adhesives", name: "Karmo Super 1L", image: "/a.webp", alt: "", was: null, now: "৳ 650" }] } }, "chemicals");
  check("/chemicals cards: list replaced, heading kept", offers.items.length === 1 && offers.items[0].now === "৳ 650" && offers.headingLead === chemDiv.products.headingLead);
  const foot = await load("data/divisions/foamFootwear.js");
  const fw = editedPage(foot.footwearContent, { [overrideKey("foam", "footwear")]: { texts: { chartAccent: "in Bangladesh" }, densitySizes: { thickness: [1, 2] } } }, "foam");
  check("footwear page: chart words and thickness, the rest kept", fw.texts.chartAccent === "in Bangladesh" && fw.texts.chartHeading === "Every density" && fw.densitySizes.thickness.length === 2 && fw.densitySizes.widths.length === 3 && fw.densityRows.length === foot.densityRows.length);

  /* Editor: what a CFT rate really changes, worked out live. */
  const schema = await load("components/admin/products/editor/schema.ts");
  const ep = schema.editorProduct("mattress", "king");
  const cft = ep.sections.find((x) => x.key === "price").fields.find((f) => f.path === "pricing.cftRate");
  if (cft) {
    const withMrp = cft.note(ep.original);
    const noMrp = cft.note({ ...ep.original, mrp: 0, price: 0 });
    check("editor: with an MRP the CFT rate is flagged as changing no price", withMrp?.tone === "warn", withMrp?.text?.slice(0, 50));
    check("editor: without an MRP the rate sets every price", noMrp?.tone === "info" && /sets the price/.test(noMrp.text), noMrp?.text?.slice(0, 50));
  }
  const allEp = schema.editorProduct("mattress", "all");
  check("editor: All mattress pages has its sections and a preview list", allEp?.kind === "all" && allEp.sections.length >= 5 && allEp.previews.length === mattressData.getMattressProductSlugs().length);
  check("editor: chemicals, cards and footwear open", ["polyurethane", "offers"].every((x) => schema.editorProduct("chemicals", x)) && schema.editorProduct("foam", "footwear")?.kind === "footwear");
  check("editor: an unchanged form saves nothing (King, All, footwear, chemicals)", [ep, allEp, schema.editorProduct("foam", "footwear"), schema.editorProduct("chemicals", "evergain")].every((e) => Object.keys(schema.diffProduct(e.original, JSON.parse(JSON.stringify(e.original)))).length === 0));

  const failed = checks.filter((c) => !c).length;
  console.log(`${checks.length - failed}/${checks.length} checks passed`);
  if (failed) process.exitCode = 1;
}

/*
 * live: what the website and the admin would show right now, reading the saved edits from a
 * running API (NEXT_PUBLIC_API_URL) through the same server module the pages use. Used by
 * backend/scripts/check-product-content.ts against a throw-away database.
 *   NEXT_PUBLIC_API_URL=http://127.0.0.1:5999/api node scripts/check-product-overrides.mjs live
 */
if (mode === "live") {
  const { getProductOverrides } = await load("components/karmo/product/productOverridesServer.js");
  const { applyProductOverride, overrideFor, cardsWithOverrides } = ovMod;
  const catalogue = await load("components/admin/products/catalogue.ts");
  const mattressDiv = (await load("data/divisions/mattress.js")).default;
  const overrides = await getProductOverrides();
  const king = applyProductOverride(mattressData.getMattressProductByPageSlug("karmo-king-mattress"), overrideFor(overrides, "mattress", "king"));
  const queen = king.sizes.find((s) => s.id === "queen");
  const page = cq.quoteMattressUnit(king, { width: queen.w, length: queen.l, height: queen.h });
  const card = cardsWithOverrides(mattressDiv.products.items, overrides, "mattress").find((i) => i.id === "king");
  const quote = lineMod.quoteCatalogueLine({ slug: "king", division: "mattress", dims: { width: queen.w, length: queen.l, height: queen.h } }, overrides);
  const admin = catalogue.mattressProducts(overrides).find((r) => r.slug === "king");
  const piece = lineMod.quoteCatalogueLine({ slug: "combo-280", division: "foam", option: "sit_pc" }, overrides);
  console.log(JSON.stringify({
    keys: Object.keys(overrides),
    page: { name: king.name, price: page.total, mrp: page.base, cover: king.cover },
    card: { name: card.name, now: card.now, was: card.was, image: card.image },
    quote: { name: quote.name, unit: quote.unit, mrp: quote.mrp },
    admin: { name: admin.name, price: admin.price, mrp: admin.mrp },
    foamSitPiece: piece.unit,
    bands: (() => {
      const bands = ovMod.editedPage(mattressData.getMattressProductDetail("prestige"), overrides, "mattress").bands || {};
      const kingBands = ovMod.editedPage(mattressData.getMattressProductDetail("king"), overrides, "mattress").bands || {};
      return { prestigeFirmness: bands.firmness?.heading || null, kingFirmness: kingBands.firmness?.heading || null };
    })(),
    chemicals: await (async () => {
      const chem = await load("data/divisions/chemicalSections.js");
      return ovMod.editedPage(chem.getChemicalSection("evergain"), overrides, "chemicals").banner.line2;
    })(),
    footwear: await (async () => {
      const foot = await load("data/divisions/foamFootwear.js");
      return ovMod.editedPage(foot.footwearContent, overrides, "foam").range[0].name;
    })(),
  }));
}
