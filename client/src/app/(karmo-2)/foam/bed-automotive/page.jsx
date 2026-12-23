import FoamCategoryPage from "@/components/karmo/division/FoamCategoryPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { liveFurnitureFoamOffers } from "@/data/divisions/foamFurniture";
import { seoProductsOnPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import PageGuide from "@/components/karmo/seo/PageGuide";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";

const PATH = "/foam/bed-automotive";
const DESCRIPTION =
  "Bed foam price in Bangladesh, contour sofa foam designs, rebonded and acoustic foam, and car, bus and coach seat foam, made by Karmo Group.";

export const metadata = pageMetadata({
  title: "Bed Foam & Contour Sofa Foam Price in BD | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/foam/bed-automotive/karmo-bed-foam-layers-cutaway.webp",
  imageAlt: "Bed with its mattress cut open to show three layers of Karmo foam, beside a foam block and a foam roll",
});

/* The contour designs, acoustic and bed foam are shown on this page only; the furniture sets have their own pages. */
const folderOf = (file) => (file.includes("contour") ? "contour" : "rooms");
const ITEMS = [
  ...seoProductsOnPage(PATH).map((p) => ({ name: p.name, image: `/pages/foam/bed-automotive/${folderOf(p.file)}/${p.file}` })),
  ...liveFurnitureFoamOffers.map((p) => ({ name: `Karmo ${p.name}`, path: p.href, image: p.image })),
];

export default function FoamBedAutomotiveRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"], ["Bed & Automotive", PATH]]),
          collectionSchema({ name: "Karmo Bed & Automotive Foam", description: DESCRIPTION, path: PATH, items: ITEMS }),
        ]}
      />
      <FoamCategoryPage categoryKey="bed-automotive" />
      <PageGuide guide={PAGE_GUIDES["/foam/bed-automotive"]} />
    </>
  );
}
