import JsonLd from "@/components/seo/JsonLd";
import { seoProductsOnPage } from "@/data/seo/products";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

/* Master-list products with a real product photo, by list number. The others have only a menu drawing. */
const PHOTOS = {
  45: "/pages/chemicals/karmo-super-contact-adhesive.webp",
  46: "/pages/chemicals/karmo-light-foam-upholstery-adhesive.webp",
  49: "/pages/chemicals/karmo-bond-industrial-adhesive.webp",
  56: "/pages/chemicals/sbs-spray-adhesive-007m.webp",
};

/** Search data of one Chemicals section: its breadcrumb and its products. Sold by quote, so no prices. */
export default function ChemicalSchema({ path, name, description }) {
  const items = seoProductsOnPage(path).map((p) => ({ name: p.name, image: PHOTOS[p.id] }));
  return <JsonLd data={[breadcrumbSchema([["Chemicals", "/chemicals"], [name, path]]), collectionSchema({ name, description, path, items })]} />;
}
