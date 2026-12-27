/**
 * The Description tab of each mattress, in the words of the Karmo mattress brochure
 * (karmo-library/02-catalogues/mattress-brochure), pages 4-17 (owner, 28 Dec 2026).
 * Only spelling and grammar are tidied. Its health claims (doctor-recommended, cures or relieves
 * back pain) and its sizes (the site's size picker and prices differ) are left out.
 */
const panel = "Quilted by USA machinery in a design that creates upper pressure and allows air to pass between your body and the mattress. The fibre ensures there is no direct contact of foam with your body.";
const felt = "Imported from Turkey with selected fibre and manufactured under a 180°C-200°C heat press machine. The mattress never loses its thickness, so it helps you keep a firm posture.";
const rebonded = "Created from the finest chips of hi-density foam and made with a hydraulic steam boiler machine to give the most durability.";
const pe = "Designed especially for load bearing capacity. Hi-density PE foam is only manufactured by Karmo.";

const build = (items) => ({ heading: "What's Inside", items: items.map(([label, text]) => ({ label, text })) });
const list = (heading, items) => ({ heading, items: items.map((text) => ({ text })) });

const pocket = {
  intro:
    "Karmo Pocket Spring Mattress comes with a fluff quilted 3-inch pillow topper with foam wadding technology. The springs are housed in fabric pockets and move independently from head to toe and from side to side. The spring system responds to your precise shape, weight and size on a double bed, so you and your partner can have the same level of independent conformity and weight balance support at any corner of the mattress without tilting.",
  sections: [
    build([
      ["Pillow Top", "All our pocket springs come with a 3\" pillow top. We use viscoelastic foam amidst super soft PU foams embedded with foam wadding technology to give the ultimate comfort."],
      ["Four independent layers", "Visco elastic foam, super soft foam and 25 density foam mixed with hollow conjugated siliconised fibres."],
      ["Foam encasement", "A 3-inch soft cushion foam encasement surrounds the pocket spring bed."],
      ["Fabric", "Made in complete wellness technology with quilted jacquard fabric."],
    ]),
    list("Features", ["Bagged spring nucleus (vanadium coated)", "Extra soft memory foam", "No motion transfer"]),
    list("Major Benefits", [
      "Soft plush cushioning for spinal adjustment",
      "Ergonomic design",
      "Advanced coil spring system that conforms to the body posture",
      "Classical balance of support",
      "Most reliable brand",
      "Spine alignment",
    ]),
  ],
};

export const MATTRESS_DESCRIPTIONS = {
  orthopedic: {
    intro:
      "Karmo Orthopedic Mattress is an ergonomic design that supports the contour of the body, body weight and spine. When you buy an orthopedic mattress from a reliable manufacturer, you get advanced sleep support with the physiology of the human body in mind, which cannot be assured with regular mattresses.",
    sections: [
      build([["Mattress Panel", panel], ["Felt", felt], ["Rebonded Foam", rebonded]]),
      list("Features", ["Evenly distributes the body weight", "Maximum comfort and durability", "Environment friendly"]),
      list("Major Benefits", [
        "Hollow conjugated siliconised fibre, especially made for fabric underlay, so there is no direct contact of foam with your body",
        "Classical balance of support",
        "Most reliable brand",
        "Supports the shape of your body and spine",
        "For comfortable and sound sleep",
        "Durability 20 years for general use",
      ]),
    ],
  },
  "imperial-eurotop": {
    intro:
      "Lying on hard surfaces, as per Japanese tradition, proved to be very beneficial for the back and for keeping a good posture. So we introduced the Karmo Imperial Mattress, the stiffest mattress in our lineup. It is an ergonomic design that supports the contours of the body, body weight and spine, built especially for elderly people who want a stiff and firm feel.",
    sections: [
      build([["Mattress Panel", panel], ["Felt Sheet", felt], ["Polyethylene Foam", pe]]),
      list("Features", ["Equal weight distribution", "No motion transfer"]),
      list("Major Benefits", ["Firm structure and posture", "High durability and affordability", "Ergonomic design", "Classical balance of support", "Pressure relief"]),
    ],
  },
  "bonnell-spring": {
    intro:
      "We have come a long way since the introduction of Bonnell Spring Mattresses in Bangladesh. Karmo Bonnell Spring Mattresses have risen to popularity in the corporate world and in many renowned hotels and resorts all over Bangladesh. The spring system conforms to your body, adjusting well to body contours as it responds to varying pressure levels. Karmo assures the best comfort and unmatched quality as pioneers since 1965.",
    sections: [
      build([
        ["Bonnell Springs", "Bonnell spring mattresses often have zoning within them, providing more durable support at heavier points in the body."],
        ["Mattress Panel", panel],
        ["Felt Sheet", felt],
      ]),
      list("Features", ["Temperature stability", "Hypoallergenic", "Ensures air circulation"]),
    ],
  },
  "pillow-top-pocket-spring": pocket,
  "euro-top-pocket-spring": pocket,
  prestige: {
    intro:
      "Karmo Prestige gives you the sensation of two in one. It is a light weight, economic mattress promising dual sensation: one side hard and one side soft, the \"best of both experiences\". It has both the ergonomic qualities of a felt and the plush feeling of rebonded foam, with polyethylene foam sandwiched between felt and rebonded foam.",
    sections: [
      build([["Felt Sheet", felt], ["Rebonded Foam", rebonded], ["Polyethylene Foam", pe]]),
      list("Features", ["Dual comfort", "Best back support", "Maximum comfort and durability"]),
      list("Major Benefits", [
        "Hollow conjugated siliconised fibre, specially made for fabric underlay, so there is no direct contact of foam with your body",
        "Classical balance of support",
        "Durable and affordable",
        "Supports the shape of your body as well as your spine",
        "For comfortable and sound sleep",
      ]),
    ],
  },
  king: {
    intro:
      "A mattress for the mass! Karmo King Mattress is produced with best quality PE (polyethylene) and rebonded foam derived from the finest foam chips. It is one of the most popular and favourite mattresses amongst the locals, an economy-grade mattress in line with our policy that \"everyone can use a mattress\".",
    sections: [
      build([["Rebonded Foam", rebonded], ["Polyethylene Foam", pe]]),
      list("Features", ["Breathable mattress", "Conforms to the spine", "Hypoallergenic and anti dust, mites"]),
      list("Major Benefits", [
        "Classical balance of support",
        "Durable and affordable",
        "Supports the shape of your body as well as your spine",
        "For comfortable and sound sleep",
        "Durability 10 years for general use",
      ]),
    ],
  },
};
