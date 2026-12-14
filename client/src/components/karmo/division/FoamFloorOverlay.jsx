"use client";

import { useEffect, useState } from "react";
import { ProductCycler } from "@/components/karmo/division/DivisionVideoHero";
import NoFillerRing from "@/components/karmo/product/foam/NoFillerRing";

/**
 * Laid over a full-width photo band: a white diagonal floor wedge, the band's own light
 * shade carried over it (so the white sits in the same light as the photo), and foam stacks
 * taking turns on that floor with a glossy shadow — the same build as slide 2 of the
 * furniture hero, here mirrored to the right (client, 23 Nov 2026).
 */
export default function FoamFloorOverlay({ clip, shade, place, mobilePlace, products = [], seal, mobileSeal, title, smallTitle }) {
  /* Phones get their own (larger) placement. */
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setIsPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const where = (isPhone && mobilePlace) || place;
  /* The turning NO FILLER seal; left/top are its centre, in % of the photo. */
  const sealAt = (isPhone && mobileSeal) || seal;
  /* bottom-[6px]: the band under this has a 6px gap below its photo; the floor mirror must stop at the photo. */
  return (
    <>
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[6px] top-0 z-[3] overflow-hidden">
      {clip ? <div className="absolute inset-0" style={{ clipPath: clip, background: "linear-gradient(180deg, #ffffff 0%, #f6f4f1 100%)" }} /> : null}
      {clip && shade ? <div className="absolute inset-0" style={{ clipPath: clip, background: shade }} /> : null}
      {products.length ? <ProductCycler items={products} place={where} active /> : null}
      {sealAt ? (
        <div className="absolute z-[2]" style={{ ...sealAt, transform: "translate(-50%, -50%)" }}>
          <NoFillerRing />
        </div>
      ) : null}
    </div>
    {/* The band's words on the empty wall (client, 14 Dec 2026): the heading at the hero titles' own size
        and style, in two lines so it clears the lamp, and a smaller line on the dresser, in its middle drawers
        in the middle of the row (the picture has that row's two knobs taken out). A phone never shows the dresser whole, so there it sits under the heading. */}
    {title ? (
      <div className="pointer-events-none absolute left-5 top-[8%] z-[4] text-left text-white md:left-[61%] md:top-[17%]">
        <h2
          className="display uppercase"
          style={{
            fontSize: "clamp(1.12rem, 0.92rem + 1.45vw, 2.4rem)",
            fontWeight: 350,
            fontVariationSettings: '"wght" 350',
            letterSpacing: "0.12em",
            lineHeight: 1.22,
            textShadow: "0 2px 28px rgba(0,0,0,0.55)",
          }}
        >
          {[].concat(title).map((line, i) => (
            <span key={line} className="block whitespace-nowrap">{i ? " " : ""}{line}</span>
          ))}
        </h2>
        {smallTitle ? (
          <p
            className="display mt-2 text-[13px] uppercase md:hidden"
            style={{ fontWeight: 350, fontVariationSettings: '"wght" 350', letterSpacing: "0.12em", textShadow: "0 1px 12px rgba(0,0,0,0.6)" }}
          >
            {smallTitle}
          </p>
        ) : null}
      </div>
    ) : null}
    {smallTitle ? (
      <div className="pointer-events-none absolute inset-x-0 bottom-[6px] top-0 z-[4] hidden text-white md:block">
        <p
          className="display absolute left-[42%] top-[62.2%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[1.25vw] uppercase leading-none"
          style={{ fontWeight: 350, fontVariationSettings: '"wght" 350', letterSpacing: "0.12em", textShadow: "0 1px 10px rgba(0,0,0,0.6)" }}
        >
          {smallTitle}
        </p>
      </div>
    ) : null}
    </>
  );
}
