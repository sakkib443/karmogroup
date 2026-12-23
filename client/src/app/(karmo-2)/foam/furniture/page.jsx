import CmsDivisionPage from "@/components/karmo/division/CmsDivisionPage";
import { CmsScope } from "@/cms/CmsProvider";
import { getPageContent } from "@/cms/server";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { liveFurnitureFoamOffers } from "@/data/divisions/foamFurniture";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import PageGuide from "@/components/karmo/seo/PageGuide";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";

const DESCRIPTION =
  "Sofa foam price in Bangladesh for every Karmo grade: 10 pcs sets (5 seat 5 back) in Poly, 280 semi rubber, 2001, HD, 4G pure rubber and 1965.";

export const metadata = pageMetadata({
  title: "Sofa Foam Price in Bangladesh | 10 Pcs Set | Karmo Group",
  description: DESCRIPTION,
  path: "/foam/furniture",
  image: "/pages/foam/furniture/rooms/room-cream-sectional-hq.webp",
  imageAlt: "Cream sectional sofa with Karmo set foam in a sunlit living room",
});

const ITEMS = liveFurnitureFoamOffers.map((p) => ({ name: `Karmo ${p.name}`, path: p.href, image: p.image }));

/** Pictures and films: Admin → Site content → Foam — Furniture (see src/cms/pages/foamFurniture.js). */
export default async function FoamFurnitureRoute() {
  const content = await getPageContent("foam-furniture");
  return (
    <CmsScope page="foam-furniture" content={content}>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"], ["Furniture & Upholstery", "/foam/furniture"]]),
          collectionSchema({ name: "Karmo Furniture & Upholstery Foam", description: DESCRIPTION, path: "/foam/furniture", items: ITEMS }),
        ]}
      />
      <CmsDivisionPage page="foam-furniture" />
      <PageGuide guide={PAGE_GUIDES["/foam/furniture"]} />
    </CmsScope>
  );
}
