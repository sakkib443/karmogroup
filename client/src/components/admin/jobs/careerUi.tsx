"use client";

/**
 * Pieces every Career (hiring) page shares: the tabs, stage names and colours, Bangladesh
 * dates, links that open the person's own phone / WhatsApp / mail app, and the loading,
 * empty, error and "are you sure" boxes. White, flat, small corners, like Accounts and Vendors.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LuInbox, LuRefreshCw, LuStar, LuTriangleAlert } from 'react-icons/lu';
import { Btn, Modal, cx, type Tone } from '@/components/admin/ui';
import type { Interview, InterviewMode, Outcome, Stage } from '@/redux/api/jobApi';

export const J = '/dashboard/admin/jobs';

/* ─── Look ───────────────────────────────────────────────── */

export const BOX = 'h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.10)] disabled:bg-gray-50 disabled:text-gray-400';
export const AREA = 'w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.10)]';
export const PANEL = 'rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_16px_-10px_rgba(16,24,40,0.1)]';
export const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--color-primary-rgb),0.35)]';
/** Btn at this section's corner size. */
export const SQ = '!rounded-md';

export function Head({ title, subtitle, actions }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
    return (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
                <h1 className="text-lg font-semibold tracking-tight text-gray-900 sm:text-xl">{title}</h1>
                {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function Section({ title, hint, actions, children, className }: {
    title: React.ReactNode; hint?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
    return (
        <section className={cx('min-w-0 p-4', PANEL, className)}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                    {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
                </div>
                {actions}
            </div>
            {children}
        </section>
    );
}

const TABS = [
    { href: `${J}/overview`, label: 'Overview' },
    { href: J, label: 'Job posts' },
    { href: `${J}/applications`, label: 'Applications' },
    { href: `${J}/interviews`, label: 'Interviews' },
];

/** Across the top of every Career page. Writing or editing a post counts as "Job posts". */
export function CareerTabs() {
    const path = (usePathname() || '').replace('/dashboard/super-admin', '/dashboard/admin');
    const other = [0, 2, 3].find((i) => path.startsWith(TABS[i].href));
    const active = other ?? 1;
    return (
        <nav aria-label="Career" className="mb-4 flex w-full gap-1 overflow-x-auto rounded-md border border-gray-200 bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:w-fit">
            {TABS.map((t, i) => (
                <Link key={t.href} href={t.href} aria-current={i === active ? 'page' : undefined}
                    className={cx('whitespace-nowrap rounded px-3 py-1.5 text-sm font-medium transition', FOCUS,
                        i === active ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900')}>
                    {t.label}
                </Link>
            ))}
        </nav>
    );
}

/* ─── Stages ─────────────────────────────────────────────── */

export const STAGES: { value: Stage; label: string; tone: Tone; dot: string; tint: string }[] = [
    { value: 'new', label: 'New', tone: 'sky', dot: 'bg-sky-500', tint: 'bg-sky-50/50' },
    { value: 'shortlisted', label: 'Shortlisted', tone: 'indigo', dot: 'bg-indigo-500', tint: 'bg-indigo-50/40' },
    { value: 'interview', label: 'Interview', tone: 'amber', dot: 'bg-amber-500', tint: 'bg-amber-50/50' },
    { value: 'offered', label: 'Offered', tone: 'purple', dot: 'bg-violet-500', tint: 'bg-violet-50/40' },
    { value: 'hired', label: 'Hired', tone: 'green', dot: 'bg-emerald-500', tint: 'bg-emerald-50/50' },
    { value: 'rejected', label: 'Rejected', tone: 'gray', dot: 'bg-gray-400', tint: 'bg-gray-50' },
];
export const stageOf = (v?: string) => STAGES.find((s) => s.value === v) || STAGES[0];
export const STAGE_OPTIONS = STAGES.map((s) => ({ value: s.value as string, label: s.label }));

export const MODES: { value: InterviewMode; label: string }[] = [
    { value: 'in_person', label: 'In person' }, { value: 'phone', label: 'By phone' }, { value: 'online', label: 'Online' },
];
export const modeLabel = (m?: string) => MODES.find((x) => x.value === m)?.label || '';
export const OUTCOMES: { value: Exclude<Outcome, ''>; label: string; tone: Tone }[] = [
    { value: 'passed', label: 'Passed', tone: 'green' }, { value: 'not_passed', label: 'Not passed', tone: 'red' }, { value: 'no_show', label: 'Did not come', tone: 'amber' },
];
export const outcomeOf = (o?: string) => OUTCOMES.find((x) => x.value === o);

/* ─── Bangladesh days ────────────────────────────────────── */

const TZ = 'Asia/Dhaka';
export const ymdOf = (d: string | number | Date) => new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10);
export const todayYmd = () => ymdOf(Date.now());
/** Days from today to that day: 0 today, 1 tomorrow, -1 yesterday. */
export const daysFromToday = (d: string | Date) => Math.round((Date.parse(ymdOf(d)) - Date.parse(todayYmd())) / 864e5);
export const fmtDay = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }) : '');
export const fmtWeekday = (d: string) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
export const fmtTime = (d: string) => new Date(d).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
/** "15:30" for a time box. */
export const timeOf = (d: string) => new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(11, 16);
/** "Today", "3 days ago", then the date. */
export const ago = (d: string) => {
    const n = -daysFromToday(d);
    return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? `${n} days ago` : fmtDay(d);
};
/** A deadline in words, red when it has passed, amber when it is near. */
export const deadlineText = (d?: string | null): { text: string; cls: string } | null => {
    if (!d) return null;
    const n = daysFromToday(d);
    if (n < 0) return { text: 'Deadline passed', cls: 'text-red-600' };
    if (n === 0) return { text: 'Closes today', cls: 'text-red-600' };
    return { text: n === 1 ? '1 day left' : `${n} days left`, cls: n <= 7 ? 'text-amber-700' : 'text-gray-500' };
};
/** The next interview still waiting for a result (or the last one held). */
export const mainInterview = (list?: Interview[]) => {
    const open = (list || []).filter((i) => !i.outcome).sort((a, b) => a.at.localeCompare(b.at));
    return open[0] || [...(list || [])].sort((a, b) => b.at.localeCompare(a.at))[0];
};

export const num = (n?: number | null) => Number(n || 0).toLocaleString('en-IN');
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const years = (n?: number | null) => (n === null || n === undefined ? '' : n === 0 ? 'Fresher' : `${n} yr${n === 1 ? '' : 's'}`);
export const errorText = (e: unknown, fallback = 'Something went wrong. Try again in a moment.') => {
    const x = e as { data?: { message?: string }; message?: string };
    return x?.data?.message || fallback;
};

/* ─── Links ──────────────────────────────────────────────── */

/** Applicants type their own links: only real web addresses open. */
export const webUrl = (u?: string) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : u && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(u.trim()) ? `https://${u.trim()}` : '');
/** 01711… / +880 1711… → 8801711… for wa.me */
export const waNumber = (phone?: string) => {
    const d = String(phone || '').replace(/\D/g, '').replace(/^00/, '');
    return d.startsWith('880') ? d : d.startsWith('0') ? `88${d}` : d.length === 10 && d.startsWith('1') ? `880${d}` : d;
};

/* ─── Small parts ────────────────────────────────────────── */

export function Avatar({ name, src, size = 32 }: { name: string; src?: string; size?: number }) {
    const [bad, setBad] = useState(false);
    const url = webUrl(src);
    const initials = name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    const box = { width: size, height: size };
    // A plain img: photos come from any host the upload used.
    // eslint-disable-next-line @next/next/no-img-element
    if (url && !bad) return <img src={url} alt="" style={box} onError={() => setBad(true)} className="shrink-0 rounded-md border border-gray-200 object-cover" />;
    return <span aria-hidden style={box} className="flex shrink-0 items-center justify-center rounded-md bg-gray-100 text-[11px] font-semibold text-gray-600">{initials || '?'}</span>;
}

export function Rating({ value = 0, onChange, size = 14 }: { value?: number; onChange?: (n: number) => void; size?: number }) {
    const star = (n: number) => <LuStar size={size} className={n <= value ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />;
    if (!onChange) return value ? <span className="inline-flex" role="img" aria-label={`${value} of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => <React.Fragment key={n}>{star(n)}</React.Fragment>)}</span> : null;
    return (
        <span className="inline-flex items-center" role="group" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => onChange(n === value ? 0 : n)} aria-pressed={n === value}
                    aria-label={n === value ? 'Clear the rating' : `${n} star${n > 1 ? 's' : ''}`} className={cx('rounded p-1 hover:bg-gray-100', FOCUS)}>{star(n)}</button>
            ))}
        </span>
    );
}

export function Failed({ onRetry, what = 'this page' }: { onRetry: () => void; what?: string }) {
    return (
        <div role="alert" className="flex flex-col items-center gap-2 rounded-md border border-red-200 bg-red-50/50 px-4 py-10 text-center">
            <LuTriangleAlert size={20} className="text-red-500" />
            <p className="text-sm text-gray-700">Could not load {what}.</p>
            <Btn className={SQ} icon={<LuRefreshCw size={14} />} onClick={onRetry}>Try again</Btn>
        </div>
    );
}

export function Empty({ title, children, action, icon }: { title: string; children?: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
            <span className="mb-1 text-gray-300">{icon || <LuInbox size={24} />}</span>
            <p className="text-sm font-medium text-gray-800">{title}</p>
            {children && <p className="max-w-sm text-sm text-gray-500">{children}</p>}
            {action && <div className="mt-3">{action}</div>}
        </div>
    );
}

export const Bones = ({ rows = 4, h = 'h-20' }: { rows?: number; h?: string }) => (
    <div className="space-y-2.5" aria-busy="true" aria-label="Loading">
        {Array.from({ length: rows }, (_, i) => <div key={i} className={cx('animate-pulse rounded-md bg-gray-100', h)} />)}
    </div>
);

export type Ask = { title: string; text: React.ReactNode; yes: string; danger?: boolean; run: () => Promise<unknown> | void };

/** "Are you sure?" The box stays open while it works, so nothing is pressed twice. */
export function Confirm({ ask, onClose }: { ask: Ask | null; onClose: () => void }) {
    const [busy, setBusy] = useState(false);
    if (!ask) return null;
    const go = async () => {
        setBusy(true);
        try { await ask.run(); } finally { setBusy(false); onClose(); }
    };
    return (
        <Modal open onClose={() => { if (!busy) onClose(); }} title={ask.title} width="max-w-md !rounded-md"
            footer={<>
                <Btn className={SQ} onClick={onClose} disabled={busy} autoFocus>Go back</Btn>
                <Btn className={SQ} variant={ask.danger ? 'danger' : 'primary'} onClick={go} disabled={busy}>{busy ? 'Working…' : ask.yes}</Btn>
            </>}>
            <div className="space-y-2 text-sm text-gray-600">{ask.text}</div>
        </Modal>
    );
}

export function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
    return v;
}
