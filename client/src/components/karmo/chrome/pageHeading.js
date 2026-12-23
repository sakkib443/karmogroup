"use client";

import { usePathname } from "next/navigation";

/**
 * The search heading of a landing page: a small H1 in the corner of the first banner (HeroSearchHeading) that says what
 * the page sells, in the words people type into Google. The hero keeps the client's tagline, as an H2:
 * h1, h2 and h3 share one look in globals.css, so nothing on the picture changes.
 */
export const PAGE_HEADINGS = {
  "/mattress": "Mattress Price in Bangladesh",
  "/foam": "Karmo Foam Price in Bangladesh",
  "/foam/furniture": "Sofa Foam Price in Bangladesh",
  "/foam/bed-automotive": "Bed Foam, Contour Sofa Foam & Seat Foam in Bangladesh",
  "/hometex": "Comforter, Pillow & Bed Sheet Price in Bangladesh",
  "/hometex/comforter": "Comforter Price in Bangladesh",
  "/hometex/pillow": "Pillow Price in Bangladesh",
};

/** Pages where the search heading stays for Google and screen readers but is not shown (client, 23 Dec 2026). */
export const HIDDEN_HEADINGS = new Set(["/hometex/comforter"]);

/** The tag for a hero's main line: "h2" where the page has a search heading, otherwise "h1". */
export function useHeroTag() {
  return PAGE_HEADINGS[usePathname()] ? "h2" : "h1";
}
