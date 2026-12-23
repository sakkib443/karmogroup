import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const PATH = "/hometex/towels";
/* Title, description and product name from the client's SEO list. */
const SEO = seoProductForPage(PATH);

export const metadata = pageMetadata({
  title: SEO.title,
  description: SEO.description,
  path: PATH,
  image: "/pages/hometex/grey-red-floral-comforter-bedroom.webp",
  imageAlt: "Bright bedroom with a grey and red floral Karmo comforter on the bed",
});

/* `/hometex/towels` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "towels",
  banner: {
    ...hometex.banner,
    slides: [{ id: "towels-1", bg: "/pages/hometex/grey-red-floral-comforter-bedroom.webp", alt: "Bright bedroom with a grey and red floral Karmo comforter on the bed", headline: "Soft towels and wipes for every day", align: "left" }],
  },
};

export default function TowelsRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Towels & Wipes", PATH]]),
          collectionSchema({ name: SEO.name, description: SEO.description, path: PATH, items: [{ name: SEO.name, path: PATH }] }),
        ]}
      />
      <DivisionPage data={page} />
    </>
  );
}
