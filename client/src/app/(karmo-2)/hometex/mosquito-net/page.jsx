import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { seoProductForPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const PATH = "/hometex/mosquito-net";
/* Title, description and product name from the client's SEO list. */
const SEO = seoProductForPage(PATH);

export const metadata = pageMetadata({
  title: SEO.title,
  description: SEO.description,
  path: PATH,
  image: "/pages/hometex/blue-patchwork-comforter-bedroom.webp",
  imageAlt: "Sunlit bedroom with a blue patchwork Karmo comforter on a wooden bed",
});

/* `/hometex/mosquito-net` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "mosquito-net",
  banner: {
    ...hometex.banner,
    slides: [{ id: "mosquito-net-1", bg: "/pages/hometex/blue-patchwork-comforter-bedroom.webp", alt: "Sunlit bedroom with a blue patchwork Karmo comforter on a wooden bed", headline: "Airflow mosquito nets for peaceful nights", align: "left" }],
  },
};

export default function MosquitoNetRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"], ["Airflow Mosquito Net", PATH]]),
          collectionSchema({ name: SEO.name, description: SEO.description, path: PATH, items: [{ name: SEO.name, path: PATH }] }),
        ]}
      />
      <DivisionPage data={page} />
    </>
  );
}
