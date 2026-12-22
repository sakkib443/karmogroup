import Header from "@/components/karmo/header/Header";
import CertifiedBy from "@/components/karmo/home/CertifiedBy";
import Footer from "@/components/karmo/Footer";
import SmoothScroll from "@/components/karmo/SmoothScroll";
import { CmsScope } from "@/cms/CmsProvider";
import { getPageContent } from "@/cms/server";
import MarketingTags from "@/components/marketing/MarketingTags";
import { getMarketingIds, marketingMetadata } from "@/lib/marketingServer";

/** Search Console, Bing and Meta domain verification tags, set under Digital marketing. */
export const generateMetadata = marketingMetadata;

/**
 * Public storefront routes (cart, checkout, products, product/[slug], category,
 * wishlist, payment/*, privacy, terms, refund, track).
 *
 * Same chrome as every karmo page: the main karmo Header, CertifiedBy above the
 * Footer. Offset clears the resting header (32px top bar + 104/112px nav row).
 */
export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Logos, contact and shared bands — Admin → Site content → Brand & contact.
  const [site, marketing] = await Promise.all([getPageContent("global"), getMarketingIds()]);
  return (
    <CmsScope page="global" content={site}>
      {/* GTM, GA4, Meta and TikTok, each only when its ID is set under Digital marketing. */}
      <MarketingTags ids={marketing} />
      <SmoothScroll />
      <Header />
      <main className="min-h-screen bg-white pt-[136px] sm:pt-[144px]">
        {children}
      </main>
      <CertifiedBy />
      <Footer />
    </CmsScope>
  );
}
