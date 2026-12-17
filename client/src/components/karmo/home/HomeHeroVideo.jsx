/**
 * Homepage hero as one film (client, 9 Dec 2026): the room-tour clip made on 6 Dec 2026
 * (house model, orbit into the bedroom, the Karmo mattress); 11-15 s cut out with a soft cross-fade between (client, 9 Dec). Muted so it can autoplay;
 * loops; the poster shows while it loads. Master with music in
 * karmo-library/05-originals-masters/home-room-video-2026-12-06/clip-04-model-orbit-mattress-music.mp4.
 */
export default function HomeHeroVideo() {
  return (
    <section aria-label="Karmo homes, from the house to the mattress" className="relative h-[calc(100dvh-112px)] min-h-[420px] w-full overflow-hidden bg-black">
      <video
        className="absolute inset-0 h-full w-full object-cover"
        src="/pages/home/videos/home-hero-room-mattress-v3.mp4"
        poster="/pages/home/videos/home-hero-room-mattress-poster.webp"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
      />
    </section>
  );
}
