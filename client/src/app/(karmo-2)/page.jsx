import PromoTrio from "@/components/karmo/home/PromoTrio";
import OrderAndContact from "@/components/karmo/home/OrderAndContact";
import Partners from "@/components/karmo/home/Partners";
import PartnerPromoBand from "@/components/karmo/home/PartnerPromoBand";
import DivisionsStrip from "@/components/karmo/home/DivisionsStrip";
// Hidden for now (kept for later): import DivisionsAccordion from "@/components/karmo/home/DivisionsAccordion";
import Reels from "@/components/karmo/home/Reels";
import ShopByMaterial from "@/components/karmo/home/ShopByMaterial";
import ShopBySize from "@/components/karmo/home/ShopBySize";
import ShoeSole from "@/components/karmo/home/ShoeSole";
import { HomePromise } from "@/components/karmo/home/FoamPromise";
import ExploreSplit from "@/components/karmo/home/ExploreSplit";
import DivisionEditorials from "@/components/karmo/home/DivisionEditorials";
import ChemicalsBand from "@/components/karmo/home/ChemicalsBand";
import StandardStrip from "@/components/karmo/home/StandardStrip";
// Colour-changing showcase hero, hidden for now (client, 9 Dec 2026): import HeroShowcase from "@/components/karmo/home/HeroShowcase";
import Hero from "@/components/karmo/home/Hero";
// Room-tour film hero, kept but hidden (client, 9 Dec 2026): import HomeHeroVideo from "@/components/karmo/home/HomeHeroVideo";
import { CmsScope } from "@/cms/CmsProvider";
import { getPageContent, CmsAnchor } from "@/cms/server";
import { pageMetadata } from "@/config/site";
import { getCounters, getSiteContent } from "@/lib/siteContent.server";
import ApiSeed from "@/components/karmo/chrome/ApiSeed";
import JsonLd from "@/components/seo/JsonLd";
import { organizationSchema, websiteSchema } from "@/lib/schema";

const TITLE = "Karmo Group | Foam, Mattress & Bedding in Bangladesh";
const DESCRIPTION =
  "Karmo Group: Bangladesh's foam, mattress, pillow and comforter maker since 1965. See Karmo foam and mattress prices, then order online with home delivery.";

/**
 * Admin → Marketing → SEO can write the home page's own title and description. The
 * sentences the database was first filled with are not a choice anyone made, so they
 * are passed over.
 */
const FIRST_FILL = /^(Karmo Group - Your trusted online marketplace|Shop the latest products with amazing deals)/;
const written = (text) => (typeof text === "string" && text.trim() && !FIRST_FILL.test(text.trim()) ? text.trim() : "");

export async function generateMetadata() {
  const seo = (await getSiteContent())?.seo || {};
  return pageMetadata({ title: written(seo.title) || TITLE, description: written(seo.description) || DESCRIPTION, path: "/", exact: Boolean(written(seo.title)) });
}

/**
 * The homepage — sections live under `components/karmo/home/`.
 * Site chrome (header) is mounted from the layout.
 * CertifiedBy sits in the layout, always above the footer.
 *
 * Every section's text, pictures and overlays come from Admin → Site content → Home
 * (src/cms/pages/home.js holds the designed defaults). <CmsAnchor> marks where each
 * section starts, so the editor's preview can scroll to it.
 */
export default async function HomePage() {
  /* The counters band's figures come with the page, so the browser does not ask the API for them (ApiSeed). */
  const [content, counters] = await Promise.all([getPageContent("home"), getCounters()]);

  return (
    <CmsScope page="home" content={content}>
      <ApiSeed counters={counters} />
      <JsonLd data={[organizationSchema(), websiteSchema()]} />
      <CmsAnchor section="hero" />
      {/* Photo slider hero (client, 9 Dec 2026). Hidden: the colour-changing showcase <HeroShowcase />
          and the room-tour film <HomeHeroVideo />. */}
      <Hero />
      <StandardStrip />
      <CmsAnchor section="editorials" />
      <DivisionEditorials />
      <CmsAnchor section="chemicals" />
      <ChemicalsBand />
      <CmsAnchor section="explore" />
      <ExploreSplit cmsKey="explore" />
      <CmsAnchor section="divisions" />
      <DivisionsStrip />
      {/* The colour-panel divisions row is hidden for now: <DivisionsAccordion /> */}

      {/* Sits after the divisions strip because that is where the page stops
          introducing the company and starts selling a product. */}
      <CmsAnchor section="materials" />
      <ShopByMaterial />

      <CmsAnchor section="promo" />
      <PromoTrio />
      <CmsAnchor section="sizes" />
      <ShopBySize />
      <CmsAnchor section="promise" />
      <HomePromise />

      <CmsAnchor section="reels" />
      <Reels />
      <CmsAnchor section="footwear" />
      <ShoeSole />
      <CmsAnchor section="partners" />
      <Partners />

      <CmsAnchor section="promoBand" />
      <PartnerPromoBand />
      <OrderAndContact textureSlides />
    </CmsScope>
  );
}
