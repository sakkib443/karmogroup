/**
 * The text of the Description panel, one builder per product family. Everything here
 * comes from the catalogue data or copy Karmo supplied; nothing is made up per product.
 * Shape: { title, intro, sections: [{ heading, items: [{ label?, text }] }] }
 */
import { MATTRESS_DESCRIPTIONS } from "./mattressBrochureText";

/** "৳ 2,200 (regular ৳ 3,150)"; empty when the price is not set. */
const priceRow = (now, was) => (now ? (was && was !== now ? `${now} (regular ${was})` : now) : null);
/** "Single 36×75 · Double 48×75 · …" from the mattress size presets (the Custom one left out). */
const mattressSizes = (sizes) => (sizes || []).filter((s) => s.id !== "custom").map((s) => `${s.note} ${s.label}`).join(" · ");

const facts = (rows) => rows.filter(([, text]) => text).map(([label, text]) => ({ label, text }));

/** The comforter range, in the words of the Karmo brochure (owner, 28 Dec 2026). */
export function comforterDescription(product) {
  return {
    title: `KARMO ${product.line}`,
    intro:
      "KARMO Comforter gives you luxury in sensational comfort. It is made with exclusive fabrics and fashionable quilting, giving you a sensational softness and an amazing, comfortable sleep. A sheath of our comforters on a cozy winter morning never felt like home before.",
    sections: [
      {
        heading: "Key Features",
        items: [
          "Used in all seasons, specially for air-conditioned rooms and winter",
          "Soft and comfortable",
          "Anti-allergic and anti-dust",
          "Warmth",
          "Soft fibre padding",
          "Comfortable and hygienic",
          "Washable",
        ].map((text) => ({ text })),
      },
      {
        heading: "Fabric & Filling",
        items: [
          "Comes with 100% polyester microfibre (virgin fibre) or cotton twill",
          "Natural softness and cool sensation",
          "Fragrance-free",
          "Smudge free printing",
          "Buffed up Sunfluorized fabrics",
          "220 GSM (8 oz) microfibre padding",
        ].map((text) => ({ text })),
      },
      {
        heading: "Specifications",
        items: facts([
          ["Brand", "KARMO"],
          ["Product Type", "Comforter"],
          ["Print", product.print],
          ["Outer fabric", "100% polyester microfiber"],
          ["Filling", "220 GSM (8 oz) microfiber padding"],
          ["Season", "All seasons: AC rooms in summer, winter nights"],
          ["Care", "Washable; dry wash recommended"],
          ["Usage", "Home, hotel, hospital, apartments"],
          ["Sold as", "1 piece"],
          ["Price", priceRow(product.now, product.was)],
        ]),
      },
    ],
  };
}

export function foamDescription(product) {
  const c = product.catalogue || {};
  const sections = [];
  if (c.features?.length) sections.push({ heading: "Key Features", items: c.features.map((text) => ({ text })) });
  const specs = [
    ["Brand", "Karmo Foam"],
    ["Grade", c.grade],
    ["Colour", c.color],
    ["Size", c.piece],
    ...(c.technical || []).map((row) => [row.label, row.value]),
    ["Price", priceRow(product.priceLabel || product.now, product.wasLabel || product.was)],
  ];
  sections.push({ heading: "Specifications", items: facts(specs) });
  const sizes = [...(c.setSizes || []), ...(c.bedSizes || [])];
  if (sizes.length) sections.push({ heading: "Sizes", items: sizes.map((text) => ({ text })) });
  return { title: product.title || product.name, intro: c.use || c.note || product.description, sections };
}

export function mattressDescription(product) {
  /* The brochure's words for this mattress; one without a brochure entry lists its layers. */
  const brochure = MATTRESS_DESCRIPTIONS[product.slug];
  const layers = {
    heading: "What's Inside",
    items: (product.build?.layers || []).map((layer) => ({ label: layer.title, text: layer.body })),
  };
  return {
    title: product.name,
    intro: brochure?.intro || product.description,
    sections: [
      ...(brochure?.sections || [layers]),
      {
        heading: "Specifications",
        items: facts([
          ["Brand", "Karmo Matrexx"],
          ["Comfort", product.firmness],
          ["Thickness", product.thickness],
          ["Details", (product.specs || []).join(" · ")],
          ["Sizes (inch)", mattressSizes(product.sizes) || "Standard sizes, or enter your own size above"],
          ["Custom size", "Yes: choose Custom and enter your size in inches"],
          ["Price", product.priceLabel ? `${product.priceLabel} for queen size${product.wasLabel && product.wasLabel !== product.priceLabel ? ` (regular ${product.wasLabel})` : ""}` : null],
        ]),
      },
      ...(!brochure && product.featureBands?.length
        ? [{ heading: "Key Features", items: product.featureBands.map((f) => ({ label: f.title, text: f.body })) }]
        : []),
    ],
  };
}

/** Pillows and cushions, in the words of the Karmo brochure (owner, 28 Dec 2026). */
export function pillowDescription(product, feelLabel) {
  const cushion = product.kind === "cushion";
  const micro = !cushion && product.line === "Plush";
  const about = micro
    ? "Virgin Feathertouch Microfibre: for a rather wholesome feeling, we have brought out a premium segment in our pillows, catering to most corporate hotels, for our customers to enjoy a blissful night. Our microfibres give the best plush sensation you can imagine."
    : "Karmo offers you more than just pillows. We have come a long way in introducing Hollow Conjugated Siliconized Polyester Staple Fibre pillows for the first time in Bangladesh. Our fibres are all hollow, giving seamless absorption and bounce back.";
  return {
    title: product.name,
    intro: [product.summary, about].filter(Boolean).join(" "),
    sections: [
      {
        heading: "Key Features",
        items: [
          "High-quality product",
          micro ? "Virgin micro fibre" : "Made with washable HCS fibre",
          !cushion && "Supports your upper back, neck and head",
          "Durable and fashionable",
          "Comfortable and hygienic for health",
          !cushion && "100% cotton fabric cover",
          "Washable",
        ]
          .filter(Boolean)
          .map((text) => ({ text })),
      },
      {
        heading: "Specifications",
        items: facts([
          ["Brand", "KARMO"],
          ["Line", product.line],
          ["Size", product.size],
          ["Feel", feelLabel],
          ["Sold as", product.pieces > 1 ? `${product.pieces} pieces` : "1 piece"],
          ["Fill", cushion ? "Hollow conjugated fibre" : micro ? "Microfibre" : product.line === "RelaxTime" ? "Hollow fibre" : null],
          ["Shell", cushion ? null : "110 GSM cotton fabric"],
          ["Usage", "Home, hotel, hospital, apartments"],
          ["Price", priceRow(product.now, product.was)],
        ]),
      },
    ],
  };
}
