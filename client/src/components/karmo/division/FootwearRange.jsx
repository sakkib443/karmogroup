import FurnitureBrands from "@/components/karmo/division/FurnitureBrands";
import { footwearRange } from "@/data/divisions/foamFootwear";

/** The four footwear foams of the menu (each picture leads down to that foam's own section; the menu's
 *  #ids now sit on those sections, 22 Dec 2026), in the same edge-to-edge strip as the four pictures above:
 *  no title, no space around it (client, 21 Dec 2026). */
export default function FootwearRange() {
  return (
    <FurnitureBrands
      id="foam-offers"
      heading="Our footwear foams"
      sofas={footwearRange.map((foam) => ({ id: foam.id, href: `#${foam.id}`, src: foam.image, alt: foam.alt, label: foam.name }))}
    />
  );
}
