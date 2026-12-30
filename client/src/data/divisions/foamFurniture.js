/**
 * Furniture & Upholstery foam — `/foam/furniture`.
 * Same section architecture as the mattress division page.
 * Copy and grade colours from the Karmo Foam Catalogue (pages 1, 5–12).
 */

const IMG = "/pages/foam/furniture";
const BADGE = "/shared/hero/badge-number-one.webp";
const COVER = `${IMG}/products`;

/* Live karmogroup.com Foam homepage SKUs — covers + prices from the shop.
   480 and Rebonded are not sold there, so they stay off this list. */
export const liveFurnitureFoamOffers = [
  {
    id: "poly",
    category: "furniture",
    name: "Poly Foam Combo Offer",
    href: "/foam/poly",
    image: `${COVER}/karmo-poly-foam-bangladesh-set-v11.webp`,
    alt: "Karmo Poly foam sheet for cushion and general upholstery",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 5,569 → ৳ 4,734. */
    now: "৳ 5,966",
    line: "Standard grade · 25 kg/m³ · ash",
    badge: "Standard",
    thickness: "1 set",
    rating: 4.6,
    reviews: 98,
    specs: ["25 kg/m³", "Ash", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  {
    id: "combo-280",
    category: "furniture",
    name: "280 Foam Combo Offer",
    href: "/foam/combo-280",
    image: `${COVER}/karmo-280-semi-rubber-foam-set-v11.webp`,
    alt: "Karmo 280 medium density semi rubber sofa foam",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 6,427 → ৳ 5,463. */
    now: "৳ 6,979",
    line: "Semi rubber grade · 30 kg/m³ · pink",
    badge: "Best Seller",
    thickness: "1 set",
    rating: 4.8,
    reviews: 164,
    specs: ["30 kg/m³", "Pink", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  {
    id: "combo-2001",
    category: "furniture",
    name: "2001 Foam Combo Offer",
    href: "/foam/combo-2001",
    image: `${COVER}/karmo-2001-sofa-seat-foam-set-v11.webp`,
    alt: "Karmo 2001 durable sofa seat and furniture foam block",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 7,982 → ৳ 6,785. */
    now: "৳ 8,624",
    line: "Full rubber grade · 37 kg/m³ · purple",
    badge: "Value Pick",
    thickness: "1 set",
    rating: 4.7,
    reviews: 128,
    specs: ["37 kg/m³", "Purple", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  {
    id: "hd",
    category: "furniture",
    name: "HD Foam Combo Offer",
    href: "/foam/hd",
    image: `${COVER}/karmo-hd-high-density-foam-set-v11.webp`,
    alt: "Karmo HD heavy duty high density foam sheet",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 8,552 → ৳ 7,270. */
    now: "৳ 9,492",
    line: "Full rubber grade · 40 kg/m³ · lime green",
    badge: "High Density",
    thickness: "1 set",
    rating: 4.8,
    reviews: 110,
    specs: ["40 kg/m³", "Lime green", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  {
    id: "combo-4g",
    category: "furniture",
    name: "4G Foam Combo Offer",
    href: "/foam/combo-4g",
    image: `${COVER}/karmo-4g-pure-rubber-foam-set-v11.webp`,
    alt: "Karmo 4G pure rubber grade sofa foam set in Bangladesh",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 9,040 → ৳ 7,684. */
    now: "৳ 10,848",
    line: "Pure rubber grade · 45 kg/m³ · olive",
    badge: "Pure Rubber",
    thickness: "1 set",
    rating: 4.6,
    reviews: 96,
    specs: ["45 kg/m³", "Olive", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  {
    id: "combo-1965",
    category: "furniture",
    name: "1965 Foam Combo Offer",
    href: "/foam/combo-1965",
    image: `${COVER}/karmo-1965-premium-sofa-foam.webp`,
    alt: "Karmo 1965 long lasting premium sofa and bed foam",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 10,749 → ৳ 9,137. */
    now: "৳ 11,752",
    line: "Most premium · 50 kg/m³ · bright yellow",
    badge: "Heritage",
    thickness: "1 set",
    rating: 4.9,
    reviews: 210,
    specs: ["50 kg/m³", "Bright yellow", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  {
    id: "combo-signature",
    category: "furniture",
    name: "Signature Foam Combo Offer",
    href: "/foam/combo-signature",
    image: `${COVER}/karmo-signature-luxury-foam-set-v11.webp`,
    alt: "Karmo Signature ultra comfort luxury sofa foam",
    /* The client's price list of 30 Dec 2026: sold at this price, nothing crossed out. Before: ৳ 15,910 → ৳ 13,524. */
    now: "৳ 14,826",
    line: "House signature · exclusive charcoal grade",
    badge: "Premium",
    thickness: "1 set",
    rating: 4.9,
    reviews: 142,
    specs: ["Premium density", "Charcoal", "5 sit + 5 back"],
    defaultSize: "Queen",
  },
  /* Foam (Sit) and Foam (Back), the single pieces, deleted (client, 13 Dec 2026). */
];

/* The same seven sets as plain "Set Foam", on the client's own dark covers (21 Dec 2026). Page, price
   and pieces are the combo card's, so the two rows can never quote different prices. */
const SET_FOAM = {
  poly: ["Karmo Poly Set Foam", "poly"],
  "combo-280": ["Karmo 280 Set Foam", "280"],
  "combo-2001": ["Karmo 2001 Set Foam", "2001"],
  hd: ["Karmo HD Set Foam", "hd"],
  "combo-4g": ["Karmo 4G Set Foam", "4g"],
  "combo-1965": ["Karmo 1965 Set Foam", "1965"],
  "combo-signature": ["Karmo Signature Set Foam", "signature"],
};
export const setFoamItems = liveFurnitureFoamOffers.map((item) => {
  const [name, file] = SET_FOAM[item.id];
  return {
    ...item,
    name,
    /* The client's new set pictures: each stack on a stone plinth in a sunlit room (29 Dec 2026).
       Before: the dark covers, `${COVER}/karmo-${file}-set-foam.webp`. */
    image: `${COVER}/karmo-${file}-set-foam-v2.webp`,
    alt: `${name}: five seat and five back pieces, stacked`,
    /* The Signature cover is blue; its colour name is still to come from the client. */
    specs: item.id === "combo-signature" ? item.specs.filter((s) => s !== "Charcoal") : item.specs,
  };
});

/* The combo row keeps the client's own offer covers, the foam set with the five free cushions
   (client, 21 Dec 2026). /foam stays on the covers without cushions. */
export const comboItems = liveFurnitureFoamOffers.map((item) => ({
  ...item,
  /* One page per foam: this opens it on the combo offer's picture and name. */
  href: `${item.href}?offer=combo`,
  image: item.image.replace("-set-v11.webp", ".webp"),
  alt: `${item.name}: the foam set with five free cushions`,
}));

const foamFurniture = {
  slug: "foam-furniture",

  /* Client's new clip, swapped in for the `about` hero below — that block is
     untouched on purpose. `DivisionPage` skips it while `videoHero` is set, so
     going back to the static banner later is deleting this one field, not
     redoing the page. */
  videoHero: {
    /* Embossed KARMO charcoal foam layers, heading centred, screen height
       under the header. Remove `image` to bring the acoustic-foam clip below
       back. */
    /* Client's new hero (23 Nov 2026). Previous: hero/karmo-embossed-charcoal-foam-layers.webp */
    /* 2 Dec 2026 (client): the angled black Poly close-up (the "Know your foam" picture) replaces the
       KARMO POLY stack here and keeps its heading and shade; the stack and the old charcoal layers
       slide were dropped. Before: hero/embossed-karmo-poly-stack-hero.webp */
    image: `${IMG}/hero/karmo-poly-foam-embossed-sheets-hero.webp`,
    imageAlt: "Close-up of black Karmo Poly foam sheets, embossed KARMO POLY, at an angle",
    /* Lifted (client, 23 Nov 2026): anchored to the bottom, zoomed a touch and moved up,
       so more of the lower stack shows. */
    imagePosition: "center bottom",
    /* Lifted a little more so the KARMO mark on the foam clears the heading (client, 2 Dec 2026). Was translateY(-6%) scale(1.1). */
    imageStyle: { transform: "translateY(-14%) scale(1.18)", transformOrigin: "50% 0%" },
    /* Lighter veil over this slide (client, 2 Dec 2026). Was 0.4. */
    imageShade: 0.18,
    /* Slide 2 (client, 23 Nov 2026). Earlier slide-2 picture: hero/karmo-comfort-modern-living-room.webp */
    moreSlides: [
      {
        image: `${IMG}/hero/warm-smile-sunlit-living-room.webp`,
        alt: "Tanzin Tisha smiling in a sunlit living room with Karmo foam",
        position: "center",
        /* Set a touch lower (client) — moved only, no zoom; the strip it leaves at the top is
           filled with the wall's own pale tone. */
        style: { transform: "translateY(3%)" },
        bg: "linear-gradient(180deg, #e1d6cd 0%, #e1d6cd 100%)",
        /* White floor wedge (client's sketch): rises from the left edge at 38% of the
           height and runs diagonally down to the bottom, reaching the model's yellow dress. */
        floor: { clip: "polygon(0% 62%, 61% 100%, 0% 100%)" },
        /* A light dark veil over the photo (client, 23 Nov 2026). */
        shade: "rgba(0,0,0,0.16)",
        /* Approved taglines (docs/copy/taglines.md, Generic) sliding in over the upper-left
           wall, one per stack, on the stacks' clock (client, 24 Nov 2026). */
        /* One still line on the left; only the foam stacks change (owner, 28 Dec 2026). */
        taglines: ["The Journey Since 1965"],
        taglinePlace: { left: "0", top: "24%", width: "60%", align: "left" },
        mobileTaglinePlace: { left: "0", top: "12%", width: "100%", align: "left" },
        /* Four stacks taking turns on that floor (glossy shadow under each): HD, Poly, 280, 1965. */
        /* Set right of the View products button: the catalogue stack is taller than the four stacks were
           (client, 29 Dec 2026). Was width 21vw, left 13vw, bottom 7%. */
        productPlace: { width: "20vw", left: "18vw", bottom: "6%", eager: true },
        /* Phone framing (client, 23 Nov 2026): the model centred, a wider white floor along the
           bottom and bigger stacks on it. */
        mobilePosition: "74% center",
        mobileStyle: {},
        mobileFloor: { clip: "polygon(0% 70%, 100% 86%, 100% 100%, 0% 100%)" },
        mobileProductPlace: { width: "24vw", left: "5vw", bottom: "5%", eager: true },
        /* The foam catalogue's cover stack (2001, 180, HD, 280, 480, Exclusive), taken from the catalogue file
           with its own transparency, in place of the four stacks that took turns (client, 29 Dec 2026).
           A straight stack built from each grade's level block was tried after it and turned down the same day.
           Before: hero/foam-hd-hero-1200.webp (800x616), foam-poly-hero-1200.webp (800x605),
           foam-280-hero-1200.webp (800x608), foam-1965-hero-1200.webp (800x607). */
        products: [
          /* `full`: the file itself is shown, at the catalogue's own size, not a smaller re-saved copy —
             the embossed names must stay crisp. */
          { src: `${IMG}/hero/karmo-foam-catalogue-six-grade-stack-full-v2.webp`, w: 1209, h: 1351, full: true },
        ],
      },
    ],
    /* Order (client, 23 Nov 2026): the model slide first — its four stacks take turns (about
       3.6 s each) — then the KARMO POLY slide with the heading for 6 s, then round again. */
    firstSlideOff: false,
    extraFirst: true,
    productMs: 2900, /* 20% quicker (client, 23 Nov 2026); was 3600 */
    /* The first stack shows only about a second before the next glides in (client). */
    firstProductMs: 1000,
    slideMs: 6000,
    video: "/pages/foam/videos/acoustic-foam-wall-pan.mp4",
    heading: "All your upholstery needs",
    /* 0.25 was slow-motion; 0.85 came back reading as barely slowed at all.
       Settled a bit under normal speed. */
    playbackRate: 0.65,
  },

  banner: {
    hidden: true,
    bg: `${IMG}/hero/hero-foam-user-hq.webp`,
    badge: { src: BADGE, width: 420, height: 330 },
    eyebrowEnd: "Foam Brand",
    headline: "All your upholstery needs",
    cta: [
      { label: "Buy online", href: "#foam-offers", primary: true },
      { label: "Find in stores", href: "/contact" },
    ],
    style: "split-sides",
    overlay: "none",
    showControls: false,
    slides: [],
  },

  features: [
    {
      id: "legacy",
      icon: "/shared/trust/cartoon-v3/legacy-60-v2.webp",
      title: "A legacy of 60 years",
      note: "of lasting foam",
    },
    {
      id: "trusted",
      icon: "/shared/trust/cartoon-v3/trusted-v3.webp",
      title: "Trusted By Millions",
      note: "homes & makers",
    },
    {
      id: "recognised",
      icon: "/shared/trust/cartoon-v3/superbrand-v3.webp",
      title: "Recognised By",
      note: "Super Brand",
    },
    {
      id: "natural",
      icon: "/shared/trust/cartoon-v3/natural-v2.webp",
      title: "No filler used",
      note: "pure rubber grade",
    },
    {
      id: "delivery",
      icon: "/shared/trust/cartoon-v3/delivery-fast-v1.webp",
      title: "Fast Delivery",
      note: "Across Bangladesh",
    },
    {
      id: "stores",
      icon: "/shared/trust/cartoon-v3/stores-v2.webp",
      title: "5k+ Stores",
      note: "Pan Bangladesh",
    },
  ],

  furnitureBrands: {
    sofas: [
      {
        id: "cream",
        src: `${IMG}/rooms/room-cream-sectional-hq.webp`,
        alt: "Cream sectional sofa with Karmo set foam in a sunlit living room",
        label: "Sofa foam",
      },
      {
        id: "mustard",
        src: `${IMG}/rooms/room-mustard-set-hq.webp`,
        alt: "Mustard wood-frame sofa set with Karmo set foam",
        label: "Set foam",
      },
      {
        id: "emerald",
        src: `${IMG}/rooms/room-emerald-chair-hq.webp`,
        alt: "Emerald armchair with Karmo set foam beside a palm",
        label: "Chair foam",
      },
      {
        id: "bed",
        src: `${IMG}/rooms/room-upholstered-bed-hq.webp`,
        alt: "Cream upholstered bed with rust and green cushions in a sunlit bedroom",
        label: "Bed foam",
      },
    ],
  },

  furnitureGrades: {
    /* Section 4 shows the hover-to-open four-panel row instead of the full-width photo
       (client, 22 Nov 2026). Set accordion: false to bring the photo back. */
    accordion: true,
    lineup: `${IMG}/hero/hero-crafted-hq.webp`,
    alt: "Cream armchair with a KARMO foam label under a magnifying glass",
    heading: "All your upholstery needs",
  },


  shapeGrid: {
    skin: "organized",
    /* Top claim row is off. The room and the film fill the screen. */
    stage: "lower",
    /* Calm brand damask, same as the mattress page — the old foam-cell photo
       (/pages/foam/mosaic/foam-texture-hq.webp) read as noise behind the cards. */
    background: "quilt", /* the client's white fabric tile (29 Dec 2026); a picture path here works as before */
    highlights: [
      {
        id: "no-filler",
        icon: "shield",
        badge: "red",
        title: "No Filler",
        overview:
          "100% pure rubber-grade foam — maximum density, clean finish and strength that stands through daily use.",
        background: `${IMG}/products/hd-hover-hq.webp`,
      },
      {
        id: "long-durability",
        icon: "feather",
        badge: "blue",
        title: "Long Durability",
        overview:
          "Engineered to resist sagging and hold structure — support that stays true for years of seating.",
        background: `${IMG}/why/why-density-hq.webp`,
      },
      {
        id: "more-resilient",
        icon: "certificate",
        badge: "green",
        title: "More Resilient",
        overview:
          "Superior rebound and firm airflow so cushions recover quickly and stay comfortable.",
        background: `${IMG}/why/why-firm-hq.webp`,
      },
    ],
    spotlight: {
      // 50/50 with the film on the right; the Karmo armchair from Bed & Automotive on the left.
      even: true,
      align: "left",
      image: "/pages/foam/bed-automotive/karmo_sofa_633x421.webp",
      alt: "Teal armchair with a magnifying glass showing the Karmo foam inside its seat",
      /* 6 Dec 2026 (client): the hand squeeze test on EVA and PU foam plays here in place of the armchair photo
         and its "Designed to endure" words. Portrait film; framed a little above centre so the hand and the
         foam stay in view on phones, where the panel is short and wide. */
      /* Re-encoded lighter (720×1280, a key frame every second, no sound) so it plays smoothly beside the two other
         films; the 1080×1920 original stuttered. Same frames, same 30 fps. */
      /* 9 Dec 2026 (client): the Karmo "bears every load" advert plays here in place of the
         squeeze test. The clip is a wide advert with words across it, so it is shown whole
         rather than cropped: its box has the clip's own shape (filmRatios below). The squeeze test is
         still at /pages/foam/detail/foam-squeeze-test-eva-pu.mp4. */
      film: "/pages/foam/furniture/videos/karmo-foam-bears-every-load.mp4",
      filmAlt: "Karmo foam advert: a heavy man sits on a Karmo foam sofa beside a stack of Karmo foam grades",
      /* Hover frame + line, the same as the other film tiles and the home page (client, 7 Dec 2026). */
      filmLabel: "Karmo foam bears every load",
      filmBackdrop: "linear-gradient(180deg, #dccbc1 0%, #dccbc1 58%, #d08a4c 74%, #b8742e 100%)",
      /* Picture slid left so the whole magnifying glass shows in the narrow column (client, 2 Dec 2026). Was the left edge. */
      imagePosition: "40% center",
      /* The words sit higher on the wall (client, 23 Nov 2026). */
      lift: "9rem",
      headingLead: "Designed",
      headingAccent: "to",
      headingEnd: "endure",
      /* Three parts (client, 26 Nov 2026). This one is in the middle, the Tisha film (inside.photo) on
         the right. Each box has its film's own shape (width / height), so the films fill their boxes
         whole (client, 13 Dec 2026): advert 1012×719, green field cut to 3:4, Tisha 620×449. */
      filmRatios: [1012 / 719, 3 / 4, 620 / 449],
      /* Phone: the tall green field film is a square there (owner, 28 Dec 2026). */
      filmRatiosPhone: [null, 1, null],
      /* v5: clear blue sky with white clouds, no fog, no figure (client, 2 Dec 2026). v4 is still in the videos folder. */
      middleFilm: "/pages/foam/furniture/videos/foam-furniture-middle-v5.mp4",
      middleFilmAlt: "Karmo HD foam stack in a green field",
      middleFilmLabel: "Karmo HD foam",
      /* v4: a thin slice of the empty haze between the hills and the grass was taken out (seam blended), so the column shows the hills and the moving grass together (client, 26 Nov 2026). */
      middleFilmPosition: "center 50%",
      /* The film itself now carries the foam picture: the still covers everything down to just
         under the stack, plus a soft curve over the figure, so only moving grass shows at the
         bottom (client, 26 Nov 2026). Made from the still karmo-hd-foam-field.webp (now in the library folder below);
         the plain film is in karmo-library/05-originals-masters/
         foam-furniture-middle-2026-11-26/. */
    },
    inside: {
      heading: "Inside every",
      accent: "set",
      body: "Open-cell polyurethane, no fillers, rubber-grade density and fine cell structure — cut to size for furniture makers, then tested one by one.",
      background: "/products/mattress/mosaic/karmo-pattern-texture.webp",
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
        src: `${IMG}/inside/cushion-cutaway-hq.webp`,
        /* Re-cut (23 Nov 2026): the black first 1.8 s and the thin black border trimmed off,
           so it starts on the picture and fills its half. Original: v1-tisa.mp4.
           14 Dec 2026 (client): it used to end on 1.5 s of black; now it ends on the advert's own
           কারমো ফোম / KARMO FOAM card, taken from the full TVC (tvc-foam.mp4). */
        video: "/shared/videos/shorts/v1-tisa-karmo-foam-end.mp4",
        alt: "Karmo Foam TV advert with Tanzin Tisha",
        hoverLabel: "Tanzin Tisha for Karmo",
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
          "Standard sets are 22×22×4 (5 pcs) and 22×18×3 (5 pcs). Any required size can be cut to the maker's spec.",
      },
      {
        id: "care",
        question: "How should I care for foam after delivery?",
        answer:
          "Keep foam dry, avoid direct heat and sharp folds, and cover finished pieces. Store cut sheets flat and away from prolonged sun.",
      },
    ],
  },

  zones: false,

  lounge: {
    layout: "overlay",
    /* The words come from floorStage below, so the slide itself carries none. */
    headingLead: "",
    /* The foam stack on the right, standing on the room's floor with a glossy shadow. */
    floorStage: {
      /* Words are back (client, 14 Dec 2026): the heading on the wall, a smaller line on the dresser. */
      title: ["Where Signature", "comfort lies"],
      smallTitle: "Pure rubber grade",
      /* No white wedge any more (client): the stacks stand straight on the room's own floor. */
      /* Bigger and further right (client, 13 Dec 2026). Was 18.5vw wide, 15vw from the right. */
      /* Same build as the hero, but the glossy mirror starts strong right under the stack and
         fades away quickly downward (client, 23 Nov 2026). */
      place: { width: "20.5vw", left: "auto", right: "9vw", bottom: "5%", mirrorOpacity: 0.7, mirrorFade: 30, mirrorSkew: 1.8 },
      /* Phone: a bigger stack, still on the right. */
      mobilePlace: { width: "34vw", left: "auto", right: "4vw", bottom: "5%", mirrorOpacity: 0.7, mirrorFade: 30, mirrorSkew: 1.8 },
      /* One stack, standing still. Karmo Poly (client, 13 Dec 2026); was the green HD stack, foam-hd-hero-1200.webp. */
      products: [{ src: `${IMG}/hero/foam-poly-hero-1200.webp`, w: 800, h: 605 }],
      /* The turning NO FILLER seal from the foam detail pages, on the outer side of the green chair's
         arm (client, 13 Dec 2026). The seat and the wall above the foam were tried and turned down. */
      seal: { left: "12.9%", top: "71.7%", width: "clamp(50px, 5.3vw, 102px)" },
      /* Phone: the photo is sized by the band height there, so the chair is followed by that height. */
      mobileSeal: { left: "25vw", top: "67.5%", width: "44px" },
    },
    image: {
      src: `${IMG}/mosaic/spotlight-emerald-left-words.webp`,
      alt: "Emerald velvet armchair and oak dresser in a sunlit living room",
      width: 1280,
      height: 720,
      /* Phone: framed further left in the photo, so the chair sits more to the right. */
      position: "object-[0%_58%] md:object-[center_58%]",
    },
    slides: [
      {
        id: "lounge",
        align: "right",
        titleCard: true,
        headingScale: 80,
        headingLead: "",
        /* One even, light wash across the whole photo (no fade). The heading has its
           own shadow, so it stays readable on the pale wall. */
        titleOverlay: "linear-gradient(rgba(11,21,40,0.24), rgba(11,21,40,0.24))",
        /* A little further right on desktop. */
        headingClassName: "lg:translate-x-[3vw]",
        image: {
          src: `${IMG}/mosaic/spotlight-emerald-left-words.webp`,
          alt: "Emerald velvet armchair and oak dresser in a sunlit living room",
          width: 1280,
          height: 720,
          /* Phone: framed further left in the photo, so the chair sits more to the right. */
      position: "object-[0%_58%] md:object-[center_58%]",
        },
      },
    ],
  },

  about: {
    asHero: true,
    layout: "overlay",
    headingLead: "All your",
    headingAccent: "upholstery needs",
    kicker: "Set foam. No fillers. Built to last.",
    eyebrow: "Karmo Foam",
    bodyLead: "Karmo Foam",
    body:
      " is the major component for upholstery and furniture — light, durable and comfortable, cut as sets for sofas, cushions and maker lines across Bangladesh. Pure rubber grade. No filler used.",
    cta: [
      { label: "Find your perfect foam", href: "#foam-offers", primary: true },
      { label: "Contact us", href: "/contact" },
    ],
    image: {
      src: `${IMG}/hero/hero-foam-user-hq.webp`,
      alt: "Close-up of black egg-crate Karmo furniture foam",
      width: 2120,
      height: 742,
    },
    slides: [
      {
        id: "upholstery",
        align: "middle",
        titleCard: true,
        titleOverlay:
          "linear-gradient(to top, rgba(11,21,40,0.70) 0%, rgba(11,21,40,0.52) 45%, rgba(11,21,40,0.46) 100%)",
        headingLead: "All your upholstery needs",
        image: {
          src: `${IMG}/hero/hero-foam-user-hq.webp`,
          alt: "Close-up of black egg-crate Karmo furniture foam",
          width: 2120,
          height: 742,
        },
      },
    ],
  },

  promise: { hidden: true },
  spotlight: false,

  /* Two rows (client, 21 Dec 2026): the plain Set Foam first, the combo offers under it as before. */
  setProducts: {
    eyebrow: "Set Foam",
    headingLead: "Special offer price",
    headingAccent: "for you",
    body: "",
    textured: true,
    textureSrc: "/pages/foam/mosaic/foam-texture-hq.webp",
    texturePattern: "pebbles", /* the client's white pebble fabric (29 Dec 2026) */
    variant: "foam",
    offersId: "set-foam",
    contactLine: false,
    centreLast: true, /* the seventh card in the middle (client, 30 Dec 2026); at the left since 21 Dec */
    items: setFoamItems,
  },
  products: {
    eyebrow: "Combo / Hot offer",
    headingLead: "Combo offer price",
    headingAccent: "for you",
    body: "",
    textured: true,
    textureSrc: "/pages/foam/mosaic/foam-texture-hq.webp",
    texturePattern: "pebbles", /* the client's white pebble fabric (29 Dec 2026) */
    variant: "foam",
    offersId: "foam-offers",
    centreLast: false,
    items: comboItems,
  },
};

export default foamFurniture;
