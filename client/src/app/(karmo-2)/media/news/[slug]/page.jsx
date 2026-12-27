import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import BlogCards from "@/components/karmo/blog/BlogCards";
import RichText, { plainText } from "@/components/karmo/blog/RichText";
import PagePath from "@/components/karmo/chrome/PagePath";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { BLOG_PATH, blogIndex } from "@/data/blog";
import { getBlogPost } from "@/data/blog/posts";
import { blogPostSchema, breadcrumbSchema, faqSchema } from "@/lib/schema";
import TwoTone from "@/components/karmo/TwoTone";

/* Only the posts in src/data/blog exist; any other address is a real 404. */
export const dynamicParams = false;
export const generateStaticParams = () => blogIndex.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }) {
  const post = getBlogPost((await params).slug);
  if (!post) return {};
  return pageMetadata({ title: post.metaTitle, description: post.description, path: post.href, image: post.src, imageAlt: post.alt });
}

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const banglaDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const n = (v) => String(v).replace(/\d/g, (x) => "০১২৩৪৫৬৭৮৯"[x]);
  return `${n(d)} ${MONTHS[m - 1]} ${n(y)}`;
};

const H2 = "text-[1.3rem] font-semibold leading-snug text-ink sm:text-[1.5rem]";
const TEXT = "body-copy text-[16.5px] leading-[1.95] text-ink/80";

function Table({ table }) {
  return (
    <div className="overflow-x-auto border border-ink/10 bg-white">
      <table className="w-full border-collapse text-left text-[14.5px] leading-[1.7] text-ink sm:text-[15.5px]">
        <thead>
          <tr className="bg-ink text-white">
            {table.columns.map((c) => <th key={c} scope="col" className="px-3 py-3 font-semibold sm:px-5">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r) => (
            <tr key={r[0]} className="border-t border-ink/10 even:bg-[#fbfaf8]">
              {r.map((c, i) => i === 0
                ? <th key={i} scope="row" className="px-3 py-3 font-semibold sm:px-5">{c}</th>
                : <td key={i} className="px-3 py-3 text-ink/75 sm:px-5">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function BlogPostRoute({ params }) {
  const post = getBlogPost((await params).slug);
  if (!post) notFound();
  const others = [...blogIndex.filter((p) => p.slug !== post.slug && p.tag === post.tag), ...blogIndex.filter((p) => p.tag !== post.tag)].slice(0, 5);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["News & Blogs", BLOG_PATH], [post.title, post.href]]),
          blogPostSchema({ ...post, path: post.href }),
          faqSchema(post.faqs.map((f) => ({ q: f.q, a: plainText(f.a) }))),
        ]}
      />
      <PagePath trail={[["News & Blogs", BLOG_PATH], [post.title]]} className="pt-9 md:pt-11" />

      <article lang="bn" className="shell pb-16 pt-6 md:pb-20 md:pt-8">
        <div className="mx-auto max-w-3xl">
          <p className="text-[13.5px] font-medium text-ink/60">
            <span className="font-semibold text-brand">{post.tag}</span>
            <span aria-hidden className="mx-2">·</span>
            <time dateTime={post.date}>{banglaDate(post.date)}</time>
          </p>
          <h1 className="mt-2 text-[1.75rem] font-semibold leading-[1.4] text-ink sm:text-[2.3rem]"><TwoTone>{post.title}</TwoTone></h1>
        </div>
        <div className="relative mx-auto mt-6 aspect-[3/2] max-w-3xl overflow-hidden bg-ink/5 sm:aspect-[16/9]">
          <Image src={post.src} alt={post.alt} fill priority sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
        </div>

        <div className="mx-auto mt-8 max-w-3xl space-y-10">
          <p className="body-copy text-[17.5px] font-medium leading-[1.9] text-ink">{post.intro}</p>

          {post.sections.map((s) => (
            <section key={s.h} className="space-y-4">
              <h2 className={H2}><TwoTone>{s.h}</TwoTone></h2>
              {/* With a table the text introduces it; with a list alone the text closes the section. */}
              {(s.list ? [] : s.p || []).map((t) => <p key={t.slice(0, 40)} className={TEXT}><RichText>{t}</RichText></p>)}
              {s.list ? (
                <ul className={`${TEXT} list-disc space-y-1.5 pl-6 marker:text-brand`}>
                  {s.list.map((t) => <li key={t.slice(0, 40)}><RichText>{t}</RichText></li>)}
                </ul>
              ) : null}
              {s.table ? <Table table={s.table} /> : null}
              {(s.list ? s.p || [] : []).map((t) => <p key={t.slice(0, 40)} className={TEXT}><RichText>{t}</RichText></p>)}
            </section>
          ))}

          <section className="space-y-3">
            <h2 className={H2}><TwoTone>সাধারণ প্রশ্ন</TwoTone></h2>
            {post.faqs.map((f) => (
              <div key={f.q} className="border-l-[3px] border-brand bg-[#f7f5f1] px-5 py-4">
                <h3 className="text-[16.5px] font-semibold leading-[1.6] text-ink"><TwoTone>{f.q}</TwoTone></h3>
                <p className="body-copy mt-1.5 text-[15.5px] leading-[1.85] text-ink/75"><RichText>{f.a}</RichText></p>
              </div>
            ))}
          </section>

          <section>
            <h2 className={H2}><TwoTone>এই লেখার পণ্য</TwoTone></h2>
            <ul className="mt-4 border border-ink/10">
              {post.products.map((p) => (
                <li key={p.href} className="border-t border-ink/10 first:border-t-0">
                  <Link href={p.href} className="flex items-center justify-between gap-4 px-4 py-3.5 text-[15.5px] font-semibold text-ink transition-colors hover:text-brand sm:px-5">
                    <span>{p.name}</span>
                    <span className="shrink-0 text-brand">{p.price}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="body-copy mt-3 text-[13.5px] leading-relaxed text-ink/65">
              দাম আজকের অফারসহ; ম্যাট্রেসের দাম কুইন সাইজের। সব দাম একসাথে দেখুন: <Link href="/price-list" className="font-semibold text-brand hover:text-ink">দামের তালিকা</Link>।
            </p>
          </section>
        </div>
      </article>

      <BlogCards id="more-guides" heading="আরও পড়ুন" posts={others} />
    </>
  );
}
