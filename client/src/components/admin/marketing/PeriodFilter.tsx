"use client";

/**
 * The Tracking report's "Filter" button: a small menu with every period the report can
 * show, and a date range (from – to) at the bottom. Today / 7 days / 30 days are also the
 * quick buttons beside it.
 */
import { useEffect, useRef, useState } from 'react';
import { LuSlidersHorizontal, LuCheck, LuChevronDown } from 'react-icons/lu';
import { cx } from '@/components/admin/ui';
import type { TrackingPeriod } from '@/redux/api/trackingApi';

export const PERIODS: { value: TrackingPeriod; label: string }[] = [
    { value: '1', label: 'Today' },
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
    { value: 'month', label: 'This month' },
    { value: '180', label: 'Last 6 months' },
    { value: '365', label: 'Last 1 year' },
    { value: 'all', label: 'Lifetime' },
];
const QUICK: TrackingPeriod[] = ['1', '7', '30'];
/** Today in Dhaka, YYYY-MM-DD. */
const today = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
const short = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });

export interface PeriodValue { period: TrackingPeriod; from?: string; to?: string }

export default function PeriodFilter({ value, onChange }: { value: PeriodValue; onChange: (v: PeriodValue) => void }) {
    const [open, setOpen] = useState(false);
    const [from, setFrom] = useState(value.from || '');
    const [to, setTo] = useState(value.to || '');
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return undefined;
        const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
    }, [open]);

    // A period the quick buttons don't have shows its name on the button, in red.
    const label = value.period === 'custom' && value.from && value.to
        ? (value.from === value.to ? short(value.from) : `${short(value.from)} – ${short(value.to)}`)
        : QUICK.includes(value.period) ? null : PERIODS.find((p) => p.value === value.period)?.label;
    const max = today();
    const ready = from && to && from <= to && to <= max;

    return (
        <div ref={box} className="relative">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
                className={cx('inline-flex h-[34px] items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition',
                    label ? 'border-[#d44348] bg-[#d44348] text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:text-gray-900')}>
                <LuSlidersHorizontal size={14} />
                {label || 'Filter'}
                <LuChevronDown size={14} className={cx('transition-transform', open && 'rotate-180')} />
            </button>
            {open && (
                <div role="menu" className="absolute right-0 z-30 mt-1.5 w-64 overflow-hidden rounded-md border border-gray-200 bg-white py-1 shadow-[0_12px_28px_-12px_rgba(16,24,40,0.3)]">
                    {PERIODS.map((p, i) => (
                        <button key={p.value} type="button" role="menuitemradio" aria-checked={value.period === p.value}
                            onClick={() => { onChange({ period: p.value }); setOpen(false); }}
                            className={cx('flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-gray-50',
                                value.period === p.value ? 'font-semibold text-[#d44348]' : 'text-gray-700',
                                i === 3 && 'border-t border-gray-100')}>
                            {p.label}
                            {value.period === p.value && <LuCheck size={14} />}
                        </button>
                    ))}
                    {/* From – to */}
                    <div className="mt-1 border-t border-gray-100 px-3 pb-2 pt-2.5">
                        <p className={cx('mb-2 text-sm', value.period === 'custom' ? 'font-semibold text-[#d44348]' : 'text-gray-700')}>Date range</p>
                        <div className="grid grid-cols-2 gap-2">
                            <label className="text-[11px] font-medium text-gray-500">From
                                <input type="date" value={from} max={to || max} onChange={(e) => setFrom(e.target.value)}
                                    className="mt-0.5 block w-full rounded-md border border-gray-200 px-2 py-1.5 text-xs text-gray-800 focus:border-gray-400 focus:outline-none" />
                            </label>
                            <label className="text-[11px] font-medium text-gray-500">To
                                <input type="date" value={to} min={from || undefined} max={max} onChange={(e) => setTo(e.target.value)}
                                    className="mt-0.5 block w-full rounded-md border border-gray-200 px-2 py-1.5 text-xs text-gray-800 focus:border-gray-400 focus:outline-none" />
                            </label>
                        </div>
                        <button type="button" disabled={!ready}
                            onClick={() => { onChange({ period: 'custom', from, to }); setOpen(false); }}
                            className="mt-2 h-8 w-full rounded-md bg-[#d44348] text-xs font-semibold text-white transition hover:bg-[#c22f3d] disabled:cursor-not-allowed disabled:opacity-40">
                            Apply
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
