import DivisionPage from "@/components/karmo/division/DivisionPage";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Comforter — HomeTex | Karmo Group",
  description: "Karmo HomeTex Comforter — soft, breathable home comfort, made in Bangladesh since 1965.",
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
      { id: "comforter-2", bg: "/pages/hometex/comforter/hero/comforter-red-damask-bags-wide-v4.webp", headline: "Wrap yourself in warmth", subtitle: "Soft, breathable Karmo comforters for every season, packed fresh and ready for your bed.", cta: { label: "Shop comforters", href: "#hometex-offers" }, align: "right", blockLeft: true, contentClassName: "justify-start! pt-[18vh]" },
      { id: "comforter-1", bg: "/pages/hometex/comforter.webp", headline: "Comforters that feel like home", subtitle: "Light, cosy and easy to care for: Karmo comforters bring hotel-soft comfort to your everyday bed.", cta: { label: "Shop comforters", href: "#hometex-offers" }, align: "left" },
    ],
  },
  /* "Why choose Karmo HomeTex?" as three full-screen pictures side by side, no heading,
     names on hover — same as the Pillow page (client, 7 Dec 2026). */
  tileRow: {
    label: "Why choose Karmo comforters",
    /* Client: a little taller than 4:3, shorter than square (7 Dec 2026). */
    tileClassName: "aspect-[6/5]",
    /* Right tile: the client's "Karmo Makes You Lazy" poster, logos and hotline cropped off
       (copy in karmo-library/03-image-candidates/comforter-lazy-ref/). Same hover as the
       other two (client ask). */
    items: [
      /* Client, 7 Dec 2026: the lazy poster moved to the middle, the second picture to the right. */
      ...hometex.recommended.columns.slice(0, 1).map((c) => ({ img: c.image, title: c.caption })),
      { img: "/pages/hometex/comforter/comforter-makes-you-lazy.webp", title: hometex.recommended.columns[2].caption, alt: "Karmo Makes You Lazy: someone curled up inside a rolled Karmo comforter on a mattress" },
      ...hometex.recommended.columns.slice(1, 2).map((c) => ({ img: c.image, title: c.caption })),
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
    /* Picture remade wider and sharper with AI (3168px, was 1600px and cropped tight);
       master in karmo-library/05-originals-masters/comforter-blue-patchwork-ai-2026-12-07/. */
    slides: hometex.lounge.slides
      .filter((sl) => sl.id === "lounge-mosaic-blue")
      .map((sl) => ({
        ...sl,
        image: { ...sl.image, src: "/pages/hometex/comforter/comforter-blue-bedroom-mustard-sun.webp", width: 2650, height: 1232 },
      })),
  },
  tileRowAfterGrid: {
    label: "Karmo comforters up close",
    tileClassName: "aspect-[11/10] md:aspect-auto md:h-[calc(100dvh_-_112px_+_7vh)]", /* full screen tall (client, 7 Dec) */
    /* Two pictures (client, 7 Dec 2026): the client's own posters, as sent (masters in
       karmo-library/05-originals-masters/comforter-up-close-2026-12-07/). */
    items: [
      { img: "/pages/hometex/comforter/up-close/comforter-hand-floral-quilt-nologo.webp", alt: "A hand pressing a soft cream Karmo quilt with blue and pink flowers: moments that make a house feel like home" },
      { img: "/pages/hometex/comforter/up-close/comforter-ac-quilt-sleeping-nologo.webp", alt: "A woman sleeping peacefully, hugging a coral floral Karmo AC Quilt" },
    ],
  },
};

export default function ComforterRoute() {
  return <DivisionPage data={page} />;
}
