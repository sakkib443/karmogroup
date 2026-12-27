import DivisionPage from "@/components/karmo/division/DivisionPage";
import { comforterCatalogue } from "@/components/karmo/product/comforter/comforterDetailData";
import { cardsWithOverrides } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import PageGuide from "@/components/karmo/seo/PageGuide";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";

const PATH = "/hometex/comforter";
/* One bag only: the big bag taken out, the bag from the client's Crimson Royale photo (Aesthetic With Bag) standing where the big one stood (client, 23 Dec 2026). Was karmo-microfiber-comforter-set.webp. */
const HERO = "/pages/hometex/comforter/hero/karmo-comforter-set-one-bag-v9.webp";
/* Title, description and picture alt from the client's SEO list. */
const SEO = seoProductForPage(PATH);

export const metadata = pageMetadata({ title: SEO.title, description: SEO.description, path: PATH, image: HERO, imageAlt: SEO.alt });

/* Two comforter moments cut from the client's own advert (14 Dec 2026): spreading it and the hand on it.
   The third clip (a woman asleep, her face showing) was cut off at the client's request (23 Dec 2026).
   The full advert is in karmo-library/05-originals-masters/comforter-film-2026-12-14/. */
const SOFT_TOUCH_FILM = {
  video: "/pages/hometex/comforter/videos/comforter-soft-touch-no-face.mp4",
  poster: "/pages/hometex/comforter/videos/comforter-soft-touch-no-face-poster.webp",
  alt: "A floral Karmo comforter being spread on a bed and smoothed by hand",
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
      { id: "comforter-2", bg: HERO, alt: SEO.alt, headline: "Luxury Woven into every thread", subtitle: "Soft, breathable Karmo comforters for every season, packed fresh and ready for your bed.", align: "right", blockLeft: true, contentClassName: "justify-start! pt-[16vh] lg:max-w-none! lg:pr-[4vw]!" },
      /* Slide 2: the client's film of the grey comforter with red flowers on a wooden bed, silent and
         looping (Comforter_2026\Video, client 24 Dec 2026). The film is 8 s, the same as the slide. */
      { id: "comforter-film", line: "Light, warm Karmo comforters for AC rooms and winter nights.", bg: "/pages/hometex/comforter/videos/karmo-comforter-wooden-bed-hero-poster.webp", video: "/pages/hometex/comforter/videos/karmo-comforter-wooden-bed-hero.mp4", alt: "A grey Karmo comforter with red flowers spread on a wooden bed with white pillows", headline: "Soft layers, sweet dreams", align: "left", contentClassName: "justify-start! pt-[min(27vh,24vw)]" },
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
      /* Tiles 1 and 3 are the client's AC quilt photos (AC_Quilts\Aesthetic, 24 Dec 2026). Were Maple Springveil
         (karmo-maple-springveil-comforter-bedroom.webp) and Crimson Royale (crimson-royale-bedroom.webp). */
      { img: "/pages/hometex/comforter/aesthetic/karmo-ac-quilt-orange-patchwork-slow-living.webp", title: "Orange Patchwork AC Quilt", alt: "Karmo AC quilt in orange patchwork with an open book on it" },
      { img: "/pages/hometex/comforter/aesthetic/karmo-ivory-mosaic-comforter-top-view.webp", title: "Ivory Mosaic", alt: "Karmo Ivory Mosaic hexagon comforter on a bed, seen from above" },
      { img: "/pages/hometex/comforter/aesthetic/karmo-ac-quilt-ivory-flower-bed.webp", title: "Ivory Flower AC Quilt", alt: "Karmo AC quilt in ivory with soft flowers on a bed" },
      { img: "/pages/hometex/comforter/aesthetic/karmo-azure-bloom-comforter-sunlit-bedroom.webp", title: "Azure Bloom", alt: "Karmo Azure Bloom comforter, pink roses on aqua, on a bed in a sunlit bedroom with white pillows" },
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
        /* Heading at the bottom, under the quilt (client, 23 Dec 2026). */
        valign: "bottom",
        /* Same size, weight and left edge (6vw) as the hero and "Designed to endure" titles (client, 14 Dec 2026). */
        headingClassName: "text-white lg:ml-[calc(6vw-5rem-max(0px,(100vw-1600px)/2))]",
        headingStyle: { ...sl.headingStyle, fontSize: "clamp(1.2rem, 2.5vw, 2.2rem)", letterSpacing: "0.1em", whiteSpace: "pre-line", lineHeight: 1.3 },
        image: { ...sl.image, /* bed seen from above, AI (client, 14 Dec 2026), with the client's Orange Quilted Comforter Roll (background removed) top left (23 Dec 2026); was comforter-orange-bedroom-bags.webp */ src: "/pages/hometex/comforter/comforter-blue-top-view-sage-v7.webp", width: 2300, height: 1032, position: "object-[58%_center] md:object-center", alt: "A bed seen from above with a blue patchwork Karmo comforter on a sage green floor" },
      })),
  },
  /* Trial (client, 9 Dec 2026): more of the client's picks; three pictures since 14 Dec 2026. */
  tileRowAfterGridTrial: {
    clear: true,
    label: "More Karmo comforter designs",
    tileClassName: "aspect-square", /* square photos shown whole (client, 9 Dec 2026) */
    items: [
      /* Side films from the client's Comforter_2026/Video folder (23 Dec 2026), cut square from 1080p:
         the red Crimson Royale comforter floating down onto the bed, and the camera pulling back from the orange Autumn Grace bed.
         Was rose-royal-bed.webp (left) and floral-reverie-bed.webp (right). */
      {
        video: "/pages/hometex/comforter/videos/karmo-crimson-royale-comforter-floating-bed.mp4",
        poster: "/pages/hometex/comforter/videos/karmo-crimson-royale-comforter-floating-bed-poster.webp",
        title: "Crimson Royale",
        alt: "A red Karmo Crimson Royale comforter with gold medallions floating down and settling onto a bed",
      },
      SOFT_TOUCH_FILM,
      {
        video: "/pages/hometex/comforter/videos/karmo-autumn-grace-comforter-bed-reveal.mp4",
        poster: "/pages/hometex/comforter/videos/karmo-autumn-grace-comforter-bed-reveal-poster.webp",
        title: "Autumn Grace",
        alt: "The camera pulls back from an orange Karmo Autumn Grace comforter with cream flowers to show the whole bed",
      },
    ],
  },
};

export default async function ComforterRoute() {
  /* The cards show what staff changed in Admin → Products (print name, picture, price). */
  const overrides = await getProductOverrides();
  const data = Object.keys(overrides).length
    ? { ...page, products: { ...page.products, items: cardsWithOverrides(page.products.items, overrides, "comforter", { nameKey: "print" }) } }
    : page;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Comforter", PATH]]),
          collectionSchema({
            name: "Karmo Comforter",
            description: SEO.description,
            path: PATH,
            items: comforterCatalogue.map((p) => ({ name: p.name, path: `${PATH}/${p.slug}`, image: p.image })),
          }),
        ]}
      />
      <DivisionPage data={data}>
        <PageGuide guide={PAGE_GUIDES["/hometex/comforter"]} />
      </DivisionPage>
    </>
  );
}
