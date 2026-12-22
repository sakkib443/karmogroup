import FoamCategoryPage from "@/components/karmo/division/FoamCategoryPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { FootwearContentProvider } from "@/components/karmo/division/footwearContent";
import { editedPage } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import { footwearContent } from "@/data/divisions/foamFootwear";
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

/** The footwear foams, chart and logos with what staff changed in Admin → Products → Foam → Footwear page. */
export default async function FoamFootwearRoute() {
  const content = editedPage(footwearContent, await getProductOverrides(), "foam");
  const items = content.range.map((p) => ({ name: p.name, image: p.image }));
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"], ["Footwear", PATH]]),
          collectionSchema({ name: "Karmo Footwear Foam", description: DESCRIPTION, path: PATH, items }),
        ]}
      />
      <FootwearContentProvider content={content}>
        <FoamCategoryPage categoryKey="footwear" />
      </FootwearContentProvider>
    </>
  );
}
