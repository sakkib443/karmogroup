import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import DivisionEditorials from "@/components/karmo/home/DivisionEditorials";
import { PillowClosingBanner, PillowTiles } from "@/components/karmo/division/pillow/PillowBands";
import HeroSearchHeading from "@/components/karmo/chrome/HeroSearchHeading";
import PillowHero from "@/components/karmo/division/PillowHero";
import PillowProducts from "@/components/karmo/division/pillow/PillowProducts";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { HeroProducts, HashScroll } from "@/components/karmo/ViewProducts";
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

/* The client's pillow photos (Pillow folder, 23 Dec 2026), in the order the client set on 24 Dec 2026:
   an armful of pillows, two pillows by the window, a hug on the bed and the gift combo. */
const FOUR = [
  { img: `${P}/aesthetic/pillow-armful-stack-smile.webp`, title: "Soft Enough to Smile", alt: "A smiling woman carrying an armful of white Karmo pillows in a sunlit bedroom" },
  { img: `${P}/aesthetic/relax-time-window.webp`, title: "Rest Easy, Every Night", alt: "Two white Karmo pillows stacked on a bed by a bright window" },
  { img: `${P}/aesthetic/pillow-hug-on-bed-top-view.webp`, title: "A Hug Every Night", alt: "A woman lying on a bed hugging a white Karmo pillow, seen from above" },
  { img: `${P}/aesthetic/pillow-combo-ribbon.webp`, title: "The Perfect Gift Combo", alt: "Two Karmo head pillows and a bolster tied with a red ribbon" },
];
/* Three short films from the client's Pillow folder, one for each filling: airflow, feather, fibre (23 Dec 2026).
   Were the bowl picture, a comforter clip and the hug poster. */
const THREE = [
  { video: `${P}/videos/karmo-airflow-pillow.mp4`, poster: `${P}/videos/karmo-airflow-pillow-poster.webp`, title: "Airflow Pillow", alt: "Air flowing through a Karmo pillow cut open to show its soft fibre balls" },
  { video: `${P}/videos/karmo-feather-pillow.mp4`, poster: `${P}/videos/karmo-feather-pillow-poster.webp`, title: "Feather Pillow", alt: "Feathers floating down around two white Karmo pillows on a bed" },
  { video: `${P}/videos/karmo-fibre-pillow.mp4`, poster: `${P}/videos/karmo-fibre-pillow-poster.webp`, title: "Fibre Pillow", alt: "Soft fibre clouds drifting around two white Karmo pillows on a bed" },
];

/* The five names of the Pillow & Cushion menu, in the menu's order, each opening where the menu does
   (client, 24 Dec 2026). Every tile is a photo with a real background, never a white cut-out.
   STAND-INS: there is no photo of the Organic Silk Cotton Pillow or of the Orthopedic U-Pillow yet, so
   those two tiles show other Karmo pillow photos until the client sends the real ones. */
const RANGE = {
  eyebrow: "Our pillows",
  eyebrowNote: "Karmo HomeTex",
  titleLine1: "A pillow for",
  titleLine2: "Every kind of rest",
  tagline: "Pillow & cushion",
  body: "Relax Time and Plush for everyday sleep, cushions for the sofa, organic silk cotton for a natural feel and the orthopedic U-pillow for your neck. Pick the one that suits the way you rest.",
  link: { label: "See all pillows", href: "#pillow-offers" },
  shots: [
    { label: "Karmo Relax Time Pillow", href: `${PATH}/relaxtime-head-18x24`, image: { src: `${P}/aesthetic/relax-time-terracotta.webp`, alt: "Two white Karmo Relax Time pillows stacked against a warm terracotta wall" } },
    { label: "Karmo Plush Pillow", href: `${PATH}/plush-head-18x24`, image: { src: `${P}/aesthetic/plush-pillows-golden-feathers.webp`, alt: "Two Karmo Plush pillows in golden light with feathers drifting around them" } },
    { label: "Karmo Cushion", href: `${PATH}/cushion-16x16`, image: { src: `${P}/hand-pressing-karmo-pillow.webp`, alt: "A hand pressing a soft white Karmo cushion on a green bed beside an open book", x: 68, y: 50 } },
    { label: "Karmo Organic Silk Cotton Pillow", href: `${PATH}/organic-silk-cotton-pillow`, image: { src: `${P}/aesthetic/pillow-fiber.webp`, alt: "White Karmo pillows with a tuft of soft white filling in front of them" } },
    { label: "Karmo Orthopedic U-Pillow", href: `${PATH}/orthopedic-u-pillow`, image: { src: `${P}/detail/karmo-pillow-feather-bedroom-wide.webp`, alt: "Two white Karmo pillows on a made bed in a sunlit bedroom", x: 42, y: 55 } },
    /* Six tiles, the same grid as the home page, and no faces in them (client, 24 Dec 2026). */
    { label: "All Karmo Pillows", href: "#pillow-offers", image: { src: `${P}/karmo-plush-pillows-microfibre-bowl.webp`, alt: "Two Karmo Plush pillows on a bed beside a wooden bowl of soft white microfibre" } },
  ],
};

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
      <div className="relative">
        <HeroSearchHeading />
        <HeroProducts value>
          <PillowHero />
        </HeroProducts>
      </div>
      <DivisionFeatures items={hometex.features} />
      <PillowTiles items={FOUR} label="Karmo pillow designs" />
      {/* The home page's "Our craft" band with the pillow range in it (client, 24 Dec 2026). Was
          <PillowWideBanner image={`${P}/karmo-pillow-cane-sideboard-hero.webp`} heading="Made for quiet nights" />. */}
      <DivisionEditorials content={RANGE} />
      <PillowTiles items={THREE} label="More Karmo pillow comfort" />
      {/* The client's pillow in the air with silk (Pillow folder, 23 Dec 2026); was the suitcase, shown on the detail pages too. */}
      <PillowClosingBanner image={`${P}/karmo-pillow-silk-breeze-wide-v2.webp`} alt="A white Karmo pillow floating in a sunlit room with silk ribbons and feathers" position="object-[72%_center] md:object-right" heading={"Soft as a breeze,\nlight as silk"} />
      <HashScroll />
      <div id="products" aria-hidden className="scroll-mt-[7.5rem]" />
      <PillowProducts items={items} />
      <PageGuide guide={PAGE_GUIDES["/hometex/pillow"]} />
      <OrderAndContact />
    </>
  );
}
