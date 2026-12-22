"use client";

import ChemicalBanner from "@/components/karmo/division/ChemicalBanner";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";

/** A Chemicals section page's banner; in Admin → Products → edit it follows the form as you type. */
export default function ChemicalSectionView({ section: initial }) {
  const section = useLiveProduct(initial);
  const b = section?.banner || {};
  return <ChemicalBanner src={b.src} alt={b.alt} line1={b.line1} line2={b.line2} body={b.body} items={b.items || []} position={b.position || "object-center"} />;
}
