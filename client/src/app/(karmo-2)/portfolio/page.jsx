import PortfolioPage from "@/components/karmo/portfolio/PortfolioPage";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "Portfolio: Foam, Mattress & HomeTex | Karmo Group",
  description:
    "Photos of what Karmo makes: foam seating, mattresses, HomeTex bedding and adhesives, manufactured in Bangladesh since 1965. Filter by division.",
  path: "/portfolio",
  image: "/shared/divisions/hometex-karmo-bedding-studio.webp",
  imageAlt: "White and red pillow with a rolled teal floral comforter and a folded grey quilt",
});

/**
 * `/portfolio` — lives in (karmo-2) so it inherits HeaderTwo and the Karmo
 * footer, the same way `/about` and `/foam` do.
 */
export default function PortfolioRoute() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Portfolio", "/portfolio"]])} />
      <PortfolioPage />
    </>
  );
}
