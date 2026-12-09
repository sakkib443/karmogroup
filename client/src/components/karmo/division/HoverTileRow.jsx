import Image from "next/image";

/**
 * Full-width row of pictures, as tall as the screen on desktop (same height as
 * the hero), no heading and no captions: each name shows on hover inside an
 * inset white frame over a dim wash — the home division tile style.
 * Used on the Pillow and Comforter pages (client, 7 Dec 2026).
 *
 * items: [{ img, title?, position? }] — 2 to 4 pictures side by side; no title = no hover.
 */
export default function HoverTileRow({ items = [], label, tileClassName, mobileTwoCol = false }) {
  /* Default: a little taller than the screen on desktop (Pillow). A page can pass its
     own size, e.g. Comforter keeps a shorter landscape tile. */
  const tile = tileClassName || "aspect-[3/2] md:aspect-auto md:h-[calc(100dvh_-_112px_+_7vh)]";
  const sizes = items.length >= 4 ? "(min-width: 768px) 25vw, 50vw" : items.length >= 3 ? "(min-width: 768px) 33vw, 100vw" : "(min-width: 768px) 50vw, 100vw";
  return (
    <section aria-label={label} className="bg-white mb-1.5">
      <div className={`w-full gap-[6px] ${mobileTwoCol ? "grid grid-cols-2 md:flex md:flex-row" : "flex flex-col md:flex-row"}`}>
        {items.map((item) => (
          <div
            key={item.img}
            className={`relative w-full md:flex-1 ${tile} overflow-hidden group bg-stone-200`}
          >
            <Image
              src={item.img}
              alt={item.title || item.alt || "Karmo comforter on a bed"}
              fill
              sizes={sizes}
              className={`object-cover ${item.position || "object-center"} transition-transform duration-700 group-hover:scale-105`}
            />
            {item.title ? (
              <>
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-black/20 transition-colors duration-500 ease-out group-hover:bg-black/45" />
            <span aria-hidden className="pointer-events-none absolute inset-[12%] border border-white/0 transition-all duration-500 ease-out group-hover:border-white/95 sm:inset-[14%]" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-[16%]">
              <span className="display translate-y-1 rounded-full bg-white/20 px-6 py-2.5 text-center backdrop-blur-[2px] ring-1 ring-white/40 text-[13px] font-semibold uppercase tracking-[0.16em] text-white opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100 sm:text-[14px] lg:text-[15px]">
                {item.title}
              </span>
            </span>
              </>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
