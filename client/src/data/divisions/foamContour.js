/**
 * Bed & Automotive: the contour design foams, grouped by design (client, 17 Dec 2026).
 * The designs run in the menu's order (client, 21 Dec 2026); the foams in each one follow the client's own contour sheet.
 *
 * PRICE: the client's price list of 30 Dec 2026, in PRICES below: one set (5 seat + 5 back), one seat
 * piece, one back piece. The card, the buy box, the cart and the order check all follow. A foam left
 * out of PRICES says "Price on call" and Order Now sends a request to the desk.
 */
const IMG = "/products/foam/contour";

/* `base`: the set-foam grade whose catalogue facts (density and so on) this foam shares.
   The sheet names the ash foam only "Karmo"; the catalogue's one ash grade is Poly. */
const GRADES = {
  1965: { name: "Karmo 1965", colour: "Bright Yellow", base: "combo-1965", tint: ["#f9e9a6", "#e2b400"] },
  "4g": { name: "Karmo 4G", colour: "Olive", base: "combo-4g", tint: ["#e3e6cf", "#8a9160"] },
  2001: { name: "Karmo 2001", colour: "Purple", base: "combo-2001", tint: ["#e4def2", "#8d80bd"] },
  280: { name: "Karmo 280", colour: "Pink", base: "combo-280", tint: ["#fbdcdf", "#e8707f"] },
  ash: { name: "Karmo Ash", colour: "Ash", base: "poly", tint: ["#eceae7", "#a5a09a"] },
};

/* [set, seat piece, back piece] in taka, as the list prints them.
   Chattogram 2001: the list says 9,510 for the set though its pieces add up to 13,740; the client
   chose to keep the list's figure (30 Dec 2026). */
const PRICES = {
  "contour-chattogram-2001": [9510, 1623, 1125],
  "contour-chattogram-4g": [17290, 2042, 1416],
  "contour-chattogram-280": [11125, 1314, 911],
  "contour-chattogram-ash": [9510, 1123, 779],
  "contour-sylhet-2001": [12795, 1435, 1124],
  "contour-sylhet-280": [10350, 1161, 909],
  "contour-sylhet-ash": [8850, 993, 777],
  "contour-dhaka-ash": [9450, 1134, 756],
  "contour-dhaka-280": [11060, 1327, 885],
  "contour-dhaka-2001": [13660, 1639, 1093],
  "contour-karmo-1965": [16885, 2185, 1192],
  "contour-karmo-4g": [15585, 2017, 1100],
  "contour-karmo-2001": [12385, 1603, 874],
  "contour-catalogue-1965": [18920, 2185, 1599],
  "contour-catalogue-4g": [17465, 2017, 1476],
  "contour-catalogue-2001": [13880, 1603, 1173],
};

const priced = (id) => {
  const [set, seat, back] = PRICES[id] || [];
  return set ? { now: `৳ ${set.toLocaleString("en-US")}`, pieceOwn: { sit_pc: seat || 0, back_pc: back || 0 } } : {};
};

const DESIGNS = [
  { id: "chattogram", name: "Chattogram", grades: ["2001", "4g", "280", "ash"] },
  { id: "sylhet", name: "Sylhet", grades: ["2001", "280", "ash"] },
  { id: "dhaka", name: "Dhaka", grades: ["ash", "280", "2001"] },
  { id: "karmo", name: "Karmo", grades: ["1965", "4g", "2001"] },
  { id: "catalogue", name: "Catalogue", grades: ["1965", "4g", "2001"] },
];

const toItem = (design, key) => {
  const g = GRADES[key];
  const id = `contour-${design.id}-${key}`;
  const pic = `${IMG}/${design.id}-${key}`;
  return {
    id,
    category: "bed-automotive",
    name: `${design.name} Design Foam – ${g.name}`,
    shortName: `${design.id.slice(0, 3)}-${key}`,
    href: `/foam/${id}`,
    /* The client's own pictures: each foam standing in a room (21 Dec 2026). */
    image: `${pic}-cover-room.webp`,
    alt: `Karmo contour seat foam, ${design.name} design, ${g.name} in ${g.colour.toLowerCase()}`,
    line: `Contour design foam · ${design.name} design · ${g.name}, ${g.colour.toLowerCase()}`,
    specs: [g.name, g.colour, "5 seat + 5 back"],
    thickness: "1 set",
    ...priced(id),
    contour: {
      design: design.name,
      grade: g.name,
      colour: g.colour,
      base: g.base,
      tint: g.tint,
      cutout: `${pic}.webp`,
      floor: `${pic}-floor.webp`,
      letters: ["K", "A", "R", "M", "O"].map((l) => `${pic}-${l}.webp`),
    },
  };
};

export const contourGroups = DESIGNS.map((d) => ({
  id: `contour-${d.id}`,
  name: d.name,
  items: d.grades.map((key) => toItem(d, key)),
}));

export const contourFoams = contourGroups.flatMap((g) => g.items);
