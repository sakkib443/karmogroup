import FoamCategoryPage from "@/components/karmo/division/FoamCategoryPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { seoProductsOnPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const PATH = "/foam/footwear";
const DESCRIPTION =
  "Foam for shoe collars, tongues and insoles: peeling roll, load bearing, visco elastic and lamination foam, made in Bangladesh by Karmo Group.";
const ROLL_PICTURE = "/pages/foam/furniture/mosaic/karmo-industrial-peeling-roll-foam.webp";

export const metadata = pageMetadata({
  title: "Footwear & Insole Foam Rolls in Bangladesh | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: ROLL_PICTURE,
  imageAlt: "Karmo industrial peeling foam roll for footwear manufacturing",
});

/* Only the peeling roll has a picture on this page; the other three are listed by name. */
const ITEMS = seoProductsOnPage(PATH).map((p) => ({ name: p.name, ...(ROLL_PICTURE.endsWith(p.file) && { image: ROLL_PICTURE }) }));

export default function FoamFootwearRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"], ["Footwear", PATH]]),
          collectionSchema({ name: "Karmo Footwear Foam", description: DESCRIPTION, path: PATH, items: ITEMS }),
        ]}
      />
      <FoamCategoryPage categoryKey="footwear" />
    </>
  );
}
