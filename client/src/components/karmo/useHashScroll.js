"use client";

import { useEffect } from "react";

/** Scroll to `#hash` after navigation (Next client router often skips this). */
export function useHashScroll() {
  useEffect(() => {
    const go = () => {
      const id = window.location.hash?.replace(/^#/, "");
      if (!id) return;
      const run = () => {
        const el = document.getElementById(id);
        if (!el) return;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      /* Two frames + short delay so hero/images finish laying out. */
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          run();
          window.setTimeout(run, 120);
        });
      });
    };

    /* A second click on the link of the section already in the address changes nothing there, so no
       hashchange comes: scroll to it again ourselves. */
    const again = (e) => {
      const a = e.target.closest?.("a[href*='#']");
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (a.closest("[data-tap-opens]") && window.matchMedia("(hover: none)").matches) return;
      if (a.hash && a.hash === window.location.hash && a.pathname === window.location.pathname) go();
    };

    go();
    window.addEventListener("hashchange", go);
    document.addEventListener("click", again);
    return () => {
      window.removeEventListener("hashchange", go);
      document.removeEventListener("click", again);
    };
  }, []);
}
