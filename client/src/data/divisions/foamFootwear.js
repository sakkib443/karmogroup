/**
 * Footwear foam: every fact here is from the Karmo Foam Catalogue (pages 18, 19, 20 and 22), sent by
 * the client on 21 Dec 2026. The pictures are the catalogue's own.
 */
const R = "/pages/foam/footwear/range";

/** The four foams of the Footwear menu. `id` is what the menu links to. */
export const footwearRange = [
  {
    id: "peeling-roll",
    name: "Peeling Roll Foam",
    image: `${R}/karmo-peeling-roll-foam.webp`,
    alt: "Rolls of cream and white Karmo peeling foam stacked on a shelf",
  },
  {
    id: "load-bearing",
    name: "Load Bearing High Density Foam",
    image: `${R}/karmo-load-bearing-high-density-foam.webp`,
    alt: "Folded sheets of purple Karmo high density footwear foam",
  },
  {
    id: "visco-elastic",
    name: "Visco Elastic Foam",
    image: `${R}/karmo-visco-elastic-memory-foam.webp`,
    alt: "A hand print slowly fading in cream Karmo memory foam",
  },
  {
    id: "lamination",
    name: "Lamination Foam",
    image: `${R}/karmo-footwear-lamination-roll-foam.webp`,
    alt: "Red fabric bonded to a layer of grey foam, seen from the edge",
  },
];

/** Where each density goes in a shoe. `at`: % of the shoe picture. */
export const footwearCutaway = {
  background: `${R}/foam-sheet-roll.webp`,
  shoe: { src: `${R}/footwear-foam-cross-section.webp`, width: 1600, height: 592 },
  points: [
    { id: "collar", at: [9.4, 15], part: "Collar", density: "Mid density", up: true },
    { id: "tongue", at: [56, 26], part: "Tongue", density: "Low density", up: true },
    { id: "insole", at: [40.6, 71.5], part: "Insole", density: "High density", up: false },
  ],
  traits: ["Closed cell structure", "Load bearing", "Strong cells", "Long lasting"],
};

/** Page 20, "Details of all density foam". `chart` is the colour printed beside the grade. */
const row = (code, d, hardness, range, colour, chart) => ({ code, grade: `D${d}`, density: d, hardness, range, colour, chart });
export const densityRows = [
  row("K00102", 150, 85, "Pure Range", "Ash", "#B92D6C"),
  row("10030A", 100, 80, "Pure Range", "Ash", "#009640"),
  row("10030", 95, 90, "Pure Range", "Black / White", "#009FDA"),
  row("10003", 90, 85, "High Resilience", "Black", "#432874"),
  row("10025A", 85, 80, "High Resilience", "Black / Ash", "#E64437"),
  row("10096A", 70, 95, "High Resilience", "Light blue", "#333333"),
  row("10033A", 65, 80, "High Resilience", "Black / White", "#F8AA48"),
  row("10019", 60, 80, "High Resilience", "White", "#F6EB3D"),
  row("10028", 56, 50, "Pure Range", "Light blue", "#4BA840"),
  row("10008", 54, 80, "High Resilience", "White", "#D4DB2E"),
  row("10029", 40, 80, "Standard Foam", "Black / White", "#27893B"),
  row("10039A", 35, 80, "Standard Foam", "White", "#5F3B22"),
  row("10031", 30, 70, "Standard Foam", "White", "#285F34"),
  row("10082A", 25, 70, "Standard Foam", "Black / White", "#412F76"),
  row("K00113", 21, 60, "High Resilience", "Black / White", "#E94B30"),
  row("10057", 20, 60, "Standard Foam", "Black / White", "#8F2B7D"),
  row("10072B", 16, 70, "Standard Foam", "Black", "#E63975"),
  row("10099", 13, 60, "Standard Foam", "Ash / White", "#161616"),
];
export const densityRanges = ["All", "Pure Range", "High Resilience", "Standard Foam"];
export const densitySizes = {
  picture: { src: `${R}/white-foam-roll.webp`, alt: "A roll of white Karmo footwear foam, part of it unrolled" },
  widths: [
    ["D13–D60", "60″"],
    ["D65–D70", "48″"],
    ["D85–D100", "36″"],
  ],
  thickness: [1, 2, 4, 5, 6, 8, 10, 12, 16, 18, 20, 22],
};

/** Footwear names from the catalogue's "Partners & clients"; the logos are the home page's. */
export const footwearPartners = [
  "apex", "bata", "bay-footwear", "lotto", "step", "pegasus", "bion-footwear", "earth-footwear", "panda-footwear", "hamko-footwear",
  "mk-footwear", "tk-footwear", "leatherx-footwear", "royal-footwear", "italy-footwear", "edison-footwear",
];

/**
 * The four footwear foams, one section each under the two big pictures (client, 22 Dec 2026).
 * Facts from the Karmo Foam Catalogue: page 18 (peeling roll foam and foam lamination), page 19
 * (load bearing high density foam) and page 22 (visco-elastic foam). The words are set again in the
 * site's own type; the pictures are the catalogue's.
 * Each foam opens with its name in the middle, then one of the client's wide foam banners (`banner`: a key
 * of BANNERS in FootwearFoamBanner), then the pictures and the tables (client, 24 Dec 2026).
 * `gallery`: two small pictures under the big one, from the site's other footwear pictures, so no picture shows twice.
 * Under each foam, `pair`: two of that foam's own catalogue pictures side by side, edge to edge, before the
 * next foam starts (client, 24 Dec 2026). `fit: "contain"` shows a cut-out whole; `backdrop` lies behind it.
 * `rows` and `chips` carry the rest of the catalogue page: the shoe parts, every thickness, the footbed layers.
 */
const SIZES = [
  { grade: "D13 – D60", width: "60″" },
  { grade: "D65 – D70", width: "48″" },
  { grade: "D85 – D100", width: "36″" },
];
export const footwearFoams = [
  {
    id: "peeling-roll",
    banner: "footbeds",
    lead: "Peeling roll",
    accent: "foam",
    image: `${R}/karmo-peeling-roll-foam.webp`,
    alt: "Rolls of cream and white Karmo peeling foam",
    badge: "No filler used",
    intro:
      "A continuous foam that speeds up the work and gives comfort. Shoe and fabric makers get the full range of grades for home and trade use, and every roll is pure foam, with no filler.",
    specs: [
      ["Length", "Continuous roll"],
      ["Width", "Up to 60 inch"],
      ["Thickness", "From 1 mm, as you need"],
      ["Density (TDS)", "15 – 120 kg/m³"],
    ],
    listTitle: "Ideal for",
    list: ["Laminated foam sheet", "Printed foam fabric", "Inner jackets", "Helmets", "Bags", "Interiors"],
    gallery: [
      { src: "/pages/foam/footwear/tiles/cream-foam-rolls.webp", alt: "Soft folds of cream and yellow Karmo foam", caption: "Soft foam rolls" },
      { src: "/pages/foam/footwear/banners/white-foam-cells.webp", alt: "Close view of the cells in white Karmo foam", caption: "Pure foam, no filler" },
    ],
    pair: [
      { src: `${R}/peeling-roll-foam-footbeds.webp`, alt: "Foam footbeds in pink, cream, navy and blue", caption: "Foot beds", fit: "contain" },
      { src: `${R}/white-foam-roll.webp`, alt: "A roll of white Karmo foam, part of it unrolled", caption: "Peeled to any thickness" },
    ],
  },
  {
    id: "load-bearing",
    banner: "highResilience",
    lead: "Load bearing",
    accent: "high density foam",
    image: `${R}/karmo-load-bearing-high-density-foam.webp`,
    alt: "Folded sheets of purple Karmo high density footwear foam",
    intro:
      "Karmo leads in specialty foam for footwear. This foam goes in the collar, the tongue and the insole. It is made in several densities, bears load well, is elastic, has a low compression set and high hardness. It adds support, comfort and durability, with a high support factor.",
    specs: [
      ["Length", "1 metre (39.37″) or 1 yard (36″)"],
      ["Width", "36″, 54″ or 60″, by density"],
      ["Thickness", "1 – 22 mm"],
    ],
    sizes: SIZES,
    rows: {
      title: "Where it goes in a shoe",
      items: [
        ["Collar", "Mid density"],
        ["Tongue", "Low density"],
        ["Insole", "High density"],
      ],
    },
    chips: { title: "Thickness we make", items: [1, 2, 4, 5, 6, 8, 10, 12, 16, 18, 20, 22].map((t) => `${t} mm`) },
    listTitle: "Characteristics",
    list: ["High density", "Durable", "Closed cell structure", "Load bearing", "Strong cells"],
    gallery: [
      { src: "/pages/foam/footwear/banners/dark-foam-folds.webp", alt: "Folds of dark high density Karmo foam", caption: "High density foam" },
      { src: "/pages/foam/footwear/tiles/insole-fitting.webp", alt: "Hands fitting a foam insole into a sports shoe at a workbench", caption: "Insole fitting" },
    ],
    pair: [
      { src: `${R}/footwear-foam-cross-section.webp`, alt: "A grey sports shoe cut in half, showing the foam in its collar, tongue and insole", caption: "Cross section of synthetic footwear", fit: "contain", backdrop: `${R}/foam-sheet-roll.webp` },
      { src: `${R}/load-bearing-foam-grey-sheet.webp`, alt: "A curved sheet of grey high density foam", caption: "High density foam sheet" },
    ],
  },
  {
    id: "visco-elastic",
    banner: "highPerformance",
    lead: "Visco elastic",
    accent: "memory foam",
    image: `${R}/karmo-visco-elastic-memory-foam.webp`,
    alt: "A hand print slowly fading in cream Karmo memory foam",
    intro:
      "Memory foam takes the shape of the body and slowly comes back. It has many health benefits, for the body and the mind, thanks to its adaptive, reactive and hypoallergenic nature.",
    specs: [["Thickness", "2 – 22 mm, or any size you need"]],
    sizes: SIZES,
    chips: { title: "Inside a memory foam footbed", items: ["Spandex layer", "Shaping cloth", "8 mm memory foam"] },
    listTitle: "Why memory foam?",
    list: [
      "Less movement at night",
      "Eases aches and pains",
      "Better blood flow",
      "Keeps the spine in line",
      "Less strain on pressure points",
      "Good in every sleeping position",
      "Keeps dust mites down",
      "Hypoallergenic",
    ],
    gallery: [
      { src: `${R}/visco-elastic-memory-foam-footbed.webp`, alt: "A footbed opened into its layers: spandex, shaping cloth and 8 mm memory foam", caption: "Footbed with 8 mm memory foam" },
      { src: `${R}/visco-elastic-pocket-spring-mattress.webp`, alt: "A pillow top pocket spring mattress", caption: "Pillow top pocket spring mattress" /* fills its tile (client, 24 Dec 2026); was fit: "contain" */ },
    ],
    /* The footbed and the mattress sit under the big picture, the two shoe photos fill the wide row (client, 24 Dec 2026). */
    pair: [
      { src: "/pages/foam/footwear/tiles/running-shoe.webp", alt: "A blue running shoe on a pebble beach beside a roll of white foam", caption: "Comfort in every step", pos: "bottom" },
      { src: "/pages/foam/furniture/why/flexible-running-shoe-on-cream-foam-v2.webp", alt: "Hand bending a running shoe to show its flexible foam sole, against soft cream Karmo foam", caption: "Flexible sole" },
    ],
  },
  {
    id: "lamination",
    banner: "lastingComfort",
    lead: "Lamination",
    accent: "foam",
    image: `${R}/karmo-footwear-lamination-roll-foam.webp`,
    alt: "Red fabric bonded to a layer of grey foam, seen from the edge",
    intro:
      "Foam lamination changes the fabric face of the foam. It is often used to make a material stronger or better at its job, to make it waterproof, to add a protective coat, and to join many materials into one composite.",
    specs: [
      ["Base foam", "Karmo peeling roll foam"],
      ["Width", "Up to 60 inch"],
      ["Thickness", "From 1 mm, as you need"],
      ["Density", "15 – 120 kg/m³"],
    ],
    listTitle: "What it does",
    list: ["Waterproofs the material", "Adds a protective coat", "Makes it stronger", "Joins many materials into one"],
    gallery: [
      { src: "/pages/foam/footwear/tiles/sole-layers.webp", alt: "Layers of foam and fabric in a shoe sole", caption: "Shoe layers" },
      { src: "/pages/foam/footwear/banners/red-trainer-cutout.webp", alt: "A red fabric sports shoe with a white foam sole", caption: "Fabric on foam", fit: "contain" },
    ],
    pair: [
      { src: `${R}/peeling-roll-foam-in-bags.webp`, alt: "Navy school bags and a pouch lined with laminated foam", caption: "Bags", fit: "contain" },
      { src: "/pages/foam/footwear/tiles/peeling-rolls.webp", alt: "Rolls of white Karmo peeling foam, stacked", caption: "Laminated on Karmo peeling roll foam" },
    ],
  },
];

/** The words of the footwear bands (Admin → Products → Foam → Footwear page can change them). */
export const footwearTexts = {
  rangeHeading: "Our footwear foams",
  cutawayEyebrow: "Inside the shoe",
  cutawayLine1: "The right density",
  cutawayLine2: "in the right place",
  cutawayBody: "One shoe needs three foams. Karmo load bearing foam comes in the density each part asks for, with support, comfort and a long life.",
  cutawayShoeAlt: "A grey sports shoe cut in half, showing the foam in its collar, tongue and insole",
  chartEyebrow: "Density chart",
  chartHeading: "Every density",
  chartAccent: "we make",
  chartNote: "Sold by the metre (39.37″) or the yard (36″). Need another size? We cut to order.",
  partnersEyebrow: "Partners & clients",
  partnersHeading: "Trusted by",
  partnersAccent: "shoe makers",
};

/** Everything the footwear page shows from this file, as one object ("foam/footwear" in Admin → Products). */
export const footwearContent = {
  slug: "footwear",
  range: footwearRange,
  cutaway: footwearCutaway,
  densityRows,
  densityRanges,
  densitySizes,
  partners: footwearPartners,
  texts: footwearTexts,
};
