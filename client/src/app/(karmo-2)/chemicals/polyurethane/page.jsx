import { ChemicalSectionRoute, chemicalSectionMetadata } from "@/components/karmo/division/chemicalSectionRoute";

/** `/chemicals/polyurethane` — content: data/divisions/chemicalSections.js (+ Admin → Products → Chemicals). */
export function generateMetadata() {
  return chemicalSectionMetadata("polyurethane");
}

export default function ChemicalsPolyurethaneRoute() {
  return <ChemicalSectionRoute slug="polyurethane" />;
}
