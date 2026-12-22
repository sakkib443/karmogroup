import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import mattress from "@/data/divisions/mattress";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import PageGuide from "@/components/karmo/seo/PageGuide";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";

const DESCRIPTION =
  "Karmo mattress price list in Bangladesh: orthopedic, pocket spring, euro top and bonnell spring mattresses in every bed size, delivered across the country.";

export const metadata = pageMetadata({
  title: "Mattress Price in Bangladesh 2026 | Karmo Group",
  description: DESCRIPTION,
  path: "/mattress",
  image: "/pages/mattress/hero/mattress-rose-floral-red-bedroom.webp",
  imageAlt: "Rose-pattern Karmo pillow-top mattress on a light oak bed in a red bedroom",
});

/* The eight mattresses with a page of their own, then the folding mattress, which the page shows only as a brand logo. */
const ITEMS = [
  ...mattress.products.items.map((p) => ({ name: p.name, path: p.href, image: p.image })),
  { name: "Karmo Folding Mattress" },
];

/**
 * `/mattress` — the Mattress division catalogue, the client's ideal page.
 * Renders the shared `DivisionPage` template with the mattress data. Every
 * picture is a file in public/ named in data/divisions/mattress.js.
 * Lives in (karmo-2) so it shares HeaderTwo + Footer with the homepage.
 */
export default function MattressRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Mattress", "/mattress"]]),
          collectionSchema({ name: "Karmo Mattress", description: DESCRIPTION, path: "/mattress", items: ITEMS }),
        ]}
      />
      <DivisionPage data={mattress} />
      <PageGuide guide={PAGE_GUIDES["/mattress"]} />
    </>
  );
}
