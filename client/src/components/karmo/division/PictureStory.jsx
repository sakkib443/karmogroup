import Image from "next/image";

import { Banner } from "@/components/karmo/product/HomeTexDetailSections";

/* Box shapes (width / height) of the Furniture page's three film tiles. */
const SHAPES = [1012 / 719, 3 / 4, 620 / 449];

/* A phone shows the two banners square, like the home page panels (owner, 28 Dec 2026). */
const RATIO = "aspect-square sm:aspect-[1916/821]";

/**
 * Banner → three pictures side by side → banner, in the Furniture page's proportions
 * (client, 14 Dec 2026, HomeTex page). Each name shows on hover in the inset white frame.
 *
 * top / bottom: { image: { src, alt, position }, title: [line1, line2], right? }
 * trio: { label, items: [{ src, alt, label, position? }] }
 */
export default function PictureStory({ top, trio, bottom }) {
  return (
    <>
      <Banner {...top} ratio={RATIO} />
      <section aria-label={trio.label} className="my-1.5 flex flex-col gap-1.5 md:aspect-[3.54/1] md:flex-row">
        {trio.items.map((item, i) => (
          <div key={item.src} className="group relative aspect-[4/3] overflow-hidden bg-stone-200 md:aspect-auto md:min-w-0 md:basis-0" style={{ flexGrow: SHAPES[i] }}>
            <Image src={item.src} alt={item.alt} fill sizes="(min-width: 768px) 40vw, 100vw" className={`object-cover ${item.position || "object-center"} transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]`} />
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-500 ease-out group-hover:bg-black/45" />
            <span aria-hidden className="pointer-events-none absolute inset-[12%] border border-white/0 transition-all duration-500 ease-out group-hover:border-white/95" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-[16%]">
              <span className="display translate-y-1 text-center text-[13px] font-semibold uppercase tracking-[0.16em] text-white opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100 sm:text-[14px] lg:text-[15px]">{item.label}</span>
            </span>
          </div>
        ))}
      </section>
      <Banner {...bottom} ratio={RATIO} />
    </>
  );
}
