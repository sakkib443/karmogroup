"use client";

import Link from "@/components/karmo/HoverLink"; /* a link that fetches its page ahead on hover or touch, not on sight */
import Image from "next/image";
import {
  FaFacebookF,
  FaInstagram,
  FaLinkedinIn,
  FaYoutube,
  FaTiktok,
} from "react-icons/fa";
import {
  FiPhone,
  FiSmartphone,
  FiMapPin,
  FiMail,
} from "react-icons/fi";
import Logo from "@/components/karmo/Logo";
import { useGlobal } from "@/cms/CmsProvider";
import { imageStyle, overlayStyle } from "@/cms/core";
import { brand, contact as contactSection, footer as footerSection, telHref } from "@/cms/pages/global";

/**
 * Footer — three clear bands:
 * 1) Full border with Karmo logo on the rule + division subheads
 * 2) Contact heading + four-column matrix
 * 3) Social + copyright
 */

const divisions = [
  { name: "Foam", href: "/foam" },
  { name: "Mattress", href: "/mattress" },
  { name: "HomeTex", href: "/hometex" },
  { name: "Chemicals", href: "/chemicals" },
];

const company = [
  { name: "About Karmo", href: "/about" },
  { name: "License & certificates", href: "/about#achievements" },
  { name: "Career", href: "/career" },
  { name: "Privacy policy", href: "/privacy" },
  { name: "Return policy", href: "/refund" },
  { name: "Karmo policies", href: "/terms" },
];

const needHelp = [
  { name: "Contact us", href: "/contact" },
  { name: "FAQ", href: "/contact#faqs" },
  { name: "Showroom locator", href: "/contact#address" },
  { name: "Delivery tracker", href: "/track" },
  { name: "Bulk order", href: "/bulk-order" },
];

const moreInfo = [
  { name: "Company profile", href: "/about" },
  { name: "Be our franchisee", href: "/contact#message" },
  { name: "Catalogues", href: "/portfolio" },
  { name: "Price list", href: "/price-list" },
  { name: "Foam", href: "/foam" },
  { name: "Mattress", href: "/mattress" },
  { name: "HomeTex", href: "/hometex" },
  { name: "Chemicals", href: "/chemicals" },
];

/* Links: Admin → Site content → Brand & contact → Contact information. */
const SOCIALS = [
  { key: "facebook", Icon: FaFacebookF, label: "Facebook" },
  { key: "instagram", Icon: FaInstagram, label: "Instagram" },
  { key: "youtube", Icon: FaYoutube, label: "YouTube" },
  { key: "tiktok", Icon: FaTiktok, label: "TikTok" },
  { key: "linkedin", Icon: FaLinkedinIn, label: "LinkedIn" },
];

function Col({ title, links }) {
  return (
    <div>
      <h3 className="display text-[12px] font-bold uppercase tracking-[0.16em] text-white">
        {title}
      </h3>
      <ul className="mt-5 space-y-2.5">
        {links.map((link) => (
          <li key={link.href + link.name}>
            <Link
              href={link.href}
              className="text-[13px] text-white/75 transition-colors duration-300 hover:text-white"
            >
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  const logos = useGlobal("brand", brand.defaults);
  const info = useGlobal("contact", contactSection.defaults);
  const f = useGlobal("footer", footerSection.defaults);
  const socials = SOCIALS.filter((s) => info.socials?.[s.key]).map((s) => ({ ...s, href: info.socials[s.key] }));
  const logo = logos.footerLogo || {};
  const addressLines = String(info.address || "").split("\n");

  return (
    <footer className="relative overflow-hidden text-white">
      {f.background?.src ? (
        <Image
          src={f.background.src}
          alt=""
          aria-hidden
          fill
          sizes="100vw"
          className="object-cover object-center"
          style={imageStyle(f.background)}
          priority={false}
        />
      ) : null}
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-[#0a0a0a] via-black/72 to-black/88"
      />
      <div aria-hidden className="absolute inset-0" style={overlayStyle(f.overlay)} />

      <div className="relative z-[1]">
        {/* Part 1 — left logo + divisions, full-width rule below */}
        <div className="shell-home-two pt-12 md:pt-14 lg:pt-16">
          <Link
            href="/"
            aria-label="Karmo Group home"
            className="inline-block"
          >
            {logo.src ? (
              <Logo
                src={logo.src}
                width={logo.width || 384}
                height={logo.height || 53}
                alt={logo.alt || undefined}
                className="h-8 w-auto sm:h-9 lg:h-10"
              />
            ) : null}
          </Link>

          <nav
            aria-label="Divisions"
            className="mt-4 flex flex-wrap items-center justify-start gap-x-6 gap-y-2 sm:mt-5 sm:gap-x-8"
          >
            {divisions.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="display text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70 transition-colors duration-300 hover:text-white sm:text-[12px]"
              >
                {item.name}
              </Link>
            ))}
          </nav>

          <div
            aria-hidden
            className="mt-5 h-px w-full bg-white/40 sm:mt-6"
          />
        </div>

        {/* Part 2 — contact heading + column matrix */}
        <div className="shell-home-two grid gap-10 py-11 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12 lg:py-12 xl:py-14">
          <div>
            <h3 className="display text-[12px] font-bold uppercase tracking-[0.16em] text-white">
              Visit us
            </h3>
            <ul className="mt-5 space-y-3.5 text-[13px] leading-relaxed text-white/80">
              <li className="flex gap-3">
                <FiMapPin className="mt-0.5 shrink-0 text-[15px] text-white" />
                <span>
                  {addressLines.map((line, i) => (
                    <span key={i} className="block">{line}</span>
                  ))}
                </span>
              </li>
              {info.hotline ? (
                <li className="flex items-center gap-3">
                  <FiPhone className="shrink-0 text-[15px] text-white" />
                  <a href={telHref(info.hotline)} className="transition-colors hover:text-white">
                    +88 {info.hotline}
                  </a>
                </li>
              ) : null}
              {info.phone2 ? (
                <li className="flex items-center gap-3">
                  <FiSmartphone className="shrink-0 text-[15px] text-white" />
                  <a href={telHref(info.phone2)} className="transition-colors hover:text-white">
                    +88 {info.phone2}
                  </a>
                </li>
              ) : null}
              {info.email ? (
                <li className="flex items-center gap-3">
                  <FiMail className="shrink-0 text-[15px] text-white" />
                  <a href={`mailto:${info.email}`} className="transition-colors hover:text-white">
                    {info.email}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>

          <Col title="The company" links={company} />
          <Col title="Need help?" links={needHelp} />
          <Col title="More information" links={moreInfo} />
        </div>

        {/* Part 3 — social + copyright */}
        <div className="border-t border-white/20 bg-black/40">
          <div className="shell-home-two flex flex-col items-center justify-between gap-5 py-5 sm:flex-row sm:flex-wrap sm:py-6 lg:flex-nowrap">
            <div className="flex shrink-0 items-center gap-4">
              {socials.map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={`Karmo Group on ${label}`}
                  className="flex h-9 w-9 items-center justify-center border border-white/25 text-white/80 transition-colors duration-300 hover:border-white hover:bg-white hover:text-black"
                >
                  <Icon className="text-[14px]" />
                </a>
              ))}
            </div>
            {/* Ways to pay — the SSLCommerz strip the client sent, small, in the middle of this bar
                (30 Dec 2026). Its lettering is dark, so it sits on a white plate. Phones get the same
                logos re-set six across: the wide strip at phone width made each logo about 15px.
                Plain <img>: the logos are small print, and the re-saved smaller copies softened them. */}
            <div className="order-last w-full sm:flex sm:justify-center lg:order-none lg:w-auto lg:min-w-0 lg:flex-1">
              <div className="mx-auto w-full max-w-[300px] rounded-md bg-white px-3 py-2.5 sm:max-w-[560px] sm:px-3 sm:py-1.5 lg:mx-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/shared/footer/pay-with-sslcommerz-v1.webp"
                  alt="Pay with Visa, Mastercard, American Express, bKash, Rocket and bank cards. Verified by SSLCommerz."
                  width={2545}
                  height={331}
                  loading="lazy"
                  decoding="async"
                  className="hidden h-auto w-full sm:block"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/shared/footer/pay-with-sslcommerz-phone-v1.webp"
                  alt="Pay with Visa, Mastercard, American Express, bKash, Rocket and bank cards. Verified by SSLCommerz."
                  width={1086}
                  height={924}
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full sm:hidden"
                />
              </div>
            </div>
            <p className="text-center text-[11px] uppercase tracking-[0.12em] text-white/55 sm:text-right lg:shrink-0">
              {String(f.copyright || "").replace("{year}", String(new Date().getFullYear()))}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
