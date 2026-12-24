import BlogCards from "@/components/karmo/blog/BlogCards";
import MediaPage from "@/components/karmo/media/MediaPage";
import { blogIndex } from "@/data/blog";
import { mediaPages } from "@/data/media";
import { pageMetadata } from "@/config/site";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";

const page = mediaPages.news;

export const metadata = pageMetadata({
  title: "News & Blogs: Foam & Mattress Stories | Karmo Group",
  description: page.lead,
  path: page.path,
  image: page.slides[0].image.src,
  imageAlt: page.slides[0].image.alt,
});

export default function MediaNewsRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([[page.title, page.path]]),
          collectionSchema({ name: page.title, description: page.lead, path: page.path, items: blogIndex.map((p) => ({ name: p.title, path: p.href, image: p.src })) }),
        ]}
      />
      <MediaPage page={page}>
        <BlogCards posts={blogIndex} heading="কেনার গাইড" lead="ম্যাট্রেস, ফোম, বালিশ আর কমফোর্টার কেনার আগে যা জানা দরকার, সহজ বাংলায়।" />
      </MediaPage>
    </>
  );
}
