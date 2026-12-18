"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuTriangleAlert } from 'react-icons/lu';
import { useAppSelector } from '@/redux';
import { ShopHeader, LeafRule, TrustRow, SealIcon } from '@/components/karmo/shop/ShopChrome';
import { NEW_ACCOUNT_FLAG } from './gateways';

const TONES = {
    done: 'bg-brand text-white shadow-[0_14px_30px_-12px_rgba(212,67,72,0.8)]',
    wait: 'bg-amber-50 text-amber-600',
    bad: 'bg-red-50 text-red-600',
    plain: 'bg-[#f5f3ef] text-ink/60',
};

/** The page after an order or a payment: header band, one centred card, the trust row. */
export default function ResultShell({ eyebrow, title, accent, tone = 'plain', icon, heading, rows = [], demo, children, footer }: {
    eyebrow: string; title: string; accent?: string;
    tone?: keyof typeof TONES; icon?: React.ReactNode; heading: string;
    rows?: [string, React.ReactNode][];
    demo?: string; children?: React.ReactNode; footer?: React.ReactNode;
}) {
    const [newAccount, setNewAccount] = useState(false);
    useEffect(() => {
        try { setNewAccount(Boolean(sessionStorage.getItem(NEW_ACCOUNT_FLAG))); } catch { /* no note then */ }
    }, []);
    const shown = rows.filter(([, v]) => v !== undefined && v !== null && v !== '');

    return (
        <div className="min-h-screen bg-gray-50 pb-20">
            <ShopHeader eyebrow={eyebrow} title={title} accent={accent} step={3} />
            <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 md:px-10 lg:px-12 py-8 sm:py-12 lg:py-16">
                <div className="mx-auto max-w-2xl rounded-md border border-ink/10 bg-white px-5 py-10 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:px-10 sm:py-12">
                    <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-md ${TONES[tone]}`}>
                        {icon || <SealIcon className="h-11 w-11" accent="#ffffff" />}
                    </span>
                    <h2 className="display mt-6 text-[1.45rem] font-light uppercase tracking-[0.02em] text-ink">{heading}</h2>
                    <LeafRule align="center" />

                    {demo ? (
                        <p className="mx-auto mt-5 flex max-w-md items-center justify-center gap-2 border border-amber-300 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800">
                            <LuTriangleAlert size={15} className="shrink-0" /> <span><b className="font-bold">Demo payment.</b> {demo}</span>
                        </p>
                    ) : null}

                    <div className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-ink/60">{children}</div>

                    {shown.length > 0 ? (
                        <dl className="mx-auto mt-6 max-w-md divide-y divide-ink/8 rounded-sm border border-ink/12 text-left text-sm">
                            {shown.map(([k, v]) => (
                                <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                                    <dt className="shrink-0 text-ink/50">{k}</dt>
                                    <dd className="min-w-0 break-words text-right font-semibold text-ink">{v}</dd>
                                </div>
                            ))}
                        </dl>
                    ) : null}

                    {footer ? <div className="mx-auto mt-7 max-w-md">{footer}</div> : null}

                    {newAccount ? (
                        <p className="mx-auto mt-6 max-w-md text-[13px] leading-relaxed text-ink/55">
                            We opened an account for you so you can follow this order. Your phone number is your password; change it when you can.
                        </p>
                    ) : null}

                    <div className="mx-auto mt-10 max-w-md border-t border-ink/8 pt-8">
                        <TrustRow />
                    </div>
                </div>
            </div>
        </div>
    );
}

/** "My order" for someone signed in, the public tracking page for a guest. */
export function OrderLinks({ id, orderNo, strong = true }: { id?: string; orderNo?: string; strong?: boolean }) {
    const auth = useAppSelector((s) => s.auth);
    // The server does not know who is signed in, so the first paint is the guest's on both sides.
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    const isAuthenticated = mounted && auth.isAuthenticated;
    const href = isAuthenticated
        ? `/dashboard/user/orders${id ? `/${id}` : ''}`
        : `/track${orderNo ? `?id=${encodeURIComponent(orderNo)}` : ''}`;
    const base = 'inline-flex h-12 flex-1 items-center justify-center rounded-sm px-6 text-[12px] font-bold uppercase tracking-[0.14em] transition-colors';
    const quiet = 'border border-ink/15 bg-white text-ink hover:border-ink/40';
    return (
        <div className="flex flex-col gap-3 sm:flex-row [&>a]:flex-none sm:[&>a]:flex-1">
            <Link href={href} className={`${base} ${strong ? 'bg-brand text-white hover:bg-brand-dark' : quiet}`}>
                {isAuthenticated ? 'View my order' : 'Track my order'}
            </Link>
            <Link href="/" className={`${base} ${quiet}`}>Continue shopping</Link>
        </div>
    );
}
