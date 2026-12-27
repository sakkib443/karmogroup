import Link from "next/link";

import JsonLd from "@/components/seo/JsonLd";
import { faqSchema } from "@/lib/schema";
import PriceTable from "@/components/karmo/seo/PriceTable";
import { postsForGuide } from "@/data/blog";

/**
 * The search block at the foot of a landing page (data: src/data/seo/pageGuides.js): price list,
 * buying guide, four questions (with their FAQPage schema) and a few lines in Bangla.
 * Plain server markup: the questions open with <details>, so the answers are in the page's HTML
 * for Google and need no script. Colours and type follow the Contact page's questions block.
 * A page with no buying guide (Mattress) gets one two-column block: the price list on the left, the
 * questions with the Bangla lines under them on the right (owner, 27 Dec 2026).
 * content-visibility: the block is laid out only as it nears the screen, so its Bangla font (~140 KB)
 * is not fetched with the first screen. The text stays in the HTML for Google.
 */
export default function PageGuide({ guide }) {
  if (!guide) return null;
  const { table, guide: howTo, faqs = [], bangla } = guide;
  const posts = postsForGuide(guide.id);
  const split = Boolean(table && !howTo && (faqs.length || bangla));

  return (
    <section id={guide.id} aria-label={table?.heading || howTo?.heading} className="mt-1.5 bg-[#f7f5f1] py-14 [contain-intrinsic-size:auto_1600px] [content-visibility:auto] lg:py-20">
      {faqs.length ? <JsonLd data={faqSchema(faqs)} /> : null}
      <div className={`shell grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 ${split ? "gap-10 lg:items-start lg:gap-x-10 lg:gap-y-6 xl:gap-x-14" : "gap-14 lg:gap-16"}`}>
        {table ? (
          <div className={`min-w-0 ${split ? "lg:col-span-7" : "lg:col-span-12"}`}>
            <h2 className={`display title-card-line uppercase leading-tight text-ink ${split ? "text-[1.2rem] sm:text-[1.3rem]" : "text-[1.35rem] sm:text-[1.6rem]"}`}>{table.heading}</h2>
            <PriceTable table={table} compact={split} />
          </div>
        ) : null}

        {howTo ? (
          <div className="min-w-0 lg:col-span-6">
            <h2 className="display title-card-line text-[1.35rem] uppercase leading-tight text-ink sm:text-[1.6rem]">{howTo.heading}</h2>
            <div className="body-copy mt-5 space-y-4 text-[15px] leading-[1.75] text-ink/70">
              {howTo.paragraphs.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
            </div>
          </div>
        ) : null}

        {/* In the split block this wrapper is the right column; elsewhere it is not there for the grid. */}
        <div className={split ? "min-w-0 space-y-6 lg:col-span-5" : "contents"}>
        {faqs.length ? (
          <div className={`min-w-0 ${howTo ? "lg:col-span-6" : "lg:col-span-12"}`}>
            <h2 className={`display title-card-line uppercase leading-tight text-ink ${split ? "text-[1.2rem] sm:text-[1.3rem]" : "text-[1.35rem] sm:text-[1.6rem]"}`}>Questions people ask</h2>
            <ul className={`space-y-3 ${split ? "mt-6" : "mt-5"}`}>
              {faqs.map((f, i) => (
                <li key={f.q}>
                  <details className="group border border-ink/10 bg-white transition-colors open:border-brand/30" open={i === 0}>
                    <summary className="flex cursor-pointer list-none items-center gap-4 border-l-[3px] border-transparent px-5 py-4 group-open:border-brand [&::-webkit-details-marker]:hidden">
                      <span className="display w-7 shrink-0 text-[0.95rem] font-bold tabular-nums text-brand">{String(i + 1).padStart(2, "0")}</span>
                      <span className="flex-1 text-[15px] font-semibold leading-snug text-ink">{f.q}</span>
                      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center border border-brand/25 text-[18px] leading-none text-brand transition-colors group-open:border-brand group-open:bg-brand group-open:text-white">
                        <span className="group-open:hidden">+</span>
                        <span className="hidden group-open:inline">−</span>
                      </span>
                    </summary>
                    <p className="body-copy border-l-[3px] border-brand px-5 pb-5 pl-[3.9rem] text-[14px] leading-[1.75] text-ink/65">{f.a}</p>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {bangla ? (
          <div lang="bn" className="border-l-[3px] border-brand bg-white px-6 py-6 lg:col-span-12 sm:px-8">
            <h2 className="text-[1.25rem] font-semibold leading-snug text-ink sm:text-[1.4rem]">{bangla.heading}</h2>
            <div className="mt-3 space-y-3 text-[15.5px] leading-[1.85] text-ink/75">
              {bangla.paragraphs.map((p) => (
                <p key={p.slice(0, 30)}>{p}</p>
              ))}
            </div>
            {posts.length ? (
              <p className="mt-4 text-[15.5px] leading-[1.95] text-ink/75">
                আরও পড়ুন:{" "}
                {posts.map((p, i) => (
                  <span key={p.slug}>
                    {i > 0 ? " · " : ""}
                    <Link href={p.href} className="font-semibold text-brand transition-colors hover:text-ink">{p.title}</Link>
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        ) : null}
        </div>
      </div>
    </section>
  );
}
