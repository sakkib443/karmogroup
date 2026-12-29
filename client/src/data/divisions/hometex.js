import { comforterShopItems } from "@/components/karmo/product/comforter/comforterDetailData";

/**
 * HomeTex division — same template as the mattress (ideal) page.
 *
 * Banner and feature art are the existing HomeTex set. The product grid is
 * the live comforter catalogue (karmogroup.com/comforter).
 * `promise` is left empty on purpose: the shared band's default copy already
 * covers bedding, so it reads correctly here.
 */

const hometex = {
  slug: "hometex",

  banner: {
    style: "simple-slider",
    slides: [
      {
        id: "comforter-1",
        line: "Karmo comforters and pillows, delivered all over Bangladesh.",
        bg: "/pages/hometex/orange-patchwork-comforter-bedroom.webp",
        alt: "Orange patchwork Karmo comforter on a bed in a sunlit room with an arched window",
        headline: "Where Comfort meets Elegance",
        align: "left",
      },
      {
        id: "comforter-2",
        line: "Comforter, pillow and cushion for every bedroom.",
        bg: "/pages/hometex/hometex-first-sub/woman-asleep-aqua-comforter.webp",
        alt: "A woman asleep under an aqua quilted Karmo comforter with white paisley",
        headline: "HOME BEGINS HERE",
        align: "right",
        contentClassName: "pt-[18vh]",
      }
    ],
  },

  features: [
    {
      id: "legacy",
      title: "A legacy of 60 years",
      note: "of healthy sleep",
      icon: "/shared/trust/cartoon-v3/legacy-60-v2.webp",
    },
    {
      id: "trusted",
      title: "Trusted By Millions",
      note: "families worldwide.",
      icon: "/shared/trust/cartoon-v3/trusted-v3.webp",
    },
    {
      id: "recognised",
      title: "Recognised By",
      note: "Super Brand",
      icon: "/shared/trust/cartoon-v3/superbrand-v3.webp",
    },
    {
      id: "natural",
      title: "Natural and",
      note: "Sustainable Products",
      icon: "/shared/trust/cartoon-v3/natural-v2.webp",
    },
    {
      id: "delivery",
      title: "Fast Delivery",
      note: "Across Bangladesh",
      icon: "/shared/trust/cartoon-v3/delivery-fast-v1.webp",
    },
    {
      id: "stores",
      title: "5k+ Stores",
      note: "Pan Bangladesh",
      icon: "/shared/trust/cartoon-v3/stores-v2.webp",
    },
  ],

  /* "Why Choose Karmo HomeTex" — using the recommended component format to match mattress page design */
  recommended: {
    heading: "Why Choose Karmo HomeTex ?",
    /* Flat dark tint on the images — HomeTex-only (see DivisionRecommended). */
    flatOverlay: true,
    columns: [
      {
        id: "comfort",
        image: "/pages/hometex/hometex-first-sub/aqua-comforter-quilted-edge.webp",
        caption: "Unmatched Everyday Comfort",
        alt: "Hands holding the stitched edge of an aqua quilted Karmo comforter",
      },
      {
        id: "cotton",
        image: "/pages/hometex/hometex-first-sub/woman-asleep-black-gold-comforter.webp",
        caption: "Premium Cotton Weave",
        alt: "A woman asleep under a black comforter with golden palm leaves",
      },
      {
        id: "everyone",
        image: "/pages/hometex/hometex-first-sub/coral-floral-comforter-rolled.webp",
        caption: "Pure Comfort For Everyone",
        alt: "A coral floral Karmo comforter rolled up on a pink and white background",
      },
    ],
  },

  /* Use the forked HometexShapeGrid (abu-taleb design). Foam/mattress keep the
     shared DivisionShapeGrid (main's design) — see DivisionPage. */
  shapeGridVariant: "hometex",

  shapeGrid: {
    skin: "organized",
    background: "hearts", /* the client's white fabric tile (29 Dec 2026); a picture path here works as before */
    highlights: [
      {
        id: "luxury-woven",
        title: "Luxury Woven Into",
        titleLine2: "Every Thread",
        indentLine2: true,
        marginLeft: "12%",
        hideIcon: true,
        hideLine: true,
        lightText: true,
        background: "/pages/hometex/hometex-first-sub/aqua-comforter-quilted-edge.webp",
      },
      {
        id: "why-choose-us",
        background: "/pages/hometex/hometex-first-sub/green-floral-comforter-glass-jar.webp",
        imageOnly: true,
        hideOverlay: true,
      },
    ],
    spotlight: {
      align: "left",
      valign: "center",
      offsetY: "8rem",
      image: "/pages/hometex/woman-hugging-coral-floral-comforter.webp",
      alt: "A woman resting her head on a coral floral Karmo comforter in soft window light",
      headingLead: "Crafted",
      headingAccent: "to",
      headingEnd: "Last",
    },
    inside: {
      hideText: true,
      lightOverlay: true,
      heading: "Inside every",
      accent: "set",
      body: "Open-cell polyurethane, no fillers, rubber-grade density and fine cell structure — cut to size for furniture makers, then tested one by one.",
      background: "/pages/hometex/hometex-first-sub/dog.webp",
      layers: [
        {
          id: "open-cell",
          name: "Open-cell PU",
          line: "Flexible foam so air can pass — cool seating that does not trap heat.",
        },
        {
          id: "no-filler",
          name: "No filler used",
          line: "Catalogue grade is 100% foam. Density holds because nothing cheap is mixed in.",
        },
        {
          id: "rubber",
          name: "Rubber-grade density",
          line: "From Poly at 25 kg/m³ to 1965 at 50 kg/m³ — pick the load the sofa needs.",
        },
        {
          id: "cell",
          name: "Fine cell structure",
          line: "Even cells for clean cuts, fine finish and rebound that comes back.",
        },
        {
          id: "set",
          name: "Maker set sizes",
          line: "22×22×4 and 22×18×3 packs, or any cut the upholstery line asks for.",
        },
        {
          id: "airflow",
          name: "Measured airflow",
          line: "TDS-rated scfm so cushions stay supportive without going dead.",
        },
      ],
      photo: {
        src: "/pages/hometex/folded-floral-comforters-feathers.webp",
        alt: "Folded floral Karmo comforters piled on a white bed with feathers floating around",
        lightOverlay: true,
      },
    },
    faqs: [
      {
        id: "grade",
        question: "What does rubber-grade foam mean at Karmo?",
        answer:
          "It means high-density polyurethane built without cheap fillers — firmer airflow, cleaner recovery and density that holds for sofas, cushions and specialty padding.",
      },
      {
        id: "density",
        question: "How do I choose density for sofas and cushions?",
        answer:
          "Seat bases favour higher density (HD, 4G, 1965). Backs and throws can run softer (Poly, 280). Visit a store to compare grades side by side.",
      },
      {
        id: "set-size",
        question: "What set sizes do you cut for furniture makers?",
        answer:
          "Standard sets are 22×22×4 (5 pcs) and 22×18×3 (5 pcs). Any required size can be cut to the maker’s spec.",
      },
      {
        id: "care",
        question: "How should I care for foam after delivery?",
        answer:
          "Keep foam dry, avoid direct heat and sharp folds, and cover finished pieces. Store cut sheets flat and away from prolonged sun.",
      },
    ],
  },

  lounge: {
    layout: "overlay",
    /* HomeTex-only slider with side floating arrows (isolated component). */
    sliderVariant: "hometex-floating",
    headingLead: "The comfort you feel every day",
    image: {
      src: "/pages/hometex/golden-patchwork-comforter-on-bed.webp",
      alt: "Golden patchwork Karmo comforter hanging over the side of a bed",
      width: 1920,
      height: 1080,
    },
    slides: [
      {
        id: "lounge-comfort",
        align: "left",
        titleCard: true,
        valign: "center",
        headingClassName: "text-white/85",
        headingStyle: {
          fontSize: "clamp(0.92rem, 0.78rem + 1.05vw, 1.7rem)",
          fontWeight: 300,
          fontVariationSettings: '"wght" 300',
          letterSpacing: "0.14em",
        },
        headingLead: "The comfort you feel every day",
        image: {
          src: "/pages/hometex/golden-patchwork-comforter-on-bed.webp",
          alt: "Golden patchwork Karmo comforter draped over a bed in a dark wood bedroom",
          width: 1920,
          height: 1080,
        },
      },
      {
        id: "lounge-floral-red",
        align: "left",
        titleCard: true,
        valign: "center",
        headingClassName: "text-white/85",
        headingStyle: {
          fontSize: "clamp(0.92rem, 0.78rem + 1.05vw, 1.7rem)",
          fontWeight: 300,
          fontVariationSettings: '"wght" 300',
          letterSpacing: "0.14em",
        },
        headingLead: "Elegance woven for peaceful nights",
        image: {
          src: "/pages/hometex/grey-red-floral-comforter-bedroom.webp",
          alt: "Grey Karmo comforter with red flowers on a bed in a bright neutral bedroom",
          width: 2880,
          height: 1235,
        },
      },
      {
        id: "lounge-mosaic-blue",
        align: "left",
        titleCard: true,
        valign: "center",
        headingClassName: "text-white/85",
        headingStyle: {
          fontSize: "clamp(0.92rem, 0.78rem + 1.05vw, 1.7rem)",
          fontWeight: 300,
          fontVariationSettings: '"wght" 300',
          letterSpacing: "0.14em",
        },
        headingLead: "Bespoke patterns, pure warmth",
        image: {
          src: "/pages/hometex/blue-patchwork-comforter-bedroom.webp",
          alt: "Blue patchwork Karmo comforter on a wooden bed in a sunlit bedroom",
          width: 2880,
          height: 1235,
        },
      },
    ],
  },

  categories: {
    items: [
      {
        id: "bed-sheets",
        name: "Bed Sheets",
        line: "Fitted & flat, premium cotton",
        image: "/shared/divisions/hometex-karmo-bedding-set.webp",
        alt: "Karmo pillow, folded grey sheet and rolled floral comforter on a bed",
      },
      {
        id: "comforters",
        name: "Comforters",
        line: "Season-ready warmth",
        image: "/shared/divisions/hometex-karmo-bedding-studio.webp",
        alt: "Rolled blue mandala Karmo comforter in front of a pillow and a folded sheet",
      },
      {
        id: "pillows",
        name: "Pillows & Covers",
        line: "Supportive, breathable",
        image: "/pages/hometex/divisions/hometex-bedding-set.webp",
        alt: "Karmo HomeTex pillows and covers",
      },
      {
        id: "linen",
        name: "Complete Linen",
        line: "Coordinated room sets",
        image: "/shared/divisions/hometex-karmo-bedding-room.webp",
        alt: "Karmo pillow, folded sheet and red floral comforter beside a bedside lamp",
      },
    ],
  },



  products: {
    eyebrow: "Best price",
    headingLead: "Hot offer",
    headingAccent: "for you",
    offersId: "hometex-offers",
    /* Same 18 prints as karmogroup.com/comforter, in the three-column offer cards. */
    body: "",
    /* The client's white heart fleece behind the cards, faint, like the mattress page (29 Dec 2026). */
    textured: true,
    texturePattern: "hearts",
    variant: "comforter",
    items: comforterShopItems,
  },
};

export default hometex;
