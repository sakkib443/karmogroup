"use client";

import { LuArmchair, LuBedDouble, LuFeather, LuHand, LuLayers, LuPackage, LuRuler, LuShieldCheck, LuSunSnow, LuTag } from "react-icons/lu";

import PillowProductHero from "@/components/karmo/product/pillow/PillowProductHero";
import PillowStory from "@/components/karmo/product/pillow/PillowStory";
import { PILLOW_FEELS, PILLOW_KINDS, pillowCount } from "@/components/karmo/product/pillow/pillowDetailData";
import ProductDescription from "@/components/karmo/product/ProductDescription";
import { pillowDescription } from "@/components/karmo/product/productDescriptions";
import ProductPromiseStrip from "@/components/karmo/product/ProductPromiseStrip";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";
import { bandOf } from "@/components/karmo/product/productBands";

/**
 * Pillow detail, in exactly the Comforter detail page's order (client, 14 Dec 2026):
 * buy box → description → promise strip → banner → three → two → five → contact (PillowStory).
 * Every picture follows the product, so a RelaxTime page never shows a Plush pillow.
 */
const P = "/pages/hometex/pillow";
const A = `${P}/aesthetic`;


const PLUSH_STACK = { src: `${P}/karmo-plush-pillows-microfibre-bowl.webp`, alt: "Two white Karmo Plush pillows on a bed beside a wooden bowl of their soft fibre", label: "Premium microfibre inside" };
const PRESS = { src: `${P}/hand-pressing-karmo-pillow.webp`, alt: "A hand pressing deep into a soft Karmo pillow", label: "Soft to the touch" };
const FIBRE = { src: `${A}/pillow-fiber.webp`, alt: "An open Karmo pillow with its white fibre fill in front", label: "Soft, springy fibre" };
const RIBBON = { src: `${A}/pillow-combo-ribbon.webp`, alt: "Two Karmo head pillows and a bolster tied with a red ribbon", label: "Ready to gift" };
const TERRACOTTA = { src: `${A}/relax-time-terracotta.webp`, alt: "Two stacked white Karmo pillows with black piping against a terracotta wall", label: "Full, yet light" };
const WINDOW = { src: `${A}/relax-time-window.webp`, alt: "Two white Karmo pillows stacked on a bed by a bright window", label: "Rest easy, every night" };
const SOFA = { src: `${P}/pillow-banner.webp`, alt: "White Karmo cushions on a grey sofa in a bright living room", label: "Full on the sofa" };
const SIDEBOARD = { src: `${P}/karmo-pillow-cane-sideboard-hero.webp`, alt: "White Karmo pillows on a cane sideboard in morning light", label: "Quiet, simple comfort", position: "object-right" };
const FIGHT = { src: `${P}/why-choose/couple-pillow-fight-karmo-plush.webp`, alt: "A couple in a pillow fight behind a bed with two Karmo Plush pillows", label: "Soft enough to play" };
const FEATHERS = { src: `${A}/plush-pillows-golden-feathers.webp`, alt: "Two Karmo Plush pillows over soft clouds with feathers", label: "Soft as a feather", position: "object-[92%_center]" };
const SUITCASE = { src: `${P}/karmo-plush-suitcase-banner.webp`, alt: "An open suitcase packed with a white Karmo Plush pillow", label: "Take comfort with you", position: "object-[86%_center]" };
const PILL = { src: `${P}/karmo-relaxtime-sleeping-pill-pillows.webp`, alt: "Small pillows spelling KARMO spill from a RelaxTime sleeping pill bottle", label: "Karmo RelaxTime", position: "object-left" };

/* The three: asleep, the baby in the sky, then the line's own poster. */
const ASLEEP = { src: `${P}/detail/woman-asleep-on-pillow.webp`, alt: "A woman in maroon pyjamas asleep on a soft Karmo pillow", label: "Sleep soundly, all night" };
const BABY = { src: `${P}/why-choose/baby-asleep-on-karmo-pillows.webp`, alt: "A baby asleep on white Karmo pillows in a round nest above the treetops", label: "Light as a cloud", position: "object-[48%_center]" };
const HUG = { src: `${P}/karmo-plush-hug-poster-clean.webp`, alt: "A man asleep on a mattress, hugging a Karmo Plush pillow", label: "A hug you never let go" };
const RECHARGE = { src: `${P}/why-choose/karmo-relaxtime-pillow-recharge-poster.webp`, alt: "Karmo RelaxTime poster: a head resting on a pillow that charges like a battery", label: "Wake up recharged" };

/* The client's Pillow folder (23 Dec 2026): RelaxTime-style pillows with black piping, so they go on the
   RelaxTime, side pillow and cushion pages; Plush keeps its own Plush pictures. */
const D = `${P}/detail`;
const FEATHER_ROOM = { src: `${D}/karmo-pillow-feather-bedroom-wide.webp`, alt: "Two white Karmo pillows on a bed in a bright bedroom as feathers drift down", position: "object-center" };
const UNDER_STACK = { src: `${D}/woman-under-pillow-stack.webp`, alt: "A woman sitting on a bed, holding up a stack of white Karmo pillows", label: "Light to lift" };
const AMONG = { src: `${D}/woman-among-pillows.webp`, alt: "A woman lying among many white Karmo pillows, hugging one", label: "Lost in softness" };
const FLYING = { src: `${D}/woman-flying-pillows.webp`, alt: "A smiling woman holding a Karmo pillow over her head as more pillows float around her", label: "Joy in every pillow" };
const FEATHER_FILL = { src: `${D}/pillow-feather-fill-inset.webp`, alt: "A white Karmo pillow on a bed with a close view of its soft fill", label: "Soft fill inside" };
const AIRFLOW = { src: `${D}/pillow-airflow-cut-open.webp`, alt: "A Karmo pillow cut open to show its fibre balls, with air flowing through", label: "Air flows through" };
const FIBRE_ROOM = { src: `${D}/pillow-fibre-clouds-bedroom.webp`, alt: "Two white Karmo pillows on a bed among soft fibre clouds", label: "Soft as a cloud" };
const ARMFUL = { src: `${A}/pillow-armful-stack-smile.webp`, alt: "A smiling woman carrying an armful of white Karmo pillows", label: "Soft enough to smile" };
const HUG_BED = { src: `${A}/pillow-hug-on-bed-top-view.webp`, alt: "A woman lying on a bed hugging a white Karmo pillow, seen from above", label: "A hug every night" };
/* A hand pressing a Karmo pillow, from the client's folder; the old film showed a floral comforter cover. */
const PRESS_FILM = { video: `${P}/videos/karmo-pillow-hand-press-v2.mp4`, poster: `${P}/videos/karmo-pillow-hand-press-v2-poster.webp`, alt: "A hand pressing into a white Karmo pillow on a bed", label: "Feel the softness" };

const STORIES = {
  plush: {
    eyebrow: "Plush", line1: "Soft", line2: "nights", tagline: "Fresh mornings",
    body: "A soft microfibre pillow that gives under the head, keeps its edge, and lets you settle into deep, quiet sleep.",
    banner: { src: `${P}/hero/pillow-floating-cloud-feathers-wide.webp`, alt: "Two Karmo Plush pillows floating over soft clouds with feathers", position: "object-[85%_center]" },
    three: [ASLEEP, BABY, HUG],
    pair: [PLUSH_STACK, { ...PRESS, position: "object-[40%_center]" }],
    sides: [FIGHT, FEATHERS, SUITCASE, RIBBON],
  },
  relax: {
    eyebrow: "RelaxTime", line1: "Restful", line2: "nights", tagline: "Easy mornings",
    body: "A springy hollow-fibre pillow that supports first, then gives a little, so your head and neck rest easy all night.",
    banner: FEATHER_ROOM,
    three: [UNDER_STACK, AMONG, FLYING],
    pair: [FEATHER_FILL, AIRFLOW],
    film: PRESS_FILM,
    sides: [FIBRE_ROOM, ARMFUL, PILL, HUG_BED],
  },
  side: {
    eyebrow: "Karmo", line1: "Hold it", line2: "close", tagline: "Sleep on your side",
    body: "A longer, firmer pillow to hug or to lean on. It holds the shoulder and keeps its round shape through the night.",
    banner: FEATHER_ROOM,
    three: [AMONG, UNDER_STACK, FLYING],
    pair: [{ src: "/products/hometex/pillow/side-pillow.webp", alt: "Two round white Karmo side pillows, one on top of the other" }, AIRFLOW],
    film: PRESS_FILM,
    sides: [HUG_BED, FIBRE_ROOM, ARMFUL, FEATHER_FILL],
  },
  cushion: {
    eyebrow: "RelaxTime", line1: "Full", line2: "comfort", tagline: "For your sofa",
    body: "A square cushion with springy hollow fibre, filled to sit full in its cover and come back after every use.",
    banner: FEATHER_ROOM,
    three: [ARMFUL, FLYING, UNDER_STACK],
    pair: [{ src: "/products/hometex/pillow/karmo-soft-sofa-bed-cushion.webp", alt: "Two plump white square Karmo cushions, one on the other" }, FIBRE_ROOM],
    film: PRESS_FILM,
    sides: [AIRFLOW, SIDEBOARD, PILL, FEATHER_FILL],
  },
};

export function storyOf(product) {
  if (product.kind === "cushion") return STORIES.cushion;
  if (product.family === "side") return STORIES.side;
  return product.line === "Plush" ? STORIES.plush : STORIES.relax;
}

/* Lifestyle photo first, then the product and its pack. Clean photos only: the offer posters carry an old
   price and "Free Delivery" in the picture. */
export function photosOf(product) {
  const main = { src: product.image, alt: product.alt };
  const pack = { src: product.hover, alt: product.hoverAlt || `${product.name} in its Karmo pack` };
  const cushions = { src: "/products/hometex/pillow/karmo-soft-sofa-bed-cushion.webp", alt: "Two plump white square Karmo cushions, one on the other" };
  switch (product.family) {
    case "cushion-offer":
      return [SOFA, cushions, pack, FIBRE];
    case "cushion":
      return [SOFA, main, pack, FIBRE];
    case "plush-combo":
      return [RIBBON, PLUSH_STACK, PRESS, pack];
    case "relax-combo":
      return [RIBBON, TERRACOTTA, WINDOW, pack];
    case "plush-combo-2060":
      return [PLUSH_STACK, PRESS, FEATHERS, pack];
    case "relax-combo-999":
      return [TERRACOTTA, WINDOW, FIBRE, pack];
    case "plush-head":
      return [PLUSH_STACK, PRESS, main, pack];
    case "relaxtime-head":
      return [WINDOW, TERRACOTTA, main, pack];
    default:
      return [main, { ...pack, alt: `${product.name}, single` }, RIBBON, FIBRE];
  }
}

/* What is in the box, as printed on Karmo's own offer artwork. */
const CONTENTS = { "plush-combo": "2 + 1 bolster", "relax-combo": "2 + 1 bolster", "plush-combo-2060": "2 pillows", "relax-combo-999": "2 pillows" };

export default function PillowProductDetailPage({ product: initial, related }) {
  const product = useLiveProduct(initial);
  if (!product) return null;
  /* Admin → Products edits: the story band merges over the design's, the photos replace it. */
  const story = product.story ? { ...storyOf(product), ...product.story } : storyOf(product);
  const cushion = product.kind === "cushion";
  const feel = (PILLOW_FEELS.find((f) => f.id === product.feel) || PILLOW_FEELS[3]).label;
  const filling = product.line === "Plush" ? "Microfibre" : "Hollow fibre";
  const pack = CONTENTS[product.family] || (product.pieces > 1 ? `${product.pieces} pieces` : "1 piece");
  /* The picker: this kind first, then the five after it. */
  const at = PILLOW_KINDS.findIndex((k) => k.family === product.family);
  const kinds = [{ ...PILLOW_KINDS[at], slug: product.slug }, ...[1, 2, 3, 4, 5].map((n) => PILLOW_KINDS[(at + n) % PILLOW_KINDS.length])];
  const title = kinds[0].label;
  const facts = [
    ["Filling", filling, LuFeather],
    ["Feel", feel, LuHand],
    product.across ? ["Size", product.size, LuRuler] : ["Made for", cushion ? "The sofa" : "The bed", cushion ? LuArmchair : LuBedDouble],
    ["Line", product.line, LuTag],
    ["Season", "All year", LuSunSnow],
    ["In the pack", pack, LuPackage],
  ];
  const cards = [
    ["To the touch", feel, LuHand],
    ["In the cover", "Stays full", LuLayers],
    ["Quality", "Checked", LuShieldCheck],
  ];
  const cart = {
    id: product.slug,
    productId: product.slug,
    name: product.name,
    price: product.price,
    mrp: product.price,
    image: product.image,
    category: "fiber_pillow",
    size: product.size,
  };
  return (
    <>
      <PillowProductHero key={product.slug} product={product} title={title} photos={product.photos?.length ? product.photos : photosOf(product)} facts={[facts[0], facts[1], facts[5]]} kinds={kinds} count={pillowCount} cart={cart} />
      <ProductDescription description={{ ...(product.descriptionPanel || pillowDescription(product, feel)), related }} />
      <ProductPromiseStrip items={bandOf(product, "pillow", "promise").items} />
      <PillowStory name={title} story={story} facts={facts} cards={cards} />
      <OrderAndContact band={bandOf(product, "pillow", "orderContact")} />
    </>
  );
}
