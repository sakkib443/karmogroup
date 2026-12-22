/**
 * The five Chemicals section pages (/chemicals/<slug>): for now each is one full-screen banner
 * (ChemicalBanner) over the site-wide trust icons. Admin → Products → Chemicals edits them
 * ("chemicals/<slug>" in the product edits; nothing saved = exactly this).
 *
 *   metaTitle / description / image / imageAlt   what Google and link previews show
 *   name                                         the section's name in the search data
 *   banner                                       picture, the two heading lines (the page's H1), text and chips
 */
export const chemicalSections = [
  {
    slug: "polyurethane",
    name: "Polyurethane",
    metaTitle: "TDI, PPG & Copolymer Chemicals BD | Karmo Group",
    description:
      "Polyurethane raw materials in Bangladesh: TDI, PPG polyol and copolymer for foam and industrial use, supplied in bulk by Karmo Group. Ask for a quote.",
    image: "/pages/chemicals/karmo-blue-chemical-drums-warehouse.webp",
    imageAlt: "Blue chemical drums stacked on racks in a warehouse",
    banner: {
      src: "/pages/chemicals/karmo-blue-chemical-drums-warehouse.webp",
      alt: "Blue chemical drums stacked on racks in a warehouse",
      line1: "Polyurethane",
      line2: "& solvent",
      body: "TDI, PPG and copolymer grades for foam and industrial use — made in Bangladesh since 1965.",
      items: ["TDI", "PPG", "CoPolymer"],
      position: "object-right",
    },
  },
  {
    slug: "specialized",
    name: "Specialized Additives",
    metaTitle: "PU Foam Additives & Pigments in BD | Karmo Group",
    description:
      "Silicone, SO catalyst, PS and colour pigment for polyurethane foam in Bangladesh, with consistent, tested performance from Karmo Group. Ask for a quote.",
    image: "/pages/chemicals/divisions/chemicals-resin-tins.webp",
    imageAlt: "Plain metal tins, a foam cube and a dish of amber resin",
    banner: {
      src: "/pages/chemicals/divisions/chemicals-resin-tins.webp",
      alt: "Plain metal tins, a foam cube and a dish of amber resin",
      line1: "Specialized",
      line2: "additives",
      body: "Silicone, SO, PS and pigments engineered for consistent, tested performance.",
      items: ["Silicone", "SO", "PS", "Pigment"],
      position: "object-right",
    },
  },
  {
    slug: "karmo-adhesive",
    name: "Karmo Adhesive",
    metaTitle: "Karmo Adhesive for Wood & Foam in BD | Karmo Group",
    description:
      "Karmo Super, Light, Rubber Solution, PU and Bond adhesives in Bangladesh for wood, foam, footwear and leather. Fast cure and bulk supply by quote.",
    image: "/pages/chemicals/karmo-light-foam-upholstery-adhesive.webp",
    imageAlt: "Karmo Light adhesive for sofa foam and upholstery bonding",
    banner: {
      src: "/pages/chemicals/karmo-light-foam-upholstery-adhesive.webp",
      alt: "Karmo Light adhesive for sofa foam and upholstery bonding",
      line1: "Karmo",
      line2: "adhesive",
      body: "Industrial-strength bonding with a fast cure, from quality-checked batches.",
      items: ["Karmo Super", "Karmo Light", "Rubber Solution", "Karmo PU", "Karmo Bond"],
      position: "object-right",
    },
  },
  {
    slug: "evergain",
    name: "Evergain Chemical",
    metaTitle: "Evergain Shoe Adhesive & Primer in BD | Karmo Group",
    description:
      "Evergain shoe adhesives, primer, hardener, cleaner and specialty glues in Bangladesh for footwear and manufacturing, supplied by Karmo Group on quote.",
    image: "/pages/chemicals/evergain-pvc-adhesive-tin.webp",
    imageAlt: "Evergain PVC adhesive tin beside white pipes, with small photos of PVC panels and pipes",
    banner: {
      src: "/pages/chemicals/evergain-pvc-adhesive-tin.webp",
      alt: "Evergain PVC adhesive tin beside white pipes, with small photos of PVC panels and pipes",
      line1: "Evergain",
      line2: "chemical",
      body: "Shoe adhesives, primers, hardeners, cleaners and specialty glues for footwear and manufacturing.",
      items: ["Neoprene 407", "PU A10", "Primer", "Hardener", "Cleaner", "Sealant"],
      position: "object-center",
    },
  },
  {
    slug: "sodium-silicate",
    name: "Sodium Silicate",
    metaTitle: "Sodium Silicate Supplier in BD | Karmo Group",
    description:
      "Industrial sodium silicate (water glass) in Bangladesh for adhesives, binders and specialty uses. Bulk supply from Karmo Group, price on request.",
    image: "/pages/home/hero/home-hero-slide-chemicals-hero-hq.webp",
    imageAlt: "A long warehouse aisle of blue chemical drums on tall racks",
    banner: {
      src: "/pages/home/hero/home-hero-slide-chemicals-hero-hq.webp",
      alt: "A long warehouse aisle of blue chemical drums on tall racks",
      line1: "Sodium",
      line2: "silicate",
      body: "Industrial-grade water glass for adhesives, binders and specialty applications.",
      items: ["Water glass", "Bulk supply"],
      position: "object-center",
    },
  },
];

export const getChemicalSection = (slug) => chemicalSections.find((s) => s.slug === slug) || null;
export const getChemicalSectionSlugs = () => chemicalSections.map((s) => s.slug);
