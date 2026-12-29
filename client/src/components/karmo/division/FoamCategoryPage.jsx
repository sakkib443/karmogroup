import DivisionPage from "@/components/karmo/division/DivisionPage";
import foam from "@/data/divisions/foam";
import foamFurniture from "@/data/divisions/foamFurniture";
import { contourGroups } from "@/data/divisions/foamContour";

/**
 * Foam category landings — the three mega-menu columns.
 * Sub-items may deep-link to products; these pages are the category homes.
 */

const CATEGORIES = {
  furniture: {
    slug: "furniture",
    title: "Furniture & Upholstery Foam",
    description:
      "Karmo set and block foam grades for furniture and upholstery — Poly, 280, 2001, HD, 4G, 1965 and Signature.",
    headingLead: "Furniture &",
    headingAccent: "upholstery",
    kicker: "Set and block foam grades for makers",
  },
  "bed-automotive": {
    slug: "bed-automotive",
    title: "Bed & Automotive Foam",
    description:
      "Contour design, acoustic and bed foam for sleep and automotive interiors.",
    headingLead: "Bed &",
    headingAccent: "automotive",
    kicker: "Contour, acoustic and bed foam",
  },
  footwear: {
    slug: "footwear",
    title: "Footwear Foam",
    description:
      "Peeling roll, load-bearing and visco-elastic foam for collar, tongue and insole.",
    headingLead: "Footwear",
    headingAccent: "foam",
    kicker: "Load-bearing grades for footwear plants",
  },
};

// Bed & Automotive keeps the pre-merge foam shape-grid (rendered by the legacy
// BedAutomotiveShapeGrid): the shared foam.shapeGrid was later reworked toward
// footwear content, which does not belong on this page. Only the highlight-0
// background (train) and the spotlight image (banner-01) are this page's own.
const BED_AUTOMOTIVE_SHAPEGRID = {
  background: "pebbles", /* the client's white fabric tile (29 Dec 2026); a picture path here works as before */
  highlights: [
    {
      id: "no-filler",
      icon: "shield",
      badge: "red",
      title: "No Filler",
      overview:
        "100% pure rubber-grade foam — maximum density, clean finish and strength that stands through daily use.",
    },
    {
      id: "long-durability",
      icon: "feather",
      badge: "blue",
      title: "Long Durability",
      overview:
        "Engineered to resist sagging and hold structure — support that stays true for years of seating.",
    },
    {
      id: "more-resilient",
      icon: "certificate",
      badge: "green",
      title: "More Resilient",
      overview:
        "Superior rebound and firm airflow so cushions recover quickly and stay comfortable.",
    },
  ],
  /* Old left banner, replaced 24 Nov 2026 — kept, unused, for a quick restore. */
  oldSpotlight: {
    image: "/pages/foam/banner-01.webp",
    alt: "A calm living room with deep foam sofa seating",
    /* Light scrim so the dark heading stays readable against the bright sky —
       the client's ask; the image had none before. */
    overlay: true,
    headingLead: "Designed",
    headingAccent: "to",
    headingEnd: "endure",
    subline: "High-density cores and open airflow for everyday living rooms.",
    brand: "Karmo Foam",
  },
  /* Two foam-benefit claims, not certification photos — the client's ask.
     Icon and colour are picked in `CertCard` itself (bed icon, orange first;
     car icon, purple second), matched to this page's own two audiences. */
  certifications: [
    {
      id: "sleep-support",
      title: "Restful Sleep Support",
      body: "Consistent density under mattresses and cushions holds its shape night after night — no sagging, no lost support.",
    },
    {
      id: "smooth-journey",
      title: "Smooth Every Journey",
      body: "Firm, resilient foam in seats and interiors absorbs road vibration — comfortable for the whole ride.",
    },
  ],
  /* Right banner is now a still showcase image (the brand film was dropped at
     the client's ask) — the two banners share the width 50/50. */
  /* Left: the decorated cycle-rickshaw under the lens (client, 7 Dec 2026; was the green
     auto-rickshaw) — replaces the "Designed to endure" spotlight. Row is about 1.5 : 1 per
     cell so the rickshaw and the wide bed both show whole enough. */
  spotlight: {
    image: "/pages/foam/bed-automotive/karmo-rickshaw-under-the-lens.webp",
    alt: "A brightly decorated cycle-rickshaw, a magnifying glass revealing the layers of Karmo foam in its seat",
    /* High in the frame, so the lens over the seat foam is not cut off at the top. */
    position: "object-[center_18%]",
    overlay: false,
  },
  rowClass: "md:h-[33vw]",
  className: "mt-[6px] mb-1.5",
  rightPosition: "object-[60%_center]",
  rightImage: "/pages/foam/bed-automotive/hospital-bed-foam-branding-showcase.webp",
  rightAlt:
    "A Karmo navy mattress on a hospital bed, a magnifying glass revealing the KARMO foam inside",
};

/* Footwear: the client's sunlit living room, a man in Karmo trainers on the sofa and a cream foam roll on
   the floor (client, 5 Dec 2026). */
const FOOTWEAR_LOUNGE_IMAGE = {
  src: "/pages/foam/furniture/bands/footwear-comfort-sunlit-room.webp",
  alt: "A man in Karmo trainers relaxing on a sofa in a sunlit living room, a roll of Karmo foam on the floor",
  position: "object-center",
  width: 1672,
  height: 941,
};
function footwearLounge() {
  return {
    ...foam.lounge,
    image: FOOTWEAR_LOUNGE_IMAGE,
    slides: foam.lounge.slides.map((s) => ({ ...s, headingLead: "THE COMFORT YOU FEEL EVERY DAY", image: FOOTWEAR_LOUNGE_IMAGE })),
  };
}

export function buildFoamCategoryData(key) {
  const cat = CATEGORIES[key];
  if (!cat) return foam;

  return {
    ...foam,
    /* Bed & Automotive: the old hero picture is skipped for now (client, 24 Nov 2026) —
       the chair band ("Premium Automotive Foam") moves up and is the hero instead. */
    bedAutomotiveHero: null,
    /* After the icon strip: four pictures 2 × 2. The baked badge, arrows, tagline and logos were removed and the joins
       cross-faded (client, 3 Dec 2026); the badge, its turning arrows and the tagline sit on top as separate pictures. Originals in karmo-library.
       All four redone from the client's newer pictures; the soft faded middle was taken off, they are plain sharp squares now (client, 7 Dec 2026). */
    quadMosaic: key === "bed-automotive" ? {
      items: [
        { src: "/pages/foam/bed-automotive/mosaic/tl-tuktuk-clean.webp", alt: "Karmo foam in an auto-rickshaw seat, under a magnifying glass" },
        { src: "/pages/foam/bed-automotive/mosaic/tr-sofa-clean.webp", alt: "Karmo HD foam slabs beside a teal sofa" },
        { src: "/pages/foam/bed-automotive/mosaic/bl-bag-clean.webp", alt: "Karmo foam inside a backpack, under a magnifying glass" },
        { src: "/pages/foam/bed-automotive/mosaic/br-shoe-clean.webp", alt: "A sports shoe with a roll of Karmo foam" },
      ],
      badge: {
        src: "/pages/foam/bed-automotive/mosaic/badge.webp",
        arrows: "/pages/foam/bed-automotive/mosaic/badge-arrows.webp",
        tagline: "/pages/foam/bed-automotive/mosaic/tagline.webp",
      },
    } : null,
    // Footwear-only: drop the shared shape-grid feature cards and show just the
    // two "Designed to endure" shoe photos, full-bleed 50/50.
    footwearEndureBand: key === "footwear" ? true : null,
    /* The dual-foam insole is the first banner now; `true` brings back the red shoe one (client, 21 Dec 2026). */
    /* First banner: a slider of the foam-cell picture and the closed-cell foam (client, 22 Dec 2026);
       "foam-cells" shows the foam-cell picture alone, "dual-foam" brings back the insole one. */
    footwearHero: key === "footwear" ? "slider" : null,
    /* The client's five foam pictures as full-width banners, spread down the page (21 Dec 2026). */
    footwearBanners: key === "footwear",
    footwearCatalogue: key === "footwear",
    /* The four "in use" pictures (footwear/tiles/) are off: the four foams took their place (client, 22 Dec 2026). */
    // Footwear and Bed & Automotive both drop the generic
    // "Built density by density" zones band.
    zones:
      key === "footwear" || key === "bed-automotive" ? null : foam.zones,
    /* Bed & Automotive: "Why choose" band removed (client, 24 Nov 2026); its auto-rickshaw
       auto-rickshaw picture now fills the left of the two banners below, beside the hospital bed. */
    recommended: key === "bed-automotive" ? null : key === "footwear" ? {
      ...foam.recommended,
      tall: true,
      bare: true,
      /* Two pictures, half the screen each: the third (density cutaway) was dropped (client, 5 Dec 2026). */
      columns: foam.recommended.columns.filter((c) => c.id !== "airflow").map((c) => (c.id === "firm" ? {
        /* First panel: the client's sunset running-shoe close-up (5 Dec 2026), upright to fit the tall panel. */
        ...c,
        image: "/pages/foam/furniture/why/footwear-sunset-stride.webp",
        alt: "A runner's Karmo sports shoe striking the road at sunset, the foam layers of the sole in view",
        /* Collar, tongue and insole marked on the shoe, as on the cut-open shoe that was here (client, 22 Dec 2026).
           at = dot, to = end of the slanted line, [x%, y%] of the picture (1129 x 1393). */
        imageSize: [1129, 1393],
        points: [
          { id: "collar", at: [43.5, 37.5], to: [32, 32], part: "Collar", density: "Mid density" },
          { id: "tongue", at: [66, 42.5], to: [79, 34.5], part: "Tongue", density: "Low density" },
          { id: "insole", at: [50, 58], to: [38, 68.5], part: "Insole", density: "High density" },
        ],
      } : c.id === "density" ? {
        /* The insole with its foam layers took the place of the hand bending a shoe (client, 24 Dec 2026). */
        ...c,
        image: "/pages/foam/footwear/tiles/insole-layers.webp",
        alt: "A foam insole on cream, green and pink Karmo foam, a round close view showing its layers",
      } : c)),
    } : foam.recommended,

    shapeGrid:
      key === "footwear"
        ? { hidden: true }
        : key === "bed-automotive"
          ? BED_AUTOMOTIVE_SHAPEGRID
          : foam.shapeGrid,
    shapeGridVariant:
      key === "bed-automotive" ? "bed-automotive-legacy" : foam.shapeGridVariant,
    lounge: key === "bed-automotive" ? {
      ...foam.lounge,
      asHero: true,
      image: {
        ...foam.lounge.image,
        src: "/pages/foam/bed-automotive/hero-automotive-bus-seats.webp",
        position: "object-center"
      },
      /* The client's three banners (22 Dec 2026): the bus-seat film, the office chair and car seat, and the
         bed, acoustic and rebonded foam picture. The foams are already in them. */
      slides: [{
        id: "bed-auto-bus-seats",
        align: "left",
        valign: "top",
        topPad: "min(28vh,24vw)",
        headingLead: "Comfort for",
        headingAccent: "every journey",
        kicker: "Seat foam for buses, cars and coaches",
        cta: null,
        image: {
          /* The still shown before the film plays: the new film's first frame (29 Dec 2026). Before: hero-automotive-bus-seats.webp */
          src: "/pages/foam/bed-automotive/videos/hero-bus-seats-film-v2-poster.webp",
          alt: "Blue coach seats, a magnifying glass showing the red Karmo foam inside one, beside a Karmo Poly stack and two contour seat foams",
          position: "object-[20%_50%] md:object-center"
        },
        video: {
          /* The client's new cut of the film: the foam in the magnifying glass is red (29 Dec 2026).
             Before: videos/hero-bus-seats-film.mp4 and its -poster.webp */
          src: "/pages/foam/bed-automotive/videos/hero-bus-seats-film-v2.mp4",
          poster: "/pages/foam/bed-automotive/videos/hero-bus-seats-film-v2-poster.webp",
          position: "object-[20%_50%] md:object-center",
          loop: true
        },
        holdMs: 8000
      }, {
        id: "bed-auto-chair-seat",
        align: "right",
        valign: "top",
        topPad: "min(27vh,23vw)",
        headingLead: "Shaped foam",
        headingAccent: "for every seat",
        kicker: "For office chairs and car seats",
        cta: null,
        image: {
          src: "/pages/foam/bed-automotive/hero-office-chair-car-seat.webp",
          alt: "A leather office chair and a car seat cut open to show the Karmo foam inside, beside a Karmo 2001 contour seat and a stack of Karmo Signature foam",
          position: "object-[80%_50%] md:object-center"
        },
        holdMs: 5500
      }, {
        id: "bed-auto-bed-acoustic-rebonded",
        align: "left",
        valign: "top",
        topPad: "min(28vh,24vw)",
        headingLead: "Soft beds,",
        headingAccent: "quiet rooms",
        kicker: "Bed foam, acoustic foam and rebonded foam",
        cta: null,
        image: {
          src: "/pages/foam/bed-automotive/hero-bed-acoustic-rebonded-foam.webp",
          alt: "Karmo foams laid out in diamonds: pink bed foam sheets in a stack, black sheets, and grey acoustic and rebonded foam in waves and egg-crate shapes",
          position: "object-[30%_50%] md:object-center"
        },
        /* the grey and white foam is busy behind the words: a light wash keeps them readable */
        overlay: { color: "#000000", opacity: 38 },
        holdMs: 5500
      }]
    } : key === "footwear" ? footwearLounge() : foam.lounge,
    about: {
      ...foam.about,
      eyebrow: "Karmo Foam",
      headingLead: cat.headingLead,
      headingAccent: cat.headingAccent,
      kicker: cat.kicker,
      bodyLead: "Karmo Foam",
      body: ` — ${cat.description}`,
    },
    /* Live shop foam SKUs are furniture combos. Bed & Automotive
       and Footwear have no matching shop products on karmogroup.com. */
    products:
      key === "bed-automotive" || key === "footwear"
        ? { hidden: true }
        : foam.products,

    ...(key === "bed-automotive" ? FURNITURE_PATTERN : {}),
  };
}

/* Bed & Automotive follows the Furniture page's design from the icon strip down (client,
   8 Dec 2026): the four room pictures, the seven grade columns, the "organized" grid with its
   films and FAQ, the lounge band with the foam stack, and the offers. The hero slides and the
   icon strip above it stay exactly as they were. The pictures are Furniture's for now — the
   client will swap them later. Nothing is written back into foamFurniture, so the Furniture
   page itself does not change. */
/* The Bed & Automotive lounge banner (client, 12 Dec 2026). */
const BED_AUTO_LOUNGE_IMAGE = {
  src: "/pages/foam/bed-automotive/contour-lounge-banner-v3.webp",
  alt: "Three Karmo contour foam seats in charcoal and red standing in a sunlit living room",
  width: 1920,
  height: 915,
  position: "object-[82%_100%] md:object-[center_100%]",
};

const FURNITURE_PATTERN = {
  /* Sections the Furniture page does not have. */
  quadMosaic: null,
  recommended: null,
  zones: null,
  promise: { hidden: true },
  /* The Furniture page's own run of sections. */
  /* The four pictures under the icon strip are this page's own four lines, not Furniture's
     sofa/set/chair/bed rooms (client, 12 Dec 2026): contour design, rebonded, bed and acoustic
     foam, in that order. Each is made from the client's own material — the Chattogram contour
     seat on a studio ground, the home page's rebonded block, the sunlit Karmo bedroom cut
     square round the lens, and a still from the acoustic-wall film.
     Later the same day (client): rebonded takes the home page's own colourful block, and bed
     foam moves to the calm sunlit bedroom — the warm orange one read too heavy in the row.
     Then contour takes the olive Dhaka seat on the orange ground of its own accordion panel,
     reflection and all, in place of the red Chattogram one (client, 12 Dec 2026).
     13 Dec 2026 (client): acoustic shows the foam in use, on the walls of a home cinema.
     14 Dec 2026 (client): all four now show finished rooms, no bare foam, each taken from what the
     foam catalogue says the foam is for: a contour chair (the client chose it over coach seats), a firm bed, a patient bed, a recording studio. */
  furnitureBrands: {
    ...foamFurniture.furnitureBrands,
    sofas: [
      {
        id: "rebonded",
        src: "/pages/foam/bed-automotive/rooms/karmo-rebonded-foam-bed-navy-bedroom.webp",
        alt: "A cream upholstered bed with navy cushions and throw in a navy bedroom",
        label: "Rebonded foam",
      },
      {
        id: "contour",
        src: "/pages/foam/bed-automotive/rooms/karmo-contour-foam-lounge-chair.webp",
        alt: "An orange contour lounge chair with a rolled headrest in a sunlit living room",
        label: "Contour design foam",
      },
      {
        id: "acoustic",
        src: "/pages/foam/bed-automotive/rooms/karmo-acoustic-soundproof-foam-bd.webp",
        alt: "Karmo acoustic soundproofing foam panel for studio walls",
        label: "Acoustic foam",
      },
      {
        id: "bed",
        src: "/pages/foam/bed-automotive/rooms/karmo-high-density-bed-foam.webp",
        alt: "Karmo high density foam sheet for bed and mattress",
        label: "Bed foam",
      },
    ],
  },
  /* The five contour designs in place of Furniture's seven grades (client, 8 Dec 2026). */
  furnitureGrades: { ...foamFurniture.furnitureGrades, set: "contour" },
  /* Between the contour columns and the three foams: the client's folded foam picture with a beam of light
     from one spot to their close picture of the foam rolls (client, 20 Dec 2026). */
  zoomBand: {
    label: "Karmo foam, close up",
    copy: {
      badge: "PU Foam",
      title: "High-Performance",
      accent: "Foam",
      body: "Engineered for comfort, support\nand long-lasting performance.",
      points: [
        { icon: "layers", label: "Cushioning\nPerformance" },
        { icon: "feather", label: "Lightweight\n& Flexible" },
        { icon: "air", label: "Breathable\nStructure" },
        { icon: "shield", label: "Durable\n& Long-Lasting" },
      ],
    },
    background: { src: "/pages/foam/bed-automotive/foams/white-foam-folds.webp", alt: "White foam sheets folded and rolled in soft curves, lit in warm yellow" },
    closeUp: { src: "/pages/foam/bed-automotive/foams/foam-cells-cream-v2.webp", alt: "Cream foam magnified to show its open round cells" },
  },
  /* Three foams side by side between the contour columns and the films, the Comforter page's
     three-picture row (client, 18 Dec 2026). */
  tileRow: {
    clear: true,
    label: "Acoustic, rebonded and bed foam",
    tileClassName: "aspect-square",
    items: [
      { id: "acoustic-foam", img: "/pages/foam/bed-automotive/foams/acoustic-foam-v2.webp", title: "Acoustic Foam", alt: "Grey Karmo acoustic foam with an egg-crate surface, close up" },
      { id: "rebonded-foam", img: "/pages/foam/bed-automotive/foams/rebonded-foam.webp", title: "Rebonded Foam", alt: "Karmo rebonded foam as a block, sheets and a roll, made from pressed foam chips" },
      { id: "bed-foam", img: "/pages/foam/bed-automotive/foams/bed-foam-v2.webp", title: "Bed Foam", alt: "Dark grey Karmo bed foam sheets folded in curves, close up" },
    ],
  },
  /* The left film is this page's own: a finished contour chair slides in from the left, three contour
     foams from the right, and a lens shows the foam inside the chair (client, 14 Dec 2026). Made by code;
     script and parts in karmo-library/05-originals-masters/contour-seat-motion-2026-12-14/. Furniture keeps
     its "bears every load" advert. */
  shapeGrid: {
    ...foamFurniture.shapeGrid,
    spotlight: {
      ...foamFurniture.shapeGrid.spotlight,
      film: "/pages/foam/bed-automotive/videos/contour-foam-seat-motion.mp4",
      filmAlt: "Contour chair beside three Karmo contour foams, a magnifying glass showing the foam inside the chair",
      filmLabel: "Karmo contour foam",
      filmBackdrop: "linear-gradient(180deg, #e3d9cf 0%, #e3d9cf 81%, #8d6a4b 82%, #8d6a4b 100%)",
      /* Middle tile: the client's open road, with the kinds of chair Karmo foam goes into passing over it
         one after another (client, 21 Dec 2026). The road is the coach-seat picture with the seat taken
         out; the other chairs are cut from pictures already on this site. */
      middleFilm: undefined,
      middleStill: "/pages/foam/bed-automotive/seats/open-road.webp",
      middleFilmAlt: "An open country road between green fields",
      middleSeats: [
        { src: "/pages/foam/bed-automotive/seats/coach-seat.webp", alt: "Blue coach seat with grey armrests" },
        { src: "/pages/foam/bed-automotive/seats/office-chair.webp", alt: "Brown leather office chair, its seat cut open to show the Karmo foam" },
        { src: "/pages/foam/bed-automotive/seats/lounge-chair.webp", alt: "Orange lounge chair on wooden legs" },
        { src: "/pages/foam/bed-automotive/seats/car-seat.webp", alt: "Brown leather car seat, its back cut open to show the Karmo foam" },
      ],
      middleFilmLabel: "Karmo automotive foam",
    },
    /* Right film, also this page's own: foam chips fly in, a press squeezes them into one rebonded block,
       then a finished bed slides in (client, 14 Dec 2026). Made by code; parts in karmo-library/
       05-originals-masters/rebonded-press-motion-2026-12-14/. Furniture keeps the Tisha film. */
    inside: {
      ...foamFurniture.shapeGrid.inside,
      photo: {
        src: "/pages/foam/bed-automotive/videos/rebonded-foam-press-poster.webp",
        video: "/pages/foam/bed-automotive/videos/rebonded-foam-press-motion.mp4",
        alt: "Foam chips pressed into one Karmo rebonded foam block beside a finished bed. Small pieces, one strong block.",
        hoverLabel: "Karmo rebonded foam",
      },
    },
  },
  shapeGridVariant: foamFurniture.shapeGridVariant,
  /* The lounge slot here is taken by the hero at the top, so the middle band comes
     from its own key (see DivisionPage). */
  /* Bed & Automotive gets its own banner there: the client's living-room photo with the three
     contour seats already standing on it, reflections and all (client, 12 Dec 2026). The picture
     is complete, so the separate green HD stack overlay is switched off. Anchored to the bottom
     so the band aspect only ever crops the empty wall at the top, and to the bottom right on a
     phone, where the frame is tall and the seats sit on the right. */
  loungeBand: {
    ...foamFurniture.lounge,
    floorStage: false,
    image: BED_AUTO_LOUNGE_IMAGE,
    slides: foamFurniture.lounge.slides.map((sl) => ({ ...sl, headingLead: "Decades of Craft, Designed for Today", image: BED_AUTO_LOUNGE_IMAGE })),
  },
  /* This page's own products, not Furniture's set foams: the contour foams under a heading per
     design — Karmo, Dhaka, Chattogram, Sylhet, Catalogue (client, 17 Dec 2026). */
  products: {
    offersId: foamFurniture.products.offersId,
    textureSrc: foamFurniture.products.textureSrc,
    groups: contourGroups,
  },
};

export const foamCategoryMeta = CATEGORIES;

export default function FoamCategoryPage({ categoryKey, children }) {
  const data = buildFoamCategoryData(categoryKey);
  return <DivisionPage data={data}>{children}</DivisionPage>;
}
