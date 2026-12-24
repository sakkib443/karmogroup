"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A `next/link` that fetches its page ahead only when the visitor reaches for it: mouse over it, a finger
 * on it, or the keyboard moving to it.
 *
 * A plain link fetches its page as soon as it is on screen. The header, the menus and the footer are on
 * every page, so each page load sent about twenty of those requests (cart, sign in, home) before anyone
 * had touched anything. The click itself works the same either way.
 */
export default function HoverLink({ onMouseEnter, onTouchStart, onFocus, ...props }: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onMouseEnter={(e) => { setWanted(true); onMouseEnter?.(e); }}
      onTouchStart={(e) => { setWanted(true); onTouchStart?.(e); }}
      onFocus={(e) => { setWanted(true); onFocus?.(e); }}
    />
  );
}
