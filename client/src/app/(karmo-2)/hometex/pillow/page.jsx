import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import { PillowClosingBanner, PillowTiles, PillowWideBanner } from "@/components/karmo/division/pillow/PillowBands";
import PillowHero from "@/components/karmo/division/PillowHero";
import PillowProducts from "@/components/karmo/division/pillow/PillowProducts";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { pillowShopItems } from "@/components/karmo/product/pillow/pillowDetailData";
import { cardsWithOverrides } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import PageGuide from "@/components/karmo/seo/PageGuide";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";

const PATH = "/hometex/pillow";
const DESCRIPTION =
  "Pillow price in Bangladesh: Karmo Plush and RelaxTime microfiber sleeping pillows, head and side pillows, sofa cushions and combo offers.";

export const metadata = pageMetadata({
  title: "Pillow Price in Bangladesh | Sleeping Pillow | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/hometex/pillow/pillow-banner.webp",
  imageAlt: "Grey sofa piled with white Karmo pillows in a sunlit living room",
});

/* `/hometex/pillow` — exactly the Comforter page's structure with its own components and pictures
   (client, 14 Dec 2026): hero → trust strip → four pictures → wide banner → three → closing banner → products. */
const P = "/pages/hometex/pillow";

const FOUR = [
  { img: `${P}/aesthetic/pillow-combo-ribbon.webp`, title: "The Perfect Gift Combo", alt: "Two Karmo head pillows and a bolster tied with a red ribbon" },
  { img: `${P}/aesthetic/relax-time-window.webp`, title: "Rest Easy, Every Night", alt: "Two white Karmo pillows stacked on a bed by a bright window" },
  { img: `${P}/aesthetic/pillow-fiber.webp`, title: "Soft Fibre Inside", alt: "An open white pillow with its soft fibre fill in front" },
  { img: `${P}/aesthetic/relax-time-terracotta.webp`, title: "RelaxTime Pillow", alt: "Two Karmo pillows with black piping against a terracotta wall" },
];
/* The film is three pillow moments cut from the client's own advert. */
const THREE = [
  { img: `${P}/karmo-plush-pillows-microfibre-bowl.webp`, title: "Premium Plush Microfibre", alt: "Two white Karmo Plush pillows on a bed beside a wooden bowl of their soft fibre" },
  { video: `${P}/videos/pillow-soft-touch.mp4`, poster: `${P}/videos/pillow-soft-touch-poster.webp`, title: "Soft Karmo pillow", alt: "Hands pressing a Karmo pillow, pillows set on a bed, then a woman asleep on one" },
  { img: `${P}/karmo-plush-hug-poster-clean.webp`, title: "A Hug You Never Let Go", alt: "A young man asleep on a white mattress, hugging a soft Karmo Plush pillow" },
];

export default async function PillowRoute() {
  /* The cards show what staff changed in Admin → Products (name, picture, price). */
  const items = cardsWithOverrides(pillowShopItems, await getProductOverrides(), "pillow");
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Pillow", PATH]]),
          collectionSchema({ name: "Karmo Pillow", description: DESCRIPTION, path: PATH, items: pillowShopItems.map((p) => ({ name: p.name, path: p.href, image: p.image })) }),
        ]}
      />
      {/* The pillow page keeps its own first banner (client, 14 Dec 2026). */}
      <PillowHero />
      <DivisionFeatures items={hometex.features} />
      <PillowTiles items={FOUR} label="Karmo pillow designs" />
      <PillowWideBanner image={`${P}/karmo-pillow-cane-sideboard-hero.webp`} alt="White Karmo pillows on a cane sideboard in soft morning light" position="object-right" heading="Made for quiet nights" />
      <PillowTiles items={THREE} label="More Karmo pillow comfort" />
      <PillowClosingBanner image={`${P}/karmo-plush-suitcase-banner.webp`} alt="An open suitcase packed with a white Karmo Plush pillow, headphones and a sweater" position="object-[78%_center] md:object-right" heading={"Take Karmo comfort\nwherever you go"} />
      <PillowProducts items={items} />
      <PageGuide guide={PAGE_GUIDES["/hometex/pillow"]} />
      <OrderAndContact />
    </>
  );
}
