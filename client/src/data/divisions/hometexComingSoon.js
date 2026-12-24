/**
 * HomeTex products that are in the menu but not ready to sell: each has its own page with a banner
 * and "Coming Soon", the same page the Bed & Automotive foams use (client, 24 Dec 2026).
 * STAND-IN BANNERS: the client has not sent photos of these five products yet, so each page shows
 * the nearest Karmo HomeTex photo. Change `image` and `alt` when the real photos come.
 */
const H = "/pages/hometex";

export const comingSoonHometex = [
  {
    slug: "bed-sheet",
    path: "/hometex/bed-sheet",
    name: ["Karmo", "Bed Sheet"],
    trail: [["HomeTex", "/hometex"], ["Bedding & Essentials", "/hometex/comforter"]],
    image: `${H}/hometex-first-sub/woman-asleep-aqua-comforter.webp`,
    alt: "A woman asleep in a sunlit bedroom on a neatly made Karmo bed",
    description: "Karmo bed sheets for a neat, soft bed. Coming soon.",
  },
  {
    slug: "mosquito-net",
    path: "/hometex/mosquito-net",
    name: ["Karmo Airflow", "Mosquito Net"],
    trail: [["HomeTex", "/hometex"], ["Bedding & Essentials", "/hometex/comforter"]],
    image: `${H}/blue-patchwork-comforter-bedroom.webp`,
    alt: "A sunlit bedroom with a wooden bed made up in Karmo bedding",
    description: "Karmo Airflow mosquito nets for peaceful nights. Coming soon.",
  },
  {
    slug: "towels",
    path: "/hometex/towels",
    name: ["Karmo", "Wipes / Towels"],
    trail: [["HomeTex", "/hometex"], ["Bedding & Essentials", "/hometex/comforter"]],
    image: `${H}/grey-red-floral-comforter-bedroom.webp`,
    alt: "A bright bedroom with Karmo HomeTex bedding on the bed",
    description: "Soft Karmo towels and wipes for every day. Coming soon.",
  },
  {
    slug: "organic-silk-cotton-pillow",
    path: "/hometex/pillow/organic-silk-cotton-pillow",
    name: ["Karmo Organic", "Silk Cotton Pillow"],
    trail: [["HomeTex", "/hometex"], ["Pillow & Cushion", "/hometex/pillow"]],
    image: `${H}/pillow/detail/pillow-fibre-clouds-bedroom.webp`,
    alt: "Two white Karmo pillows on a bed with soft white clouds of filling around them",
    position: "object-[center_60%]",
    description: "Karmo organic silk cotton pillows with a natural feel. Coming soon.",
  },
  {
    slug: "orthopedic-u-pillow",
    path: "/hometex/pillow/orthopedic-u-pillow",
    name: ["Karmo Orthopedic", "U-Pillow"],
    trail: [["HomeTex", "/hometex"], ["Pillow & Cushion", "/hometex/pillow"]],
    image: `${H}/pillow/karmo-pillow-cane-sideboard-hero.webp`,
    alt: "White Karmo pillows on a cane sideboard in soft morning light",
    position: "object-right",
    description: "Karmo orthopedic U-pillows that support your neck. Coming soon.",
  },
];

export const getComingSoonHometex = (slug) => comingSoonHometex.find((p) => p.slug === slug) || null;
