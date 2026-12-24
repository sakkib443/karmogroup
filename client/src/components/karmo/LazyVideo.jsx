"use client";

import imageLoader from "@/lib/imageLoader";
import { forwardRef, useCallback, useEffect, useRef, useState } from "react";

/**
 * <video> that waits its turn: pictures first, films after.
 *
 * The file is not requested until BOTH
 *   1. the page has finished loading its pictures (window "load", or 2.5 s at most), and
 *   2. the video is on screen or about to be (within ~300px).
 * Until then the poster shows. The poster waits too, until the video is about a screen away (`eagerPoster`:
 * a film at the top of the page, whose poster belongs to the first paint). Drop-in for <video>: same props, refs still work.
 * A looping autoplay film (or one with `rests`, whose page runs the loop itself) rests while it is out of sight and goes on from the same moment when it comes back.
 */
const LazyVideo = forwardRef(function LazyVideo({ src, autoPlay, preload, poster, eagerPoster = false, loop, rests = loop, children, ...rest }, outerRef) {
  const inner = useRef(null);
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(false);
  const [cover, setCover] = useState(eagerPoster ? poster : undefined);

  const setRef = useCallback(
    (el) => {
      inner.current = el;
      if (typeof outerRef === "function") outerRef(el);
      else if (outerRef) outerRef.current = el;
    },
    [outerRef]
  );

  useEffect(() => {
    if (document.readyState === "complete") { setReady(true); return undefined; }
    const go = () => setReady(true);
    window.addEventListener("load", go, { once: true });
    const t = setTimeout(go, 2500); // never wait longer than this
    return () => { window.removeEventListener("load", go); clearTimeout(t); };
  }, []);

  useEffect(() => {
    const el = inner.current;
    if (!el || near) return undefined;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return undefined; }
    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } },
      { rootMargin: "300px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    const el = inner.current;
    if (!el || !poster || eagerPoster) return undefined;
    const show = () => setCover(imageLoader({ src: poster, width: Math.max(el.clientWidth, el.clientHeight) * (window.devicePixelRatio || 1) }));
    if (typeof IntersectionObserver === "undefined") { show(); return undefined; }
    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) { show(); io.disconnect(); } },
      { rootMargin: "500px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [poster, eagerPoster]);

  const live = ready && near;

  // Autoplay films start as soon as their file is let through.
  useEffect(() => {
    const el = inner.current;
    if (live && autoPlay && el) el.play?.().catch(() => {});
  }, [live, autoPlay, src]);

  /* A dozen films playing far up or down the page make a phone hot and the scroll jerky. Only what
     was playing is stopped, and only that starts again, so a page's own play / pause is not touched. */
  useEffect(() => {
    const el = inner.current;
    if (!live || !rests || !autoPlay || !el || typeof IntersectionObserver === "undefined") return undefined;
    let rested = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].isIntersecting) {
          if (rested) el.play?.().catch(() => {});
          rested = false;
        } else if (!el.paused) {
          rested = true;
          el.pause();
        }
      },
      { rootMargin: "120px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [live, rests, autoPlay, src]);

  return (
    <video
      ref={setRef}
      src={live ? src : undefined}
      poster={eagerPoster ? poster : cover}
      autoPlay={autoPlay}
      loop={loop}
      preload={live ? preload || "metadata" : "none"}
      {...rest}
    >
      {/* <source> files wait too: with autoplay on, a browser fetches them at once whatever `preload` says. */}
      {live ? children : null}
    </video>
  );
});

export default LazyVideo;
