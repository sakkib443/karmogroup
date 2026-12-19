"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuCheck, LuCopy, LuTriangleAlert } from 'react-icons/lu';
import { useAppSelector } from '@/redux';
import { NEW_ACCOUNT_FLAG } from './gateways';

const TONES = {
    done: 'bg-[#16a34a] text-white ring-8 ring-[#16a34a]/12',
    wait: 'bg-amber-50 text-amber-600',
    bad: 'bg-red-50 text-red-600',
    plain: 'bg-ink/[0.05] text-ink/60',
};

/** The order number, big enough to read out on the phone, with a copy button. */
export function OrderNumber({ value }: { value: string }) {
    const [copied, setCopied] = useState(false);
    const copy = () => {
        navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
    };
    return (
        <span className="inline-flex items-center gap-4 rounded-sm border border-ink/15 py-2.5 pl-5 pr-2.5 text-left">
            <span>
                <span className="block text-[13px] text-ink/55">Order number</span>
                <span className="block text-xl font-bold tabular-nums tracking-wide text-ink">{value}</span>
            </span>
            <button type="button" onClick={copy} className="inline-flex h-10 items-center gap-2 rounded-sm bg-ink/[0.05] px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-ink/10">
                {copied ? <><LuCheck size={16} /> Copied</> : <><LuCopy size={16} /> Copy</>}
            </button>
        </span>
    );
}

/** The page after an order or a payment: the message in the middle, the order's details under it. */
export default function ResultShell({ tone = 'plain', icon, heading, orderNo, rows = [], demo, children, footer, details }: {
    tone?: keyof typeof TONES; icon?: React.ReactNode; heading: string;
    /** Shown large with a copy button. */
    orderNo?: string;
    rows?: [string, React.ReactNode][];
    demo?: string; children?: React.ReactNode; footer?: React.ReactNode; details?: React.ReactNode;
}) {
    const [newAccount, setNewAccount] = useState(false);
    useEffect(() => {
        try { setNewAccount(Boolean(sessionStorage.getItem(NEW_ACCOUNT_FLAG))); } catch { /* no note then */ }
    }, []);
    const shown = rows.filter(([, v]) => v !== undefined && v !== null && v !== '');

    return (
        <div className="bg-white px-5 pb-20 pt-12 sm:px-8 sm:pt-16 lg:pb-28">
            <div className="mx-auto max-w-[640px] text-center">
                <span className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${TONES[tone]}`}>
                    {icon || <LuCheck size={42} strokeWidth={2.6} />}
                </span>
                <h1 className="mt-7 text-[28px] font-bold leading-tight tracking-tight text-ink [text-wrap:balance] sm:text-[36px]">{heading}</h1>
                <div className="mx-auto mt-3 max-w-[520px] text-base leading-relaxed text-ink/65">{children}</div>

                {orderNo ? <div className="mt-7"><OrderNumber value={orderNo} /></div> : null}

                {demo ? (
                    <p className="mx-auto mt-6 flex max-w-md items-center justify-center gap-2 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800">
                        <LuTriangleAlert size={15} className="shrink-0" /> <span><b className="font-bold">Demo payment.</b> {demo}</span>
                    </p>
                ) : null}

                {shown.length > 0 ? (
                    <dl className="mx-auto mt-6 max-w-md divide-y divide-ink/8 rounded-sm border border-ink/12 text-left text-sm">
                        {shown.map(([k, v]) => (
                            <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3">
                                <dt className="shrink-0 text-ink/55">{k}</dt>
                                <dd className="min-w-0 break-words text-right font-semibold text-ink">{v}</dd>
                            </div>
                        ))}
                    </dl>
                ) : null}

                {footer ? <div className="mx-auto mt-7 max-w-md">{footer}</div> : null}

                {newAccount ? (
                    <p className="mx-auto mt-6 max-w-md text-[13px] leading-relaxed text-ink/60">
                        We opened an account for you so you can follow your orders. Your phone number is your password; change it when you can.
                    </p>
                ) : null}
            </div>
            {details ? <div className="mx-auto mt-12 max-w-[1200px] sm:mt-14">{details}</div> : null}
        </div>
    );
}

/** After an unfinished payment: there is no order to track, the things are still in the bag. */
export function NoOrderLinks() {
    const base = 'inline-flex h-12 flex-1 items-center justify-center rounded-sm border border-ink/15 bg-white px-6 text-[15px] font-semibold text-ink transition-colors hover:border-ink/40';
    return (
        <div className="flex flex-col gap-3 sm:flex-row [&>a]:flex-none sm:[&>a]:flex-1">
            <Link href="/cart" className={base}>Back to my bag</Link>
            <Link href="/" className={base}>Continue shopping</Link>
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
    const base = 'inline-flex h-12 flex-1 items-center justify-center rounded-sm px-6 text-[15px] font-semibold transition-colors';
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
