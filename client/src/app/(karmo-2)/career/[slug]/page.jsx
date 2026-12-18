import JobDetail from "@/components/karmo/career/JobDetail";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

/** "sales-executive" → "Sales Executive" */
const titleFromSlug = (slug) =>
  String(slug || "")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const title = titleFromSlug(slug);
  return pageMetadata({
    title: `${title} Job`,
    description: `Apply for ${title} at Karmo Group, makers of foam, mattress, HomeTex and chemicals in Bangladesh since 1965. Send your CV online.`,
    path: `/career/${slug}`,
  });
}

/**
 * `/career/[slug]` — one posting plus its application form.
 *
 * The posting is fetched in the client component rather than here: the same
 * query powers the form's validation state (deadline, accepting-applications),
 * so fetching twice would risk the two disagreeing.
 *
 * No JobPosting data: the page does not show the date a job was posted, which Google requires.
 */
export default async function JobDetailRoute({ params }) {
  const { slug } = await params;
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Career", "/career"], [titleFromSlug(slug), `/career/${slug}`]])} />
      <JobDetail slug={slug} title={titleFromSlug(slug)} />
    </>
  );
}
