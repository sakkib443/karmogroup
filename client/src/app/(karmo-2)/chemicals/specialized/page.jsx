import ChemicalBanner from "@/components/karmo/division/ChemicalBanner";
import ChemicalSchema from "@/components/karmo/division/ChemicalSchema";
import StandardStrip from "@/components/karmo/home/StandardStrip";
import { pageMetadata } from "@/config/site";

const PATH = "/chemicals/specialized";
const DESCRIPTION =
  "Silicone, SO catalyst, PS and colour pigment for polyurethane foam in Bangladesh, with consistent, tested performance from Karmo Group. Ask for a quote.";

export const metadata = pageMetadata({
  title: "PU Foam Additives & Pigments in BD | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/chemicals/divisions/chemicals-resin-tins.webp",
  imageAlt: "Plain metal tins, a foam cube and a dish of amber resin",
});

/** `/chemicals/specialized` — the banner and the site-wide trust icons for now; the rest comes later. */
export default function ChemicalsSpecializedRoute() {
  return (
    <>
      <ChemicalSchema path={PATH} name="Specialized Additives" description={DESCRIPTION} />
      <ChemicalBanner
        src="/pages/chemicals/divisions/chemicals-resin-tins.webp"
        alt="Plain metal tins, a foam cube and a dish of amber resin"
        line1="Specialized"
        line2="additives"
        body="Silicone, SO, PS and pigments engineered for consistent, tested performance."
        items={["Silicone", "SO", "PS", "Pigment"]}
        position="object-right"
      />
      <StandardStrip />
    </>
  );
}
