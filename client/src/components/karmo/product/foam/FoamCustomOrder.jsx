"use client";

/**
 * Custom-size foam (client, 13 Dec 2026). There is no price to show, so instead of the
 * checkout the customer leaves a name, number and address, and is told in Bangla that
 * Karmo will call with the price. It lands in the admin's Inquiries, where "New order"
 * turns it into a real order once the price is agreed.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { FiCheck, FiX } from "react-icons/fi";

import { trackLead } from "@/lib/marketing";
import { useCreateInquiryMutation } from "@/redux/api/inquiryApi";
import TwoTone from "@/components/karmo/TwoTone";

const BN = { fontFamily: "var(--font-bangla)" };
const bn = (v) => String(v).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);

/** Bangla digits, +880, spaces and dashes are all fine to type. */
const mobileOf = (v) => {
  const digits = String(v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/\D/g, "");
  return digits.startsWith("880") ? digits.slice(2) : digits;
};

const FIELDS = [
  { key: "name", label: "আপনার নাম", auto: "name", max: 100 },
  { key: "phone", label: "মোবাইল নম্বর", auto: "tel", type: "tel", hint: "01XXXXXXXXX", max: 20 },
  { key: "address", label: "ঠিকানা", auto: "street-address", max: 300 },
];

/** `sets`: whole sets of a foam that has no price on the site yet, in place of `cuts`. */
export default function FoamCustomOrder({ product, cuts = [], sets = 0, onClose }) {
  const page = usePathname() || "";
  const [create, { isLoading }] = useCreateInquiryMutation();
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState("");
  const [sent, setSent] = useState(false);
  const boxRef = useRef(null);

  const foam = String(product.name).replace(/\s*Foam Combo Offer$/i, "");

  /* Keep the page still behind it, close on Escape, hold Tab inside, give focus back after. */
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    boxRef.current?.querySelector("input")?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab") return;
      const all = boxRef.current?.querySelectorAll("button:not([disabled]), input");
      if (!all?.length) return;
      const [first, last] = [all[0], all[all.length - 1]];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
    // Once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const phone = mobileOf(form.phone);
    const wrong = {};
    if (!form.name.trim()) wrong.name = "আপনার নাম লিখুন";
    if (!/^01\d{9}$/.test(phone)) wrong.phone = "সঠিক মোবাইল নম্বর লিখুন (১১ সংখ্যা)";
    if (!form.address.trim()) wrong.address = "আপনার ঠিকানা লিখুন";
    setErrors(wrong);
    setFailed("");
    const firstWrong = FIELDS.find((f) => wrong[f.key]);
    if (firstWrong) { boxRef.current?.querySelector(`[name="${firstWrong.key}"]`)?.focus(); return; }

    /* For the desk, in the admin's own language. */
    const message = [
      `${sets ? "PRICE REQUEST" : "CUSTOM SIZE ORDER"}: ${product.name}`,
      ...(sets ? [`Quantity: ${sets} set${sets > 1 ? "s" : ""} (seat + back)`] : []),
      ...cuts.map((c) => `${c.label}: ${Number(c.length)} × ${Number(c.width)} × ${Number(c.height)} inch, ${c.qty} pcs`),
      `Address: ${form.address.trim()}`,
      "Call the customer with the price.",
    ].join("\n");
    try {
      await create({ name: form.name.trim(), phone, message, source: "product", page }).unwrap();
      setSent(true);
      // Meta, TikTok and GA4: an interested customer (Lead), not a sale.
      trackLead("price_request", { id: product.slug, name: product.name, category: product.division, quantity: sets || 1 });
    } catch (err) {
      setFailed(err?.status === 429
        ? "আপনার অর্ডার আমরা আগেই পেয়েছি। খুব শিগগিরই আপনাকে কল করব।"
        : "অর্ডারটি পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন, অথবা আমাদের কল করুন।");
    }
  };

  const list = (
    <ul className="space-y-1 border border-[#e5e7eb] bg-[#fafafa] px-4 py-3 text-left text-[15px] text-[#333]">
      <li className="font-semibold text-ink">{product.contour ? product.name : `কারমো ${foam} ফোম`}</li>
      {sets ? <li>{bn(sets)} সেট (সিট + ব্যাক)</li> : null}
      {cuts.map((c) => (
        <li key={c.label}>
          {c.label === "Sit" ? "সিট" : "ব্যাক"}: {bn(Number(c.length))} × {bn(Number(c.width))} × {bn(Number(c.height))} ইঞ্চি, {bn(c.qty)} পিস
        </li>
      ))}
    </ul>
  );

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-ink/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="foam-custom-title" lang="bn" style={BN} className="relative my-auto w-full max-w-[460px] bg-white p-5 shadow-2xl sm:p-7">
        <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center text-ink/50 hover:text-brand">
          <FiX size={20} />
        </button>

        {sent ? (
          <div role="status" className="pt-3 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#16a34a] text-white"><FiCheck size={28} /></span>
            <h2 id="foam-custom-title" style={BN} className="mt-4 text-[22px] font-bold leading-snug text-ink"><TwoTone>আপনার অর্ডার আমরা পেয়েছি</TwoTone></h2>
            <p className="mb-3 mt-2 text-[15px] text-[#555]">আপনি এই ফোম অর্ডার করেছেন:</p>
            {list}
            <p className="mt-4 text-[16px] font-medium leading-[1.65] text-[#222]">আমরা আপনাকে কল করে দাম জানিয়ে দেব। ধন্যবাদ।</p>
            <button type="button" onClick={onClose} className="mt-5 h-11 w-full bg-brand text-[16px] font-semibold text-white transition-colors hover:bg-brand-dark">ঠিক আছে</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2 id="foam-custom-title" style={BN} className="pr-9 text-[21px] font-bold leading-snug text-ink"><TwoTone>{sets ? "ফোম অর্ডার" : "কাস্টম সাইজ অর্ডার"}</TwoTone></h2>
            <p className="mb-4 mt-1 text-[15px] leading-[1.6] text-[#555]">আপনার তথ্য দিন, আমরা কল করে দাম জানিয়ে দেব।</p>
            {list}
            <div className="mt-4 space-y-3">
              {FIELDS.map((f) => (
                <label key={f.key} className="block">
                  <span className="mb-1 block text-[14px] font-medium text-[#444]">{f.label}</span>
                  <input
                    name={f.key}
                    type={f.type || "text"}
                    autoComplete={f.auto}
                    maxLength={f.max}
                    placeholder={f.hint}
                    value={form[f.key]}
                    onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                    aria-invalid={Boolean(errors[f.key])}
                    aria-describedby={errors[f.key] ? `foam-custom-${f.key}` : undefined}
                    className={`h-11 w-full border bg-white px-3 text-[16px] text-[#222] outline-none focus:border-brand ${errors[f.key] ? "border-brand" : "border-[#d1d5db]"}`}
                  />
                  {errors[f.key] ? <span id={`foam-custom-${f.key}`} className="mt-1 block text-[13px] text-brand">{errors[f.key]}</span> : null}
                </label>
              ))}
            </div>
            {failed ? <p role="alert" className="mt-3 text-[14px] leading-[1.6] text-brand">{failed}</p> : null}
            <button type="submit" disabled={isLoading} className="mt-5 h-11 w-full bg-brand text-[16px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60">
              {isLoading ? "পাঠানো হচ্ছে…" : "অর্ডার করুন"}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
