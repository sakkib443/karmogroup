"use client";

import { useState } from "react";
import { useWebsiteInquiry } from "@/components/shared/useWebsiteInquiry";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { FiMail, FiPhone, FiArrowRight } from "react-icons/fi";

import { group, rise as fade, VIEWPORT } from "@/components/karmo/motion";
import TextureSlides from "@/components/karmo/home/TextureSlides";
import { useGlobal, CmsText } from "@/cms/CmsProvider";
import { imageStyle } from "@/cms/core";
import { orderContact, contact as contactSection, telHref } from "@/cms/pages/global";
import { orderContactOver } from "@/components/karmo/product/productBands";

/**
 * Order guide + contact — content from the client's live site, rebuilt to
 * sit with Home 02 rather than the old hexagon / boxy WordPress layout.
 *
 * Left: four clear steps on one vertical axis (cartoon icons).
 * Right: mail & phone, then a short message form — sent to the admin's Inquiries.
 */

const ORANGE = "#FF9A1F";

/* Icon box sizes by step (the third icon is drawn larger, the fourth smaller). The
   steps' words and icons: Admin → Site content → Brand & contact → How to order. */
const ICON_SIZES = [
  "h-[4.65rem] w-[4.65rem] lg:h-[5.15rem] lg:w-[5.15rem]",
  "h-[4.65rem] w-[4.65rem] lg:h-[5.15rem] lg:w-[5.15rem]",
  "h-[4.35rem] w-[4.35rem] lg:h-[4.85rem] lg:w-[4.85rem]",
  "h-[5.25rem] w-[5.25rem] lg:h-24 lg:w-24",
];

function LeafRule({ align = "start" }) {
  return (
    <span
      aria-hidden
      className={`mt-4 flex items-center gap-3 ${
        align === "center" ? "justify-center" : "justify-start"
      }`}
    >
      <span className="h-px w-12 sm:w-16" style={{ backgroundColor: ORANGE }} />
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="shrink-0">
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
      <span className="h-px w-12 sm:w-16" style={{ backgroundColor: ORANGE }} />
    </span>
  );
}

function ColumnHeading({ eyebrow, title, accent, size }) {
  return (
    <div>
      <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-brand">
        {eyebrow}
      </span>
      <h2 className="display section-heading title-card-line mt-3 uppercase text-ink">
        <CmsText value={title} size={size} />{" "}
        <CmsText className="text-brand" value={accent} size={size} />
      </h2>
      <LeafRule />
    </div>
  );
}

export default function OrderAndContact({ textureSlides = false, band }) {
  /* A product page can put its own words over Site content's, or hide the band (Admin → Products, productBands.js). */
  const c = orderContactOver(useGlobal("orderContact", orderContact.defaults), band);
  const info = useGlobal("contact", contactSection.defaults);
  const reduceMotion = useReducedMotion();
  const reveal = reduceMotion ? {} : { initial: "hidden", whileInView: "show" };

  const [name, setName] = useState("");
  const [telephone, setTelephone] = useState("");
  const [message, setMessage] = useState("");
  const inquiry = useWebsiteInquiry("contact_form");

  async function onSubmit(event) {
    event.preventDefault();
    if (inquiry.state === "sending") return;
    const ok = await inquiry.send({ name, phone: telephone, message });
    if (ok) {
      setName("");
      setTelephone("");
      setMessage("");
    }
  }

  if (c.hidden) return null;
  const steps = (c.steps || []).map((st, i) => ({ ...st, n: String(i + 1).padStart(2, "0"), i }));
  const ordered = steps.length === 4 ? [steps[0], steps[2], steps[1], steps[3]] : steps;

  return (
    <section className="relative overflow-hidden py-16 lg:py-24">
      {textureSlides ? (
        <TextureSlides lighter />
      ) : (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
          <Image
            src="/products/mattress/mosaic/karmo-pattern-texture.webp"
            alt=""
            aria-hidden
            fill
            sizes="100vw"
            className="object-cover object-center opacity-[0.22]"
            priority={false}
          />
          <span className="absolute inset-0 bg-white/50" />
        </div>
      )}

      <div className="shell relative z-[1]">
        <motion.div
          variants={group}
          {...reveal}
          viewport={VIEWPORT}
          className="grid gap-14 lg:grid-cols-2 lg:gap-16 xl:gap-24"
        >
          {/* ── Order steps ─────────────────────────────────────────────── */}
          <motion.div variants={fade} {...reveal} viewport={VIEWPORT}>
            <ColumnHeading
              eyebrow={c.orderEyebrow}
              title={c.orderTitle}
              accent={c.orderAccent}
              size={c.orderTitleSize}
            />

            {/* 2×2 aligned rows: 01|03 on top, 02|04 below — shared row height
                keeps the horizontal rules level even when copy lengths differ. */}
            <div className="relative mt-10 grid grid-cols-1 gap-x-8 sm:grid-cols-2 sm:grid-rows-2">
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-8 top-8 left-10 hidden w-px bg-ink/10 sm:block lg:left-[2.75rem]"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-8 top-8 left-[calc(50%+3.75rem)] hidden w-px bg-ink/10 sm:block"
              />
              {ordered.map((step, index) => (
                <div
                  key={step.n}
                  className={`relative flex items-start gap-4 py-5 lg:gap-5 ${
                    index < 2 ? "border-b border-ink/8" : ""
                  }`}
                >
                  <span className="relative z-[1] flex h-[5rem] w-[5rem] shrink-0 items-center justify-center overflow-visible bg-white lg:h-[5.5rem] lg:w-[5.5rem]">
                    {step.icon?.src ? (
                      <Image
                        src={step.icon.src}
                        alt=""
                        aria-hidden="true"
                        width={88}
                        height={88}
                        className={`object-contain ${ICON_SIZES[step.i] || ICON_SIZES[0]}`}
                        style={imageStyle(step.icon)}
                      />
                    ) : null}
                  </span>
                  <div className="min-w-0 pt-1">
                    <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand/80">
                      Step {step.n}
                    </span>
                    <h3 className="display mt-1.5 text-[1rem] font-bold uppercase tracking-[0.04em] text-ink lg:text-[1.05rem]">
                      {step.title}
                    </h3>
                    <p className="body-copy mt-1.5 text-[13px] leading-relaxed text-ink/55 lg:text-[14px]">
                      {step.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* ── Contact ─────────────────────────────────────────────────── */}
          <motion.div variants={fade} {...reveal} viewport={VIEWPORT}>
            <ColumnHeading
              eyebrow={c.contactEyebrow}
              title={c.contactTitle}
              accent={c.contactAccent}
              size={c.contactTitleSize}
            />

            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <Link
                href={`mailto:${info.email}`}
                className="group flex items-start gap-3.5 border border-ink/10 bg-white px-4 py-4 transition-colors duration-300 hover:border-brand/40"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-brand/25 text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-white">
                  <FiMail className="text-[18px]" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-brand">
                    Mail us
                  </span>
                  <span className="mt-1 block truncate text-[14px] font-semibold text-ink">
                    {info.email}
                  </span>
                </span>
              </Link>

              <Link
                href={telHref(info.hotline)}
                className="group flex items-start gap-3.5 border border-ink/10 bg-white px-4 py-4 transition-colors duration-300 hover:border-brand/40"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-brand/25 text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-white">
                  <FiPhone className="text-[18px]" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-brand">
                    Call us
                  </span>
                  <span className="mt-1 block text-[14px] font-semibold text-ink">
                    {info.hotline}
                  </span>
                </span>
              </Link>
            </div>

            <form onSubmit={onSubmit} className="mt-6 space-y-3">
              <label className="block">
                <span className="sr-only">Name</span>
                <input
                  required
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name *"
                  className="w-full border border-ink/12 bg-white px-4 py-3.5 text-[14px] text-ink outline-none transition-[border-color,box-shadow] duration-300 placeholder:text-ink/35 focus:border-brand/50 focus:shadow-[0_0_0_3px_rgba(212,67,72,0.08)]"
                />
              </label>
              <label className="block">
                <span className="sr-only">Telephone</span>
                <input
                  required
                  name="telephone"
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder="Telephone *"
                  className="w-full border border-ink/12 bg-white px-4 py-3.5 text-[14px] text-ink outline-none transition-[border-color,box-shadow] duration-300 placeholder:text-ink/35 focus:border-brand/50 focus:shadow-[0_0_0_3px_rgba(212,67,72,0.08)]"
                />
              </label>
              <label className="block">
                <span className="sr-only">Message</span>
                <textarea
                  required
                  name="message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Message *"
                  className="w-full resize-y border border-ink/12 bg-white px-4 py-3.5 text-[14px] text-ink outline-none transition-[border-color,box-shadow] duration-300 placeholder:text-ink/35 focus:border-brand/50 focus:shadow-[0_0_0_3px_rgba(212,67,72,0.08)]"
                />
              </label>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="submit"
                  disabled={inquiry.state === "sending"}
                  className="inline-flex items-center gap-2.5 bg-brand px-7 py-3.5 text-[12px] font-bold uppercase tracking-[0.18em] text-white transition-colors duration-300 hover:bg-brand-dark disabled:opacity-60"
                >
                  {inquiry.state === "sending" ? "Sending…" : c.sendLabel || "Send message"}
                  <FiArrowRight className="text-[15px]" />
                </button>
                {inquiry.state === "sent" ? (
                  <p role="status" className="text-[13px] font-medium text-emerald-700">
                    Thank you — we will call you soon.
                  </p>
                ) : inquiry.state === "error" ? (
                  <p role="alert" className="text-[13px] text-brand">
                    {inquiry.error}
                  </p>
                ) : null}
              </div>
            </form>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
