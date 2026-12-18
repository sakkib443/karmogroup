/**
 * The portfolio gallery — one card per photograph, tagged to the division it
 * belongs to so the filter row can slice the grid without a second data file.
 *
 * Every image here already ships with the site (the homepage's Divisions
 * strip, the foam story, the product spotlights) — nothing new was sourced
 * for this page. That is deliberate: a portfolio built from the same
 * photography the rest of the site uses reads as one body of work rather
 * than a page bolted on for the menu.
 */

export const portfolioFilters = [
  { id: "all", name: "All Work" },
  { id: "foam", name: "Foam" },
  { id: "mattress", name: "Mattress" },
  { id: "hometex", name: "HomeTex" },
  { id: "chemicals", name: "Chemicals" },
];

export const portfolioItems = [
  {
    id: "foam-sofa-studio",
    division: "foam",
    title: "Karmo Foam sofa blocks",
    line: "Furniture foam, studio",
    image: "/shared/divisions/foam-karmo-sofa-blocks-studio.webp",
    alt: "Beige sofa with lavender Karmo Foam seat cushions in a light grey room",
    href: "/foam",
  },
  {
    id: "foam-sofa-lavender",
    division: "foam",
    title: "Lavender block cushions",
    line: "Furniture foam",
    image: "/pages/portfolio/divisions/foam-karmo-sofa-lavender-blocks.webp",
    alt: "Stack of five purple Karmo Foam blocks in front of a sofa with matching seats",
    href: "/foam",
  },
  {
    id: "foam-zuti-olive",
    division: "foam",
    title: "Karmo Zuti sofa",
    line: "Furniture foam",
    image: "/pages/portfolio/divisions/foam-karmo-purple-cushion-sofa.webp",
    alt: "Wide view of a beige sofa with purple Karmo foam seats, foam blocks and a plant",
    href: "/foam",
  },
  {
    id: "foam-story-velvet",
    division: "foam",
    title: "Blue velvet, foam core",
    line: "Furniture foam",
    image: "/pages/portfolio/foam-story/foam-blue-velvet-sofa.webp",
    alt: "Blue velvet three-seat sofa with a Karmo label in a mustard living room",
    href: "/foam",
  },
  {
    id: "mattress-floral",
    division: "mattress",
    title: "Floral bedroom suite",
    line: "Mattress",
    image: "/shared/divisions/mattress-karmo-floral-bedroom.webp",
    alt: "Floral Karmo mattress with two Karmo pillows on a grey upholstered bed",
    href: "/mattress",
  },
  {
    id: "mattress-pro-room",
    division: "mattress",
    title: "Karmo Pro Foam Mattress",
    line: "Mattress",
    image: "/shared/divisions/mattress-karmo-pro-foam-room.webp",
    alt: "Red floral Karmo mattress on a carpet in front of a light wood sideboard",
    href: "/mattress",
  },
  {
    id: "mattress-cutaway",
    division: "mattress",
    title: "Cross-section, spring & foam",
    line: "Mattress",
    image: "/products/common/spotlight-mattress-cutaway.webp",
    alt: "Cutaway of a maroon mattress showing foam layers over pocket springs",
    href: "/mattress",
  },
  {
    id: "mattress-280-scene",
    division: "mattress",
    title: "280 Foam Combo",
    line: "Mattress",
    image: "/products/common/karmo-280-scene.webp",
    alt: "Two red foam blocks on a wooden table with thread and scissors in a living room",
    href: "/mattress",
  },
  {
    id: "hometex-bedding-room",
    division: "hometex",
    title: "Bedding, styled room",
    line: "HomeTex",
    image: "/shared/divisions/hometex-karmo-bedding-room.webp",
    alt: "Karmo HomeTex pillow, rolled red flower comforter and folded grey quilt on a bed",
    href: "/hometex",
  },
  {
    id: "hometex-bedding-studio",
    division: "hometex",
    title: "Bedding, studio set",
    line: "HomeTex",
    image: "/shared/divisions/hometex-karmo-bedding-studio.webp",
    alt: "Small HomeTex set of a pillow, teal floral comforter and grey quilt in a bright room",
    href: "/hometex",
  },
  {
    id: "hometex-bedding-set",
    division: "hometex",
    title: "Comforter & pillow set",
    line: "HomeTex",
    image: "/shared/divisions/hometex-karmo-bedding-set.webp",
    alt: "White and red pillow beside a floral comforter under a bedside lamp",
    href: "/hometex",
  },
  {
    id: "chemicals-adhesive-tins",
    division: "chemicals",
    title: "Adhesive tins, showroom",
    line: "Chemicals",
    image: "/shared/divisions/chemicals-karmo-adhesive-tins.webp",
    alt: "Five red and yellow Karmo Adhesive tins on a concrete floor with plants",
    href: "/chemicals",
  },
  {
    id: "chemicals-resin-bottles",
    division: "chemicals",
    title: "Resin bottles, product line",
    line: "Chemicals",
    image: "/shared/divisions/hometex-karmo-teal-comforter-pillow.webp",
    alt: "Rolled teal floral comforter, red and white pillow and grey quilt, close view",
    href: "/chemicals",
  },
  {
    id: "chemicals-product",
    division: "chemicals",
    title: "Adhesive, close-up",
    line: "Chemicals",
    image: "/shared/divisions/foam-karmo-sofa-orange-wall.webp",
    alt: "Beige sofa with lavender Karmo Foam seats against an orange wall",
    href: "/chemicals",
  },
];
