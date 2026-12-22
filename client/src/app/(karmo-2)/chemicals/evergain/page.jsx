import { ChemicalSectionRoute, chemicalSectionMetadata } from "@/components/karmo/division/chemicalSectionRoute";

/** `/chemicals/evergain` — content: data/divisions/chemicalSections.js (+ Admin → Products → Chemicals). */
export function generateMetadata() {
  return chemicalSectionMetadata("evergain");
}

export default function ChemicalsEvergainRoute() {
  return <ChemicalSectionRoute slug="evergain" />;
}
