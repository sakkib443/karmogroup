import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import foam from "@/data/divisions/foam";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const DESCRIPTION =
  "Sofa, furniture, bed, automotive and footwear foam made in Bangladesh by Karmo since 1965. See every grade, its density and combo prices.";

export const metadata = pageMetadata({
  title: "Best Sofa & Industrial Foam in Bangladesh | Karmo Group",
  description: DESCRIPTION,
  path: "/foam",
  image: "/pages/foam/bed-automotive/hero-chair-car-seat-foam.webp",
  imageAlt: "Office chair and car seat cut open to show Karmo foam, beside a stack of Karmo foam blocks",
});

const ITEMS = foam.products.items.map((p) => ({ name: `Karmo ${p.name}`, path: p.href.split("?")[0], image: p.image }));

/**
 * `/foam` — Foam division catalogue (mattress-parity layout).
 */
export default function FoamRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Foam", "/foam"]]),
          collectionSchema({ name: "Karmo Foam", description: DESCRIPTION, path: "/foam", items: ITEMS }),
        ]}
      />
      <DivisionPage data={foam} />
    </>
  );
}
