import { ChemicalSectionRoute, chemicalSectionMetadata } from "@/components/karmo/division/chemicalSectionRoute";

/** `/chemicals/specialized` — content: data/divisions/chemicalSections.js (+ Admin → Products → Chemicals). */
export function generateMetadata() {
  return chemicalSectionMetadata("specialized");
}

export default function ChemicalsSpecializedRoute() {
  return <ChemicalSectionRoute slug="specialized" />;
}
