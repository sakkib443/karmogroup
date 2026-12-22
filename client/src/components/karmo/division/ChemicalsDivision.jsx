"use client";

import DivisionPage from "@/components/karmo/division/DivisionPage";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";

/**
 * /chemicals: the division page with its product cards ("Hot offer for you") as Admin →
 * Products → Chemicals → Cards on /chemicals left them; in the editor's preview they follow
 * the form as you type. `offers` = data.products plus slug "offers".
 */
export default function ChemicalsDivision({ data, offers: initial }) {
  const live = useLiveProduct(initial);
  const products = { ...live };
  delete products.slug;
  return <DivisionPage data={{ ...data, products }} />;
}
