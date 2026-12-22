"use client";

import FurnitureBrands from "@/components/karmo/division/FurnitureBrands";
import { useFootwear } from "@/components/karmo/division/footwearContent";

/** The four footwear foams of the menu (each picture leads down to that foam's own section; the menu's
 *  #ids now sit on those sections, 22 Dec 2026), in the same edge-to-edge strip as the four pictures above:
 *  no title, no space around it (client, 21 Dec 2026). */
export default function FootwearRange() {
  const { range, texts } = useFootwear();
  return (
    <FurnitureBrands
      id="foam-offers"
      heading={texts.rangeHeading}
      sofas={range.map((foam) => ({ id: foam.id, href: `#${foam.id}`, src: foam.image, alt: foam.alt, label: foam.name }))}
    />
  );
}
