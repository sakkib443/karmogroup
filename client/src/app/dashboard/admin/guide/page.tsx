"use client";

/**
 * Documentation: the client's handbook, every menu item, what it is for and how to use it.
 * The words live in components/admin/manual.ts; "Print / PDF" prints the same words on A4.
 */
import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { LuArrowRight, LuInfo, LuPrinter, LuSearch, LuUsers } from 'react-icons/lu';
import { PageHeader, Btn } from '@/components/admin/ui';
import { menuIcon } from '@/components/admin/AdminLayout';
import {
    MANUAL, MANUAL_FLOW, MANUAL_PENDING, MANUAL_ROLES, MANUAL_START, bn, manualHtml, whoOpens, type ManualPage,
} from '@/components/admin/manual';

const CARD = 'rounded-lg border border-gray-200 bg-white p-5 sm:p-6';
const H2 = 'mb-3 text-lg font-semibold text-gray-900';
const idOf = (p: ManualPage) => `menu-${p.href.split('/').slice(3).join('-') || 'dashboard'}`;

const Bullets = ({ items }: { items: string[] }) => (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-gray-400">{items.map((x) => <li key={x}>{x}</li>)}</ul>
);

function MenuCard({ p, no }: { p: ManualPage; no: number }) {
    return (
        <article id={idOf(p)} className={`${CARD} scroll-mt-20`}>
            <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-red-50 text-[var(--color-primary)]">
                    {React.createElement(menuIcon(p.href) || LuInfo, { size: 19 })}
                </span>
                <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold text-gray-900">{bn(no)}. {p.name}</h3>
                    <p className="mt-0.5">{p.what}</p>
                </div>
                <Link href={p.href} className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-[var(--color-primary)] hover:underline sm:inline-flex">
                    খুলুন <LuArrowRight size={14} />
                </Link>
            </div>
            {p.see && <><h4 className="mb-1.5 mt-5 font-semibold text-gray-900">যা দেখবেন</h4><Bullets items={p.see} /></>}
            {p.steps && (
                <>
                    <h4 className="mb-2 mt-5 font-semibold text-gray-900">যেভাবে কাজ করবেন</h4>
                    <ol className="space-y-2">
                        {p.steps.map((x, i) => (
                            <li key={x} className="flex gap-3">
                                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-700">{bn(i + 1)}</span>
                                <span>{x}</span>
                            </li>
                        ))}
                    </ol>
                </>
            )}
            {p.note && (
                <p className="mt-5 flex gap-2.5 rounded-md bg-amber-50 px-4 py-3 text-gray-800">
                    <LuInfo size={17} className="mt-1 shrink-0 text-amber-600" /><span>{p.note}</span>
                </p>
            )}
            <p className="mt-4 flex items-center gap-1.5 text-sm text-gray-500"><LuUsers size={14} className="shrink-0" /> খুলতে পারেন: {whoOpens(p.href)}</p>
        </article>
    );
}

export default function DocumentationPage() {
    const [q, setQ] = useState('');
    const frame = useRef<HTMLIFrameElement>(null);
    const term = q.trim().toLowerCase();

    const parts = useMemo(() => {
        const before = MANUAL.map((_, i) => MANUAL.slice(0, i).reduce((sum, g) => sum + g.pages.length, 0));
        return MANUAL
            .map((g, gi) => ({ title: g.title, pages: g.pages.map((p, i) => ({ p, no: before[gi] + i + 1 })) }))
            .map((g) => ({ ...g, pages: g.pages.filter(({ p }) => !term || [p.name, p.what, p.note, ...(p.see || []), ...(p.steps || [])].join(' ').toLowerCase().includes(term)) }))
            .filter((g) => g.pages.length);
    }, [term]);

    // The A4 version is written into a hidden frame and only that frame is printed.
    const print = async () => {
        const win = frame.current?.contentWindow;
        if (!win) return;
        win.document.open();
        win.document.write(manualHtml(`${window.location.origin}/brand/logo-group-2026.png`));
        win.document.close();
        await new Promise((r) => setTimeout(r, 600));
        await Promise.all([win.document.fonts?.ready, ...Array.from(win.document.images).map((i) => i.decode().catch(() => undefined))]);
        win.focus();
        win.print();
    };

    return (
        <div className="text-[15px] leading-relaxed text-gray-700">
            <PageHeader title="Documentation" subtitle="অ্যাডমিন প্যানেলের কোন মেনু কী কাজ করে আর কীভাবে চালাতে হয়।"
                actions={<Btn variant="primary" icon={<LuPrinter size={15} />} onClick={print}>Print / PDF</Btn>} />

            <div className="grid gap-6 xl:grid-cols-[230px_minmax(0,1fr)]">
                <nav aria-label="সূচি" className="xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:self-start xl:overflow-y-auto">
                    <label className="relative mb-4 block">
                        <LuSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="মেনু বা কাজ খুঁজুন" aria-label="মেনু বা কাজ খুঁজুন"
                            className="h-10 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-gray-400" />
                    </label>
                    <div className="hidden xl:block">
                        {parts.map((g) => (
                            <div key={g.title} className="mb-3">
                                <p className="mb-1 px-2 text-xs font-semibold text-gray-500">{g.title}</p>
                                {g.pages.map(({ p, no }) => (
                                    <a key={p.href} href={`#${idOf(p)}`} className="block rounded-md px-2 py-1 text-sm text-gray-700 hover:bg-gray-100">{bn(no)}. {p.name}</a>
                                ))}
                            </div>
                        ))}
                    </div>
                </nav>

                <div className="min-w-0 max-w-4xl space-y-8">
                    {!term && (
                        <>
                            <div className="grid gap-4 lg:grid-cols-2">
                                {MANUAL_START.map((s) => (
                                    <section key={s.title} className={CARD}><h2 className={H2}>{s.title}</h2><Bullets items={s.items} /></section>
                                ))}
                            </div>
                            <section className={CARD}>
                                <h2 className={H2}>একটা অর্ডার যেভাবে এগোয়</h2>
                                <ol>
                                    {MANUAL_FLOW.map((f, i) => (
                                        <li key={f.step} className="relative flex gap-4 pb-4 last:pb-0">
                                            {i < MANUAL_FLOW.length - 1 && <span className="absolute bottom-0 left-[13px] top-7 w-px bg-gray-200" />}
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-xs font-semibold text-white">{bn(i + 1)}</span>
                                            <p><span className="font-semibold text-gray-900">{f.step}</span><br />{f.text}</p>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        </>
                    )}

                    {parts.map((g) => (
                        <section key={g.title} className="space-y-4">
                            <h2 className="text-xl font-semibold text-gray-900">{g.title}</h2>
                            {g.pages.map(({ p, no }) => <MenuCard key={p.href} p={p} no={no} />)}
                        </section>
                    ))}
                    {!parts.length && <p className={CARD}>&ldquo;{q}&rdquo; দিয়ে কিছু পাওয়া যায়নি। মেনুর নাম লিখে দেখুন, যেমন Orders।</p>}

                    {!term && (
                        <>
                            <section className={CARD}>
                                <h2 className={H2}>কার কী কাজ</h2>
                                <dl className="divide-y divide-gray-100">
                                    {MANUAL_ROLES.map((r) => (
                                        <div key={r.role} className="grid gap-1 py-3 sm:grid-cols-[150px_minmax(0,1fr)]">
                                            <dt className="font-semibold text-gray-900">{r.role}</dt><dd>{r.text}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                            <section className={CARD}><h2 className={H2}>যা এখনো চালু হয়নি</h2><Bullets items={MANUAL_PENDING} /></section>
                        </>
                    )}
                </div>
            </div>
            <iframe ref={frame} title="Documentation for printing" className="pointer-events-none fixed bottom-0 right-0 h-0 w-0 border-0" aria-hidden="true" />
        </div>
    );
}
