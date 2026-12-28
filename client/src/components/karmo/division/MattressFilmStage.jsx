"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { useInView, useReducedMotion } from "framer-motion";
import LazyVideo from "@/components/karmo/LazyVideo";

/**
 * Sleep Well film — full-bleed, full-viewport, overlay + one white line.
 */
export default function MattressFilmStage({
  src,
  still,
  alt = "",
  heading = "The Art of Restful Living",
  /* Multiplies the heading size (1 = the /mattress page's own). */
  headingScale = 1,
  /* Band height. Defaults to a full viewport (the mattress "Sleep Well" film);
     callers can pass a shorter value so the whole band fits on screen. */
  minH = "100svh",
}) {
  const reduceMotion = useReducedMotion();
  const videoRef = useRef(null);
  const wrapRef = useRef(null);
  const inView = useInView(wrapRef, { amount: 0.25 });

  useEffect(() => {
    const node = videoRef.current;
    if (!node || reduceMotion || !src) return undefined;
    if (inView) {
      node.play().catch(() => {});
    } else {
      node.pause();
    }
    return undefined;
  }, [inView, reduceMotion, src]);

  if (!src && !still) return null;

  /* A long tagline on one line ran from edge to edge (owner, 27 Dec 2026): it is set smaller and
     breaks after its comma. Short titles keep the one large line. */
  const long = String(heading || "").length > 40;
  const lines = long ? String(heading).match(/[^,]+,?/g).map((t) => t.trim()).filter(Boolean) : [heading];
  const size = long ? "clamp(1.1rem, 0.85rem + 1.2vw, 2rem)" : "clamp(1.35rem, 1.1rem + 2.1vw, 3.15rem)";

  return (
    <section
      id="mattress-sleep-well"
      ref={wrapRef}
      aria-label={alt || "Karmo mattress Sleep Well film"}
      className="relative mb-1.5 w-full overflow-hidden bg-[#0b1a33] max-md:aspect-square max-md:min-h-0!"
      style={{ minHeight: minH }}
    >
      {still ? (
        <Image
          src={still}
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-center"
          aria-hidden
        />
      ) : null}
      {!reduceMotion && src ? (
        <LazyVideo
          ref={videoRef}
          src={src}
          muted
          playsInline
          loop
          preload="metadata"
          aria-label={alt || "Karmo mattress film"}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : null}

      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(to top, rgba(11,21,40,0.72) 0%, rgba(11,21,40,0.32) 45%, rgba(11,21,40,0.22) 100%)",
        }}
      />

      <div className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center px-5 text-center sm:px-8">
        <h2
          className={`display hero-heading title-card-line whitespace-normal px-4 text-center [text-wrap:balance] uppercase text-white sm:px-0 ${long ? "" : "sm:whitespace-nowrap"}`}
          style={{
            fontSize:
              headingScale === 1
                ? size
                : `calc(${size} * ${headingScale})`,
            fontWeight: 350,
            fontVariationSettings: '"wght" 350',
            letterSpacing: long ? "0.06em" : "0.12em",
            lineHeight: long ? 1.35 : 1.1,
            textShadow: "0 2px 28px rgba(0,0,0,0.55)",
          }}
        >
          {long
            ? lines.map((line, i) => (
                <span key={i} className="sm:block">
                  {line}{" "}
                </span>
              ))
            : heading}
        </h2>
      </div>
    </section>
  );
}
