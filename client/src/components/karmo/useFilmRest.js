"use client";

import { useEffect } from "react";

/**
 * The two-layer films (one clip cross-faded with itself) rest while their section is out of sight, and
 * go on from the same moment when it comes back. LazyVideo does this for an ordinary looping film; here
 * the loop is run by hand, so the section is watched instead. Only what was playing is stopped and started.
 */
export default function useFilmRest(sectionRef, layerA, layerB, on = true) {
  useEffect(() => {
    const section = sectionRef.current;
    if (!on || !section || typeof IntersectionObserver === "undefined") return undefined;
    let away = false;
    let resting = [];
    const films = () => [layerA.current, layerB.current].filter(Boolean);
    const rest = (film) => {
      if (!resting.includes(film)) resting.push(film);
      film.pause();
    };
    /* A film that was still loading when the visitor left starts by itself: it rests too. */
    const onPlay = (e) => { if (away && films().includes(e.target)) rest(e.target); };
    const io = new IntersectionObserver(
      (entries) => {
        away = !entries[entries.length - 1].isIntersecting;
        if (away) films().filter((f) => !f.paused).forEach(rest);
        else {
          resting.forEach((f) => f.play?.().catch(() => {}));
          resting = [];
        }
      },
      { rootMargin: "120px 0px" }
    );
    io.observe(section);
    section.addEventListener("play", onPlay, true);
    return () => { io.disconnect(); section.removeEventListener("play", onPlay, true); };
  }, [sectionRef, layerA, layerB, on]);
}
