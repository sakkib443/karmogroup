import Image from "next/image";

/**
 * Four square pictures laid 2 × 2 with no gap, their joins softened so they read as one scene.
 * On hover a picture only lifts a little (it does not grow — client, 7 Dec 2026); it stays
 * behind the badge, which keeps sitting on top of it. The round "জীবনের সকল ক্ষেত্রে রয়েছে কারমো"
 * badge sits on top in the middle, its red arrows turning slowly around it, with the
 * "কারমো ছিল, আছে এবং থাকবে" line below (client, 3 Dec 2026).
 * Order: top-left, top-right, bottom-left, bottom-right.
 */
export default function QuadMosaic({ items = [], badge }) {
  if (items.length !== 4) return null;
  /* The deep colour behind the grid shows only in the thin strip a lifted picture leaves,
     where it reads as shadow instead of a white line. */
  return (
    <section className="relative overflow-hidden bg-[#0c1118]">
      <style>{`@keyframes qm-spin{to{transform:rotate(360deg)}}`}</style>
      <div className="grid w-full grid-cols-2">
        {items.map((it, i) => (
          <div
            key={it.src}
            /* Hover: the picture only lifts a little and casts a soft shadow — it does not grow,
               so nothing slides over the badge in the middle (client, 7 Dec 2026). */
            className="relative z-0 aspect-square overflow-hidden transition-[transform,box-shadow] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:z-10 hover:-translate-y-[10px] hover:shadow-[0_18px_38px_-16px_rgba(0,0,0,0.45)]"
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
