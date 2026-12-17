import TrackApplication from "@/components/karmo/career/TrackApplication";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "Track Your Job Application | Karmo Group",
  description: "Check the status of your job application at Karmo Group. Enter the tracking ID you received when you applied; no login needed.",
  path: "/career/track",
});

/** `/career/track` — status lookup by tracking ID. No login. */
export default function TrackRoute() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Career", "/career"], ["Track your application", "/career/track"]])} />
      <TrackApplication />
    </>
  );
}
