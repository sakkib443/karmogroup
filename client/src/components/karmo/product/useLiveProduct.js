"use client";

/**
 * The live preview of Admin → Products → edit. The editor shows the real product page in an
 * <iframe> with ?productPreview=1 and posts the product as it is being edited (not yet saved);
 * the page re-renders with it at once. Anywhere else — every visitor — this returns the
 * product the server rendered, untouched.
 */
import { useEffect, useState } from "react";

export function useLiveProduct(product) {
  const slug = product?.slug;
  const [live, setLive] = useState(null);
  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window || !slug) return undefined;
    if (!new URLSearchParams(window.location.search).has("productPreview")) return undefined;
    const onMessage = (e) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data || {};
      if (d.type === "karmo-product:data" && d.slug === slug) setLive(d.product || null);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "karmo-product:ready", slug }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, [slug]);
  return live || product;
}
