"use client";

import React, { useState } from 'react';
import { cx } from '@/components/admin/ui';
import { FOCUS, plural } from './careerUi';

const label = (d: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

/** Applications a day for 30 days. Point at (or tab to) a day for its number. */
export default function ApplicationsChart({ daily }: { daily: { date: string; n: number }[] }) {
    const [at, setAt] = useState<number | null>(null);
    const total = daily.reduce((s, d) => s + d.n, 0);
    const peak = Math.max(0, ...daily.map((d) => d.n));
    // An even top, so the half line is a whole number of people.
    const top = Math.max(2, peak + (peak % 2));
    const shown = at === null ? null : daily[at];
    return (
        <>
            <p className="mb-3 text-sm text-gray-600" aria-live="polite">
                {shown ? <><b className="font-semibold text-gray-900">{plural(shown.n, 'application')}</b> on {label(shown.date, { weekday: 'short', day: 'numeric', month: 'short' })}</>
                    : <><b className="font-semibold text-gray-900">{plural(total, 'application')}</b> in 30 days</>}
            </p>
            <div className="relative h-36 pl-7" onMouseLeave={() => setAt(null)}>
                {[1, 0.5, 0].map((x) => (
                    <div key={x} className={cx('pointer-events-none absolute inset-x-0 border-t', x ? 'border-dashed border-gray-100' : 'border-gray-200')} style={{ bottom: `${x * 100}%` }}>
                        {x > 0 && <span className="absolute left-0 top-0 -translate-y-1/2 bg-white pr-1 text-[10px] tabular-nums text-gray-400">{top * x}</span>}
                    </div>
                ))}
                <div className="relative flex h-full items-end gap-px sm:gap-0.5">
                    {daily.map((d, i) => (
                        <button key={d.date} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}
                            aria-label={`${label(d.date)}: ${plural(d.n, 'application')}`}
                            className={cx('flex h-full min-w-0 flex-1 items-end justify-center rounded-sm', FOCUS, at === i && 'bg-gray-50')}>
                            <span className={cx('w-full max-w-[14px] rounded-t-sm transition-colors', at === i ? 'bg-[var(--color-primary-dark)]' : 'bg-[var(--color-primary)]')} style={{ height: d.n ? `${(d.n / top) * 100}%` : 0 }} />
                        </button>
                    ))}
                </div>
            </div>
            <div className="mt-1.5 flex justify-between pl-7 text-[11px] text-gray-400">
                {[0, 10, 20, 29].map((i) => daily[i] && <span key={i}>{i === 29 ? 'Today' : label(daily[i].date)}</span>)}
            </div>
        </>
    );
}
