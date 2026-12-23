import Image from "next/image";
import Link from "next/link";

import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import { breadcrumbSchema } from "@/lib/schema";
import PagePath from "@/components/karmo/chrome/PagePath";
import BulkOrderForm from "@/components/karmo/bulk/BulkOrderForm";
import { contactBulk } from "@/components/karmo/contact/contactData";
import { bulkAudience, bulkBangla, bulkHero, bulkSteps, bulkSupply } from "@/components/karmo/bulk/bulkOrderData";

const DESCRIPTION =
  "Wholesale foam, mattresses, pillows and chemicals from Karmo, a foam company in Bangladesh since 1965. Bulk supply for factories, businesses and dealers.";

export const metadata = pageMetadata({
  title: "Bulk & Wholesale Foam Supplier in Bangladesh | Karmo Group",
  description: DESCRIPTION,
  path: "/bulk-order",
  image: contactBulk.image.src,
  imageAlt: contactBulk.image.alt,
});

const H2 = "display title-card-line text-[1.35rem] uppercase leading-tight text-ink sm:text-[1.6rem]";

/**
 * `/bulk-order` — for furniture and footwear makers, dealers and businesses buying in bulk.
 * Copy: src/components/karmo/bulk/bulkOrderData.js. The form (BulkOrderForm) sends to the
 * admin's Inquiries like the contact form. One H1 (the hero line): PagePath gets a `trail`,
 * so it adds no heading of its own.
 */
export default function BulkOrderRoute() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Bulk order", "/bulk-order"]])} />
      <PagePath trail={[["Bulk order"]]} />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="py-10 lg:py-14">
        <div className="shell grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 text-center lg:col-span-7 lg:text-left">
            <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-brand">{bulkHero.eyebrow}</span>
            <h1 className="display section-heading title-card-line mt-3 uppercase text-ink">{bulkHero.title}</h1>
            <p className="body-copy mx-auto mt-5 max-w-2xl text-[15px] leading-[1.75] text-ink/70 lg:mx-0 sm:text-[16px]">{bulkHero.line}</p>
            <ul className="mt-6 flex flex-wrap justify-center gap-2.5 lg:justify-start">
              {bulkHero.claims.map((claim) => (
                <li key={claim} className="border border-brand/25 px-3.5 py-2 text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink/80">
                  {claim}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Link
                href="#bulk-form"
                className="inline-flex items-center gap-2.5 bg-brand px-7 py-3.5 text-[12px] font-bold uppercase tracking-[0.18em] text-white transition-colors duration-300 hover:bg-brand-dark"
              >
                Send a bulk request
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2.5 border border-ink/20 px-7 py-3.5 text-[12px] font-bold uppercase tracking-[0.18em] text-ink transition-colors duration-300 hover:border-brand hover:text-brand"
              >
                Contact us
              </Link>
            </div>
          </div>
          <div className="relative hidden aspect-[4/3] overflow-hidden lg:col-span-5 lg:block">
            <Image
              src={contactBulk.image.src}
              alt={contactBulk.image.alt}
              fill
              sizes="(min-width: 1536px) 600px, (min-width: 1024px) 40vw, 1px"
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* ── Who we supply ────────────────────────────────────────────────── */}
      <section aria-labelledby="bulk-audience" className="bg-[#f7f5f1] py-14 lg:py-20">
        <div className="shell">
          <h2 id="bulk-audience" className={H2}>{bulkAudience.heading}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {bulkAudience.items.map((item) => (
              <li key={item.title} className="border border-ink/10 border-l-[3px] border-l-brand bg-white px-5 py-5">
                <h3 className="text-[15px] font-semibold leading-snug text-ink">{item.title}</h3>
                <p className="body-copy mt-2 text-[14px] leading-[1.7] text-ink/65">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── What Karmo supplies ──────────────────────────────────────────── */}
      <section aria-labelledby="bulk-supply" className="py-14 lg:py-20">
        <div className="shell">
          <h2 id="bulk-supply" className={H2}>{bulkSupply.heading}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bulkSupply.items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex h-full items-start justify-between gap-4 border border-ink/10 bg-white px-5 py-5 transition-colors duration-300 hover:border-brand/40"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand">{item.title}</span>
                    <span className="body-copy mt-1.5 block text-[14px] leading-[1.7] text-ink/65">{item.body}</span>
                  </span>
                  <span aria-hidden className="mt-0.5 shrink-0 text-[18px] text-brand transition-transform duration-300 group-hover:translate-x-1">
                    &rarr;
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section aria-labelledby="bulk-steps" className="bg-[#f7f5f1] py-14 lg:py-20">
        <div className="shell">
          <h2 id="bulk-steps" className={H2}>{bulkSteps.heading}</h2>
          <ol className="mt-6 grid gap-3 lg:grid-cols-3">
            {bulkSteps.items.map((step, i) => (
              <li key={step.title} className="flex items-start gap-4 border border-ink/10 bg-white px-5 py-5">
                <span className="display w-8 shrink-0 text-[1.1rem] font-bold tabular-nums text-brand">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold leading-snug text-ink">{step.title}</h3>
                  <p className="body-copy mt-2 text-[14px] leading-[1.7] text-ink/65">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── The form ─────────────────────────────────────────────────────── */}
      <section id="bulk-form" aria-labelledby="bulk-form-heading" className="scroll-mt-[112px] py-14 lg:py-20">
        <div className="shell">
          <h2 id="bulk-form-heading" className={H2}>Send a bulk order request</h2>
          <p className="body-copy mt-3 max-w-2xl text-[15px] leading-[1.75] text-ink/70">
            Tell us what you need and our sales team will call you back with a quote.
          </p>
          <div className="mt-8">
            <BulkOrderForm />
          </div>
        </div>
      </section>

      {/* ── In Bangla ────────────────────────────────────────────────────── */}
      <section aria-label={bulkBangla.heading} className="bg-[#f7f5f1] py-14 [contain-intrinsic-size:auto_400px] [content-visibility:auto] lg:py-16">
        <div className="shell">
          <div lang="bn" className="border-l-[3px] border-brand bg-white px-6 py-6 sm:px-8">
            <h2 className="text-[1.25rem] font-semibold leading-snug text-ink sm:text-[1.4rem]">{bulkBangla.heading}</h2>
            <div className="mt-3 space-y-3 text-[15.5px] leading-[1.85] text-ink/75">
              {bulkBangla.paragraphs.map((p) => (
                <p key={p.slice(0, 30)}>{p}</p>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
