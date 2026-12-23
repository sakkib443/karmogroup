import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import { PillowClosingBanner, PillowTiles, PillowWideBanner } from "@/components/karmo/division/pillow/PillowBands";
import HeroSearchHeading from "@/components/karmo/chrome/HeroSearchHeading";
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

/* The client's pillow photos (Pillow folder, 23 Dec 2026): gift combo, an armful of pillows,
   a hug on the bed and two pillows by the window. */
const FOUR = [
  { img: `${P}/aesthetic/pillow-combo-ribbon.webp`, title: "The Perfect Gift Combo", alt: "Two Karmo head pillows and a bolster tied with a red ribbon" },
  { img: `${P}/aesthetic/pillow-armful-stack-smile.webp`, title: "Soft Enough to Smile", alt: "A smiling woman carrying an armful of white Karmo pillows in a sunlit bedroom" },
  { img: `${P}/aesthetic/pillow-hug-on-bed-top-view.webp`, title: "A Hug Every Night", alt: "A woman lying on a bed hugging a white Karmo pillow, seen from above" },
  { img: `${P}/aesthetic/relax-time-window.webp`, title: "Rest Easy, Every Night", alt: "Two white Karmo pillows stacked on a bed by a bright window" },
];
/* Three short films from the client's Pillow folder, one for each filling: airflow, feather, fibre (23 Dec 2026).
   Were the bowl picture, a comforter clip and the hug poster. */
const THREE = [
  { video: `${P}/videos/karmo-airflow-pillow.mp4`, poster: `${P}/videos/karmo-airflow-pillow-poster.webp`, title: "Airflow Pillow", alt: "Air flowing through a Karmo pillow cut open to show its soft fibre balls" },
  { video: `${P}/videos/karmo-feather-pillow.mp4`, poster: `${P}/videos/karmo-feather-pillow-poster.webp`, title: "Feather Pillow", alt: "Feathers floating down around two white Karmo pillows on a bed" },
  { video: `${P}/videos/karmo-fibre-pillow.mp4`, poster: `${P}/videos/karmo-fibre-pillow-poster.webp`, title: "Fibre Pillow", alt: "Soft fibre clouds drifting around two white Karmo pillows on a bed" },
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
      <div className="relative">
        <HeroSearchHeading />
        <PillowHero />
      </div>
      <DivisionFeatures items={hometex.features} />
      <PillowTiles items={FOUR} label="Karmo pillow designs" />
      <PillowWideBanner image={`${P}/karmo-pillow-cane-sideboard-hero.webp`} alt="White Karmo pillows on a cane sideboard in soft morning light" position="object-right" heading="Made for quiet nights" />
      <PillowTiles items={THREE} label="More Karmo pillow comfort" />
      {/* The client's pillow in the air with silk (Pillow folder, 23 Dec 2026); was the suitcase, shown on the detail pages too. */}
      <PillowClosingBanner image={`${P}/karmo-pillow-silk-breeze-wide-v2.webp`} alt="A white Karmo pillow floating in a sunlit room with silk ribbons and feathers" position="object-[72%_center] md:object-right" heading={"Soft as a breeze,\nlight as silk"} />
      <PillowProducts items={items} />
      <PageGuide guide={PAGE_GUIDES["/hometex/pillow"]} />
      <OrderAndContact />
    </>
  );
}
