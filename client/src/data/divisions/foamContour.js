/**
 * Bed & Automotive: the contour design foams, grouped by design (client, 17 Dec 2026).
 * The order of the designs and the foams in each one follow the client's own contour sheet.
 *
 * PRICE: the client has not sent any yet, so every foam says "Price on call" and Order Now sends a
 * request to the desk. To sell one normally, give it `now: "৳ 1,234"` (and `was` for the crossed-out
 * price) in PRICES below; the card, the buy box, the cart and the order check all follow.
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

/** e.g. "contour-dhaka-280": { was: "৳ 2,000", now: "৳ 1,700" } */
const PRICES = {};

/** Covers redrawn since the first set (a new file name, so nobody sees the old one from cache). */
const NEW_COVERS = { "contour-karmo-1965": "-v6", "contour-karmo-4g": "-v5" };

const DESIGNS = [
  { id: "karmo", name: "Karmo", grades: ["1965", "4g", "2001"] },
  { id: "dhaka", name: "Dhaka", grades: ["ash", "280", "2001"] },
  { id: "chattogram", name: "Chattogram", grades: ["2001", "4g", "280", "ash"] },
  { id: "sylhet", name: "Sylhet", grades: ["2001", "280", "ash"] },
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
    image: `${pic}-cover${NEW_COVERS[id] || ""}.webp`,
    alt: `Karmo contour seat foam, ${design.name} design, ${g.name} in ${g.colour.toLowerCase()}`,
    line: `Contour design foam · ${design.name} design · ${g.name}, ${g.colour.toLowerCase()}`,
    specs: [g.name, g.colour, "Seat + back"],
    thickness: "1 set",
    ...PRICES[id],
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
