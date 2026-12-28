import Link from "next/link";

import PagePath from "@/components/karmo/chrome/PagePath";
import PriceTable from "@/components/karmo/seo/PriceTable";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import TwoTone from "@/components/karmo/TwoTone";

const PATH = "/price-list";
const DESCRIPTION =
  "Karmo price list 2026 for Bangladesh: every mattress, sofa foam, contour foam, pillow and comforter price with today's offer, all on one page.";

export const metadata = pageMetadata({
  title: "Karmo Price List 2026: Mattress, Foam & Pillow | Karmo Group",
  description: DESCRIPTION,
  path: PATH,
});

/*
 * A hub: each price table is the one at the foot of its category page (src/data/seo/pageGuides.js),
 * so a price changed there changes here too. The category pages keep their guides and questions and
 * stay the pages for "mattress price in Bangladesh" and the like; this page only lists and links.
 */
const SECTIONS = [
  { id: "mattress", heading: "Mattress prices", page: "/mattress", more: "See all mattresses" },
  { id: "sofa-foam", heading: "Sofa foam prices: 10 pcs set", page: "/foam/furniture", more: "See all sofa foam" },
  {
    id: "contour-foam",
    heading: "Contour sofa foam prices",
    page: "/foam/bed-automotive",
    more: "See all contour foam",
    /* The category page's note says "press Order Now on a foam"; here the foams are links, so say open one first. */
    note: "Every contour foam is one seat + back piece. Prices are given on call for now: open a design and press Order Now, or call us, and our team will quote.",
  },
  { id: "comforter", heading: "Comforter prices", page: "/hometex/comforter", more: "See all comforters" },
  { id: "pillow", heading: "Pillow prices", page: "/hometex/pillow", more: "See all pillows" },
]
  .map((s) => ({ ...s, table: PAGE_GUIDES[s.page]?.table }))
  .filter((s) => s.table);

const H2 = "display title-card-line text-[1.35rem] uppercase leading-tight text-ink sm:text-[1.6rem]";

export default function PriceListRoute() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["Price list", PATH]]),
          collectionSchema({
            name: "Karmo Price List 2026",
            description: DESCRIPTION,
            path: PATH,
            items: SECTIONS.map((s) => ({ name: s.heading, path: s.page })),
          }),
        ]}
      />

      <PagePath trail={[["Price list"]]} className="pt-10 md:pt-7" />

      <header className="shell pb-10 pt-6 text-center md:pb-12 md:pt-8">
        <h1 className="display text-[1.9rem] uppercase leading-tight text-ink sm:text-[2.5rem]"><TwoTone>Karmo Price List 2026</TwoTone></h1>
        <p className="body-copy mx-auto mt-4 max-w-2xl text-[15.5px] leading-[1.75] text-ink/70">
          Every Karmo mattress, sofa foam, contour foam, comforter and pillow price, on one page. Each name opens its
          own page, and each section links to its full category.
        </p>
        <p className="body-copy mx-auto mt-3 max-w-2xl text-[13.5px] leading-relaxed text-ink/65">
          Prices include today&apos;s offer; the price changes with size. Last updated: December 2026.
        </p>
        <nav aria-label="Price list sections" className="mt-6">
          <ul className="body-copy flex flex-wrap justify-center gap-2 text-[13.5px] font-semibold">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="block border border-ink/15 px-3.5 py-1.5 text-ink transition-colors hover:border-brand hover:text-brand">
                  {s.heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="bg-[#f7f5f1] py-14 lg:py-20">
        <div className="shell space-y-14 lg:space-y-16">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-heading`} className="min-w-0 scroll-mt-32">
              <h2 id={`${s.id}-heading`} className={H2}><TwoTone>{s.heading}</TwoTone></h2>
              <PriceTable table={s.table} note={s.note ?? s.table.note} />
              <Link href={s.page} className="body-copy mt-4 inline-block text-[14px] font-semibold text-brand transition-colors hover:text-ink">
                {s.more} &rarr;
              </Link>
            </section>
          ))}

          {/* content-visibility: the Bangla font (~140 KB) is fetched only as this block nears the screen. */}
          <section lang="bn" className="border-l-[3px] border-brand bg-white px-6 py-6 [contain-intrinsic-size:auto_220px] [content-visibility:auto] sm:px-8">
            <h2 className="text-[1.25rem] font-semibold leading-snug text-ink sm:text-[1.4rem]"><TwoTone>কারমো পণ্যের দামের তালিকা ২০২৬</TwoTone></h2>
            <div className="mt-3 space-y-3 text-[15.5px] leading-[1.85] text-ink/75">
              <p>
                এই পাতায় কারমো মেট্রেসের দাম, কারমো ফোমের দাম, আর বালিশ ও কমফোর্টারের দাম এক জায়গায় দেওয়া আছে, আজকের অফারসহ।
                সাইজ অনুযায়ী দাম বদলায়; প্রতিটি পণ্যের পুরো বিবরণ আর অন্য সাইজের দাম তার নিজের পাতায় পাবেন।
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
