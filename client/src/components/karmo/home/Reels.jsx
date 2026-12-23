"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { FiArrowUpRight } from "react-icons/fi";

import VideoModal from "@/components/karmo/VideoModal";
import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import TextureSlides from "@/components/karmo/home/TextureSlides";
import { useSection, CmsText } from "@/cms/CmsProvider";
import { reels } from "@/cms/pages/home";
import LazyVideo from "@/components/karmo/LazyVideo";
import { filmBySrc } from "@/data/films";

/**
 * Home films / shorts band — same shell split as DivisionEditorials
 * (Iconic brands): left copy ~0.72fr, right media ~1.65fr with 3 tiles
 * visible. The film strip scrolls continuously (seamless marquee).
 */

const ORANGE = "#FF9A1F";
const DESKTOP_H = "calc(100svh - 32px)";
const GAP_PX = 6;
/* Desktop: ~2.55 tiles in view (wider than strict 3). Mobile: ~1.05.
   Films and copy: Admin → Site content → Home → Films. */

/** `copy`: the second run of the same films in the moving strip — skipped by screen readers and the Tab key. */
function ReelTile({ film, still, onOpen, active, copy = false }) {
  const tileRef = useRef(null);
  const videoRef = useRef(null);
  const onScreen = useInView(tileRef, { amount: 0.15, margin: "60px 0px" });
  const shouldPlay = active && onScreen && !still;

  useEffect(() => {
    const node = videoRef.current;
    if (!node) return undefined;
    if (shouldPlay) {
      const play = node.play();
      if (play && typeof play.catch === "function") play.catch(() => {});
      return undefined;
    }
    node.pause();
    return undefined;
  }, [shouldPlay, film.src]);

  return (
    <button
      ref={tileRef}
      type="button"
      onClick={(event) => onOpen(film, event.currentTarget)}
      aria-label={film.label ? `Play ${film.title}: ${film.label}` : `Play ${film.title}`}
      aria-hidden={copy || undefined}
      tabIndex={copy ? -1 : undefined}
      className="group relative h-full min-h-0 w-full overflow-hidden bg-ink text-left [content-visibility:auto]"
    >
      <LazyVideo
        ref={videoRef}
        src={film.src}
        poster={film.poster}
        loop
        muted
        playsInline
        autoPlay={shouldPlay}
        preload="metadata"
        aria-hidden
        tabIndex={-1}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
      />
      <span
        aria-hidden
        className="absolute inset-0 bg-[rgba(12,14,18,0.12)] transition-colors duration-500 group-hover:bg-[rgba(12,14,18,0.28)]"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent p-3 pt-10 sm:p-3.5 sm:pt-12">
        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/70 sm:text-[10px]">
          {film.tag}
        </span>
        <p className="display mt-0.5 line-clamp-2 text-[11px] font-semibold uppercase leading-snug tracking-[0.04em] text-white sm:text-[12px]">
          {film.title}
        </p>
      </div>
    </button>
  );
}

export default function Reels() {
  const c = useSection("reels", reels.defaults);
  const activeFilms = useMemo(
    () =>
      (c.films || [])
        .filter((f) => f?.video?.src)
        .map((f, i) => ({ id: `film-${i}`, src: f.video.src, poster: f.video.poster || filmBySrc(f.video.src)?.poster, title: f.title || "", tag: f.tag || "", label: filmBySrc(f.video.src)?.label })),
    [c.films],
  );
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };
  const sectionRef = useRef(null);
  const sectionInView = useInView(sectionRef, { amount: 0.2 });

  const [open, setOpen] = useState(null);
  const openerRef = useRef(null);

  const openFilm = useCallback((film, element) => {
    openerRef.current = element;
    setOpen(film);
  }, []);

  const closeFilm = useCallback(() => {
    setOpen(null);
    openerRef.current?.focus();
  }, []);

  /* Two copies for a seamless -50% loop. */
  const loopFilms = useMemo(
    () => [
      ...activeFilms.map((f) => ({ ...f, key: `${f.id}-a` })),
      ...activeFilms.map((f) => ({ ...f, key: `${f.id}-b`, copy: true })),
    ],
    [activeFilms],
  );

  /* Static fallback when reduced motion. */
  const staticFilms = activeFilms.slice(0, 3);

  if (c.hidden) return null;

  return (
    <section
      ref={sectionRef}
      data-home-two-snap
      className="reels-editorials relative my-[6px] overflow-x-clip bg-white py-10 lg:overflow-visible lg:py-0"
      style={{ ["--reels-h"]: DESKTOP_H }}
      aria-label="Karmo films"
    >
      <TextureSlides lighter />

      <motion.div
        variants={group}
        {...reveal}
        viewport={VIEWPORT}
        className="relative z-[1] grid items-center gap-8 px-6 md:px-14 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.85fr)] lg:h-full lg:min-h-0 lg:items-stretch lg:gap-8 lg:px-0 lg:pl-[max(4rem,calc((100vw-1600px)/2+4rem))] lg:pr-0 xl:gap-10"
      >
        <motion.div
          variants={fade}
          {...reveal}
          viewport={VIEWPORT}
          className="min-w-0 max-w-md self-center text-left lg:max-w-[28rem]"
        >
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="display text-[1.15rem] font-bold leading-none tracking-[-0.01em] text-brand sm:text-[1.3rem]">
              {c.eyebrow}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-ink/45">
              {c.eyebrowNote}
            </span>
          </p>

          <h2 className="display section-heading title-card-line mt-3 uppercase text-ink">
            <CmsText as="span" className="block sm:whitespace-nowrap" value={c.titleLine1} size={c.titleLine1Size} />
            <CmsText as="span" className="block text-brand sm:whitespace-nowrap" value={c.titleLine2} size={c.titleLine2Size} />
          </h2>

          <span className="mt-4 flex items-center gap-3">
            <span className="h-px w-10 bg-brand" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ink/45">
              {c.tagline}
            </span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              className="shrink-0"
              aria-hidden
            >
              <path
                d="M20.5 3.5C20.5 3.5 8.8 2.2 5.4 8.2c-2.6 4.6.6 9.4 4.6 10.3 4.6 1 8.6-2.4 9.6-7.3.6-3.1.9-7.7.9-7.7Z"
                fill={ORANGE}
              />
              <path
                d="M18.6 5.6C14.4 8.4 9.9 12.6 6.7 19.8"
                stroke="#B4651A"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </span>

          <p className="body-copy mt-5 text-[16px] leading-[1.7] text-ink/55 lg:text-[17px]">
            <CmsText value={c.body} size={c.bodySize} />
          </p>

          {c.link?.label ? (
          <Link
            href={c.link.href || "#"}
            className="group mt-8 inline-flex items-center gap-3"
          >
            <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink underline decoration-ink/20 underline-offset-4 transition-colors group-hover:decoration-brand">
              {c.link.label}
            </span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition-colors duration-300 group-hover:border-brand group-hover:bg-brand group-hover:text-white">
              <FiArrowUpRight />
            </span>
          </Link>
          ) : null}
        </motion.div>

        {/* Right — continuous marquee; wider tiles (~2.55 in view on desktop) */}
        <div
          className="reels-marquee-viewport relative h-[min(64svh,520px)] min-h-0 w-full overflow-hidden lg:h-full"
          style={{ containerType: "inline-size" }}
        >
          {reduceMotion ? (
            <div
              className="grid h-full w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
              style={{ gap: GAP_PX }}
            >
              {staticFilms.map((film) => (
                <div key={film.id} className="min-h-0 min-w-0">
                  <ReelTile
                    film={film}
                    still
                    active={sectionInView}
                    onOpen={openFilm}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div
              className={`reels-marquee-track flex h-full w-max ${open ? "is-paused" : ""}`}
              style={{ gap: GAP_PX }}
            >
              {loopFilms.map((film) => (
                <div
                  key={film.key}
                  className="h-full w-[calc((100cqw-6px)/1.05)] shrink-0 lg:w-[calc((100cqw-12px)/2.55)]"
                >
                  <ReelTile
                    film={film}
                    still={false}
                    copy={film.copy}
                    active={sectionInView}
                    onOpen={openFilm}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>

      {open ? (
        <VideoModal
          src={open.src}
          label={open.label || open.title}
          caption={`${open.tag} · ${open.title}`}
          onClose={closeFilm}
        />
      ) : null}
    </section>
  );
}
