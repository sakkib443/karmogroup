import ChemicalBanner from "@/components/karmo/division/ChemicalBanner";
import ChemicalSchema from "@/components/karmo/division/ChemicalSchema";
import StandardStrip from "@/components/karmo/home/StandardStrip";
import { pageMetadata } from "@/config/site";

const PATH = "/chemicals/polyurethane";
const DESCRIPTION =
  "Polyurethane raw materials in Bangladesh: TDI, PPG polyol and copolymer for foam and industrial use, supplied in bulk by Karmo Group. Ask for a quote.";

export const metadata = pageMetadata({
  title: "TDI, PPG & Copolymer Chemicals BD | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/chemicals/karmo-blue-chemical-drums-warehouse.webp",
  imageAlt: "Blue chemical drums stacked on racks in a warehouse",
});

/** `/chemicals/polyurethane` — the banner and the site-wide trust icons for now; the rest comes later. */
export default function ChemicalsPolyurethaneRoute() {
  return (
    <>
      <ChemicalSchema path={PATH} name="Polyurethane" description={DESCRIPTION} />
      <ChemicalBanner
        src="/pages/chemicals/karmo-blue-chemical-drums-warehouse.webp"
        alt="Blue chemical drums stacked on racks in a warehouse"
        line1="Polyurethane"
        line2="& solvent"
        body="TDI, PPG and copolymer grades for foam and industrial use — made in Bangladesh since 1965."
        items={["TDI", "PPG", "CoPolymer"]}
        position="object-right"
      />
      <StandardStrip />
    </>
  );
}
