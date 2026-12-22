"use client";

import { useEffect, useRef, useState } from "react";

import imageLoader from "@/lib/imageLoader";

const longSide = (w, h) => Math.max(w, h);

/**
 * A box with a CSS background picture that waits its turn. Browsers hold back an <img loading="lazy">,
 * but a background far down the page was fetched at once, together with the first screen.
 *
 * `need(width, height)`: how many CSS pixels wide the picture is drawn, given the box; the smallest
 * ready-made copy that covers it on this screen is used (src/lib/imageLoader.ts).
 */
export default function LazyBackground({ src, need = longSide, style, children, ...rest }) {
  const ref = useRef(null);
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !src) return undefined;
    const show = () => setUrl(imageLoader({ src, width: need(el.clientWidth, el.clientHeight) * (window.devicePixelRatio || 1) }));
    if (typeof IntersectionObserver === "undefined") { show(); return undefined; }
    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) { show(); io.disconnect(); } },
      { rootMargin: "400px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `need` is a constant rule, not a dependency
  }, [src]);

  return (
    <div ref={ref} style={{ ...style, backgroundImage: url ? `url("${url}")` : undefined }} {...rest}>
      {children}
    </div>
  );
}
