import DivisionPage from "@/components/karmo/division/DivisionPage";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Comforter — HomeTex | Karmo Group",
  description: "Karmo HomeTex Comforter — soft, breathable home comfort, made in Bangladesh since 1965.",
};

/* Three comforter moments cut from the client's own advert (14 Dec 2026): spreading it, the hand on it, asleep under it.
   The full advert is in karmo-library/05-originals-masters/comforter-film-2026-12-14/. */
const SOFT_TOUCH_FILM = {
  video: "/pages/hometex/comforter/videos/comforter-soft-touch.mp4",
  poster: "/pages/hometex/comforter/videos/comforter-soft-touch-poster.webp",
  alt: "A floral Karmo comforter being spread and smoothed on a bed, then a woman asleep under it",
  title: "Soft Karmo comforter",
};

/* `/hometex/comforter` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "comforter",
  banner: {
    ...hometex.banner,
    /* Client, 7 Dec 2026: slides were changing too fast (default 4.8 s). */
    autoplay: 8000,
    wash: 0.1, /* only a trace of dark over the photos (client, 14 Dec 2026) */
    slides: [
      /* Slide 2 (client, 6 Dec 2026): the teal rose Karmo comforter in a bright morning bedroom, bed on the
         left and open window light on the right for the headline. Made with OpenRouter (Gemini 3 Pro Image)
         from the client's ChatGPT draft plus the real product photo; masters in
         karmo-library/05-originals-masters/comforter-hero-ai-2026-12-06/. */
      /* Slide 2 (client, 7 Dec 2026): the red-and-gold damask comforter bedroom with the two packed
         KARMO COMFORTER bags on the rug, widened for the hero with AI (Gemini 3 Pro Image) from the
         client's photo; masters in karmo-library/05-originals-masters/comforter-two-tiles-2026-12-07/.
         Was comforter-teal-rose-bedroom-soft.webp. */
      /* Client, 7 Dec 2026: this red bedroom is now slide 1; bags moved right and flattened locally
         (bagmove.py in the masters folder), heading raised to the top right over the curtains. */
      { id: "comforter-2", bg: "/pages/hometex/comforter/hero/comforter-red-damask-bags-wide-v4.webp", headline: "Wrap yourself in warmth", subtitle: "Soft, breathable Karmo comforters for every season, packed fresh and ready for your bed.", cta: { label: "Shop comforters", href: "#hometex-offers" }, align: "right", blockLeft: true, contentClassName: "justify-start! pt-[22vh] lg:max-w-none! lg:pr-[4vw]!" },
      /* One banner only: the orange comforter slide was dropped (client, 14 Dec 2026). */
    ],
  },
  /* The comforter rolls, the three "Why choose" tiles and the two up-close posters were removed
     (client, 13 Dec 2026). Null, or the template falls back to HomeTex's own "Why choose" columns. */
  recommended: null,
  /* Trial (client, 9 Dec 2026): new catalogue photos.
     The five designs here and in tileRowAfterGridTrial are the client's WhatsApp picks; Azure Bloom, Ivory Mosaic,
     Maple Springveil and Rosavelle use the raw folder photos until the client's nicer versions are downloaded.
     Originals in karmo-library/05-originals-masters/pillow-comforter-aesthetic-2026-12-09/. */
  tileRowTrial: {
    /* Four pictures, then a banner, then three, then a banner, as on the Furniture page (client, 14 Dec 2026). */
    clear: true, /* no wash over the pictures until hover (client, 14 Dec 2026) */
    label: "Karmo comforter designs",
    mobileTwoCol: true,
    tileClassName: "aspect-square", /* the photos are square, so they show whole (client, 9 Dec 2026) */
    items: [
      { img: "/pages/hometex/comforter/aesthetic/maple-springveil-autumn-bedroom.webp", title: "Maple Springveil" },
      { img: "/pages/hometex/comforter/aesthetic/ivory-mosaic-top-view-v5.webp", title: "Ivory Mosaic" },
      { img: "/pages/hometex/comforter/aesthetic/crimson-royale-bedroom.webp", title: "Crimson Royale" },
      { img: "/pages/hometex/comforter/aesthetic/azure-bloom-bedroom-zoom.webp", title: "Azure Bloom" },
    ],
  },
  /* The "Designed to endure" band under the tiles: the left picture alone, full width
     and a little taller than the screen; the right photo is dropped (client, 7 Dec 2026). */
  shapeGrid: {
    ...hometex.shapeGrid,
    spotlightFull: true,
    /* Right edge always whole; any crop comes off the left (client, 7 Dec 2026). */
    /* Client, 7 Dec 2026: the sleeping-woman picture swapped for hero slide 2's picture. */
    spotlight: { ...hometex.shapeGrid.spotlight, image: "/pages/hometex/comforter/comforter-orange-room-packages-hd5.webp", alt: "A sunlit bedroom with an orange Karmo comforter on the bed and two packed Karmo HomeTex bags at its foot", position: "object-center", heroType: true, overlayClassName: "bg-black/20", offsetY: "-4rem", padClassName: "md:pl-[6vw]!", subline: null, brand: null },
  },
  /* Four close corner views of the client's own comforter bedroom photos, side by side
     (Downloads\New folder, cropped below the logos; originals in
     karmo-library/05-originals-masters/comforter-corner-tiles-2026-12-07/). */
  /* The lounge slider shows only the blue patchwork comforter as one still picture —
     no slides, no arrows (client, 7 Dec 2026). */
  lounge: {
    ...hometex.lounge,
    /* A little taller than the template band, 1916/821 (client, 14 Dec 2026). */
    frameClassName: "relative h-[min(71svh,545px)] min-h-[435px] w-full md:h-auto md:min-h-0 md:aspect-[1916/860]",
    /* Picture remade wider and sharper with AI (3168px, was 1600px and cropped tight);
       master in karmo-library/05-originals-masters/comforter-blue-patchwork-ai-2026-12-07/. */
    slides: hometex.lounge.slides
      .filter((sl) => sl.id === "lounge-mosaic-blue")
      .map((sl) => ({
        ...sl,
        /* Two lines, so the heading stays on the plain floor and fits a phone. */
        headingLead: "Bespoke patterns,\nPure warmth",
        /* Same size, weight and left edge (6vw) as the hero and "Designed to endure" titles (client, 14 Dec 2026). */
        headingClassName: "text-white lg:ml-[calc(6vw-5rem-max(0px,(100vw-1600px)/2))]",
        headingStyle: { ...sl.headingStyle, fontSize: "clamp(1.2rem, 2.5vw, 2.2rem)", letterSpacing: "0.1em", whiteSpace: "pre-line", lineHeight: 1.3 },
        image: { ...sl.image, /* bed seen from above, AI (client, 14 Dec 2026); was comforter-orange-bedroom-bags.webp */ src: "/pages/hometex/comforter/comforter-blue-top-view-sage-v2.webp", width: 2300, height: 1032, position: "object-[58%_center] md:object-center" },
      })),
  },
  /* Trial (client, 9 Dec 2026): more of the client's picks; three pictures since 14 Dec 2026. */
  tileRowAfterGridTrial: {
    clear: true,
    label: "More Karmo comforter designs",
    tileClassName: "aspect-square", /* square photos shown whole (client, 9 Dec 2026) */
    items: [
      { img: "/products/hometex/comforter/views/rose-royal-bed.webp", title: "Rose Royal" },
      SOFT_TOUCH_FILM,
      { img: "/products/hometex/comforter/views/floral-reverie-bed.webp", title: "Floral Reverie" },
    ],
  },
};

export default function ComforterRoute() {
  return <DivisionPage data={page} />;
}
