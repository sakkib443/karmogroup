"use client";

import { useEffect, useRef, useState } from "react";

/**
 * [ref, near]: `near` turns true once the element comes within `margin` of the screen, and stays true.
 * For pictures far down the page: the browser's own loading="lazy" starts them a few screens early,
 * together with the first screen's picture, which then shows later.
 */
export default function useNear(margin = "400px 0px") {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: margin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, near];
}
