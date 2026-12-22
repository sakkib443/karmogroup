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
