"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Logo from "@/components/karmo/Logo";
import { useGlobal } from "@/cms/CmsProvider";
import { brand } from "@/cms/pages/global";
import { useAppSelector } from "@/redux";
import { isStaffRole } from "@/components/admin/access";
import {
  FiMapPin,
  FiSearch,
  FiHeart,
  FiUser,
  FiShoppingBag,
  FiChevronDown,
  FiChevronRight,
  FiArrowUpRight,
  FiArrowRight,
  FiGrid,
  FiMenu,
  FiX,
} from "react-icons/fi";

const LOGO_EASE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]";

/**
 * Main navbar — logo, divisions, tools, search sheet, mobile drawer.
 * Resting row is taller so the factory mark reads; compact 80px on scroll.
 * Mega menus and drawer live here.
 */

/* Cartoon menu icons — same language as trust / order strips. */
const MENU = "/shared/header/menu";
/* The Matrexx damask — the mega panel texture for every menu that doesn't name its own. */
const MEGA_TEXTURE = "/shared/header/mattress-side-texture.webp";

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
const nav = [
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
          { name: "Contour Design Foam – Chattogram Design", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/chattogram.webp` },
          { name: "Contour Design Foam – Sylhet Design", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/sylhet.webp` },
          { name: "Contour Design Foam – Dhaka Design", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/dhaka.webp` },
          { name: "Contour Design Foam – Karmo Design", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/karmo-design.webp` },
          { name: "Contour Design Foam – Catalogue Design", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/catalogue-design.webp` },
          { name: "Acoustic Foam", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/acoustic.webp` },
          /* Rebonded foam goes in above Bed Foam (client, 12 Dec 2026). */
          { name: "Rebonded Foam", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/rebonded.webp` },
          { name: "Bed Foam", href: "/foam/bed-automotive#foam-offers", icon: `${MENU}/bed-auto-icons/bed-foam.webp` },
        ],
      },
      {
        label: "Footwear",
        href: "/foam/footwear",
        icon: `${MENU}/footwear-icons/footwear.webp`,
        items: [
          { name: "Peeling Roll Foam", href: "/foam/footwear#foam-offers", icon: `${MENU}/footwear-icons/peeling-roll.webp` },
          { name: "Load Bearing High Density Foam", href: "/foam/footwear#foam-offers", icon: `${MENU}/footwear-icons/load-bearing.webp` },
          { name: "Visco Elastic Foam", href: "/foam/footwear#foam-offers", icon: `${MENU}/footwear-icons/visco-elastic.webp` },
          { name: "Lamination Foam", href: "/foam/footwear#foam-offers", icon: `${MENU}/footwear-icons/lamination.webp` },
        ],
      },
    ],
  },
  {
    name: "Mattress",
    line: "Euro top, orthopaedic, pocket spring",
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
          { name: "Karmo King Mattress", href: "/mattress/king", icon: `${MENU}/mattress-icons/king-c.webp` },
          { name: "Karmo Prestige Mattress", href: "/mattress/prestige", icon: `${MENU}/mattress-icons/prestige-c.webp` },
          { name: "Karmo Orthopaedic Mattress", href: "/mattress/orthopedic", icon: `${MENU}/mattress-icons/orthopedic-c.webp` },
          { name: "Karmo Euro Top Mattress", href: "/mattress/imperial-eurotop", icon: `${MENU}/mattress-icons/imperial-c.webp` },
          { name: "Karmo Bonnell Spring Mattress", href: "/mattress/bonnell-spring", icon: `${MENU}/mattress-icons/bonnell-c.webp` },
          { name: "Karmo Pocket Spring Mattress", href: "/mattress/pillow-top-pocket-spring", icon: `${MENU}/mattress-icons/pocket-c.webp` },
          { name: "Karmo Euro Top Pocket Spring Mattress", href: "/mattress/euro-top-pocket-spring", icon: `${MENU}/mattress-icons/eurotop-pocket-c.webp` },
          { name: "Karmo Folding Mattress", href: "/mattress#mattress-offers", icon: `${MENU}/mattress-icons/folding-c.webp` },
          { name: "Karmo Mattress Topper", href: "/mattress/topper", icon: `${MENU}/mattress-icons/topper-c.webp` },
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
    panelWidth: "44rem",
    columns: [
      {
        label: "Pillow",
        href: "/hometex/pillow",
        icon: `${MENU}/hometex-icons/head-pillow.webp`, /* white square and spare space trimmed off (6 Dec 2026). Was pillow.webp */
        items: [
          { name: "Relax Time", href: "/hometex/pillow", icon: `${MENU}/hometex-icons/pillow-relax-time.webp` },
          { name: "Plush", href: "/hometex/pillow", icon: `${MENU}/hometex-icons/pillow-plush.webp` },
          { name: "Cushion", href: "/hometex/pillow", icon: `${MENU}/hometex-icons/pillow-cushion.webp` },
          { name: "Organic Silk Cotton", href: "/hometex/pillow", icon: `${MENU}/hometex-icons/pillow-silk-cotton.webp` },
          { name: "Orthopedic U-Pillow", href: "/hometex/pillow", icon: `${MENU}/hometex-icons/pillow-u-shape.webp` },
        ],
      },
      {
        label: "HomeTex",
        /* For now every HomeTex link opens the Comforter page (client, 7 Dec 2026); the old targets are kept in the comments. */
        href: "/hometex/comforter", // was /hometex
        icon: `${MENU}/hometex-icons/head-hometex.webp`, /* spare space trimmed so it shows bigger (6 Dec 2026). Was nav-hometex.webp */
        items: [
          { name: "Bed Sheet", href: "/hometex/comforter" /* was /hometex/bed-sheet */, icon: `${MENU}/hometex-icons/bedsheet.webp` },
          { name: "Comforter", href: "/hometex/comforter", icon: `${MENU}/hometex-icons/comforter.webp` },
          { name: "Quilts & Bed Spreads", href: "/hometex/comforter" /* was /hometex/quilts */, icon: `${MENU}/hometex-icons/quilt.webp` },
          { name: "Airflow Mosquito Net", href: "/hometex/comforter" /* was /hometex/mosquito-net */, icon: `${MENU}/hometex-icons/mosquito-net.webp` },
          { name: "Wipes / Towels", href: "/hometex/comforter" /* was /hometex/towels */, icon: `${MENU}/hometex-icons/towels.webp` },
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
          { name: "Bulk Order", href: "/contact#bulk" },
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

/** Menu row icon — cartoon PNG path or react-icon component. */
function MenuGlyph({ icon, alt = "", size = "md" }) {
  if (!icon) return null;
  if (typeof icon === "string") {
    /* `panelParent` / `panelItem` are the hover mega-menu's own sizes — a step
       up from `parent` (44) and `sm` (28) at the client's ask. The mobile
       drawer keeps using `parent` and the default, so it is unchanged. The
       item rows lost 2px of padding each to pay for it: Evergain's column has
       ten rows, and on a 1366×768 laptop the panel has to stay on screen. */
    const box =
      size === "nav"
        ? "h-[26px] w-[26px]"
        : size === "panelParent"
          ? "h-[50px] w-[50px]"
          : size === "panelWide"
            ? "h-[38px] w-[52px]"
          : size === "panelBig"
            ? "h-[66px] w-[66px]"
          : size === "panelBigSm"
            ? "h-[63px] w-[63px]"
          : size === "panelTile"
            ? "h-[50px] w-[50px]"
          : size === "panelTileSm"
            ? "h-[40px] w-[40px]"
          : size === "panelTileLg"
            ? "h-full w-full"
          : size === "panelHead"
            ? "h-[70px] w-[70px]"
          : size === "panelItem"
            ? "h-[34px] w-[34px]"
            : size === "parent"
              ? "h-11 w-11"
              : size === "sm"
                ? "h-7 w-7"
                : "h-9 w-9";
    const px =
      size === "nav"
        ? 26
        : size === "panelParent"
          ? 50
          : size === "panelWide"
            ? 52
          : size === "panelBig"
            ? 66
          : size === "panelBigSm"
            ? 63
          : size === "panelTile"
            ? 50
          : size === "panelTileSm"
            ? 40
          : size === "panelTileLg"
            ? 58
          : size === "panelHead"
            ? 70
          : size === "panelItem"
            ? 34
            : size === "parent"
              ? 44
              : size === "sm"
                ? 28
                : 36;
    return (
      // Menu icons carry `?v=` cache-busting query strings, which next/Image
      // rejects for local images (needs images.localPatterns). Keep a raw <img>.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={icon}
        alt={alt}
        width={px}
        height={px}
        loading="lazy"
        decoding="async"
        className={`${box} shrink-0 object-contain object-top`}
      />
    );
  }
  const Icon = icon;
  return (
    <Icon
      className={
        size === "nav"
          ? "text-[17px]"
          : size === "panelParent"
            ? "text-[28px]"
            : size === "panelItem"
              ? "text-[23px]"
              : size === "parent"
                ? "text-[24px]"
                : "text-[20px]"
      }
    />
  );
}

function Tool({ icon: Icon, label, href, count, onClick }) {
  const body = (
    <>
      <Icon className="text-[22px] sm:text-[26px]" />
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-white">
          {count}
        </span>
      )}
    </>
  );

  const className =
    "relative flex h-10 w-10 items-center justify-center text-ink sm:h-12 sm:w-12 transition-colors duration-300 hover:text-brand";

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label={label} className={className}>
        {body}
      </button>
    );
  }

  return (
    <Link href={href} aria-label={label} className={className}>
      {body}
    </Link>
  );
}

function DivisionNav({ panel, openPanel, leaveMenuZone, dismissPanel }) {
  const pathname = usePathname() || "";

  return (
    <nav className="flex h-full min-w-0" aria-label="Divisions" data-mega-menu onMouseLeave={leaveMenuZone}>
      <ul className="flex h-full min-w-0 items-stretch gap-x-0.5">
        {nav.map((entry) => {
          const isDisabled = Boolean(entry.disabled);
          const matchPath = entry.match || entry.href;
          const isActive =
            !isDisabled &&
            Boolean(matchPath) &&
            (pathname === matchPath || pathname.startsWith(`${matchPath}/`));
          const isOpen = !isDisabled && panel === entry.name;
          const triggerClass = `relative flex h-full items-center gap-1.5 px-2 min-[1700px]:gap-2 min-[1700px]:px-3 transition-colors duration-300 ${
            isActive ? "text-brand" : "text-ink hover:text-brand"
          }`;

          const label = (
            <>
              {/* Icons only where the row has room for them next to one-line
                  labels; on 1280–1699px laptops the labels need that space. */}
              {entry.icon ? (
                <span className="hidden min-[1700px]:inline-flex">
                  <MenuGlyph icon={entry.icon} alt="" size="nav" />
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                {/* Labels stay on one line while the row has room and wrap to two
                    lines only when it does not, so the right-hand tools never
                    run past the header edge (they did by ~100px at 1920). */}
                <span
                  className={`display block text-[11.5px] uppercase leading-[1.15] tracking-[0.05em] min-[1700px]:text-[13px] min-[1700px]:tracking-[0.1em] transition-[color,font-weight] duration-300 ${
                    isActive ? "font-extrabold text-brand" : "font-bold"
                  }`}
                >
                  {entry.name}
                </span>
                {entry.columns ? (
                  <FiChevronDown
                    className={`text-[13px] transition-[color,transform] duration-300 ${
                      isActive ? "text-brand" : "text-ink/40"
                    } ${isOpen ? "rotate-180" : ""}`}
                  />
                ) : null}
              </span>
            </>
          );

          return (
            <li key={entry.name} className="relative flex">
              {isDisabled ? (
                <span
                  aria-disabled="true"
                  className="flex h-full cursor-default items-center gap-2 px-3 text-ink"
                >
                  {label}
                </span>
              ) : entry.href && (!entry.linksDisabled || entry.linkEnabled) ? (
                <Link
                  href={entry.href}
                  aria-current={isActive ? "page" : undefined}
                  onMouseEnter={() => openPanel(entry.name)}
                  onFocus={() => openPanel(entry.name)}
                  onClick={dismissPanel}
                  className={`${triggerClass} z-[1101]`}
                >
                  {label}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  aria-current={isActive ? "page" : undefined}
                  onMouseEnter={() => openPanel(entry.name)}
                  onFocus={() => openPanel(entry.name)}
                  onClick={(e) => {
                    e.preventDefault();
                    openPanel(entry.name);
                  }}
                  className={triggerClass}
                >
                  {label}
                </button>
              )}

              {!isDisabled && entry.columns ? (
              <div
                data-mega-menu
                data-mega-panel={entry.name}
                onMouseEnter={() => openPanel(entry.name)}
                onMouseLeave={leaveMenuZone}
                /* Panels centre under their menu item by default. The first and
                   last items are too close to the screen edge for that: at 1280
                   Foam's panel ran 171px off the left and Company's 21px off the
                   right. `panelAlign` pins those to the item's own left or right
                   edge instead, so the panel opens inward. */
                style={{
                  width: entry.panelWidth || "52rem",
                  maxWidth: "94vw",
                  transformOrigin: entry.panelAlign === "left" ? "top left" : entry.panelAlign === "right" ? "top right" : "top center",
                }}
                className={`absolute top-[calc(100%-4px)] z-[1100] hidden overflow-hidden shadow-[0_24px_50px_-18px_rgba(0,0,0,0.18)] transition-all duration-300 xl:block ${
                  entry.panelAlign === "left"
                    ? "left-0"
                    : entry.panelAlign === "right"
                      ? "right-0"
                      : "left-1/2 -translate-x-1/2"
                } ${
                  "header-mega-textured bg-[#fffefb]"
                } ${
                  panel === entry.name
                    ? "visible translate-y-0 opacity-100 pointer-events-auto"
                    : "invisible translate-y-1 opacity-0 pointer-events-none"
                }`}
              >
                {/* Solid cream under the damask — without this the panel is
                    see-through and the hero navy reads as a dark overlay. */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-0 bg-[#fffefb]"
                />
                <Image
                  src={entry.textureSrc || MEGA_TEXTURE}
                  alt=""
                  aria-hidden
                  fill
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="pointer-events-none z-0 origin-center scale-[1.3] object-cover object-center"
                  style={{ opacity: entry.textureOpacity ?? 0.09 }} /* zoomed so the photo's cream piping at the top and bottom edge is cut off — it read as a white strip (client, 1 Dec 2026) */
                />
                <div
                  className={`relative z-[1] grid w-full min-w-0 divide-x divide-ink/6 px-5 py-5 ${
                    entry.columns.length >= 5
                      ? "grid-cols-5"
                      : entry.columns.length === 4
                        ? "grid-cols-4"
                        : entry.columns.length === 3
                          ? "grid-cols-3"
                          : entry.columns.length === 2
                            ? "grid-cols-2"
                            : "grid-cols-1"
                  }`}
                >
                    {entry.columns.map((col) => (
                      <div key={col.label} className="min-w-0 px-4 first:pl-1 last:pr-1">
                        {/* Parent category — larger icon + type so it reads above sub-rows */}
                        {col.hideHeading ? null : (
                        <div className="flex min-h-[3.25rem] items-end border-b border-ink/10 pb-3.5">
                          {col.href && !(entry.linksDisabled && !col.enabled) ? (
                            <Link
                              href={col.href}
                              onClick={dismissPanel}
                              className="group flex min-w-0 items-center gap-2.5 transition-colors hover:text-brand"
                            >
                              {col.icon ? (
                                <span className={`flex shrink-0 items-center justify-center ${entry.bareHeadings === "sm" ? "h-[52px] w-[52px]" : entry.bareIcons || entry.bareHeadings ? "h-[72px] w-[72px]" : entry.tiledIcons ? "h-[64px] w-[64px]" : "h-[54px] w-[54px] rounded-[5px] border border-ink/20 bg-white shadow-[0_2px_8px_-4px_rgba(0,0,0,0.12)]"}`}>
                                  <MenuGlyph icon={col.icon} alt="" size={entry.bareHeadings === "sm" ? "panelParent" : entry.bareIcons || entry.bareHeadings ? "panelHead" : entry.tiledIcons ? "panelBig" : "panelParent"} />
                                </span>
                              ) : null}
                              <span className="display text-[14px] font-extrabold uppercase leading-[1.15] tracking-[0.08em] text-ink group-hover:text-brand lg:text-[15px]">
                                {col.heading ?? col.label}
                              </span>
                              <FiChevronRight className="shrink-0 text-[14px] text-ink/35 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                            </Link>
                          ) : (
                            <span className="flex min-w-0 items-center gap-2.5">
                              {col.icon ? (
                                <span className={`flex shrink-0 items-center justify-center ${entry.bareHeadings === "sm" ? "h-[52px] w-[52px]" : entry.bareIcons || entry.bareHeadings ? "h-[72px] w-[72px]" : entry.tiledIcons ? "h-[64px] w-[64px]" : "h-[54px] w-[54px] rounded-[5px] border border-ink/20 bg-white shadow-[0_2px_8px_-4px_rgba(0,0,0,0.12)]"}`}>
                                  <MenuGlyph icon={col.icon} alt="" size={entry.bareHeadings === "sm" ? "panelParent" : entry.bareIcons || entry.bareHeadings ? "panelHead" : entry.tiledIcons ? "panelBig" : "panelParent"} />
                                </span>
                              ) : null}
                              <span className="display text-[14px] font-extrabold uppercase leading-[1.15] tracking-[0.08em] text-ink lg:text-[15px]">
                                {col.heading ?? (col.href ? col.label : `Shop By ${col.label}`)}
                              </span>
                            </span>
                          )}
                        </div>
                        )}

                        <ul className={`${col.hideHeading ? "" : "pt-1"} ${col.twoCol ? "grid grid-cols-2 gap-x-8" : ""}`}>
                          {col.items.map((item, itemIndex) => {
                            const rowClass =
                              "group flex min-h-11 items-center justify-between gap-2.5 py-1 transition-colors duration-200";
                            // Mattress rows: a little more air between one row and the next (client, 28 Nov 2026).
                            const airy = !entry.tiledIcons && typeof item.icon === "string" && /\/(mattress|foam|hometex)-icons\//.test(item.icon);
                            const body = (
                              <span className={`flex min-w-0 items-center ${col.twoCol || entry.bigRows ? "gap-4 py-3" : entry.tiledIcons ? "gap-[1.3svh] py-[0.9svh]" : `gap-2.5 ${col.roomy ? "py-2" : airy ? "py-1.5" : ""}`}`}>
                                {item.icon && entry.bareIcons ? (
                                  /* Row icons a little faded so the colourful set doesn't shout; headings stay full (client, 1 Dec 2026). */
                                  <span className="flex h-[50px] w-[50px] shrink-0 items-center justify-center opacity-80 transition-opacity group-hover:opacity-100">
                                    <MenuGlyph icon={item.icon} alt="" size="panelTile" />
                                  </span>
                                ) : item.icon && entry.tiledIcons ? (
                                  /* No tile border any more, icons bigger and filling the space, like the Mattress and
                                     HomeTex menus (client, 6 Dec 2026). Was a 58px bordered tile, foam icons at 40px. */
                                  /* Sized from the screen height (svh), not pixels, and a little air above and below each row,
                                     so browser zoom in/out doesn't change it and every PC screen looks the same (client, 6 Dec 2026). */
                                  <span className="flex h-[6.2svh] w-[6.2svh] shrink-0 items-center justify-center">
                                    <MenuGlyph icon={item.icon} alt="" size="panelTileLg" />
                                  </span>
                                ) : item.icon ? (
                                  /* The mattress line icons are wide drawings: larger, and no tile behind them (client, 28 Nov 2026). */
                                  typeof item.icon === "string" && /\/(mattress|foam|hometex)-icons\//.test(item.icon) ? (
                                    /* HomeTex rows 3px smaller than the Mattress ones (client, 6 Dec 2026). */
                                    <span className={`flex shrink-0 items-center justify-center ${col.twoCol ? "h-[68px] w-[68px]" : entry.bigRows ? "h-[65px] w-[65px]" : "h-[40px] w-[56px]"}`}>
                                      <MenuGlyph icon={item.icon} alt="" size={col.twoCol ? "panelBig" : entry.bigRows ? "panelBigSm" : "panelWide"} />
                                    </span>
                                  ) : (
                                    <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[4px] border border-ink/15 bg-white/55 text-ink/60">
                                      <MenuGlyph icon={item.icon} alt="" size="panelItem" />
                                    </span>
                                  )
                                ) : null}
                                <span className="line-clamp-2 text-[11px] font-semibold uppercase leading-snug tracking-[0.06em] text-ink/85">
                                  {item.name}
                                </span>
                              </span>
                            );

                            return (
                              <li
                                key={item.name}
                                className={
                                  itemIndex + (col.twoCol ? 2 : 1) < col.items.length
                                    ? "border-b border-ink/6"
                                    : ""
                                }
                              >
                                {item.soon || (entry.linksDisabled && !col.enabled) ? (
                                  <span
                                    aria-disabled="true"
                                    className={`${rowClass} cursor-default ${item.soon ? "opacity-60" : ""}`}
                                  >
                                    {body}
                                    {item.soon ? (
                                      <span className="shrink-0 rounded-full bg-ink/8 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-ink/55">
                                        Soon
                                      </span>
                                    ) : null}
                                  </span>
                                ) : (
                                  <Link
                                    href={item.href}
                                    onClick={dismissPanel}
                                    className={`${rowClass} hover:text-brand`}
                                  >
                                    {body}
                                    <FiChevronRight className="shrink-0 text-[12px] text-ink/30 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand" />
                                  </Link>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Primary header CTA — Find a Store (dark bar + brand map-pin tile).
 */
function HeaderCtaButton({ compact = false }) {
  return (
    <Link
      href="/find-store"
      className="group flex h-[46px] shrink-0 items-center gap-3 rounded-[4px] bg-shade-soft pl-1.5 pr-4 text-white xl:max-[1365px]:pr-1.5 transition-colors duration-300 hover:bg-shade"
    >
      <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[3px] bg-brand text-white shadow-[0_4px_12px_-4px_rgba(212,67,72,0.6)] transition-all duration-300 group-hover:-translate-y-px group-hover:shadow-[0_6px_16px_-4px_rgba(212,67,72,0.75)]">
        <FiMapPin className="text-[16px]" />
      </span>
      {/* On 1280–1365px laptops the five menus need the room, so the button
          shows just its pin there (the label stays for screen readers). */}
      <span className="block text-left xl:max-[1365px]:sr-only">
        <span className="display block text-[12.5px] font-bold uppercase leading-tight tracking-[0.04em]">
          FIND A STORE
        </span>
        {!compact && (
          <span className="block text-[10.5px] leading-tight text-white/60">
            Showrooms nationwide
          </span>
        )}
      </span>
      {!compact && (
        <FiArrowRight className="text-[14px] text-white/55 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-brand" />
      )}
    </Link>
  );
}

export default function Navbar({ scrolled = false }) {
  // Logos: Admin → Site content → Brand & contact → Logos.
  const logos = useGlobal("brand", brand.defaults);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [panel, setPanel] = useState(null);
  const closeTimer = useRef(null);
  const cartCount = useAppSelector((state) => state.cart.items.length);
  // Signed in → the person's own dashboard (staff: admin panel, shopper: My account); else sign in.
  const authUser = useAppSelector((state) => state.auth.user);
  const accountHref = !authUser ? "/login" : isStaffRole(authUser.role) ? "/dashboard/admin" : "/dashboard/user";
  const accountLabel = authUser ? "My account" : "Sign in";

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const sync = () => {
      if (window.innerWidth >= 1280) setOpen(false);
    };
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    if (!search) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setSearch(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [search]);

  const openPanel = (name) => {
    clearTimeout(closeTimer.current);
    setPanel(name);
  };
  const dismissPanel = () => {
    clearTimeout(closeTimer.current);
    setPanel(null);
  };
  const closePanel = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPanel(null), 160);
  };
  const leaveMenuZone = (e) => {
    const next = e.relatedTarget;
    if (next && typeof next.closest === "function" && next.closest("[data-mega-menu]")) {
      return;
    }
    closePanel();
  };

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  /* Keep the open mega panel on screen: on a short screen or when the page is zoomed in,
     shrink the whole panel evenly (CSS `scale`, from its top edge) until its bottom fits
     above the screen bottom. Full size whenever it already fits (client, 1 Dec 2026). */
  useEffect(() => {
    if (!panel) return undefined;
    const fit = () => {
      const el = document.querySelector(`[data-mega-panel="${CSS.escape(panel)}"]`);
      if (!el) return;
      el.style.scale = "";
      const top = el.getBoundingClientRect().top;
      const h = el.offsetHeight;
      const room = window.innerHeight - top - 12;
      el.style.scale = h > room && room > 0 ? String(Math.max(0.55, room / h)) : "";
    };
    const raf = requestAnimationFrame(fit);
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
    };
  }, [panel]);

  useEffect(() => {
    if (!panel) return;
    const onPointerDown = (e) => {
      const target = e.target;
      if (target && typeof target.closest === "function" && target.closest("[data-mega-menu]")) {
        return;
      }
      dismissPanel();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") dismissPanel();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [panel]);

  return (
    <>
      <div
        className={`shell-header relative z-[2] flex items-center gap-4 translate-y-[3px] transition-[height] ${LOGO_EASE} ${
          scrolled ? "h-[80px]" : "h-[104px] sm:h-[112px]"
        }`}
      >
        <Link
          href="/"
          aria-label="Karmo Group, home"
          className={`relative shrink-0 overflow-hidden transition-[width,height] ${LOGO_EASE} ${
            scrolled
              ? "h-[50px] w-[172px] sm:h-[66px] sm:w-[227px]"
              : "h-[52px] w-[207px] sm:h-[80px] sm:w-[318px] lg:h-[108px] lg:w-[429px] xl:h-[92px] xl:w-[366px] min-[1700px]:h-[108px] min-[1700px]:w-[429px]"
          }`}
        >
          {/* Resting: the wide "Karmo Group" wordmark. Scrolled: the compact
              short "KARMO" mark. Cross-faded, same as the pair they replaced. */}
          <Logo
            src={logos.headerLogo?.src || "/brand/logo-group-2026.png"}
            width={logos.headerLogo?.width || 2544}
            height={logos.headerLogo?.height || 640}
            quality={100}
            className={`absolute left-0 top-1/2 origin-left -translate-y-[60%] h-[52px] w-auto sm:h-[80px] lg:h-[108px] xl:h-[92px] min-[1700px]:h-[108px] transition-[opacity,transform] ${LOGO_EASE} ${
              scrolled
                ? "pointer-events-none scale-75 opacity-0"
                : "scale-100 opacity-100"
            }`}
            priority
          />
          <Logo
            src={logos.headerLogoCompact?.src || "/brand/logo-compact.png"}
            width={logos.headerLogoCompact?.width || 412}
            height={logos.headerLogoCompact?.height || 120}
            quality={100}
            className={`absolute left-0 top-1/2 origin-left -translate-y-1/2 h-[50px] w-auto sm:h-[66px] transition-[opacity,transform] ${LOGO_EASE} ${
              scrolled
                ? "scale-100 opacity-100"
                : "pointer-events-none scale-95 opacity-0"
            }`}
            priority
          />
        </Link>

        <div className="hidden h-full min-w-0 flex-1 justify-center xl:flex">
          <DivisionNav
            panel={panel}
            openPanel={openPanel}
            leaveMenuZone={leaveMenuZone}
            dismissPanel={dismissPanel}
          />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <Tool icon={FiSearch} label="Search the Karmo range" onClick={() => setSearch((v) => !v)} />
          {/* Favourites + Account: in the mobile drawer below xl, in the bar from xl up
              (they were HeaderTwo-only before the storefront moved to this header). */}
          <span className="hidden xl:flex">
            <Tool icon={FiHeart} label="Favourites" href="/wishlist" />
          </span>
          <span className="hidden xl:flex">
            <Tool icon={FiUser} label={accountLabel} href={accountHref} />
          </span>
          <Tool icon={FiShoppingBag} label="Cart" href="/cart" count={cartCount} />

          <span className="ml-1.5 hidden md:block">
            <HeaderCtaButton compact />
          </span>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="ml-0.5 flex h-10 w-10 items-center justify-center text-[22px] text-ink xl:hidden"
          >
            {open ? <FiX /> : <FiMenu />}
          </button>
        </div>
      </div>

      {search ? (
        <div className="absolute inset-x-0 top-full border-t border-ink/8 bg-white shadow-[0_24px_40px_-24px_rgba(15,23,42,0.4)]">
          <div className="shell-header py-5">
            <form
              role="search"
              onSubmit={(e) => e.preventDefault()}
              className="mx-auto flex h-[52px] max-w-[720px] items-stretch overflow-hidden rounded-[4px] border border-ink/15 bg-cream/60 transition-colors duration-300 focus-within:border-brand/50 focus-within:bg-white"
            >
              <input
                type="search"
                autoFocus
                placeholder="Search foam grades, mattresses, bedding…"
                aria-label="Search the Karmo range"
                className="body-copy min-w-0 flex-1 bg-transparent pl-5 pr-3 text-[14px] text-ink outline-none placeholder:text-ink/45"
              />
              <button
                type="submit"
                aria-label="Search"
                className="group relative flex shrink-0 items-center gap-2.5 overflow-hidden bg-brand px-6 text-white transition-colors duration-300 hover:bg-shade-deep"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -translate-x-full bg-white/15 transition-transform duration-500 ease-out group-hover:translate-x-0"
                />
                <FiSearch className="relative text-[17px] transition-transform duration-300 group-hover:scale-110" />
                <span className="relative hidden text-[12px] font-bold uppercase tracking-[0.12em] sm:block">
                  Search
                </span>
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[9998] bg-ink/35 xl:hidden"
          />
          <div className="absolute inset-x-0 top-full z-[9999] max-h-[calc(100svh-112px)] overflow-y-auto overscroll-contain border-t border-ink/8 bg-white xl:hidden">
            <div className="shell-header py-5">
              <ul className="divide-y divide-ink/8">
                {nav.map((entry) => {
                  const isDisabled = Boolean(entry.disabled);
                  return (
                    <li key={entry.name} className="py-3.5">
                      {isDisabled ? (
                        <span
                          aria-disabled="true"
                          className="flex cursor-default items-center gap-3.5"
                        >
                          {entry.icon ? (
                            <MenuGlyph icon={entry.icon} alt="" size="nav" />
                          ) : null}
                          <span className="min-w-0 flex-1">
                            <span className="display block text-[13px] font-bold uppercase tracking-[0.08em] text-ink">
                              {entry.name}
                            </span>
                            <span className="mt-0.5 block text-[11px] uppercase tracking-[0.08em] text-ink/50">
                              {entry.line}
                            </span>
                          </span>
                        </span>
                      ) : (
                        <>
                          {entry.href && (!entry.linksDisabled || entry.linkEnabled) ? (
                            <Link
                              href={entry.href}
                              onClick={() => setOpen(false)}
                              className="flex items-center gap-3.5"
                            >
                              {entry.icon ? (
                                <MenuGlyph icon={entry.icon} alt="" size="nav" />
                              ) : null}
                              <span className="min-w-0 flex-1">
                                <span className="display block text-[13px] font-bold uppercase tracking-[0.08em] text-ink">
                                  {entry.name}
                                </span>
                                <span className="mt-0.5 block text-[11px] uppercase tracking-[0.08em] text-ink/50">
                                  {entry.line}
                                </span>
                              </span>
                              <FiArrowUpRight className="shrink-0 text-brand" />
                            </Link>
                          ) : (
                            <span className="flex items-center gap-3.5">
                              {entry.icon ? (
                                <MenuGlyph icon={entry.icon} alt="" size="nav" />
                              ) : null}
                              <span className="min-w-0 flex-1">
                                <span className="display block text-[13px] font-bold uppercase tracking-[0.08em] text-ink">
                                  {entry.name}
                                </span>
                                <span className="mt-0.5 block text-[11px] uppercase tracking-[0.08em] text-ink/50">
                                  {entry.line}
                                </span>
                              </span>
                            </span>
                          )}

                          {entry.columns ? (
                            <div className="mt-3 space-y-4">
                              {entry.columns.map((col) => (
                                <div key={col.label}>
                                  {col.href && !(entry.linksDisabled && !col.enabled) ? (
                                    <Link
                                      href={col.href}
                                      onClick={() => setOpen(false)}
                                      className="mb-2 flex items-center gap-2.5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-ink hover:text-brand"
                                    >
                                      {col.icon ? (
                                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-ink/15 bg-white">
                                          <MenuGlyph icon={col.icon} alt="" size="parent" />
                                        </span>
                                      ) : null}
                                      {col.heading ?? col.label}
                                    </Link>
                                  ) : (
                                    <p className="mb-2 flex items-center gap-2.5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-ink">
                                      {col.icon ? (
                                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-ink/15 bg-white">
                                          <MenuGlyph icon={col.icon} alt="" size="parent" />
                                        </span>
                                      ) : null}
                                      {col.heading ?? (col.href ? col.label : `Shop by ${col.label}`)}
                                    </p>
                                  )}
                                  <ul className="overflow-hidden rounded-[4px] border border-ink/10 bg-white">
                                    {col.items.map((sub, itemIndex) => {
                                      const body = (
                                        <span className="flex min-w-0 items-center gap-2.5">
                                          {sub.icon ? (
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-ink/15 bg-cream/80 text-ink/60">
                                              <MenuGlyph icon={sub.icon} alt="" />
                                            </span>
                                          ) : null}
                                          <span className="line-clamp-2 text-[12px] font-semibold uppercase leading-snug tracking-[0.06em] text-ink">
                                            {sub.name}
                                          </span>
                                        </span>
                                      );

                                      return (
                                        <li
                                          key={sub.name}
                                          className={
                                            itemIndex < col.items.length - 1
                                              ? "border-b border-ink/8"
                                              : ""
                                          }
                                        >
                                          {sub.soon || (entry.linksDisabled && !col.enabled) ? (
                                            <span
                                              aria-disabled="true"
                                              className={`flex min-h-12 cursor-default items-center justify-between gap-2.5 px-2.5 py-1.5 ${
                                                sub.soon ? "opacity-60" : ""
                                              }`}
                                            >
                                              {body}
                                              {sub.soon ? (
                                                <span className="shrink-0 rounded-full bg-ink/8 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-ink/55">
                                                  Soon
                                                </span>
                                              ) : null}
                                            </span>
                                          ) : (
                                            <Link
                                              href={sub.href}
                                              onClick={() => setOpen(false)}
                                              className="group flex min-h-12 items-center justify-between gap-2.5 px-2.5 py-1.5 transition-colors duration-200 hover:bg-cream/70"
                                            >
                                              {body}
                                              <FiChevronRight className="shrink-0 text-[14px] text-ink/35 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand" />
                                            </Link>
                                          )}
                                        </li>
                                      );
                                    })}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <Link
                  href="/wishlist"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-2 border border-ink/12 py-3 text-[12px] font-bold uppercase tracking-[0.1em] text-ink"
                >
                  <FiHeart className="text-[15px]" />
                  Favourites
                </Link>
                <Link
                  href={accountHref}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-2 border border-ink/12 py-3 text-[12px] font-bold uppercase tracking-[0.1em] text-ink"
                >
                  <FiUser className="text-[15px]" />
                  Account
                </Link>
              </div>

              <Link
                href="/portfolio"
                onClick={() => setOpen(false)}
                className="mt-2 flex items-center justify-center gap-2 border border-ink/12 py-3 text-[12px] font-bold uppercase tracking-[0.1em] text-ink"
              >
                <FiGrid className="text-[15px]" />
                Portfolio
              </Link>

              <Link
                href="/track"
                onClick={() => setOpen(false)}
                className="mt-2 flex items-center justify-center gap-2 border border-ink/12 py-3 text-[12px] font-bold uppercase tracking-[0.1em] text-ink sm:hidden"
              >
                <FiMapPin className="text-[15px]" />
                Track Order
              </Link>

              <Link
                href="/find-store"
                onClick={() => setOpen(false)}
                className="mt-2 flex items-center gap-3 rounded-[4px] bg-shade-soft py-2.5 pl-2 pr-4 text-white md:hidden"
              >
                <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[3px] bg-brand">
                  <FiMapPin className="text-[16px]" />
                </span>
                <span className="block text-left">
                  <span className="display block text-[12.5px] font-bold uppercase leading-tight tracking-[0.04em]">
                    FIND A STORE
                  </span>
                  <span className="block text-[10.5px] leading-tight text-white/60">
                    Showrooms nationwide
                  </span>
                </span>
                <FiArrowRight className="ml-auto text-[14px] text-white/55" />
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
