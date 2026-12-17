import ChemicalBanner from "@/components/karmo/division/ChemicalBanner";
import ChemicalSchema from "@/components/karmo/division/ChemicalSchema";
import StandardStrip from "@/components/karmo/home/StandardStrip";
import { pageMetadata } from "@/config/site";

const PATH = "/chemicals/sodium-silicate";
const DESCRIPTION =
  "Industrial sodium silicate (water glass) in Bangladesh for adhesives, binders and specialty uses. Bulk supply from Karmo Group, price on request.";

export const metadata = pageMetadata({
  title: "Sodium Silicate Supplier in BD | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
  image: "/pages/home/hero/home-hero-slide-chemicals-hero-hq.webp",
  imageAlt: "A long warehouse aisle of blue chemical drums on tall racks",
});

/** `/chemicals/sodium-silicate` — the banner and the site-wide trust icons for now; the rest comes later. */
export default function ChemicalsSodiumSilicateRoute() {
  return (
    <>
      <ChemicalSchema path={PATH} name="Sodium Silicate" description={DESCRIPTION} />
      <ChemicalBanner
        src="/pages/home/hero/home-hero-slide-chemicals-hero-hq.webp"
        alt="A long warehouse aisle of blue chemical drums on tall racks"
        line1="Sodium"
        line2="silicate"
        body="Industrial-grade water glass for adhesives, binders and specialty applications."
        items={["Water glass", "Bulk supply"]}
        position="object-center"
      />
      <StandardStrip />
    </>
  );
}
