"use client";

import Link from "next/link";

import { PILLOW_FEELS } from "@/components/karmo/product/pillow/pillowDetailData";
import { Banner, BuyBox, TestBand } from "@/components/karmo/product/HomeTexDetailSections";
import ProductPromiseStrip from "@/components/karmo/product/ProductPromiseStrip";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";

/**
 * Pillow detail, rebuilt 9 Dec 2026 (client: few sections, proper pictures, no related products):
 * buy box → promise strip → banner → three test pictures (as on the mattress page) → closing banner → contact.
 * Every picture follows the product, so a RelaxTime page never shows a Plush pillow.
 */
const P = "/pages/hometex/pillow";
const A = `${P}/aesthetic`;

const PROMISES = [
  { src: "/shared/trust/cartoon-v3/superbrand-v3.webp", scale: 0.92, title: "Quality checked", note: "Every pillow is checked before it leaves" },
  { src: "/shared/trust/cartoon-v3/delivery-fast-v1.webp", scale: 1, title: "Fast delivery", note: "Careful doorstep delivery across Bangladesh" },
  { src: "/shared/trust/cartoon-v3/trusted-v3.webp", scale: 0.92, title: "Soft fibre fill", note: "Full in the cover, not flat in the middle" },
  { src: "/shared/trust/cartoon-v3/legacy-60-v2.webp", scale: 1, title: "Trusted since 1965", note: "Six decades of comfort from Karmo" },
];

const PLUSH_STACK = { src: `${P}/KARMO Plush Pillow Comfort.webp`, alt: "Two Karmo Plush pillows on a bed beside a bowl of their soft fibre" };
const FIBRE = { src: `${A}/pillow-fiber.webp`, alt: "An open Karmo pillow with its white fibre fill in front", position: "object-[center_80%]" };
const SIDEBOARD = { src: `${P}/karmo-pillow-cane-sideboard-hero.webp`, alt: "White Karmo pillows on a cane sideboard in morning light", position: "object-right" };

/* The three test pictures. */
const PRESS = { src: `${P}/card-02.webp`, alt: "A hand pressing deep into a soft Karmo pillow", position: "object-[52%_center]", label: "Hand-press test · Soft to the touch" };
const FILL = { ...FIBRE, label: "Inside the pillow · Soft, springy fibre" };
const SLEEP_PLUSH = { src: `${P}/card-01.webp`, alt: "A man asleep on his side, hugging a Karmo Plush pillow", position: "object-[70%_center]", label: "Sleep test · Comfort all night" };
const SLEEP_RELAX = { src: `${P}/why-choose/why-choose-3.webp`, alt: "A head resting deep in a Karmo RelaxTime pillow", position: "object-[36%_center]", label: "Sleep test · Wake up recharged" };

/* Closing banners. The red one carries its own words in the picture, so it gets no title. */
const SUITCASE = { src: `${P}/Minimalist Suitcase Travel Flatlay.webp`, alt: "An open suitcase packed with a white Karmo Plush pillow", position: "object-[78%_top] sm:object-top", ratio: "aspect-[4/5] sm:aspect-[1600/625]", title: ["Take Karmo comfort", "wherever you go"] };
const SLEEPING_PILL = { src: `${P}/banner-02.webp`, alt: "Small pillows spelling KARMO spill from a RelaxTime sleeping pill bottle on red", position: "object-center", ratio: "aspect-[1915/821]" };

/* Banner, test pictures and closing banner for each kind of pillow. */
const STORIES = {
  plush: {
    banner: { src: `${P}/hero/pillow-floating-cloud-feathers-wide.webp`, alt: "Two Karmo Plush pillows floating over soft clouds with feathers", position: "object-[85%_center]" },
    title: ["Soft as", "a feather"],
    fill: "Premium microfibre",
    tests: [PRESS, SLEEP_PLUSH, { ...PLUSH_STACK, position: "object-[30%_center]", label: "Inside the pillow · Premium microfibre" }],
    closing: SUITCASE,
  },
  relax: {
    banner: SIDEBOARD,
    title: ["Rest easy,", "every night"],
    fill: "Hollow conjugated fibre",
    tests: [PRESS, SLEEP_RELAX, FILL],
    closing: SLEEPING_PILL,
  },
  side: {
    banner: SIDEBOARD,
    title: ["Hold it close,", "sleep well"],
    fill: "Hollow conjugated fibre",
    tests: [PRESS, SLEEP_RELAX, FILL],
    closing: SLEEPING_PILL,
  },
  cushion: {
    banner: { src: `${P}/pillow-banner.webp`, alt: "White Karmo cushions on a grey sofa in a bright living room", position: "object-center" },
    title: ["Comfort for", "your sofa"],
    fill: "Hollow conjugated fibre",
    tests: [PRESS, SLEEP_RELAX, FILL],
    closing: SLEEPING_PILL,
  },
};

function storyOf(product) {
  if (product.kind === "cushion") return STORIES.cushion;
  if (product.family === "side") return STORIES.side;
  return product.line === "Plush" ? STORIES.plush : STORIES.relax;
}

/* Clean photos only: the offer posters carry an old price and "Free Delivery" in the picture. */
function photosOf(product) {
  const main = { src: product.image, alt: product.alt };
  const second = { src: product.hover, alt: `${product.name}, second view` };
  const pack = { src: product.hover, alt: `${product.name} in its Karmo pack` };
  const ribbon = { src: `${A}/pillow-combo-ribbon.webp`, alt: "Two Karmo head pillows and a bolster tied with a red ribbon" };
  const terracotta = { src: `${A}/relax-time-terracotta.webp`, alt: "Two stacked Karmo pillows in warm light" };
  const windowLight = { src: `${A}/relax-time-window.webp`, alt: "Two Karmo pillows on a white bed by the window" };
  const press = { src: `${P}/card-02.webp`, alt: "A hand pressing into a soft Karmo pillow" };
  switch (product.family) {
    case "cushion-offer":
      return [pack, { ...STORIES.cushion.banner }];
    case "plush-combo":
    case "relax-combo":
      return [ribbon, pack];
    case "plush-combo-2060":
      return [PLUSH_STACK, pack, press];
    case "relax-combo-999":
      return [terracotta, pack, windowLight];
    case "plush-head":
      return [main, pack, PLUSH_STACK, press];
    case "relaxtime-head":
      return [main, second, terracotta, windowLight];
    case "cushion":
      return [main, pack, { ...STORIES.cushion.banner }];
    default:
      return [main, second];
  }
}

/* What is in the box, as printed on Karmo's own offer artwork. */
const CONTENTS = {
  "plush-combo": "2 head pillows + 1 bolster",
  "relax-combo": "2 head pillows + 1 bolster",
  "plush-combo-2060": "2 head pillows",
  "relax-combo-999": "2 head pillows",
};

export default function PillowProductDetailPage({ product }) {
  if (!product) return null;
  const story = storyOf(product);
  const feel = PILLOW_FEELS.find((f) => f.id === product.feel) || PILLOW_FEELS[3];
  const specs = [
    product.across && product.sizes.length < 2 ? ["Size", product.size] : null,
    ["In the pack", CONTENTS[product.family] || (product.pieces > 1 ? `${product.pieces} cushions` : "1 piece")],
    ["Fill", story.fill],
    ["Feel", feel.label],
  ].filter(Boolean);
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
      <BuyBox key={product.slug} crumb={{ href: "/hometex/pillow", label: "Pillow" }} title={product.name.split(" (")[0]} price={product.price} summary={product.summary} photos={photosOf(product)} specs={specs} cart={cart}>
            {product.sizes.length > 1 && (
              <div className="mt-7">
                <p className="mb-2.5 text-[13px] font-medium text-ink/65">{product.family === "cushion-offer" ? "Set" : "Size"}</p>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => {
                    const on = size.slug === product.slug;
                    return (
                      <Link key={size.slug} href={`/hometex/pillow/${size.slug}`} scroll={false} aria-current={on ? "page" : undefined} className={`inline-flex h-11 items-center border px-4 text-[14px] font-medium tabular-nums transition-colors ${on ? "border-ink bg-ink text-white" : "border-ink/15 text-ink hover:border-ink/50"}`}>
                        {size.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
      </BuyBox>
      <ProductPromiseStrip items={PROMISES} />
      <Banner image={story.banner} title={story.title} />
      <TestBand lead="Press it. Sleep on it." accent={product.kind === "cushion" ? "Feel the comfort." : "Feel the difference."} tests={story.tests} />
      <Banner image={story.closing} title={story.closing.title} ratio={story.closing.ratio} />
      <OrderAndContact />
    </>
  );
}
