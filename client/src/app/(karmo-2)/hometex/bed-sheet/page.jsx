import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const PATH = "/hometex/bed-sheet";
/* Title, description and product name from the client's SEO list. */
const SEO = seoProductForPage(PATH);

export const metadata = pageMetadata({
  title: SEO.title,
  description: SEO.description,
  path: PATH,
  image: "/pages/hometex/hometex-first-sub/woman-asleep-aqua-comforter.webp",
  imageAlt: "A woman asleep in a sunlit bedroom under an aqua Karmo comforter",
});

/* `/hometex/bed-sheet` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "bed-sheet",
  banner: {
    ...hometex.banner,
    slides: [{ id: "bed-sheet-1", bg: "/pages/hometex/hometex-first-sub/woman-asleep-aqua-comforter.webp", alt: "A woman asleep in a sunlit bedroom under an aqua Karmo comforter", headline: "Bed sheets made for better sleep", align: "left" }],
  },
};

export default function BedSheetRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Bed Sheet", PATH]]),
          collectionSchema({ name: SEO.name, description: SEO.description, path: PATH, items: [{ name: SEO.name, path: PATH }] }),
        ]}
      />
      <DivisionPage data={page} />
    </>
  );
}
