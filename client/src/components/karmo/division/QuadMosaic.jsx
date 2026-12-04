import Image from "next/image";

/**
 * Four square pictures laid 2 × 2 with no gap, their joins softened so they read as one scene.
 * Each picture lifts towards the viewer on hover. The round "জীবনের সকল ক্ষেত্রে রয়েছে কারমো"
 * badge sits on top in the middle, its red arrows turning slowly around it, with the
 * "কারমো ছিল, আছে এবং থাকবে" line below (client, 3 Dec 2026).
 * Order: top-left, top-right, bottom-left, bottom-right.
 */
export default function QuadMosaic({ items = [], badge }) {
  if (items.length !== 4) return null;
  return (
    <section className="relative overflow-hidden bg-white">
      <style>{`@keyframes qm-spin{to{transform:rotate(360deg)}}`}</style>
      <div className="grid w-full grid-cols-2">
        {items.map((it, i) => (
          <div
            key={it.src}
            className="relative z-0 aspect-square overflow-hidden transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:z-10 hover:scale-[1.035] hover:shadow-[0_28px_60px_-18px_rgba(0,0,0,0.55)]"
            /* grow away from the middle so the lifted picture does not slide under the badge */
            style={{ transformOrigin: `${i % 2 ? "100%" : "0%"} ${i < 2 ? "0%" : "100%"}` }}
          >
            <Image
              src={it.src}
              alt={it.alt || ""}
              fill
              unoptimized
              sizes="50vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>

      {badge ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
          {/* turning arrows */}
          <div className="absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2" style={{ width: badge.arrowsWidth || "35%" }}>
            <Image
              src={badge.arrows}
              alt=""
              fill
              unoptimized
              sizes="35vw"
              className="object-contain"
              style={{ animation: "qm-spin 16s linear infinite" }}
            />
          </div>
          {/* the badge itself */}
          <div className="absolute left-1/2 top-1/2 aspect-square -translate-x-1/2 -translate-y-1/2" style={{ width: badge.width || "28%" }}>
            <Image src={badge.src} alt="" fill unoptimized sizes="28vw" className="object-contain" />
          </div>
          {badge.tagline ? (
            <div
              className="absolute left-1/2 -translate-x-1/2"
              style={{ top: badge.taglineTop || "66.8%", width: badge.taglineWidth || "29%", aspectRatio: badge.taglineRatio || "696 / 70" }}
            >
              <Image src={badge.tagline} alt="" fill unoptimized sizes="29vw" className="object-contain" />
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
