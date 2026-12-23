"use client";

import { useId, useState } from "react";
import { FiArrowRight, FiMail, FiPhone } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";

import { useWebsiteInquiry } from "@/components/shared/useWebsiteInquiry";
import { useGlobal } from "@/cms/CmsProvider";
import { contact as contactSection, telHref } from "@/cms/pages/global";
import { contactDefaults } from "@/components/karmo/contact/contactData";
import { BD_DISTRICTS } from "@/lib/bdGeo";
import { bulkProducts } from "@/components/karmo/bulk/bulkOrderData";

/**
 * The bulk order form on /bulk-order. Sent with the site's contact-form hook to the admin's
 * Inquiries (source "contact_form"; the hook records the page path, "/bulk-order"). The
 * inquiry keeps only name, phone and message, so the other fields go into the message as
 * labelled lines under "BULK ORDER REQUEST". The hidden "website" field is a bot trap: when
 * it is filled, nothing is sent.
 */

const DISTRICTS = BD_DISTRICTS.map((d) => d.name).sort((a, b) => a.localeCompare(b));
const MESSAGE_MAX = 2000; // the inquiry model's limit

const FIELD =
  "w-full border border-ink/12 bg-white px-4 py-3.5 text-[14px] text-ink outline-none transition-[border-color,box-shadow] duration-300 placeholder:text-ink/35 focus:border-brand/50 focus:shadow-[0_0_0_3px_rgba(212,67,72,0.08)] aria-[invalid=true]:border-brand";
const LABEL = "mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-ink/70";

/** Bangladesh mobile (01XXXXXXXXX, with or without +880) or landline (02…, 031…). */
function looksLikeBdPhone(raw) {
  const v = String(raw || "").replace(/[\s().-]/g, "");
  return /^(?:\+?880|0)1[3-9]\d{8}$/.test(v) || /^(?:\+?880|0)[2-9]\d{6,9}$/.test(v);
}

function toWaNumber(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("880")) return d;
  return d.startsWith("0") ? `88${d}` : `880${d}`;
}

const EMPTY = { name: "", company: "", phone: "", product: "", quantity: "", district: "", details: "", website: "" };

function buildMessage(f) {
  const lines = [
    "BULK ORDER REQUEST",
    `Company: ${f.company.trim() || "-"}`,
    `Product: ${f.product || "-"}`,
    `Quantity: ${f.quantity.trim() || "-"}`,
    `District: ${f.district || "-"}`,
    `Details: ${f.details.trim() || "-"}`,
  ];
  return lines.join("\n").slice(0, MESSAGE_MAX);
}

export default function BulkOrderForm() {
  const info = useGlobal("contact", contactSection.defaults);
  const hotline = info.hotline || contactDefaults.phones[0];
  const email = info.email || contactDefaults.email;
  const waNumber = toWaNumber(contactDefaults.whatsapp);

  const id = useId();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [trapped, setTrapped] = useState(false);
  const inquiry = useWebsiteInquiry("contact_form");
  const sending = inquiry.state === "sending";
  const sent = inquiry.state === "sent" || trapped;

  const set = (key) => (event) => {
    const value = event.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (inquiry.state === "sent" || inquiry.state === "error") inquiry.reset();
    if (trapped) setTrapped(false);
  };

  function validate() {
    const e = {};
    if (!form.name.trim()) e.name = "Please enter your name.";
    if (!form.phone.trim()) e.phone = "Please enter your phone number.";
    else if (!looksLikeBdPhone(form.phone)) e.phone = "Enter a Bangladesh phone number, e.g. 017XXXXXXXX.";
    return e;
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (sending) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(`${id}-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    if (form.website) {
      setTrapped(true);
      setForm(EMPTY);
      return;
    }
    const ok = await inquiry.send({ name: form.name.trim(), phone: form.phone.trim(), message: buildMessage(form) });
    if (ok) setForm(EMPTY);
  }

  const err = (key) =>
    errors[key] ? (
      <p id={`${id}-${key}-error`} className="mt-1.5 text-[12.5px] text-brand">
        {errors[key]}
      </p>
    ) : null;
  const aria = (key) => ({
    id: `${id}-${key}`,
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${id}-${key}-error` : undefined,
  });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-12 lg:gap-14">
      <form onSubmit={onSubmit} noValidate className="relative min-w-0 border border-ink/10 bg-white p-5 sm:p-8 lg:col-span-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-name`} className={LABEL}>
              Name <span className="text-brand">*</span>
            </label>
            <input {...aria("name")} name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={set("name")} className={FIELD} />
            {err("name")}
          </div>
          <div>
            <label htmlFor={`${id}-company`} className={LABEL}>
              Company / shop name
            </label>
            <input {...aria("company")} name="company" autoComplete="organization" maxLength={100} value={form.company} onChange={set("company")} className={FIELD} />
          </div>
          <div>
            <label htmlFor={`${id}-phone`} className={LABEL}>
              Phone <span className="text-brand">*</span>
            </label>
            <input
              {...aria("phone")}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={20}
              placeholder="01XXXXXXXXX"
              value={form.phone}
              onChange={set("phone")}
              className={FIELD}
            />
            {err("phone")}
          </div>
          <div>
            <label htmlFor={`${id}-product`} className={LABEL}>
              Product
            </label>
            <select {...aria("product")} name="product" value={form.product} onChange={set("product")} className={`${FIELD} appearance-auto`}>
              <option value="">Choose a product</option>
              {bulkProducts.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-quantity`} className={LABEL}>
              Approximate quantity
            </label>
            <input
              {...aria("quantity")}
              name="quantity"
              maxLength={100}
              placeholder="e.g. 50 sets, 200 sheets"
              value={form.quantity}
              onChange={set("quantity")}
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor={`${id}-district`} className={LABEL}>
              District
            </label>
            <select {...aria("district")} name="district" value={form.district} onChange={set("district")} className={`${FIELD} appearance-auto`}>
              <option value="">Choose your district</option>
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-details`} className={LABEL}>
              Details
            </label>
            <textarea
              {...aria("details")}
              name="details"
              rows={5}
              maxLength={1500}
              placeholder="Grade, size or density, how often you need it, anything else"
              value={form.details}
              onChange={set("details")}
              className={`${FIELD} resize-y`}
            />
          </div>
        </div>

        {/* Bot trap: hidden from people and screen readers. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor={`${id}-website`}>Website</label>
          <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2.5 bg-brand px-7 py-3.5 text-[12px] font-bold uppercase tracking-[0.18em] text-white transition-colors duration-300 hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? "Sending…" : "Send bulk request"}
            <FiArrowRight className="text-[15px]" aria-hidden />
          </button>
          <p className="text-[12.5px] text-ink/50">
            <span className="text-brand">*</span> Required
          </p>
        </div>
        <div aria-live="polite" className="mt-4">
          {sent ? (
            <p role="status" className="border-l-[3px] border-emerald-600 bg-emerald-50 px-4 py-3 text-[14px] font-medium text-emerald-800">
              Thank you, your bulk request has been sent. Our sales team will call you soon.
            </p>
          ) : inquiry.state === "error" ? (
            <p role="alert" className="border-l-[3px] border-brand bg-brand/5 px-4 py-3 text-[14px] text-brand">
              {inquiry.error || "Could not send. Please call us instead."} You can also call{" "}
              <a href={telHref(hotline)} className="font-semibold underline underline-offset-2">
                {hotline}
              </a>
              .
            </p>
          ) : null}
        </div>
      </form>

      <aside className="min-w-0 lg:col-span-4" aria-label="Other ways to order in bulk">
        <h3 className="display title-card-line text-[1.1rem] uppercase leading-tight text-ink sm:text-[1.25rem]">Prefer to talk?</h3>
        <p className="body-copy mt-3 text-[14.5px] leading-[1.75] text-ink/70">
          Call or WhatsApp the sales team with your product and quantity.
        </p>
        <ul className="mt-5 space-y-3">
          <li>
            <a href={telHref(hotline)} className="group flex items-start gap-3.5 border border-ink/10 bg-white px-4 py-4 transition-colors duration-300 hover:border-brand/40">
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center border border-brand/25 text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-white">
                <FiPhone className="text-[18px]" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-brand">Call sales</span>
                <span className="mt-1 block text-[14px] font-semibold text-ink">{hotline}</span>
              </span>
            </a>
          </li>
          {waNumber ? (
            <li>
              <a
                href={`https://wa.me/${waNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-3.5 border border-ink/10 bg-white px-4 py-4 transition-colors duration-300 hover:border-brand/40"
              >
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center border border-brand/25 text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-white">
                  <FaWhatsapp className="text-[19px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-brand">WhatsApp</span>
                  <span className="mt-1 block text-[14px] font-semibold text-ink">{contactDefaults.whatsapp}</span>
                </span>
              </a>
            </li>
          ) : null}
          {email ? (
            <li>
              <a href={`mailto:${email}`} className="group flex items-start gap-3.5 border border-ink/10 bg-white px-4 py-4 transition-colors duration-300 hover:border-brand/40">
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center border border-brand/25 text-brand transition-colors duration-300 group-hover:bg-brand group-hover:text-white">
                  <FiMail className="text-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-brand">Mail us</span>
                  <span className="mt-1 block truncate text-[14px] font-semibold text-ink">{email}</span>
                </span>
              </a>
            </li>
          ) : null}
        </ul>
      </aside>
    </div>
  );
}
