import ChemicalsDivision from "@/components/karmo/division/ChemicalsDivision";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import chemicals from "@/data/divisions/chemicals";
import { editedPage } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const DESCRIPTION =
  "Industrial chemicals and adhesives in Bangladesh: TDI, PPG, silicone, Karmo adhesives, Evergain shoe glue and sodium silicate from Karmo Group.";

export const metadata = pageMetadata({
  title: "Industrial Chemicals & Adhesives in BD | Karmo Group",
  description: DESCRIPTION,
  path: "/chemicals",
  image: "/pages/chemicals/karmo-blue-chemical-drums-warehouse.webp",
  imageAlt: "Blue chemical drums stacked on racks in a warehouse",
});

/* The five sections. The product cards lower on the page are placeholders, so they stay out of the list. */
const SECTIONS = [
  { name: "Polyurethane / Solvent", path: "/chemicals/polyurethane", image: "/pages/chemicals/karmo-blue-chemical-drums-warehouse.webp" },
  { name: "Specialized Chemicals & Additives", path: "/chemicals/specialized", image: "/pages/chemicals/divisions/chemicals-resin-tins.webp" },
  { name: "Karmo Adhesive", path: "/chemicals/karmo-adhesive", image: "/pages/chemicals/karmo-super-contact-adhesive.webp" },
  { name: "Evergain Chemical", path: "/chemicals/evergain", image: "/pages/chemicals/evergain-pvc-adhesive-tin.webp" },
  { name: "Sodium Silicate", path: "/chemicals/sodium-silicate" },
];

/**
 * `/chemicals` — the Chemicals (Adhesives) division catalogue.
 * Renders the shared `DivisionPage` template with the chemicals data; the product cards come
 * with what staff changed in Admin → Products → Chemicals ("chemicals/offers").
 * Lives in (karmo-2) so it shares HeaderTwo + Footer with the homepage.
 */
export default async function ChemicalsRoute() {
  const offers = editedPage({ slug: "offers", ...chemicals.products }, await getProductOverrides(), "chemicals");
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Chemicals", "/chemicals"]]),
          collectionSchema({ name: "Karmo Chemicals", description: DESCRIPTION, path: "/chemicals", items: SECTIONS }),
        ]}
      />
      <ChemicalsDivision data={chemicals} offers={offers} />
    </>
  );
}
