"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { FiCheck } from "react-icons/fi";

import { group, rise, VIEWPORT } from "@/components/karmo/motion";
import { footwearCutaway } from "@/data/divisions/foamFootwear";

/** The catalogue's cut-open shoe: which density goes in the collar, the tongue and the insole
 *  (client, 21 Dec 2026). From 1024px each part carries its own label; on a phone they are listed. */
const TONE = "33,27,23";

export default function FootwearCutaway() {
  const reduce = useReducedMotion();
  const { background, shoe, points, traits } = footwearCutaway;
  const reveal = reduce ? {} : { initial: "hidden", whileInView: "show" };

  return (
    <section aria-label="Foam inside a shoe" style={{ backgroundColor: `rgb(${TONE})` }} className="relative mb-1.5 w-full overflow-hidden text-white lg:aspect-[2.1/1]">
      <Image src={background} alt="" fill sizes="100vw" className="object-cover object-center" />
      <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(100deg, rgba(${TONE},0.95) 0%, rgba(${TONE},0.86) 38%, rgba(${TONE},0.66) 100%)` }} />

      <motion.div variants={group} {...reveal} viewport={VIEWPORT} className="relative z-10 px-6 pt-12 sm:px-10 lg:absolute lg:inset-y-0 lg:left-[4.5vw] lg:flex lg:w-[29vw] lg:flex-col lg:justify-center lg:p-0">
        <motion.p variants={rise} className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.24em] text-white/80">
          Inside the shoe
          <span aria-hidden className="h-px w-12 shrink-0 bg-brand" />
        </motion.p>
        <motion.h2 variants={rise} className="display section-heading title-card-line mt-4 uppercase text-white">
          <span className="block">The right density</span>
          <span className="block text-brand">in the right place</span>
        </motion.h2>
        <motion.p variants={rise} className="body-copy mt-4 max-w-[27rem] text-[15px] leading-[1.6] text-white/85">
          One shoe needs three foams. Karmo load bearing foam comes in the density each part asks for, with support, comfort and a long life.
        </motion.p>
        <motion.ul variants={rise} className="mt-7 hidden grid-cols-2 gap-x-6 gap-y-3 lg:grid">
          {traits.map((t) => <Trait key={t} text={t} />)}
        </motion.ul>
      </motion.div>

      <motion.div
        {...(reduce ? {} : { initial: { opacity: 0, x: 60 }, whileInView: { opacity: 1, x: 0 }, transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } })}
        viewport={{ once: true, amount: 0.3 }}
        className="relative z-10 mx-auto mt-10 w-[92%] lg:absolute lg:right-[3.5vw] lg:top-1/2 lg:mt-0 lg:w-[58vw] lg:-translate-y-1/2"
      >
        <Image
          src={shoe.src}
          alt="A grey sports shoe cut in half, showing the foam in its collar, tongue and insole"
          width={shoe.width}
          height={shoe.height}
          sizes="(min-width: 1024px) 58vw, 92vw"
          className="relative h-auto w-full drop-shadow-[0_26px_26px_rgba(0,0,0,0.5)]"
        />
        {points.map((p, i) => (
          <span key={p.id} className="absolute" style={{ left: `${p.at[0]}%`, top: `${p.at[1]}%` }}>
            <span className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-brand text-[11px] font-bold leading-none lg:h-4 lg:w-4">
              <span className="lg:hidden">{i + 1}</span>
            </span>
            <span aria-hidden className={`absolute -left-px hidden w-0.5 bg-white/80 lg:block ${p.up ? "bottom-2 h-[8.4vw]" : "top-2 h-[9.6vw]"}`} />
            <span className={`absolute left-0 hidden w-max pl-4 lg:block ${p.up ? "bottom-[calc(8.4vw_-_2.1rem)]" : "top-[calc(9.6vw_-_2.1rem)]"}`}>
              <span className="display block text-[clamp(17px,1.35vw,26px)] font-semibold uppercase leading-none tracking-[0.06em]">{p.part}</span>
              <span className="mt-1.5 block text-[clamp(14px,1vw,19px)] leading-none text-white/85">{p.density}</span>
            </span>
          </span>
        ))}
      </motion.div>

      <div className="relative z-10 px-6 pb-12 pt-10 sm:px-10 lg:hidden">
        <ol className="border-t border-white/20">
          {points.map((p, i) => (
            <li key={p.id} className="flex items-center gap-4 border-b border-white/20 py-3.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[13px] font-bold">{i + 1}</span>
              <span className="display text-[16px] font-semibold uppercase tracking-[0.06em]">{p.part}</span>
              <span className="ml-auto text-[14px] text-white/85">{p.density}</span>
            </li>
          ))}
        </ol>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3">
          {traits.map((t) => <Trait key={t} text={t} />)}
        </ul>
      </div>
    </section>
  );
}

function Trait({ text }) {
  return (
    <li className="flex items-center gap-2.5 text-[14px] font-semibold">
      <FiCheck aria-hidden className="shrink-0 text-[17px] text-brand" />
      {text}
    </li>
  );
}
