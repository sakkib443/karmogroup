import Image from "next/image";
import LazyVideo from "@/components/karmo/LazyVideo";

/**
 * Two halves side by side, one screen tall under the header plus a little (client, 5 Dec 2026):
 * a photo on the left, a muted looping film on the right. Stacks on phones.
 */
export default function PhotoFilmSplit({ image, video }) {
  if (!image || !video) return null;
  return (
    <section aria-label={video.alt || "Karmo mattress film"} className="relative mb-1.5 grid bg-[#0B1A33] [container-type:inline-size] lg:h-[calc(100svh-72px)] lg:grid-cols-2 lg:[container-type:size]">
      <div className="relative aspect-square overflow-hidden lg:aspect-auto">
        <Image
          src={image.src}
          alt={image.alt || ""}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
          style={image.position ? { objectPosition: image.position } : undefined}
        />
        {/* Words on the empty blue top-right of the picture. */}
        {image.caption ? (
          <div className="absolute right-[5%] top-[7%] w-[42%] text-right text-white [text-shadow:0_2px_12px_rgba(0,0,0,.25)]">
            {image.caption.eyebrow ? (
              <p className="text-[clamp(10px,1.6cqh,13px)] font-bold uppercase tracking-[0.28em] text-white/75 lg:text-[1.6cqh]">{image.caption.eyebrow}</p>
            ) : null}
            <h2 className="display mt-[0.5em] text-[clamp(1.4rem,4.6cqh,2.6rem)] font-bold uppercase leading-[1.05] tracking-[0.01em] lg:text-[4.6cqh]">
              {image.caption.title}
              <span className="block text-[#7FC4FF]">{image.caption.accent}</span>
            </h2>
            <span aria-hidden className="ml-auto mt-[1.2em] block h-[2px] w-12 rounded-full bg-brand" />
            {image.caption.body ? (
              <p className="ml-auto mt-[1em] text-[clamp(12px,1.9cqh,15px)] leading-relaxed text-white/85 lg:text-[1.9cqh]">{image.caption.body}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="relative aspect-square overflow-hidden border-t-[3px] border-white lg:aspect-auto lg:border-l-[3px] lg:border-t-0">
        <LazyVideo
          src={video.src}
          poster={video.poster}
          aria-label={video.alt || "Karmo mattress film"}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
          style={video.position ? { objectPosition: video.position } : undefined}
        />
      </div>
    </section>
  );
}
