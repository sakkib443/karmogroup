"use client";

import { Fragment } from "react";
import Link from "@/components/karmo/HoverLink"; /* a link that fetches its page ahead on hover or touch, not on sight */
import { usePathname } from "next/navigation";

import { TRAILS } from "@/components/karmo/chrome/PagePath";
import { HIDDEN_HEADINGS, PAGE_HEADINGS } from "@/components/karmo/chrome/pageHeading";

/* White words on most banners; dark words where the top left corner of the picture is pale. On a phone the
   Sofa Foam words run from the pale wall onto dark hair, so they stay white there with a stronger shadow. */
const TONES = {
  "/foam/furniture": "text-ink/65 max-md:text-white/90 max-md:[text-shadow:0_0_4px_rgb(0_0_0/0.6),0_1px_2px_rgb(0_0_0/0.5)]",
  "/hometex/comforter": "text-ink/65",
};
const WHITE = "text-white/75 [text-shadow:0_1px_3px_rgb(0_0_0/0.45)]";

/**
 * The page path (Home > Mattress) and the search heading (H1), together in the top left corner of the first
 * banner, small and faint so the picture and the tagline lead (owner, 22 Dec 2026). Faint, but never hidden:
 * Google counts hidden keywords as spam. The banner starts behind the header, so the offset clears it.
 * Place it inside a `relative` box around the hero.
 */
export default function HeroSearchHeading() {
  const pathname = usePathname();
  const heading = PAGE_HEADINGS[pathname];
  if (!heading) return null;
  const steps = [["Home", "/"], ...(TRAILS[pathname] ?? [])];
  const tone = TONES[pathname] ?? WHITE;
  return (
    <div className={`absolute left-5 top-10 z-20 max-w-[calc(100%-2.5rem)] md:left-10 md:top-[3.25rem] lg:left-20 ${tone}`}>
      <nav aria-label="Breadcrumb">
        <ol className="body-copy flex flex-wrap items-center gap-x-1.5 text-[11px] leading-snug md:text-[12px]">
          {steps.map(([label, href], i) => (
            <Fragment key={label}>
              {i > 0 && <li aria-hidden>/</li>}
              <li>
                {i === steps.length - 1 ? <span aria-current="page">{label}</span> : <Link href={href} className="transition-opacity hover:opacity-70">{label}</Link>}
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>
      <h1 className={HIDDEN_HEADINGS.has(pathname) ? "sr-only" : "mt-0.5 text-[10.5px] font-normal uppercase leading-snug tracking-[0.08em] text-current md:text-[11.5px]"}>{heading}</h1>
    </div>
  );
}
