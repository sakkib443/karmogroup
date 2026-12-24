/**
 * The header menu. The Analytics product filter is built from it too (lib/productTypes.ts):
 * a division or column added here shows up there by itself.
 */

/* Cartoon menu icons — same language as trust / order strips. */
export const MENU = "/shared/header/menu";
/* The Matrexx damask — the mega panel texture for every menu that doesn't name its own. */
export const MEGA_TEXTURE = "/shared/header/mattress-side-texture.webp";

/*
 * Header menu — client sheet (Website Menu revised, Sep 2026):
 *
 *   · Mattress → one division page (`/mattress`). Sub-rows go to product PDPs.
 *   · Foam → hover-only parent (click does not navigate). Three category
 *     pages are the menu: `/foam/furniture`, `/foam/bed-automotive`,
 *     `/foam/footwear`. `/foam` catalogue stays for other site links.
 *   · HomeTex / Chemicals → division page for now; sub-rows stay on-division
 *     until product PDPs exist.
 *   · Company → About / Media / Contact / Dealership block.
 *
 * Cartoon icons live in `menu-cartoon/`. Every row that can carry one does.
 */
export const nav = [
  {
    name: "Foam",
    line: "Furniture, bed, automotive, footwear",
    href: null,
    match: "/foam",
    icon: `${MENU}/nav-foam.webp?v=2`,
    texture: "foam",
    textureSrc: "/shared/header/foam-side-texture.webp",
    panelAlign: "left",
    /* Every row icon the same size across all three columns (client, 1 Dec 2026); no border around them since 6 Dec 2026. */
    tiledIcons: true,
    columns: [
      {
        label: "Furniture & Upholstery",
        href: "/foam/furniture",
        icon: `${MENU}/set-block-clear.webp`, /* white square taken off, no border now (6 Dec 2026) */
        items: [
          { name: "Karmo Poly", href: "/foam/poly", icon: `${MENU}/foam-icons/poly-c.webp` },
          { name: "Karmo 280", href: "/foam/combo-280", icon: `${MENU}/foam-icons/280-c.webp` },
          { name: "Karmo 2001", href: "/foam/combo-2001", icon: `${MENU}/foam-icons/2001-c.webp` },
          { name: "Karmo HD", href: "/foam/hd", icon: `${MENU}/foam-icons/hd-c.webp` },
          { name: "Karmo 4G", href: "/foam/combo-4g", icon: `${MENU}/foam-icons/4g-c.webp` },
          { name: "Karmo 1965", href: "/foam/combo-1965", icon: `${MENU}/foam-icons/1965-c.webp` },
          { name: "Karmo Signature", href: "/foam/combo-signature", icon: `${MENU}/foam-icons/signature-c.webp` },
          /* Foam (Sit) and Foam (Back) taken off the menu (client, 29 Nov 2026). Grade icons: rounded 3D colour icons in each foam's own colour, the Mattress/HomeTex style (-c, 6 Dec 2026). Earlier: the client's line icons (-v2). */
        ],
      },
      {
        label: "Bed & Automotive",
        href: "/foam/bed-automotive",
        icon: `${MENU}/bed-foam-v2.webp?v=2`,
        items: [
          { name: "Contour Design Foam – Chattogram Design", href: "/foam/bed-automotive#contour-chattogram", icon: `${MENU}/bed-auto-icons/chattogram.webp` },
          { name: "Contour Design Foam – Sylhet Design", href: "/foam/bed-automotive#contour-sylhet", icon: `${MENU}/bed-auto-icons/sylhet.webp` },
          { name: "Contour Design Foam – Dhaka Design", href: "/foam/bed-automotive#contour-dhaka", icon: `${MENU}/bed-auto-icons/dhaka.webp` },
          { name: "Contour Design Foam – Karmo Design", href: "/foam/bed-automotive#contour-karmo", icon: `${MENU}/bed-auto-icons/karmo-design.webp` },
          { name: "Contour Design Foam – Catalogue Design", href: "/foam/bed-automotive#contour-catalogue", icon: `${MENU}/bed-auto-icons/catalogue-design.webp` },
          { name: "Acoustic Foam", href: "/foam/acoustic-foam", icon: `${MENU}/bed-auto-icons/acoustic.webp` },
          /* Rebonded foam goes in above Bed Foam (client, 12 Dec 2026). */
          { name: "Rebonded Foam", href: "/foam/rebonded-foam", icon: `${MENU}/bed-auto-icons/rebonded.webp` },
          { name: "Bed Foam", href: "/foam/bed-foam", icon: `${MENU}/bed-auto-icons/bed-foam.webp` },
        ],
      },
      {
        label: "Footwear",
        href: "/foam/footwear",
        icon: `${MENU}/footwear-icons/footwear.webp`,
        items: [
          { name: "Peeling Roll Foam", href: "/foam/footwear#peeling-roll", icon: `${MENU}/footwear-icons/peeling-roll.webp` },
          { name: "Load Bearing High Density Foam", href: "/foam/footwear#load-bearing", icon: `${MENU}/footwear-icons/load-bearing.webp` },
          { name: "Visco Elastic Foam", href: "/foam/footwear#visco-elastic", icon: `${MENU}/footwear-icons/visco-elastic.webp` },
          { name: "Lamination Foam", href: "/foam/footwear#lamination", icon: `${MENU}/footwear-icons/lamination.webp` },
        ],
      },
    ],
  },
  {
    name: "Mattress",
    line: "Euro top, orthopedic, pocket spring",
    href: "/mattress",
    icon: `${MENU}/nav-mattress.webp?v=2`,
    texture: "mattress",
    textureSrc: "/shared/header/mattress-side-texture.webp",
    /* One division page — sub-rows are products, not category pages. */
    /* Two columns, roomier rows and bigger icons (client, 1 Dec 2026). Was 25rem, one column. */
    panelWidth: "46rem",
    /* The heading icon bare and bigger, no bordered tile, as in the HomeTex menu (client, 12 Dec 2026). */
    bareHeadings: true,
    columns: [
      {
        label: "Mattress",
        twoCol: true,
        /* "All Mattress" is the column heading, the way Furniture & Upholstery heads its column
           in the Foam menu (client, 12 Dec 2026). It used to be a hidden heading, then briefly a
           row above the products. */
        heading: "All Mattress",
        href: "/mattress",
        /* The Bed & Automotive bed, trimmed so it fills its box (client, 12 Dec 2026). */
        icon: `${MENU}/mattress-icons/all-mattress.webp`,
        /* Colour icons in the Chemicals-menu style (client, 2 Dec 2026). Earlier line icons: the -v4/-v5/-v6 files. */
        items: [
          { name: "Karmo King Mattress", href: "/mattress/karmo-king-mattress", icon: `${MENU}/mattress-icons/king-c.webp` },
          { name: "Karmo Prestige Mattress", href: "/mattress/karmo-prestige-mattress", icon: `${MENU}/mattress-icons/prestige-c.webp` },
          { name: "Karmo Orthopedic Mattress", href: "/mattress/karmo-orthopedic-mattress", icon: `${MENU}/mattress-icons/orthopedic-c.webp` },
          { name: "Karmo Imperial Euro Top Mattress", href: "/mattress/karmo-imperial-euro-top-mattress", icon: `${MENU}/mattress-icons/imperial-c.webp` },
          { name: "Karmo Bonnell Spring Mattress", href: "/mattress/karmo-bonnell-spring-mattress", icon: `${MENU}/mattress-icons/bonnell-c.webp` },
          { name: "Karmo Pillow Top Pocket Spring Mattress", href: "/mattress/karmo-pillow-top-pocket-spring-mattress", icon: `${MENU}/mattress-icons/pocket-c.webp` },
          { name: "Karmo Euro Top Pocket Spring Mattress", href: "/mattress/karmo-euro-top-pocket-spring-mattress", icon: `${MENU}/mattress-icons/eurotop-pocket-c.webp` },
          { name: "Karmo Folding Mattress", href: "/mattress/karmo-folding-mattress", icon: `${MENU}/mattress-icons/folding-c.webp` },
          { name: "Karmo Mattress Topper", href: "/mattress/karmo-mattress-topper", icon: `${MENU}/mattress-icons/topper-c.webp` },
        ],
      },
    ],
  },
  {
    name: "HomeTex", // was "HomeTex / Bedding" (client, 2 Dec 2026)
    line: "Pillows, sheets, quilts, towels",
    href: null,
    match: "/hometex",
    icon: `${MENU}/nav-hometex.webp?v=2`,
    /* Rows sized and spaced like the two-column Mattress menu (client, 2 Dec 2026). Was 36rem. */
    bigRows: true,
    /* The two heading icons (Pillow, HomeTex) without the bordered tile and bigger, as in Chemicals (client, 6 Dec 2026). */
    bareHeadings: true,
    panelWidth: "52rem", // wider for the full product names (24 Dec 2026). Was 44rem
    columns: [
      {
        label: "Pillow & Cushion", // full product names in this menu (client, 24 Dec 2026). Was "Pillow"
        href: "/hometex/pillow",
        icon: `${MENU}/hometex-icons/head-pillow.webp`, /* white square and spare space trimmed off (6 Dec 2026). Was pillow.webp */
        items: [
          { name: "Karmo Relax Time Pillow", href: "/hometex/pillow/relaxtime-head-18x24" /* own detail page (client, 23 Dec 2026); was /hometex/pillow */, icon: `${MENU}/hometex-icons/pillow-relax-time.webp` },
          { name: "Karmo Plush Pillow", href: "/hometex/pillow/plush-head-18x24" /* was /hometex/pillow */, icon: `${MENU}/hometex-icons/pillow-plush.webp` },
          { name: "Karmo Cushion", href: "/hometex/pillow/cushion-16x16" /* was /hometex/pillow */, icon: `${MENU}/hometex-icons/pillow-cushion.webp` },
          { name: "Karmo Organic Silk Cotton Pillow", href: "/hometex/pillow/organic-silk-cotton-pillow" /* Coming Soon page (client, 24 Dec 2026); was /hometex/pillow */, icon: `${MENU}/hometex-icons/pillow-silk-cotton.webp` },
          { name: "Karmo Orthopedic U-Pillow", href: "/hometex/pillow/orthopedic-u-pillow" /* Coming Soon page; was /hometex/pillow */, icon: `${MENU}/hometex-icons/pillow-u-shape.webp` },
        ],
      },
      {
        label: "Bedding & Essentials", // was "HomeTex" (client, 24 Dec 2026)
        /* Each name opens its own page again (client, 24 Dec 2026): Comforter and AC Quilts their pages, the last
           three a Coming Soon page. From 7 Dec they had all opened the Comforter page. */
        href: "/hometex/comforter", // was /hometex
        icon: `${MENU}/hometex-icons/head-hometex.webp`, /* spare space trimmed so it shows bigger (6 Dec 2026). Was nav-hometex.webp */
        items: [
          /* Order and names from the client (24 Dec 2026): Comforter, AC Quilts, Bed Sheet. Was Bed Sheet, Comforter, Quilts & Bed Spreads. */
          { name: "Karmo Comforter", href: "/hometex/comforter", icon: `${MENU}/hometex-icons/comforter.webp` },
          { name: "Karmo AC Quilts", href: "/hometex/comforter" /* stays on the Comforter page, where the AC quilts are (client, 24 Dec 2026); was /hometex/quilts */, icon: `${MENU}/hometex-icons/quilt.webp` },
          { name: "Karmo Bed Sheet", href: "/hometex/bed-sheet", icon: `${MENU}/hometex-icons/bedsheet.webp` },
          { name: "Karmo Airflow Mosquito Net", href: "/hometex/mosquito-net", icon: `${MENU}/hometex-icons/mosquito-net.webp` },
          { name: "Karmo Wipes / Towels", href: "/hometex/towels", icon: `${MENU}/hometex-icons/towels.webp` },
        ],
      },
    ],
  },
  {
    name: "Chemicals & Polymers",
    line: "Solvents, additives, adhesives",
    /* Pages for this menu aren't designed yet: the menu and its hover panel
       stay, but nothing in it navigates. `href`s are kept so the active-route
       highlight and the eventual re-enable are just deleting this one flag. */
    linksDisabled: true,
    /* No tile border around the icons, and the icons a bit bigger (client, 1 Dec 2026). */
    bareIcons: true,
    /* Fainter damask behind this panel (client, 1 Dec 2026). Others use 0.09. */
    textureOpacity: 0.05,
    href: "/chemicals",
    icon: `${MENU}/nav-chemicals.webp?v=2`,
    panelWidth: "min(72rem, 94vw)",
    columns: [
      {
        label: "Polyurethane / Solvent",
        roomy: true, // a little more space between rows (client, 1 Dec 2026)
        href: "/chemicals/polyurethane",
        icon: `${MENU}/chemical-icons/head-polyurethane.webp`,
        /* First page of this menu that's actually designed now — overrides
           the parent's `linksDisabled` for this one column and its rows. The
           other four columns, and the "Chemicals & Polymers" link itself,
           stay disabled. */
        enabled: true,
        items: [
          { name: "TDI", href: "/chemicals/polyurethane", icon: `${MENU}/chemical-icons/tdi.webp` },
          { name: "PPG", href: "/chemicals/polyurethane", icon: `${MENU}/chemical-icons/ppg.webp` },
          { name: "CoPolymer", href: "/chemicals/polyurethane", icon: `${MENU}/chemical-icons/copolymer.webp` },
        ],
      },
      {
        label: "Specialized Chemicals & Additives",
        roomy: true, // a little more space between rows (client, 1 Dec 2026)
        href: "/chemicals/specialized",
        icon: `${MENU}/chemical-icons/head-specialized.webp`,
        /* Second page of this menu now designed — see the note on
           "Polyurethane / Solvent" above. */
        enabled: true,
        items: [
          { name: "Silicone", href: "/chemicals/specialized", icon: `${MENU}/chemical-icons/silicone.webp` },
          { name: "SO", href: "/chemicals/specialized", icon: `${MENU}/chemical-icons/so.webp` },
          { name: "PS", href: "/chemicals/specialized", icon: `${MENU}/chemical-icons/ps.webp` },
          { name: "Pigment", href: "/chemicals/specialized", icon: `${MENU}/chemical-icons/pigment.webp` },
        ],
      },
      {
        label: "Karmo Adhesive",
        roomy: true, // a little more space between rows (client, 1 Dec 2026)
        href: "/chemicals/karmo-adhesive",
        icon: `${MENU}/chemical-icons/head-karmo-adhesive.webp`,
        /* Third page of this menu now designed — see the note on
           "Polyurethane / Solvent" above. */
        enabled: true,
        items: [
          { name: "Karmo Super", href: "/chemicals/karmo-adhesive", icon: `${MENU}/chemical-icons/karmo-super.webp` },
          { name: "Karmo Light", href: "/chemicals/karmo-adhesive", icon: `${MENU}/chemical-icons/karmo-light.webp` },
          { name: "Karmo Rubber Solution", href: "/chemicals/karmo-adhesive", icon: `${MENU}/chemical-icons/karmo-rubber-solution.webp` },
          { name: "Karmo PU", href: "/chemicals/karmo-adhesive", icon: `${MENU}/chemical-icons/karmo-pu.webp` },
          { name: "Karmo Bond", href: "/chemicals/karmo-adhesive", icon: `${MENU}/chemical-icons/karmo-bond.webp` },
        ],
      },
      {
        label: "Evergain Chemical",
        href: "/chemicals/evergain",
        icon: `${MENU}/chemical-icons/head-evergain.webp`,
        /* Fourth page of this menu now designed — see the note on
           "Polyurethane / Solvent" above. */
        enabled: true,
        items: [
          { name: "Neoprene Contact Adhesive 407", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-neoprene.webp` },
          { name: "Polyurethane (PU) Shoe Adhesive A10", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-pu-shoe.webp` },
          { name: "Primer", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-primer.webp` },
          { name: "Hardener", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-hardener.webp` },
          { name: "Cleaner", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-cleaner.webp` },
          { name: "Cr-grafting Shoe Adhesive F318", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-cr-grafting.webp` },
          { name: "SBS Spray Adhesive 007M", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-sbs-spray.webp` },
          { name: "White Emulsion Glue", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-emulsion.webp` },
          { name: "Super Class Acidity Silicon Sealant", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-sealant.webp` },
          { name: "Evergain Free Nail Adhesive", href: "/chemicals/evergain", icon: `${MENU}/chemical-icons/eg-free-nail.webp` },
        ],
      },
      {
        label: "Sodium Silicate",
        href: "/chemicals/sodium-silicate",
        icon: `${MENU}/chemical-icons/head-sodium-silicate.webp`,
        /* Fifth and last page of this menu now designed — the whole
           "Chemicals & Polymers" menu is done except its own landing page
           (`/chemicals`, still `linksDisabled` on the parent above). */
        enabled: true,
        items: [{ name: "Sodium Silicate", href: "/chemicals/sodium-silicate", icon: `${MENU}/chemical-icons/sodium-silicate.webp` }],
      },
    ],
  },
  {
    name: "Company",
    line: "About, media, contact and careers",
    panelAlign: "right",
    /* Every column here is designed now: "Company" opens /about, and About
       Us, Media Center and Contact Us open their pages (About and Contact
       rows jump to their sections). Dealership is off the menu for now. */
    linksDisabled: true,
    linkEnabled: true,
    href: "/about",
    /* Four columns with Careers added, each with a big icon on its heading and no border (client, 6 Dec 2026).
       Was 44rem for three. */
    panelWidth: "58rem",
    /* "sm": heading icons 50px, not 70px — the client found 70 too big here (6 Dec 2026). */
    bareHeadings: "sm",
    columns: [
      {
        label: "About Us",
        heading: "About Us",
        href: "/about",
        icon: `${MENU}/company-icons/about.webp`,
        enabled: true,
        items: [
          { name: "Company History, Mission & Vision", href: "/about#history" },
          { name: "Board of Directors", href: "/about#board" },
          { name: "Awards & Achievements", href: "/about#achievements" },
          { name: "Our Partners", href: "/about#partners" },
        ],
      },
      {
        label: "Media Center",
        heading: "Media Center",
        href: "/media/news",
        icon: `${MENU}/company-icons/media.webp`,
        enabled: true,
        items: [
          { name: "News & Blogs", href: "/media/news" },
          { name: "Karmo Memory", href: "/media/memory" },
          { name: "Karmo Ads", href: "/media/ads" },
        ],
      },
      {
        label: "Contact Us",
        heading: "Contact Us",
        href: "/contact",
        icon: `${MENU}/company-icons/contact.webp`,
        /* /contact is designed: each row jumps to its band there. */
        enabled: true,
        items: [
          { name: "Catalogues", href: "/contact#bulk" },
          { name: "Bulk Order", href: "/bulk-order" },
          { name: "Price List", href: "/price-list" },
          { name: "Address / Map", href: "/contact#address" },
          { name: "FAQs", href: "/contact#faqs" },
        ],
      },
      /* Jobs at Karmo: the vacancy list, apply online from a posting, and the tracking page (client, 6 Dec 2026). */
      {
        label: "Careers",
        heading: "Careers",
        href: "/career",
        icon: `${MENU}/company-icons/careers.webp`,
        enabled: true,
        items: [
          { name: "Open Positions", href: "/career" },
          { name: "Apply Online", href: "/career" },
          { name: "Track Your Application", href: "/career/track" },
        ],
      },
    ],
  },
];
