import localFont from "next/font/local";

import Footer from "@/components/karmo/Footer";
import CertifiedBy from "@/components/karmo/home/CertifiedBy";
import SmoothScroll from "@/components/karmo/SmoothScroll";
import Header from "@/components/karmo/header/Header";
import ThemeControl from "@/components/karmo/chrome/ThemeControl";
import HomeTwoSectionSnap from "@/components/karmo/chrome/HomeTwoSectionSnap";
import OfferPopup from "@/components/karmo/chrome/OfferPopup";
import { CmsScope } from "@/cms/CmsProvider";
import { getPageContent } from "@/cms/server";
import MarketingTags from "@/components/marketing/MarketingTags";
import { getMarketingIds, marketingMetadata } from "@/lib/marketingServer";
import { getSiteContent } from "@/lib/siteContent.server";
import ApiSeed from "@/components/karmo/chrome/ApiSeed";

/** Search Console, Bing and Meta domain verification tags, set under Digital marketing. */
export const generateMetadata = marketingMetadata;

/**
 * Live homepage chrome — the Home Two header and offset, promoted to `/`.
 *
 * Faces below are loaded for the Theme Control panel. They are scoped to this
 * route group; when a winner is picked, it goes into `src/config/brand.ts`.
 *
 * Every option is written out in full — `next/font` needs literal call-site
 * values (Playfair also starts at 400, so it cannot share a weight list).
 */
const manrope = localFont({
  src: [
    { path: "../../fonts/manrope.woff2", weight: "300", style: "normal" },
    { path: "../../fonts/manrope.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/manrope.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/manrope.woff2", weight: "600", style: "normal" },
    { path: "../../fonts/manrope.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: "Arial",
});
const josefin = localFont({
  src: [
    { path: "../../fonts/josefin-sans.woff2", weight: "100 700", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: "Arial",
});
/* Only the faces the site uses. The Theme Control panel is off (ThemeControl.jsx,
   SHOW_PANEL), so its other choices are not loaded. The files live in src/fonts: next/font/google
   downloads at build time, and on 7 Dec 2026 a changed Google URL failed the deploy. */
const FACES = [manrope, josefin];

export default async function KarmoTwoLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Site-wide content (logos, contact, shared bands) — Admin → Site content → Brand & contact.
  // The site content the chat button and logo ask for is read here too and handed to the browser (ApiSeed).
  const [site, marketing, siteContent] = await Promise.all([getPageContent("global"), getMarketingIds(), getSiteContent()]);
  return (
    <ThemeControl
      classNames={FACES.map((f) => f.className).join(" ")}
      families={{
        manrope: manrope.style.fontFamily,
        josefin: josefin.style.fontFamily,
      }}
    >
      <ApiSeed siteContent={siteContent} />
      <CmsScope page="global" content={site}>
      {/* GTM, GA4, Meta and TikTok, each only when its ID is set under Digital marketing. */}
      <MarketingTags ids={marketing} />
      <SmoothScroll />
      <HomeTwoSectionSnap />
      <Header />
      {/* Clears the fixed header exactly: 32px top bar + 80px menu bar. */}
      <main className="min-h-screen overflow-x-clip bg-white pt-[112px]">
        {children}
      </main>
      {/* Always glued above the footer on every karmo-2 page */}
      <CertifiedBy />
      <Footer />
      {/* First-visit offer card (client, 28 Nov 2026) — content in src/data/offerPopup.js. */}
      <OfferPopup />
      </CmsScope>
    </ThemeControl>
  );
}
