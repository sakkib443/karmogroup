import { ChemicalSectionRoute, chemicalSectionMetadata } from "@/components/karmo/division/chemicalSectionRoute";

/** `/chemicals/sodium-silicate` — content: data/divisions/chemicalSections.js (+ Admin → Products → Chemicals). */
export function generateMetadata() {
  return chemicalSectionMetadata("sodium-silicate");
}

export default function ChemicalsSodiumSilicateRoute() {
  return <ChemicalSectionRoute slug="sodium-silicate" />;
}
