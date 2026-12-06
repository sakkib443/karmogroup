import Image from "next/image";
import PillowHero from "@/components/karmo/division/PillowHero";
import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import DivisionProducts from "@/components/karmo/division/DivisionProducts";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import HoverTileRow from "@/components/karmo/division/HoverTileRow";
import PillowTwoBanners from "@/components/karmo/division/PillowTwoBanners";
import DivisionAbout from "@/components/karmo/division/DivisionAbout";

import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Pillow | Karmo Group",
  description: "Explore Karmo pillows and HomeTex bedding for your everyday comfort.",
};

const pillowPage = {
  ...hometex,
  slug: "pillow",
  banner: { hidden: true },
  /* No pillow-specific `features` override — the client asked for the same
     trust strip every other division page uses (legacy/trusted/recognised/
     natural/delivery/stores), not a bespoke set. `...hometex` above already
     carries it, so this page now just doesn't shadow it. */
};

/* Client, 7 Dec 2026: same running order as the Comforter page —
   hero → trust strip → three pictures → one full banner → two pictures → one full banner → products.
   Picture names show on hover inside an inset white frame (home division tile style). */
const PILLOW_ROW_THREE = [
  { img: "/pages/hometex/pillow/why-choose/why-choose-2.webp", title: "Premium Plush Microfiber" },
  /* Client, 7 Dec 2026: the "hugging the pillow" poster in the middle —
     corner logos, hotline and free delivery removed, three Plush packs enlarged 1.25x; Bengali text kept. */
  {
    img: "/pages/hometex/pillow/karmo-plush-hug-poster-clean.webp",
    title: "A Hug You Never Let Go",
    alt: "A young man asleep on a white mattress, hugging a soft Karmo Plush pillow",
    position: "object-center",
  },
  { img: "/pages/hometex/pillow/why-choose/why-choose-3.webp", title: "Pure Comfort For Everyone" },
];
const PILLOW_ROW_TWO = [
  { img: "/pages/hometex/pillow/why-choose/why-choose-1.webp", title: "Unmatched Energy Recovery" },
  {
    img: "/pages/hometex/pillow/Minimalist Suitcase Travel Flatlay.webp",
    title: "Experience Cloud-Like Comfort",
    position: "object-[88%_center]",
  },
];
/* Last full banner, built like the Comforter page's closing banner (lounge band, one still picture). */
const LOUNGE_SLIDE = hometex.lounge.slides.find((sl) => sl.id === "lounge-mosaic-blue");
const pillowLounge = {
  ...hometex.lounge,
  slides: [
    {
      ...LOUNGE_SLIDE,
      id: "pillow-lounge",
      headingLead: "Soft rest, every night",
      image: {
        ...LOUNGE_SLIDE.image,
        src: "/pages/hometex/pillow/karmo-pillow-cane-sideboard-hero.webp",
        alt: "Two white Karmo pillows on a cane sideboard in soft morning light",
        width: 2000,
        height: 700,
      },
    },
  ],
};



const PILLOW_IMG = "/products/hometex/pillow";

/* Same 19 SKUs as karmogroup.com/pillow — front photo + the live shop's
   second (hover) image. Size variants that share a photo there share it here. */
const pillowCatalogue = [
  {
    id: "2-relaxtime-cushion-offer",
    name: "2 RelaxTime Cushion Offer",
    image: `${PILLOW_IMG}/2-cushion.webp`,
    imageHover: `${PILLOW_IMG}/2-cushion-hover.webp`,
    alt: "Two white Karmo Relax Time cushions",
    now: "৳ 470",
  },
  {
    id: "4-relaxtime-cushion-offer",
    name: "4 RelaxTime Cushion Offer",
    image: `${PILLOW_IMG}/4-cushion.webp`,
    imageHover: `${PILLOW_IMG}/4-cushion-hover.webp`,
    alt: "Four white Karmo Relax Time cushions",
    now: "৳ 850",
  },
  {
    id: "6-relaxtime-cushion-offer",
    name: "6 RelaxTime Cushion Offer",
    image: `${PILLOW_IMG}/6-cushion.webp`,
    imageHover: `${PILLOW_IMG}/6-cushion-hover.webp`,
    alt: "Six white Karmo Relax Time cushions",
    now: "৳ 1,240",
  },
  {
    id: "plush-pillow-combo-offer",
    name: "Plush Pillow Combo Offer",
    image: `${PILLOW_IMG}/plush-combo.webp`,
    imageHover: `${PILLOW_IMG}/plush-combo-hover.webp`,
    alt: "Karmo Plush pillow combo tied with a red ribbon",
    now: "৳ 2,599",
  },
  {
    id: "relaxtime-pillow-combo-offer",
    name: "RelaxTime Pillow Combo Offer",
    image: `${PILLOW_IMG}/relax-combo.webp`,
    imageHover: `${PILLOW_IMG}/relax-combo-hover.webp`,
    alt: "Karmo Relax Time pillow combo",
    now: "৳ 1,599",
  },
  {
    id: "relaxtime-pillow-combo-offer-999",
    name: "RelaxTime Pillow Combo Offer",
    image: `${PILLOW_IMG}/relax-combo-999.webp`,
    imageHover: `${PILLOW_IMG}/relax-combo-999-hover.webp`,
    alt: "Karmo Relax Time pillow combo offer",
    now: "৳ 999",
  },
  {
    id: "plush-pillow-combo-offer-2060",
    name: "Plush Pillow Combo Offer",
    image: `${PILLOW_IMG}/plush-combo-2060.webp`,
    imageHover: `${PILLOW_IMG}/plush-head-hover.webp`,
    alt: "Karmo Plush pillow combo offer",
    now: "৳ 2,060",
  },
  {
    id: "plush-head-18x24",
    name: "Plush Head Pillow (18″ x 24″)",
    image: `${PILLOW_IMG}/plush-head.webp`,
    imageHover: `${PILLOW_IMG}/plush-head-hover.webp`,
    alt: "Two stacked white Karmo Plush head pillows",
    now: "৳ 1,030",
  },
  {
    id: "plush-head-18x26",
    name: "Plush Head Pillow (18″ x 26″)",
    image: `${PILLOW_IMG}/plush-head.webp`,
    imageHover: `${PILLOW_IMG}/plush-head-hover.webp`,
    alt: "Two stacked white Karmo Plush head pillows",
    now: "৳ 1,050",
  },
  {
    id: "plush-head-18x28",
    name: "Plush Head Pillow (18″ x 28″)",
    image: `${PILLOW_IMG}/plush-head.webp`,
    imageHover: `${PILLOW_IMG}/plush-head-hover.webp`,
    alt: "Two stacked white Karmo Plush head pillows",
    now: "৳ 1,080",
  },
  {
    id: "relaxtime-head-18x24",
    name: "RelaxTime Head Pillow (18″ x 24″)",
    image: `${PILLOW_IMG}/relaxtime-head.webp`,
    imageHover: `${PILLOW_IMG}/relax-combo-999-hover.webp`,
    alt: "Three stacked white Karmo Relax Time head pillows",
    now: "৳ 500",
  },
  {
    id: "relaxtime-head-18x26",
    name: "RelaxTime Head Pillow (18″ x 26″)",
    image: `${PILLOW_IMG}/relaxtime-head-26.webp`,
    imageHover: `${PILLOW_IMG}/relax-combo-999-hover.webp`,
    alt: "White Karmo Relax Time head pillows",
    now: "৳ 550",
  },
  {
    id: "relaxtime-head-18x28",
    name: "RelaxTime Head Pillow (18″ x 28″)",
    image: `${PILLOW_IMG}/relaxtime-head.webp`,
    imageHover: `${PILLOW_IMG}/relaxtime-head-28-hover.webp`,
    alt: "Three stacked white Karmo Relax Time head pillows",
    now: "৳ 570",
  },
  {
    id: "side-pillow-32x27",
    name: "Side Pillow (32″ x 27″)",
    image: `${PILLOW_IMG}/side-pillow.webp`,
    imageHover: `${PILLOW_IMG}/side-pillow-hover.webp`,
    alt: "Two white Karmo Relax Time side pillows",
    now: "৳ 630",
  },
  {
    id: "side-pillow-38x32",
    name: "Side Pillow (38″ x 32″)",
    image: `${PILLOW_IMG}/side-pillow.webp`,
    imageHover: `${PILLOW_IMG}/side-pillow-hover.webp`,
    alt: "Two white Karmo Relax Time side pillows",
    now: "৳ 730",
  },
  {
    id: "cushion-14x14",
    name: "Cushion (14″ x 14″)",
    image: `${PILLOW_IMG}/cushion.webp`,
    imageHover: `${PILLOW_IMG}/cushion-hover.webp`,
    alt: "Two stacked white Karmo Relax Time cushions",
    now: "৳ 220",
  },
  {
    id: "cushion-16x16",
    name: "Cushion (16″ x 16″)",
    image: `${PILLOW_IMG}/cushion.webp`,
    imageHover: `${PILLOW_IMG}/cushion-hover.webp`,
    alt: "Two stacked white Karmo Relax Time cushions",
    now: "৳ 260",
  },
  {
    id: "cushion-18x18",
    name: "Cushion (18″ x 18″)",
    image: `${PILLOW_IMG}/cushion.webp`,
    imageHover: `${PILLOW_IMG}/cushion-hover.webp`,
    alt: "Two stacked white Karmo Relax Time cushions",
    now: "৳ 280",
  },
  {
    id: "cushion-20x20",
    name: "Cushion (20″ x 20″)",
    image: `${PILLOW_IMG}/cushion.webp`,
    imageHover: `${PILLOW_IMG}/cushion-hover.webp`,
    alt: "Two stacked white Karmo Relax Time cushions",
    now: "৳ 310",
  },
];


export default function PillowRoute() {
  return (
    <>
      <PillowHero />
      <DivisionFeatures items={pillowPage.features} />
      <HoverTileRow items={PILLOW_ROW_THREE} label="Why choose Karmo pillows" tileClassName="aspect-square" /* square so the poster shows whole (client, 7 Dec 2026) */ />
      <PillowTwoBanners />
      <HoverTileRow items={PILLOW_ROW_TWO} label="Cloud-like comfort" tileClassName="aspect-[3/2] md:aspect-[8/5]" /* shorter tiles so the wide suitcase picture shows zoomed out (client, 7 Dec 2026) */ />
      {/* "Soft rest, every night" banner hidden (client, 7 Dec 2026): <DivisionAbout {...pillowLounge} /> */}
      <DivisionProducts
        /* Was "Best price / Hot offer for you" (client, 7 Dec 2026: name the products instead). */
        eyebrow="Karmo pillows"
        headingLead="All your"
        headingAccent="pillow needs"
        offersId="pillow-offers"
        body=""
        items={pillowCatalogue.map((item) => ({ ...item, href: `/hometex/pillow/${item.id}` }))}
        categoryId="all"
        hoverOverlay
      />
      <OrderAndContact />
    </>
  );
}
