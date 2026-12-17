import MediaPage from "@/components/karmo/media/MediaPage";
import { mediaPages } from "@/data/media";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

const page = mediaPages.memory;

export const metadata = pageMetadata({
  title: "Karmo Memory: Our Story in Pictures | Karmo Group",
  description: page.lead,
  path: page.path,
  image: page.slides[0].image.src,
  imageAlt: page.slides[0].image.alt,
});

export default function MediaMemoryRoute() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([[page.title, page.path]])} />
      <MediaPage page={page} />
    </>
  );
}
