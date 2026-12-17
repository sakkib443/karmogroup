import AboutPage from "@/components/karmo/about/AboutPage";
import { getPageContent } from "@/cms/server";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "About Karmo Group | Foam & Mattress Maker since 1965",
  description:
    "The story of Karmo Group: foam, mattress, HomeTex and chemicals made in Bangladesh since 1965, our industrial parks and 747 dealer points nationwide.",
  path: "/about",
  image: "/pages/about/karmo-timeless-comfort-cover.webp",
  imageAlt: "Karmo, timeless comfort since 1965",
});

/**
 * `/about` — lives in (karmo-2) so it inherits HeaderTwo, the header offset and
 * the Karmo footer from the homepage layout, the same way `/foam` does.
 */
export default async function AboutRoute() {
  // The partners strip is the homepage's, so it shows what Admin → Home saved.
  const homeContent = await getPageContent("home");
  return (
    <>
      <JsonLd data={breadcrumbSchema([["About Us", "/about"]])} />
      <AboutPage homeContent={homeContent} />
    </>
  );
}
