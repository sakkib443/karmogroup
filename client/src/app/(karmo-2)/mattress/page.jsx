import DivisionPage from "@/components/karmo/division/DivisionPage";
import { cardsWithOverrides } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import mattress from "@/data/divisions/mattress";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const DESCRIPTION =
  "Orthopedic, euro top, bonnell and pocket spring mattresses made in Bangladesh by Karmo. Compare sizes and prices, then order online.";

export const metadata = pageMetadata({
  title: "Orthopedic & Spring Mattress Price in BD | Karmo Group",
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
export default async function MattressRoute() {
  /* The cards show what staff changed in Admin → Products (name, picture, price). */
  const overrides = await getProductOverrides();
  const data = Object.keys(overrides).length
    ? { ...mattress, products: { ...mattress.products, items: cardsWithOverrides(mattress.products.items, overrides, "mattress") } }
    : mattress;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Mattress", "/mattress"]]),
          collectionSchema({ name: "Karmo Mattress", description: DESCRIPTION, path: "/mattress", items: ITEMS }),
        ]}
      />
      <DivisionPage data={data} />
    </>
  );
}
