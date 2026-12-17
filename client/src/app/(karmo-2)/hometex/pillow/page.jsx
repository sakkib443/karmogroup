import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import { PillowClosingBanner, PillowTiles, PillowWideBanner } from "@/components/karmo/division/pillow/PillowBands";
import PillowHero from "@/components/karmo/division/PillowHero";
import PillowProducts from "@/components/karmo/division/pillow/PillowProducts";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { pillowShopItems } from "@/components/karmo/product/pillow/pillowDetailData";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Pillow | Karmo Group",
  description: "Explore Karmo pillows and HomeTex bedding for your everyday comfort.",
};

/* `/hometex/pillow` — exactly the Comforter page's structure with its own components and pictures
   (client, 14 Dec 2026): hero → trust strip → four pictures → wide banner → three → closing banner → products. */
const P = "/pages/hometex/pillow";

const FOUR = [
  { img: `${P}/aesthetic/pillow-combo-ribbon.webp`, title: "The Perfect Gift Combo" },
  { img: `${P}/aesthetic/relax-time-window.webp`, title: "Rest Easy, Every Night" },
  { img: `${P}/aesthetic/pillow-fiber.webp`, title: "Soft Fibre Inside" },
  { img: `${P}/aesthetic/relax-time-terracotta.webp`, title: "RelaxTime Pillow" },
];
/* The film is three pillow moments cut from the client's own advert. */
const THREE = [
  { img: `${P}/KARMO Plush Pillow Comfort.webp`, title: "Premium Plush Microfibre" },
  { video: `${P}/videos/pillow-soft-touch.mp4`, poster: `${P}/videos/pillow-soft-touch-poster.webp`, title: "Soft Karmo pillow", alt: "Hands pressing a Karmo pillow, pillows set on a bed, then a woman asleep on one" },
  { img: `${P}/karmo-plush-hug-poster-clean.webp`, title: "A Hug You Never Let Go", alt: "A young man asleep on a white mattress, hugging a soft Karmo Plush pillow" },
];

export default function PillowRoute() {
  return (
    <>
      {/* The pillow page keeps its own first banner (client, 14 Dec 2026). */}
      <PillowHero />
      <DivisionFeatures items={hometex.features} />
      <PillowTiles items={FOUR} label="Karmo pillow designs" />
      <PillowWideBanner image={`${P}/karmo-pillow-cane-sideboard-hero.webp`} alt="White Karmo pillows on a cane sideboard in soft morning light" position="object-right" heading="Made for quiet nights" />
      <PillowTiles items={THREE} label="More Karmo pillow comfort" />
      <PillowClosingBanner image={`${P}/karmo-plush-suitcase-banner.webp`} alt="An open suitcase packed with a white Karmo Plush pillow, headphones and a sweater" position="object-[78%_center] md:object-right" heading={"Take Karmo comfort\nwherever you go"} />
      <PillowProducts items={pillowShopItems} />
      <OrderAndContact />
    </>
  );
}
