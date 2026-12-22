"use client";

/**
 * Small pieces shared by the Vendors pages: the date-range picker, the money tiles and
 * the vendor badge. Flat and light, small corners, as on the rest of the order desk.
 */
import React from 'react';
import { cx, taka } from '@/components/admin/ui';

export const BOX = 'h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[var(--color-primary)]';
export const LABEL = 'mb-1 block text-xs font-medium text-gray-500';

/** Today in Dhaka, YYYY-MM-DD. */
export const todayDhaka = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
const shift = (day: string, days: number) => new Date(new Date(`${day}T00:00:00Z`).getTime() + days * 864e5).toISOString().slice(0, 10);

export const RANGES = [
    { value: 'all', label: 'All time' },
    { value: 'today', label: 'Today' },
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
    { value: 'this_month', label: 'This month' },
    { value: 'last_month', label: 'Last month' },
    { value: 'custom', label: 'Custom dates' },
];

/** A preset → { from, to } as Dhaka days ('' = open end). */
export function rangeDays(preset: string, from: string, to: string): { from: string; to: string } {
    const t = todayDhaka();
    switch (preset) {
        case 'today': return { from: t, to: t };
        case '7d': return { from: shift(t, -6), to: t };
        case '30d': return { from: shift(t, -29), to: t };
        case 'this_month': return { from: `${t.slice(0, 7)}-01`, to: t };
        case 'last_month': {
            const first = `${t.slice(0, 7)}-01`;
            const end = shift(first, -1);
            return { from: `${end.slice(0, 7)}-01`, to: end };
        }
        case 'custom': return { from, to };
        default: return { from: '', to: '' };
    }
}

export function RangePicker({ preset, from, to, onPreset, onFrom, onTo }: {
    preset: string; from: string; to: string;
    onPreset: (v: string) => void; onFrom: (v: string) => void; onTo: (v: string) => void;
}) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            <select value={preset} onChange={(e) => onPreset(e.target.value)} className={cx(BOX, 'pr-8')} aria-label="Dates">
                {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            {preset === 'custom' && (
                <>
                    <input type="date" value={from} onChange={(e) => onFrom(e.target.value)} className={BOX} aria-label="From" />
                    <span className="text-sm text-gray-400">to</span>
                    <input type="date" value={to} onChange={(e) => onTo(e.target.value)} className={BOX} aria-label="To" />
                </>
            )}
        </div>
    );
}

/** One figure on a very light flat colour. */
export function MoneyTile({ label, value, hint, tint = 'gray' }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tint?: 'gray' | 'blue' | 'amber' | 'green' | 'violet' }) {
    const bg = { gray: 'bg-gray-50', blue: 'bg-blue-50/60', amber: 'bg-amber-50/70', green: 'bg-emerald-50/70', violet: 'bg-violet-50/60' }[tint];
    return (
        <div className={cx('rounded-md border border-gray-200/80 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]', bg)}>
            <p className="text-xs font-medium text-gray-500">{label}</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight text-gray-900">{value}</p>
            {hint && <p className="mt-0.5 text-xs text-gray-500">{hint}</p>}
        </div>
    );
}

export function VendorBadge({ name, color, className }: { name?: string; color?: string; className?: string }) {
    if (!name) return <span className={cx('inline-flex items-center rounded px-2 py-0.5 text-xs font-medium bg-gray-100 text-gray-600', className)}>Karmo</span>;
    return (
        <span
            className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium', className)}
            style={{ background: `${color || '#4F46E5'}14`, color: color || '#4F46E5' }}
        >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: color || '#4F46E5' }} />
            {name}
        </span>
    );
}

export const fmtDay = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }) : '';

/** A stored moment → the Dhaka day for a date box. */
export const toDayInput = (d?: string | null) => (d ? new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10) : '');

export { taka };
