import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const PATH = "/hometex/quilts";
/* Title, description and product name from the client's SEO list. */
const SEO = seoProductForPage(PATH);

export const metadata = pageMetadata({
  title: SEO.title,
  description: SEO.description,
  path: PATH,
  image: "/pages/hometex/golden-patchwork-comforter-on-bed.webp",
  imageAlt: "Golden patchwork quilted Karmo comforter hanging over the side of a bed",
});

/* `/hometex/quilts` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "quilts",
  banner: {
    ...hometex.banner,
    slides: [{ id: "quilts-1", bg: "/pages/hometex/golden-patchwork-comforter-on-bed.webp", alt: "Golden patchwork quilted Karmo comforter hanging over the side of a bed", headline: "Quilts and bed spreads for every season", align: "left" }],
  },
};

export default function QuiltsRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Quilts & Bed Spreads", PATH]]),
          collectionSchema({ name: SEO.name, description: SEO.description, path: PATH, items: [{ name: SEO.name, path: PATH }] }),
        ]}
      />
      <DivisionPage data={page} />
    </>
  );
}
