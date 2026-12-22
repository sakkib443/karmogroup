import { ChemicalSectionRoute, chemicalSectionMetadata } from "@/components/karmo/division/chemicalSectionRoute";

/** `/chemicals/karmo-adhesive` — content: data/divisions/chemicalSections.js (+ Admin → Products → Chemicals). */
export function generateMetadata() {
  return chemicalSectionMetadata("karmo-adhesive");
}

export default function ChemicalsKarmoAdhesiveRoute() {
  return <ChemicalSectionRoute slug="karmo-adhesive" />;
}
