/**
 * The last three foams of the Bed & Automotive menu: each has its own page with a banner and
 * "Coming Soon" until its products are ready (client, 21 Dec 2026). Shown by `/foam/[slug]`.
 */
const DIR = "/pages/foam/bed-automotive";

export const comingSoonFoams = [
  {
    slug: "acoustic-foam",
    name: ["Acoustic", "Foam"],
    image: `${DIR}/coming-soon/acoustic-foam-banner.webp`,
    alt: "Black Karmo acoustic foam with an egg-crate surface, close up",
    description: "Karmo acoustic foam for studios, auditoriums and generator rooms. Coming soon.",
  },
  {
    slug: "rebonded-foam",
    name: ["Rebonded", "Foam"],
    image: `${DIR}/coming-soon/rebonded-foam-banner.webp`,
    alt: "Corner of a Karmo rebonded foam block made from pressed foam chips",
    description: "Karmo rebonded foam: Steam Pressed Rebonded from the freshest foam chips. Coming soon.",
  },
  {
    slug: "bed-foam",
    name: ["Bed", "Foam"],
    image: `${DIR}/hero-bed-foam-layers.webp`,
    alt: "A bed cut open to show its Karmo foam layers, beside a foam block and a foam roll",
    position: "object-[38%_60%] md:object-[center_65%]",
    description: "Karmo bed foam for mattresses, divans and hospital beds. Coming soon.",
  },
];

export const getComingSoonFoam = (slug) => comingSoonFoams.find((f) => f.slug === slug) || null;
