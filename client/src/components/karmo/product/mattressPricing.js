/**
 * Client sales calculator — inch-based SFT / CFT quotes per Matrexx SKU.
 * Rates and formulas come from the client's calculator screenshots.
 */

export const DISCOUNT_OPTIONS = [10, 15, 20, 25];

/** The smallest bill (inch), from the client's price list of 16-04-2025: "never billed below 78×36". */
const MIN_BILL = { length: 78, width: 36 };

/** Area threshold for Pillow / Euro Top SFT rate tiers (inch). */
const SFT_TIER = { length: 78, width: 48 };

/**
 * A footprint smaller than 78×36 is billed as 78×36; anything larger is billed at its own size.
 * It goes by area: checking each side alone billed a 72×60 as a 78×36 (found 28 Dec 2026).
 * `listed`: smaller sizes the price list does name, sold at their own price.
 */
function applyMinBill(length, width, listed = []) {
  const long = Math.max(length, width);
  const short = Math.min(length, width);
  if (listed.some(([l, w]) => l === long && w === short)) return { length, width };
  if (length * width < MIN_BILL.length * MIN_BILL.width) {
    return { length: MIN_BILL.length, width: MIN_BILL.width };
  }
  return { length, width };
}

/** The one size under 78×36 on the client's list: 72×36, spring mattresses only. */
const SPRING_LISTED = [[72, 36]];
const SPRING_MIN_NOTE = "Sizes below 78×36 inch are billed as 78×36 inch, except 72×36 inch.";

function quoteSft(length, width, rate) {
  return (length * width) / 144 * rate;
}

function quoteCft(length, width, height, rate) {
  return (length * width * height) / 1728 * rate;
}

/**
 * @typedef {object} PricingRule
 * @property {"sft"|"cft"} mode
 * @property {number} [heightFixed]
 * @property {number} [heightMin]
 * @property {number} [heightMax]
 * @property {number[]} [heightOptions]
 * @property {boolean} [minBill]
 * @property {number[][]} [listedSmall]  sizes under the minimum bill that have their own list price
 * @property {number} [cftRate]
 * @property {{ small: number, large: number }} [sftTiers]  SFT rate up to 78×48 inch / above it
 * @property {Record<string, number>} [heightRates]         SFT rate by height (inch)
 * @property {string[]} notes
 */

/** @type {Record<string, PricingRule>} */
export const PRICING_RULES = {
  "pillow-top-pocket-spring": {
    mode: "sft",
    heightFixed: 12,
    sftTiers: { small: 1500, large: 1350 },
    minBill: true,
    listedSmall: SPRING_LISTED,
    notes: [
      SPRING_MIN_NOTE,
      "Height is fixed at 12 inch.",
      "78×48 inch or smaller — ৳1500 / SFT; larger — ৳1350 / SFT.",
      "Formula: Length × Width ÷ 144 × SFT Price",
    ],
  },
  "euro-top-pocket-spring": {
    mode: "sft",
    heightFixed: 12,
    sftTiers: { small: 1400, large: 1250 },
    minBill: true,
    listedSmall: SPRING_LISTED,
    notes: [
      SPRING_MIN_NOTE,
      "Height is fixed at 12 inch.",
      "78×48 inch or smaller — ৳1400 / SFT; larger — ৳1250 / SFT.",
      "Formula: Length × Width ÷ 144 × SFT Price",
    ],
  },
  "bonnell-spring": {
    mode: "sft",
    heightOptions: [8, 10],
    heightRates: { 8: 500, 10: 610 },
    minBill: true,
    listedSmall: SPRING_LISTED,
    notes: [
      SPRING_MIN_NOTE,
      "8 inch height — ৳500 / SFT; 10 inch height — ৳610 / SFT.",
      "Formula: Length × Width ÷ 144 × SFT Price",
    ],
  },
  king: {
    mode: "cft",
    heightMin: 4,
    heightMax: 12,
    cftRate: 875,
    minBill: true,
    notes: [
      "Height ranges from 4 inch to 12 inch.",
      "৳875 CFT Price.",
      "Sizes below 78×36 inch are billed as 78×36 inch.",
      "Formula: Length × Width × Height ÷ 1728 × CFT Price",
    ],
  },
  prestige: {
    mode: "cft",
    heightMin: 4,
    heightMax: 12,
    cftRate: 950,
    minBill: true,
    notes: [
      "Height ranges from 4 inch to 12 inch.",
      "৳950 CFT Price.",
      "Sizes below 78×36 inch are billed as 78×36 inch.",
      "Formula: Length × Width × Height ÷ 1728 × CFT Price",
    ],
  },
  orthopedic: {
    mode: "cft",
    heightMin: 4,
    heightMax: 12,
    cftRate: 1100,
    minBill: true,
    notes: [
      "Height ranges from 4 inch to 12 inch.",
      "৳1100 CFT Price.",
      "Sizes below 78×36 inch are billed as 78×36 inch.",
      "Formula: Length × Width × Height ÷ 1728 × CFT Price",
    ],
  },
  "imperial-eurotop": {
    mode: "cft",
    heightFixed: 5,
    cftRate: 1200,
    minBill: true,
    notes: [
      "Height is fixed at 5 inch.",
      "৳1200 CFT Price.",
      "Sizes below 78×36 inch are billed as 78×36 inch.",
      "Formula: Length × Width × Height ÷ 1728 × CFT Price",
    ],
  },
};

/** The SFT rate for a footprint and height: by height when the rule lists heights, else by size tier. */
export function sftRateOf(rule, l, w, h) {
  if (rule.heightRates) {
    const rates = rule.heightRates;
    const first = rule.heightOptions?.[0];
    return Number(rates[Number(h)] ?? rates[first] ?? Object.values(rates)[0]) || 0;
  }
  const tiers = rule.sftTiers || {};
  return l * w <= SFT_TIER.length * SFT_TIER.width ? tiers.small : tiers.large;
}

const num = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? undefined : Number(v));
const taka = (n) => `৳${Number(n).toLocaleString("en-IN")}`;

/** Plain-words notes for a rule edited in the admin (the code's own rules keep their notes). */
function notesOf(rule) {
  const out = [];
  if (rule.heightFixed != null) out.push(`Height is fixed at ${rule.heightFixed} inch.`);
  else if (rule.heightOptions?.length) out.push(`Height: ${rule.heightOptions.join(" or ")} inch.`);
  else if (rule.heightMin != null) out.push(`Height ranges from ${rule.heightMin} inch to ${rule.heightMax} inch.`);
  if (rule.mode === "sft") {
    if (rule.heightRates) out.push(Object.entries(rule.heightRates).map(([h, r]) => `${h} inch height — ${taka(r)} / SFT`).join("; ") + ".");
    else if (rule.sftTiers) out.push(`78×48 inch or smaller — ${taka(rule.sftTiers.small)} / SFT; larger — ${taka(rule.sftTiers.large)} / SFT.`);
    if (rule.minBill) out.push(SPRING_MIN_NOTE);
    out.push("Formula: Length × Width ÷ 144 × SFT Price");
  } else {
    out.push(`${taka(rule.cftRate)} CFT Price.`);
    if (rule.minBill) out.push("Sizes below 78×36 inch are billed as 78×36 inch.");
    out.push("Formula: Length × Width × Height ÷ 1728 × CFT Price");
  }
  return out;
}

/**
 * A rule with an admin edit laid over it (Admin → Products → edit → Price). `over` holds only
 * numbers: { cftRate, sftTiers: { small, large }, heightRates: { "8": 500 }, heightFixed,
 * heightMin, heightMax, heightOptions }. No edit → the code's own rule, untouched.
 */
export function withRuleOverride(rule, over) {
  if (!rule || !over || typeof over !== "object" || !Object.keys(over).length) return rule;
  const next = { ...rule };
  const cft = num(over.cftRate);
  if (cft != null && cft > 0) next.cftRate = cft;
  if (over.sftTiers && next.sftTiers) {
    const small = num(over.sftTiers.small);
    const large = num(over.sftTiers.large);
    next.sftTiers = { small: small > 0 ? small : next.sftTiers.small, large: large > 0 ? large : next.sftTiers.large };
  }
  if (Array.isArray(over.heightOptions) && over.heightOptions.length) {
    const opts = [...new Set(over.heightOptions.map(num).filter((h) => h > 0))].sort((a, b) => a - b);
    if (opts.length) next.heightOptions = opts;
  }
  if (over.heightRates && typeof over.heightRates === "object") {
    const rates = {};
    for (const [h, r] of Object.entries({ ...(rule.heightRates || {}), ...over.heightRates })) if (num(r) > 0) rates[h] = num(r);
    if (Object.keys(rates).length) next.heightRates = rates;
  }
  if (rule.heightFixed != null && num(over.heightFixed) > 0) next.heightFixed = num(over.heightFixed);
  if (rule.heightMin != null) {
    const lo = num(over.heightMin);
    const hi = num(over.heightMax);
    if (lo > 0) next.heightMin = lo;
    if (hi > 0) next.heightMax = hi;
    if (next.heightMax < next.heightMin) next.heightMax = next.heightMin;
  }
  next.notes = notesOf(next);
  return next;
}

/** The calculator rule for a SKU; `over` = the product's saved price edit (product.pricing). */
export function getPricingRule(slug, over) {
  return withRuleOverride(PRICING_RULES[slug] || null, over);
}

/** Default height for a SKU (inch). */
export function defaultHeightFor(slug, over) {
  const rule = getPricingRule(slug, over);
  if (!rule) return 8;
  if (rule.heightFixed != null) return rule.heightFixed;
  if (rule.heightOptions?.length) return rule.heightOptions[0];
  if (rule.heightMin != null) return rule.heightMin;
  return 8;
}

/** Inch size chips — height follows the product rule. */
export function sizePresetsFor(slug) {
  const h = defaultHeightFor(slug);

  /* Catalogue Queen base footprint for all SKUs (King list price uses 81×69). */
  return [
    { id: "single", label: "36×75", note: "Single", w: 36, l: 75, h },
    { id: "double", label: "48×75", note: "Double", w: 48, l: 75, h },
    { id: "queen", label: "69×81", note: "Queen", w: 69, l: 81, h },
    { id: "king", label: "72×80", note: "King", w: 72, l: 80, h },
    { id: "custom", label: "Custom", note: "Enter inch", w: 69, l: 81, h },
  ];
}

/**
 * Quote a mattress from the client sales formulas.
 * @returns {{ ok: boolean, base: number, total: number, discountPct: number, billL: number, billW: number, billH: number, rate: number|null, mode: string|null }}
 */
export function quoteMattressPrice(
  slug,
  { length, width, height, discountPct = 0 } = {},
  rule = getPricingRule(slug)
) {
  let l = Math.max(0, Number(length) || 0);
  let w = Math.max(0, Number(width) || 0);
  let h = Math.max(0, Number(height) || 0);

  if (!rule || !l || !w) {
    return {
      ok: false,
      base: 0,
      total: 0,
      discountPct: 0,
      billL: l,
      billW: w,
      billH: h,
      rate: null,
      mode: rule?.mode || null,
    };
  }

  if (rule.heightFixed != null) {
    h = rule.heightFixed;
  } else if (rule.heightOptions?.length) {
    h = rule.heightOptions.reduce((best, opt) =>
      Math.abs(opt - h) < Math.abs(best - h) ? opt : best
    );
  } else {
    if (rule.heightMin != null) h = Math.max(rule.heightMin, h);
    if (rule.heightMax != null) h = Math.min(rule.heightMax, h);
  }

  if (!h) {
    return {
      ok: false,
      base: 0,
      total: 0,
      discountPct: 0,
      billL: l,
      billW: w,
      billH: h,
      rate: null,
      mode: rule.mode,
    };
  }

  if (rule.minBill) {
    ({ length: l, width: w } = applyMinBill(l, w, rule.listedSmall));
  }

  let rate = null;
  let base = 0;
  if (rule.mode === "sft") {
    rate = sftRateOf(rule, l, w, h);
    base = quoteSft(l, w, rate);
  } else {
    rate = rule.cftRate;
    base = quoteCft(l, w, h, rate);
  }

  base = Math.round(base);
  const pct = DISCOUNT_OPTIONS.includes(Number(discountPct))
    ? Number(discountPct)
    : Math.max(0, Number(discountPct) || 0);
  const total = Math.round(base * (1 - pct / 100));

  return {
    ok: true,
    base,
    total,
    discountPct: pct,
    billL: l,
    billW: w,
    billH: h,
    rate,
    mode: rule.mode,
  };
}

/**
 * Scale a catalogue list MRP / offer price by the formula quote vs a reference size.
 * At the reference size, listMrp / listOffer show exactly (e.g. King ৳11,339 / ৳9,622).
 */
export function quoteMattressListPrice(
  slug,
  {
    length,
    width,
    height,
    discountPct = 0,
    listMrp = 0,
    listOffer = 0,
    refLength,
    refWidth,
    refHeight,
  } = {},
  rule = getPricingRule(slug)
) {
  const raw = quoteMattressPrice(slug, {
    length,
    width,
    height,
    discountPct: 0,
  }, rule);
  if (!raw.ok) return { ...raw, discountPct: Number(discountPct) || 0 };

  const mrp = Math.round(Number(listMrp) || 0);
  const offer = Math.round(Number(listOffer) || 0);
  if (!mrp) {
    return quoteMattressPrice(slug, { length, width, height, discountPct }, rule);
  }

  const ref = quoteMattressPrice(slug, {
    length: refLength ?? length,
    width: refWidth ?? width,
    height: refHeight ?? height,
    discountPct: 0,
  }, rule);
  const scale = ref.ok && ref.base ? raw.base / ref.base : 1;
  const base = Math.round(mrp * scale);
  const pct = DISCOUNT_OPTIONS.includes(Number(discountPct))
    ? Number(discountPct)
    : Math.max(0, Number(discountPct) || 0);

  const catalogPct =
    offer && mrp > offer ? Math.round(((mrp - offer) / mrp) * 100) : null;

  let total;
  if (catalogPct != null && pct === catalogPct && offer) {
    total = Math.round(offer * scale);
  } else if (pct > 0) {
    total = Math.round(base * (1 - pct / 100));
  } else {
    total = base;
  }

  return {
    ...raw,
    ok: true,
    base,
    total,
    discountPct: pct,
  };
}
