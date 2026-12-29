/**
 * Each mattress's own pages of the Karmo mattress prospectus (public/pages/mattress/mattress-brochure,
 * pages 4-17), shown by MattressProspectusBand under the layers band (client, 29 Dec 2026).
 * The yellow band's logo and name, the room photo, the mattress (background removed), the four badges and the round pictures are cut from those pages
 * (public/pages/mattress/prospectus); the words are the prospectus's, tidied for spelling only.
 * The "Mattress Size" list is printed as the prospectus prints it (client, 29 Dec 2026); the size picker and
 * prices above are the site's own.
 */
const P = "/pages/mattress/prospectus";
const pic = (name) => `${P}/${name}.webp`;

const SLEEP = [
  { src: pic("badge-anti-dust"), label: "Anti dust" },
  { src: pic("badge-quality-certified"), label: "Quality Certified" },
  { src: pic("badge-recommended-by-doctor"), label: "Recommended by Doctor" },
  { src: pic("badge-firm-posture"), label: "Firm Posture" },
];
const POCKET = [
  { src: pic("badge-pocket-anti-dust"), label: "Anti dust" },
  { src: pic("badge-pocket-quality-certified"), label: "Quality Certified" },
  { src: pic("badge-pocket-recommended-by-doctor"), label: "Recommended by Doctor" },
  { src: pic("badge-pocket-firm-posture"), label: "Firm Posture" },
];
const SUPPORT = [
  { src: pic("badge-seven-support-zones"), label: "7 Targeted Support Zones" },
  { src: pic("badge-cirrus-airflow"), label: "Cirrus Airflow" },
  { src: pic("badge-hypoallergenic"), label: "Hypoallergenic" },
  { src: pic("badge-soft"), label: "Soft" },
];
const CRAFT = [
  { src: pic("circle-unparalleled-texture"), label: "Unparalleled Texture" },
  { src: pic("circle-german-technology"), label: "German Technology" },
  { src: pic("circle-exclusive-fabrics-brown"), label: "Exclusive Fabrics" },
  { src: pic("circle-recommended-by-doctors"), label: "Recommended by Doctors" },
];

/* The three sizes the prospectus prints on every banner page, in inches; only the width of the first and the height change. */
const sizes = (height, wide = 68) => [`L-81, W-${wide} X ${height} Inch`, `L-81, W-57 X ${height} Inch`, `L-78, W-36 X ${height} Inch`];

const SHEETS = {
  orthopedic: {
    quote: "It seems like every mattress on the market today is advertised as “Orthopedic”. An orthopedic mattress is originally designed to support the contour of the body, spine and joints.",
    sizes: sizes(4, 65),
    cutoutSize: [1500, 588],
    titleSize: [1874, 442],
    badges: SLEEP,
    circles: CRAFT,
  },
  imperial: {
    quote: "Lying on hard surfaces, as per Japanese tradition, proved to be very beneficial for the back and for keeping a good posture. So we introduced the Karmo Imperial Mattress, the stiffest mattress in our lineup.",
    sizes: sizes(4),
    cutoutSize: [1500, 604],
    titleSize: [1707, 489],
    badges: SUPPORT,
    circles: [
      { src: pic("circle-quilt-texture-blue"), label: "Unparalleled Texture" },
      { src: pic("circle-rebonded-foam"), label: "Rebonded Foam" },
      { src: pic("circle-exclusive-fabrics-pastel"), label: "Exclusive Fabrics" },
      { src: pic("circle-pe-foam"), label: "PE Foam" },
    ],
  },
  bonnell: {
    quote: "We have come a long way since the introduction of Bonnell Spring Mattresses in Bangladesh. Karmo Bonnell Spring Mattresses have risen to popularity in the corporate world and in many renowned hotels and resorts all over Bangladesh.",
    sizes: sizes(8),
    cutoutSize: [1500, 691],
    titleSize: [1921, 438],
    badges: SUPPORT,
    circles: [
      { src: pic("circle-open-spring-mattress"), label: "Open Spring Mattress" },
      { src: pic("circle-unparalleled-texture"), label: "Exclusive Fabrics" },
      { src: pic("circle-bonnell-spring"), label: "Bonnell Spring" },
    ],
  },
  pocket: {
    quote: "Pocket springs are housed in fabric pockets and move independently from head to toe and from side to side. You and your partner get the same level of independent conformity and weight balance support at any corner of the mattress, without tilting.",
    sizes: sizes(13),
    cutoutSize: [1500, 759],
    titleSize: [1995, 370],
    badges: POCKET,
    circles: [
      { src: pic("circle-fiber-padding"), label: "Fiber Padding" },
      { src: pic("circle-exclusive-fabrics-print"), label: "Exclusive Fabrics" },
      { src: pic("circle-pocket-springs"), label: "Pocket Springs" },
    ],
  },
  prestige: {
    quote: "A mattress that gives dual conformity. Karmo Prestige brings you the sensation of two in one: polyethylene foam sandwiched between felt and rebonded foam on either side.",
    sizes: sizes(4),
    cutoutSize: [1500, 515],
    titleSize: [1424, 436],
    badges: SLEEP,
    /* The prospectus shows a "2 in 1" mark here in place of round pictures. */
    twoInOne: { sides: ["One Side Hard", "One Side Soft"], note: "Best of both experience" },
  },
  king: {
    quote: "A mattress for the mass! Karmo King Mattress is produced with best quality PE (polyethylene) and rebonded foam derived from the finest foam chips. Karmo King is a favourite amongst the crowd.",
    sizes: sizes(4),
    cutoutSize: [1500, 547],
    titleSize: [1458, 516],
    badges: SLEEP,
    circles: CRAFT,
  },
};

const BY_SLUG = {
  orthopedic: "orthopedic",
  "imperial-eurotop": "imperial",
  "bonnell-spring": "bonnell",
  "pillow-top-pocket-spring": "pocket",
  "euro-top-pocket-spring": "pocket",
  prestige: "prestige",
  king: "king",
};

/** The prospectus sheet of a mattress, or null when the prospectus has no page for it. */
export function mattressProspectus(slug) {
  const key = BY_SLUG[slug];
  if (!key) return null;
  return {
    ...SHEETS[key],
    room: pic(`karmo-${key}-mattress-prospectus-room`),
    cutout: pic(`karmo-${key}-mattress-prospectus-cutout`),
    title: pic(`karmo-${key}-mattress-prospectus-title`),
  };
}
