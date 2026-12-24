import DivisionFeatures from "@/components/karmo/division/DivisionFeatures";
import FoamComingSoon from "@/components/karmo/product/foam/FoamComingSoon";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { getComingSoonHometex } from "@/data/divisions/hometexComingSoon";
import { breadcrumbSchema } from "@/lib/schema";

/* A "Coming Soon" page until this product is ready to sell (client, 24 Dec 2026). Its banner, name and
   path are in hometexComingSoon.js. */
const ITEM = getComingSoonHometex("organic-silk-cotton-pillow");
const NAME = ITEM.name.join(" ");

export const metadata = {
  ...pageMetadata({ title: `${NAME} – Coming Soon`, description: ITEM.description, path: ITEM.path, image: ITEM.image, imageAlt: ITEM.alt }),
  /* Out of Google while there is nothing to buy. */
  robots: { index: false, follow: true },
};

export default function SilkCottonPillowRoute() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([...ITEM.trail, [NAME, ITEM.path]])} />
      <FoamComingSoon foam={ITEM} trail={ITEM.trail} afterBanner={<DivisionFeatures items={hometex.features} />} />
    </>
  );
}
