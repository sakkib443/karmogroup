import ChemicalBanner from "@/components/karmo/division/ChemicalBanner";
import ChemicalSchema from "@/components/karmo/division/ChemicalSchema";
import StandardStrip from "@/components/karmo/home/StandardStrip";
import { pageMetadata } from "@/config/site";

const PATH = "/chemicals/evergain";
const DESCRIPTION =
  "Evergain shoe adhesives, primer, hardener, cleaner and specialty glues in Bangladesh for footwear and manufacturing, supplied by Karmo Group on quote.";

export const metadata = pageMetadata({
  title: "Evergain Shoe Adhesive & Primer in BD | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/chemicals/evergain-pvc-adhesive-tin.webp",
  imageAlt: "Evergain PVC adhesive tin beside white pipes, with small photos of PVC panels and pipes",
});

/** `/chemicals/evergain` — the banner and the site-wide trust icons for now; the rest comes later. */
export default function ChemicalsEvergainRoute() {
  return (
    <>
      <ChemicalSchema path={PATH} name="Evergain Chemical" description={DESCRIPTION} />
      <ChemicalBanner
        src="/pages/chemicals/evergain-pvc-adhesive-tin.webp"
        alt="Evergain PVC adhesive tin beside white pipes, with small photos of PVC panels and pipes"
        line1="Evergain"
        line2="chemical"
        body="Shoe adhesives, primers, hardeners, cleaners and specialty glues for footwear and manufacturing."
        items={["Neoprene 407", "PU A10", "Primer", "Hardener", "Cleaner", "Sealant"]}
        position="object-center"
      />
      <StandardStrip />
    </>
  );
}
