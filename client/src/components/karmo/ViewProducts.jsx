"use client";

import { createContext, useContext } from "react";
import { FiArrowDown } from "react-icons/fi";

import { useHashScroll } from "@/components/karmo/useHashScroll";

/**
 * The "View products" button of a category page's first banner, right under the heading and on the
 * same side as it (owner, 28 Dec 2026). The products carry id="products", so the page's address +
 * #products (for Facebook ads) opens straight at them.
 */
const HasProducts = createContext(false);

/** Wraps the first banner of a page that sells something; banners elsewhere get no button. */
export function HeroProducts({ value = false, children }) {
  return <HasProducts.Provider value={value}>{children}</HasProducts.Provider>;
}
export const useHeroProducts = () => useContext(HasProducts);

/** The short line and the button under a banner heading. Sits where the heading's text-align puts it. */
export function HeroButton({ line, className = "" }) {
  if (!useContext(HasProducts)) return null;
  return (
    <div className={`pointer-events-auto ${className}`}>
      {line ? (
        <p className="mb-4 text-[13px] font-medium normal-case leading-snug tracking-[0.02em] text-white max-md:mb-2.5 max-md:text-[12px] sm:text-[16px]">
          {line}
        </p>
      ) : null}
      <a
        href="#products"
        className="inline-flex h-[44px] items-center gap-2 whitespace-nowrap bg-brand px-7 text-[12px] font-bold uppercase tracking-[0.1em] text-white transition-colors duration-300 hover:bg-brand-dark max-md:h-9 max-md:px-4 max-md:text-[11px]"
      >
        View products
        <FiArrowDown className="text-[15px]" />
      </a>
    </div>
  );
}

/** For a page that is not built on DivisionPage, which scrolls to the #hash itself. */
export function HashScroll() {
  useHashScroll();
  return null;
}
