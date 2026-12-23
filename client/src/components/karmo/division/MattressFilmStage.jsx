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

  return (
    <section
      id="mattress-sleep-well"
      ref={wrapRef}
      aria-label={alt || "Karmo mattress Sleep Well film"}
      className="relative mb-1.5 w-full overflow-hidden bg-[#0b1a33]"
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
          className="display hero-heading title-card-line whitespace-normal px-4 text-center [text-wrap:balance] uppercase text-white sm:whitespace-nowrap sm:px-0"
          style={{
            fontSize:
              headingScale === 1
                ? "clamp(1.35rem, 1.1rem + 2.1vw, 3.15rem)"
                : `calc(clamp(1.35rem, 1.1rem + 2.1vw, 3.15rem) * ${headingScale})`,
            fontWeight: 350,
            fontVariationSettings: '"wght" 350',
            letterSpacing: "0.12em",
            lineHeight: 1.1,
            textShadow: "0 2px 28px rgba(0,0,0,0.55)",
          }}
        >
          {heading}
        </h2>
      </div>
    </section>
  );
}
