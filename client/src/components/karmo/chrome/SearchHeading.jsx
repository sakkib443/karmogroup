"use client";

import { usePathname } from "next/navigation";

import { HIDDEN_HEADINGS, PAGE_HEADINGS } from "@/components/karmo/chrome/pageHeading";

/**
 * The page's search heading (H1), a small line under the title of its first product row. It stood on the first
 * banner with the page path until 28 Dec 2026, when the owner asked for nothing small up there. The path is
 * still given to Google by the breadcrumb schema of each page.
 */
export default function SearchHeading() {
  const pathname = usePathname();
  const heading = PAGE_HEADINGS[pathname];
  if (!heading) return null;
  return (
    <h1 className={HIDDEN_HEADINGS.has(pathname) ? "sr-only" : "body-copy mt-3 text-[14px] font-normal normal-case leading-snug tracking-normal text-ink/60 sm:text-[15px]"}>
      {heading}
    </h1>
  );
}
