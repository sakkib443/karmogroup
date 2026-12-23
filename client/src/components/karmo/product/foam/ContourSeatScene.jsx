"use client";

import { useEffect, useRef, useState } from "react";

import { contourFoams } from "@/data/divisions/foamContour";
import { CONTOUR_SHAPES } from "@/data/divisions/foamContourShapes";

/**
 * Contour foam detail pages: the left tile of the three-part band (client, 20 Dec 2026). A short looping
 * film of one contour foam, drawn live from its cut-out, so it stays sharp. Every contour page shows the
 * purple Dhaka 2001 (the client's choice, 20 Dec 2026; for an hour each page had its own foam):
 * the seat drops in and gives a little, the back lands on it, the words write themselves, a light runs
 * round the contour, the foam is pressed and comes back, and it all lifts away to start again.
 * In the manner of the Bed & Automotive contour film, not a copy of it.
 * It runs only while the tile is on screen; with reduced motion the finished picture stands still.
 */
const LOOP = "11s";
const FOAM = contourFoams.find((f) => f.id === "contour-dhaka-2001").contour;
const SHAPE = CONTOUR_SHAPES["dhaka-2001"];
/* The client's original picture of it, larger than the page cut-out (1400 px against 1100). */
const PICTURE = "/products/foam/catalogue-cutouts/contour/dhaka-2001-purple.webp";

/* Seat and back move as one: when the seat is pressed to s, the back comes down by the height the seat
   lost (--k: the seat's share of the picture's height). */
const CSS = `
.cseat{container-type:size}
.cseat *{animation-play-state:paused}
.cseat[data-run="1"] *{animation-play-state:running}
.cseat .a{animation-duration:${LOOP};animation-iteration-count:infinite;animation-fill-mode:both}
.cseat-fig{width:min(79cqw,calc(53.5cqh*var(--ar)))}
.cseat-type,.cseat-type *{font-family:var(--font-heading) !important}
.cseat-seat{transform-origin:50% 100%;animation-name:cseat-seat}
.cseat-back{transform-origin:40% 62%;animation-name:cseat-back}
.cseat-floor{animation-name:cseat-floor}
.cseat-spot{animation-name:cseat-spot}
.cseat-glow{animation-name:cseat-glow}
.cseat-trace{stroke-dasharray:.16 .84;stroke-dashoffset:.16;animation-name:cseat-trace}
.cseat-line{transform-origin:0 50%;animation-name:cseat-line}
.cseat-w1{animation-name:cseat-w1}.cseat-w3{animation-name:cseat-w3}.cseat-w4{animation-name:cseat-w4}
@keyframes cseat-seat{
0%,3%{transform:translateY(-175%) rotate(-5deg);animation-timing-function:cubic-bezier(.5,0,.85,.55)}
9%{transform:none;animation-timing-function:ease-out}
10.6%{transform:scale(1.035,.86);animation-timing-function:ease-in-out}
12.8%{transform:scale(.988,1.045);animation-timing-function:ease-in-out}
15%{transform:scale(1.006,.982);animation-timing-function:ease-in-out}
17%,22%{transform:none;animation-timing-function:ease-out}
23.6%{transform:scale(1.03,.88);animation-timing-function:ease-in-out}
25.8%{transform:scale(.991,1.035);animation-timing-function:ease-in-out}
28%{transform:scale(1.004,.986);animation-timing-function:ease-in-out}
30%,64%{transform:none;animation-timing-function:cubic-bezier(.45,0,.3,1)}
69%,71.5%{transform:scale(1.03,.84);animation-timing-function:cubic-bezier(.3,0,.3,1)}
74%{transform:scale(.988,1.04);animation-timing-function:ease-in-out}
76.2%{transform:scale(1.005,.984);animation-timing-function:ease-in-out}
78.5%,94%{transform:none;animation-timing-function:cubic-bezier(.6,0,.9,.5)}
98.5%,100%{transform:translateY(-175%) rotate(4deg)}}
@keyframes cseat-back{
0%,15.5%{transform:translateY(-190%) rotate(7deg);animation-timing-function:cubic-bezier(.5,0,.85,.55)}
22%{transform:none;animation-timing-function:ease-out}
23.6%{transform:translateY(calc(.12*var(--k))) scale(1.02,.965);animation-timing-function:ease-in-out}
25.8%{transform:translateY(calc(-.035*var(--k))) scale(.994,1.016);animation-timing-function:ease-in-out}
28%{transform:translateY(calc(.014*var(--k)));animation-timing-function:ease-in-out}
30%,64%{transform:none;animation-timing-function:cubic-bezier(.45,0,.3,1)}
69%,71.5%{transform:translateY(calc(.16*var(--k))) scale(1.008,.985);animation-timing-function:cubic-bezier(.3,0,.3,1)}
74%{transform:translateY(calc(-.04*var(--k)));animation-timing-function:ease-in-out}
76.2%{transform:translateY(calc(.016*var(--k)));animation-timing-function:ease-in-out}
78.5%,91.5%{transform:none;animation-timing-function:cubic-bezier(.6,0,.9,.5)}
96.5%,100%{transform:translateY(-190%) rotate(-5deg)}}
@keyframes cseat-floor{0%,21%{opacity:0}25%,92%{opacity:.42}95%,100%{opacity:0}}
@keyframes cseat-spot{0%,5%{opacity:0;transform:scale(.55)}9%,94%{opacity:1;transform:none}98%,100%{opacity:0;transform:scale(.55)}}
@keyframes cseat-glow{0%,8%{opacity:0}24%,90%{opacity:1}98%,100%{opacity:0}}
@keyframes cseat-trace{0%,44%{stroke-dashoffset:.16;opacity:0;animation-timing-function:linear}45%{opacity:1;animation-timing-function:cubic-bezier(.45,0,.4,1)}61%{stroke-dashoffset:-.84;opacity:1}63%,100%{stroke-dashoffset:-.84;opacity:0}}
@keyframes cseat-line{0%,26%{transform:scaleX(0);animation-timing-function:cubic-bezier(.3,0,.2,1)}32%,93%{transform:none}97%,100%{transform:scaleX(0)}}
@keyframes cseat-w1{0%,29%{clip-path:inset(-20% 100% -20% 0)}36%,92%{clip-path:inset(-20% -4% -20% 0)}96%,100%{clip-path:inset(-20% 100% -20% 0)}}
@keyframes cseat-w3{0%,37%{clip-path:inset(-20% 100% -20% 0)}46%,91%{clip-path:inset(-20% -4% -20% 0)}95%,100%{clip-path:inset(-20% 100% -20% 0)}}
@keyframes cseat-w4{0%,45%{opacity:0;transform:translateY(40%)}50%,91%{opacity:1;transform:none}94%,100%{opacity:0;transform:none}}
@media (prefers-reduced-motion:reduce){.cseat .a{animation:none}.cseat-floor{opacity:.42}.cseat-trace{opacity:0}}
`;

const poly = (points) => `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(",")})`;

export default function ContourSeatScene() {
  const ref = useRef(null);
  const [run, setRun] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => setRun(Boolean(entry?.isIntersecting)), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const { seam, h, outline } = SHAPE;
  const first = seam[0][1];
  const last = seam[seam.length - 1][1];
  /* The two pieces overlap by a hair, so no line of wall shows between them. */
  const seat = poly([[-10, first], ...seam, [110, last], [110, 110], [-10, 110]]);
  const back = poly([[-10, -10], [110, -10], [110, last + 0.4], ...[...seam].reverse().map(([x, y]) => [x, y + 0.4]), [-10, first + 0.4]]);
  const share = 100 - (last + seam[seam.length - 2][1]) / 2;
  const label = `Karmo ${FOAM.design} contour seat foam in ${FOAM.colour.toLowerCase()}: the seat and the back come together into one shape`;
  const piece = "absolute inset-0 block h-full w-full max-w-none";

  return (
    <div ref={ref} data-run={run ? "1" : "0"} role="img" aria-label={label} className="cseat absolute inset-0 overflow-hidden bg-[#e9e2d8]">
      <style>{CSS}</style>
      {/* The room: a lit wall with a breath of the foam's own colour, over the film's oak floor. */}
      <span className="absolute inset-x-0 top-0 h-[74%]" style={{ background: "radial-gradient(90% 75% at 50% 58%, #f3efe8 0%, #e6dfd5 62%, #d8cec1 100%)" }} />
      <span className="a cseat-glow absolute inset-x-0 top-0 h-[74%]" style={{ background: `radial-gradient(62% 52% at 50% 72%, ${FOAM.tint[1]}66 0%, ${FOAM.tint[1]}00 100%)` }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pages/foam/bed-automotive/contour/contour-scene-floor.webp" alt="" className="absolute bottom-0 left-1/2 h-[26%] w-auto min-w-full max-w-none -translate-x-1/2 object-cover object-top" />
      <span className="absolute inset-x-0 top-[73.6%] h-[0.8%] bg-[#33261c]" />
      <span className="absolute inset-x-0 top-[74.4%] h-[5%] bg-gradient-to-b from-black/35 to-transparent" />

      {/* The words */}
      <div aria-hidden className="absolute left-[8cqw] right-[4cqw] top-[6.5cqh] text-ink">
        <span className="a cseat-line -ml-[8cqw] mb-[2.2cqh] block h-[1.5px] w-[34cqw] bg-ink/80" />
        <div className="cseat-type text-[min(8.2cqw,7cqh)] font-semibold leading-[1.12] tracking-[0.005em]">
          {/* Two lines (client, 20 Dec 2026); was three. */}
          <span className="a cseat-w1 block w-max">Two pieces, one shape</span>
          <span className="a cseat-w3 block w-max text-brand">Karmo Contour Foam</span>
        </div>
        <p className="a cseat-w4 mt-[1.4cqh] text-[max(11px,min(2.5cqw,2cqh))] font-medium text-ink/75">{FOAM.design} design · {FOAM.grade} · Seat + back</p>
      </div>

      {/* The foam */}
      <div aria-hidden className="cseat-fig absolute bottom-[6.5%] left-1/2 -translate-x-1/2" style={{ aspectRatio: `1100 / ${h}`, "--ar": 1100 / h, "--k": `${share}%` }}>
        <span className="a cseat-spot absolute -inset-x-[5%] bottom-[-3%] h-[24%]" style={{ background: "radial-gradient(50% 50% at 50% 50%, rgba(20,9,2,0.8) 0%, rgba(20,9,2,0.42) 50%, rgba(24,12,4,0) 100%)" }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FOAM.floor} alt="" className="a cseat-floor absolute left-0 top-0 block h-auto w-full max-w-none" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PICTURE} alt="" className={`a cseat-back ${piece}`} style={{ clipPath: back }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PICTURE} alt="" className={`a cseat-seat ${piece}`} style={{ clipPath: seat }} />
        <svg viewBox={`0 0 1100 ${h}`} className="absolute inset-0 h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={outline} pathLength="1" className="a cseat-trace" stroke="#fff" strokeOpacity="0.45" strokeWidth="22" style={{ filter: "blur(7px)" }} />
          <path d={outline} pathLength="1" className="a cseat-trace" stroke="#fff" strokeWidth="6" />
        </svg>
      </div>
    </div>
  );
}
