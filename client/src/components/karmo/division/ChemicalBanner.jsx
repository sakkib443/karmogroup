import Image from "next/image";

/**
 * One full-screen banner — the whole of each Chemicals section page for now.
 * Same height as the division heroes (screen less the header), photo edge to
 * edge, copy on the left over a navy wash, set like the homepage's photo titles.
 */
export default function ChemicalBanner({ src, alt, line1, line2, body, items = [], position = "object-center" }) {
  return (
    <section className="relative isolate flex items-center overflow-hidden bg-[#0b1a33] text-white max-md:mt-6 max-md:aspect-[5/4] md:h-[calc(100svh-112px)] md:min-h-[560px]">
      <Image src={src} alt={alt} fill priority sizes="100vw" className={`object-cover ${position}`} />
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0b1a33]/90 via-[#0b1a33]/55 to-transparent max-md:via-[#0b1a33]/70" />

      <div className="relative z-[1] w-full px-6 md:px-14 lg:pl-[max(4rem,calc((100vw-1600px)/2+4rem))]">
        <div className="max-w-xl">
          <h1
            className="display title-card-line uppercase max-md:text-[1.45rem]!"
            style={{
              fontSize: "clamp(2.2rem, 1.4rem + 3vw, 4.2rem)",
              fontWeight: 350,
              fontVariationSettings: '"wght" 350',
              lineHeight: 1.02,
              letterSpacing: "-0.015em",
            }}
          >
            <span className="block">{line1}</span>
            {line2 ? <span className="block text-brand">{line2}</span> : null}
          </h1>

          <span className="mt-5 block h-px w-12 max-md:mt-3 bg-brand" aria-hidden />

          {body ? <p className="body-copy mt-5 text-[16px] leading-[1.7] text-white/85 max-md:mt-3 max-md:max-w-[17rem] max-md:text-[12.5px] max-md:leading-[1.5] lg:text-[17px]">{body}</p> : null}

          {items.length ? (
            <ul className="mt-7 flex flex-wrap gap-2 max-md:mt-3.5 max-md:max-w-[18rem] max-md:gap-1.5">
              {items.map((item) => (
                <li key={item} className="border border-white/30 px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-white/90 max-md:px-2 max-md:py-1 max-md:text-[9.5px] max-md:tracking-[0.06em]">
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
