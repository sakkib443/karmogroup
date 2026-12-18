import ChemicalBanner from "@/components/karmo/division/ChemicalBanner";
import ChemicalSchema from "@/components/karmo/division/ChemicalSchema";
import StandardStrip from "@/components/karmo/home/StandardStrip";
import { pageMetadata } from "@/config/site";

const PATH = "/chemicals/karmo-adhesive";
const DESCRIPTION =
  "Karmo Super, Light, Rubber Solution, PU and Bond adhesives in Bangladesh for wood, foam, footwear and leather. Fast cure and bulk supply by quote.";

export const metadata = pageMetadata({
  title: "Karmo Adhesive for Wood & Foam in BD | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/chemicals/karmo-light-foam-upholstery-adhesive.webp",
  imageAlt: "Karmo Light adhesive for sofa foam and upholstery bonding",
});

/** `/chemicals/karmo-adhesive` — the banner and the site-wide trust icons for now; the rest comes later. */
export default function ChemicalsKarmoAdhesiveRoute() {
  return (
    <>
      <ChemicalSchema path={PATH} name="Karmo Adhesive" description={DESCRIPTION} />
      <ChemicalBanner
        src="/pages/chemicals/karmo-light-foam-upholstery-adhesive.webp"
        alt="Karmo Light adhesive for sofa foam and upholstery bonding"
        line1="Karmo"
        line2="adhesive"
        body="Industrial-strength bonding with a fast cure, from quality-checked batches."
        items={["Karmo Super", "Karmo Light", "Rubber Solution", "Karmo PU", "Karmo Bond"]}
        position="object-right"
      />
      <StandardStrip />
    </>
  );
}
