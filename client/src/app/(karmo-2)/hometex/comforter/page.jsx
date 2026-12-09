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
  /* Comforter rolls in the home foam-grades style: a colour column per print, the roll at the foot,
     swelling on hover (client, 9 Dec 2026). grad: a bright, smooth take on the foam colours (client, 9 Dec 2026); lift raises the floor shadow. Rolls cut from the client's PSD "Comforter With names 2025"
     (copy in karmo-library/05-originals-masters/comforter-psd-2026-12-09/). */
  rollAccordion: {
    id: "comforter-rolls",
    label: "Karmo comforter prints",
    items: [
      { id: "golden-weave", name: "Golden", nameScale: 0.70, sub: "Karmo", grade: "Weave Comforter", top: "#0b3d1f", bottom: "#1f9d55", grad: "linear-gradient(180deg, #0a7a2a 0%, #12b33c 55%, #5fe07a 100%)", lift: 4, href: "/hometex/comforter/comforter-golden-weave", src: "/pages/hometex/comforter/rolls/golden-weave.webp", w: 808, h: 519, alt: "Rolled Karmo Golden Weave comforter", aria: "Karmo Golden Weave comforter" },
      { id: "blue-mandala", name: "Blue", nameScale: 1.00, sub: "Karmo", grade: "Mandala Comforter", top: "#4a0631", bottom: "#d81b78", grad: "linear-gradient(180deg, #b0000f 0%, #ea1c24 55%, #ff6a5c 100%)", lift: 4, href: "/hometex/comforter/comforter-blue-mandala", src: "/pages/hometex/comforter/rolls/blue-mandala.webp", w: 795, h: 547, alt: "Rolled Karmo Blue Mandala comforter", aria: "Karmo Blue Mandala comforter" },
      { id: "ivory-flower", name: "Ivory", nameScale: 0.84, sub: "Karmo", grade: "Flower Comforter", top: "#5a0505", bottom: "#e53935", grad: "linear-gradient(180deg, #4a1488 0%, #7b2fd0 55%, #b57cff 100%)", lift: 4, href: "/hometex/comforter/comforter-ivory-flower", src: "/pages/hometex/comforter/rolls/ivory-flower.webp", w: 814, h: 510, alt: "Rolled Karmo Ivory Flower comforter", aria: "Karmo Ivory Flower comforter" },
      { id: "red-stripe", name: "Red", nameScale: 1.00, sub: "Karmo", grade: "Stripe Comforter", top: "#03123d", bottom: "#1e5bd8", grad: "linear-gradient(180deg, #0b2fb0 0%, #1f5cff 55%, #6fa0ff 100%)", lift: 4, href: "/hometex/comforter/comforter-red-stripe", src: "/pages/hometex/comforter/rolls/red-stripe.webp", w: 850, h: 501, alt: "Rolled Karmo Red Stripe comforter", aria: "Karmo Red Stripe comforter" },
      { id: "multi-leaves", name: "Multi", nameScale: 0.84, sub: "Karmo", grade: "Leaves Comforter", top: "#6b2300", bottom: "#f57c00", grad: "linear-gradient(180deg, #d14a00 0%, #ff7a00 55%, #ffb24a 100%)", lift: 4, href: "/hometex/comforter/comforter-multi-leaves", src: "/pages/hometex/comforter/rolls/multi-leaves.webp", w: 856, h: 550, alt: "Rolled Karmo Multi Leaves comforter", aria: "Karmo Multi Leaves comforter" },
      { id: "black-diamond", name: "Black", nameScale: 0.84, sub: "Karmo", grade: "Diamond Comforter", top: "#7a5200", bottom: "#f2b705", grad: "linear-gradient(180deg, #e0a800 0%, #ffd21a 55%, #fff07a 100%)", lift: 4, href: "/hometex/comforter/comforter-black-diamond", src: "/pages/hometex/comforter/rolls/black-diamond.webp", w: 900, h: 464, alt: "Rolled Karmo Black Diamond comforter", aria: "Karmo Black Diamond comforter" },
      { id: "pink-flower", name: "Pink", nameScale: 1.00, sub: "Karmo", grade: "Flower Comforter", top: "#033b3b", bottom: "#0fa3a3", grad: "linear-gradient(180deg, #04646a 0%, #0aa3a8 55%, #4fd9d6 100%)", lift: 4, href: "/hometex/comforter/comforter-pink-flower", src: "/pages/hometex/comforter/rolls/pink-flower.webp", w: 900, h: 501, alt: "Rolled Karmo Pink Flower comforter", aria: "Karmo Pink Flower comforter" },
      { id: "mist-flower", name: "Mist", nameScale: 1.00, sub: "Karmo", grade: "Flower Comforter", top: "#21053d", bottom: "#7b2cbf", grad: "linear-gradient(180deg, #b0000f 0%, #ea1c24 55%, #ff6a5c 100%)", lift: 4, href: "/hometex/comforter/comforter-mist-flower", src: "/pages/hometex/comforter/rolls/mist-flower.webp", w: 879, h: 516, alt: "Rolled Karmo Mist Flower comforter", aria: "Karmo Mist Flower comforter" },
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
  /* Trial (client, 9 Dec 2026): new catalogue photos under the three main pictures, to compare the two rows.
     The five designs here and in tileRowAfterGridTrial are the client's WhatsApp picks; Azure Bloom, Ivory Mosaic,
     Maple Springveil and Rosavelle use the raw folder photos until the client's nicer versions are downloaded.
     Remove whichever row is not chosen. Originals in karmo-library/05-originals-masters/pillow-comforter-aesthetic-2026-12-09/. */
  tileRowTrial: {
    label: "Karmo comforter designs",
    tileClassName: "aspect-square", /* the photos are square, so they show whole (client, 9 Dec 2026) */
    items: [
      { img: "/pages/hometex/comforter/aesthetic/azure-bloom-bedroom.webp", title: "Azure Bloom" },
      { img: "/pages/hometex/comforter/aesthetic/ivory-mosaic-bedroom.webp", title: "Ivory Mosaic" },
      { img: "/pages/hometex/comforter/aesthetic/crimson-royale-bedroom.webp", title: "Crimson Royale" },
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
        image: { ...sl.image, src: "/pages/hometex/comforter/comforter-orange-bedroom-bags.webp", width: 1839, height: 855 },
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
  /* Trial (client, 9 Dec 2026): two more of the client's picks under the two main pictures, to compare. */
  tileRowAfterGridTrial: {
    label: "More Karmo comforter designs",
    tileClassName: "aspect-square", /* square photos shown whole (client, 9 Dec 2026) */
    items: [
      { img: "/pages/hometex/comforter/aesthetic/maple-springveil-bedroom.webp", alt: "Grey Maple Springveil Karmo comforter with orange maple leaves on a bed" },
      { img: "/pages/hometex/comforter/aesthetic/rosavelle-bedroom.webp", alt: "Grey Rosavelle Karmo comforter with red flowers on a bed" },
    ],
  },
};

export default function ComforterRoute() {
  return <DivisionPage data={page} />;
}
