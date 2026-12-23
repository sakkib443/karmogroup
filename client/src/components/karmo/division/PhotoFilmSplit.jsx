"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Image from "next/image";
import LazyVideo from "@/components/karmo/LazyVideo";
import LazyBackground from "@/components/karmo/LazyBackground";

/**
 * The film with its own cover held over it: the cover picture is what the eye lands on, the film
 * waits on its first frame underneath, and after a short beat the cover fades away and the film
 * runs from the start (client, 8 Dec 2026). Without this the film simply cuts in wherever it
 * happens to have loaded.
 */
function FilmWithCover({ video }) {
  const ref = useRef(null);
  const [coverGone, setCoverGone] = useState(false);

  /* Hold the film on frame 0 until the cover has had its moment. */
  const hold = (e) => {
    const v = e.currentTarget;
    v.pause();
    try { v.currentTime = 0; } catch {}
  };

  useEffect(() => {
    if (coverGone) return undefined;
    const t = setTimeout(() => {
      setCoverGone(true);
      ref.current?.play?.().catch(() => {});
    }, 1400);
    return () => clearTimeout(t);
  }, [coverGone]);

  return (
    <>
      <LazyVideo
        ref={ref}
        src={video.src}
        poster={video.poster}
        aria-label={video.alt || "Karmo mattress film"}
        autoPlay
        muted
        loop
        playsInline
        onLoadedData={coverGone ? undefined : hold}
        className="absolute inset-0 h-full w-full object-contain"
      />
      {video.poster ? (
        <Image
          src={video.poster}
          alt=""
          aria-hidden
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className={`pointer-events-none object-contain transition-opacity duration-[900ms] ease-out ${coverGone ? "opacity-0" : "opacity-100"}`}
        />
      ) : null}
    </>
  );
}

/* How long one trip from the neck to the hip takes. */
const SPINE_TRIP = 6;

/**
 * A photo on the left, a muted looping film on the right. Stacks on phones.
 *
 * The film is square and not one edge of it may be cut (client, 20 Dec 2026; before it: 40 / 60
 * panels that cropped its sides). So the band is as tall as the screen under the header, never more
 * than half the width, the film's panel is a square of that height, and the photo takes the rest.
 *
 * `image.fit: "contain"` shows the whole picture instead of filling the panel. `image.wide` is the
 * same square picture with its side colours carried on, for the width beside it. `image.spineGlow` lists the orange discs along the
 * spine and `image.spineGlowLit` is those same discs cut out white-hot; the discs light up bright
 * one after another, from the neck down to the hip, over and over.
 */
export default function PhotoFilmSplit({ image, video }) {
  /* The spine's light only runs while the band is on screen. */
  const band = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!band.current || typeof IntersectionObserver === "undefined") { setSeen(true); return undefined; }
    const io = new IntersectionObserver((e) => setSeen(e[e.length - 1].isIntersecting), { rootMargin: "100px 0px" });
    io.observe(band.current);
    return () => io.disconnect();
  }, []);
  if (!image || !video) return null;
  const contain = image.fit === "contain";
  const spineGlowPic = image.spineGlowLit;
  const spineSteps = spineGlowPic && Array.isArray(image.spineGlow) ? image.spineGlow : [];
  /* The discs take their turn in order, neck first, so the light steps down the back. */
  const legs = Math.max(spineSteps.length - 1, 1);
  const delayFor = (i) => (i / legs) * SPINE_TRIP * 0.94;
  return (
    <section ref={band} data-seen={seen || undefined} aria-label={video.alt || "Karmo mattress film"} className="relative mb-1.5 grid bg-[#0B1A33] [container-type:inline-size] [--film:min(calc(100svh-112px),50vw)] lg:h-[var(--film)] lg:grid-cols-[minmax(0,1fr)_var(--film)] lg:[container-type:size]">
      <div className="relative aspect-square overflow-hidden lg:aspect-auto">
        {contain && image.wide ? (
          <Image
            src={image.wide}
            alt=""
            aria-hidden
            fill
            sizes="(min-width: 1024px) 110vw, 100vw"
            className="object-cover"
          />
        ) : null}
        <Image
          src={image.src}
          alt={image.alt || ""}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className={contain ? "object-contain" : "object-cover"}
          style={image.position ? { objectPosition: image.position } : undefined}
        />
        {/* The orange pads between the vertebrae light up bright, one after another, from the neck
            down to the hip, over and over (client, 8 Dec 2026). Nothing else lights: no ring, no
            wash over the bone — only the pads themselves, as in the client's own picture.

            The pad shapes come from a second picture cut from this very picture, so a lit pad
            keeps the pad's own outline; a plain gradient window shows only the one whose turn
            it is. (A CSS mask made of an image renders empty in some engines, which is why the
            shapes live in the picture and the window is a gradient.)

            The square box below sits exactly where the picture sits, so the places in the data
            line up. */}
        {spineSteps.length > 0 ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <div className="relative aspect-square h-auto max-h-full w-full max-w-full" style={{ "--spine-trip": `${SPINE_TRIP}s` }}>
              {spineSteps.map((p, i) => {
                const delay = `${delayFor(i).toFixed(2)}s`;
                const rx = (p.w / 2) * 1.3;
                const ry = Math.max((p.h / 2) * 1.15, 0.9);
                const windowMask = `radial-gradient(ellipse ${rx.toFixed(2)}% ${ry.toFixed(2)}% at ${p.x}% ${p.y}%, #000 55%, transparent 100%)`;
                return (
                  <Fragment key={`${p.x}-${p.y}`}>
                    {/* A thin lick of warm air hugging the pad — just enough that the lit pad
                        does not look pasted on. It must stay small: a wide halo washes the bone
                        and the client does not want that. */}
                    <div
                      className="spine-fx spine-bloom absolute inset-0 mix-blend-screen"
                      style={{
                        animationDelay: delay,
                        backgroundImage: `radial-gradient(ellipse ${(rx * 1.45).toFixed(2)}% ${(ry * 1.9).toFixed(2)}% at ${p.x}% ${p.y}%, rgba(255,206,110,0.55) 0%, rgba(255,150,20,0.26) 48%, rgba(255,110,0,0) 85%)`,
                      }}
                    />
                    {/* The pad itself, lit — its own shape and nothing more, twice over so it
                        reads bright yellow rather than a shade of the orange it already is. */}
                    <LazyBackground
                      src={spineGlowPic}
                      className="spine-fx spine-disc absolute inset-0 bg-center bg-no-repeat"
                      style={{
                        animationDelay: delay,
                        backgroundSize: contain ? "contain" : "cover",
                        filter: "brightness(1.22) saturate(1.25)",
                        WebkitMaskImage: windowMask,
                        maskImage: windowMask,
                      }}
                    />
                    <LazyBackground
                      src={spineGlowPic}
                      className="spine-fx spine-disc absolute inset-0 bg-center bg-no-repeat mix-blend-screen"
                      style={{
                        animationDelay: delay,
                        backgroundSize: contain ? "contain" : "cover",
                        filter: "opacity(0.6)",
                        WebkitMaskImage: windowMask,
                        maskImage: windowMask,
                      }}
                    />
                  </Fragment>
                );
              })}
            </div>
          </div>
        ) : null}
        {/* Words on the empty blue top-right of the picture. */}
        {image.caption ? (
          <div className="absolute right-[5%] top-[7%] w-[42%] text-right text-white [text-shadow:0_2px_12px_rgba(0,0,0,.25)]">
            {image.caption.eyebrow ? (
              <p className="text-[clamp(8.5px,2.3vw,13px)] font-bold uppercase tracking-[0.2em] lg:tracking-[0.28em] text-white/75 lg:text-[1.6cqh]">{image.caption.eyebrow}</p>
            ) : null}
            <h2 className="display mt-[0.5em] text-[clamp(1rem,5.3vw,2.6rem)] font-bold uppercase leading-[1.05] tracking-[0.01em] lg:text-[4.6cqh]">
              {image.caption.title}
              <span className="block text-[#7FC4FF]">{image.caption.accent}</span>
            </h2>
            <span aria-hidden className="ml-auto mt-[1.2em] block h-[2px] w-12 rounded-full bg-brand" />
            {image.caption.body ? (
              <p className="ml-auto mt-[1em] text-[clamp(12px,1.9cqh,15px)] leading-relaxed text-white/85 lg:text-[1.9cqh]">{image.caption.body}</p>
            ) : null}
          </div>
        ) : null}
        {/* The white divider lies on the photo, so it takes nothing from the film. */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-white lg:inset-x-auto lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[3px]" />
      </div>
      <div className="relative aspect-square overflow-hidden lg:aspect-auto">
        <FilmWithCover video={video} />
      </div>
    </section>
  );
}
