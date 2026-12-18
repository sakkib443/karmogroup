import CareerList from "@/components/karmo/career/CareerList";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "Careers & Job Openings in Bangladesh | Karmo Group",
  description:
    "See open jobs at Karmo Group in foam, mattress, HomeTex and chemicals. Filter by division or job type and apply online with your CV, no account needed.",
  path: "/career",
});

/**
 * `/career` — the public vacancy list, reached from the footer.
 *
 * Candidates never sign in: they browse, open a posting and apply as guests,
 * keeping a tracking ID to check the status later. The list draws its own short
 * header, because the filters in it drive the query.
 */
export default function CareerRoute() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Career", "/career"]])} />
      <CareerList />
    </>
  );
}
