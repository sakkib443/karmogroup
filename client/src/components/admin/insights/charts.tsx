"use client";

/** Horizontal bars and small columns, for Analytics. */
import React from 'react';
import Link from 'next/link';
import { cx, taka } from '@/components/admin/ui';

const n = (v: unknown) => Number(v || 0).toLocaleString('en-IN');

/** Horizontal bars: label, orders, value and share of the largest. */
export function Bars({ rows, empty = 'Nothing in this period.', money = true }: {
    rows: { key: string; label: React.ReactNode; n: number; value?: number; color?: string; sub?: React.ReactNode; href?: string; onClick?: () => void; active?: boolean }[];
    empty?: string; money?: boolean;
}) {
    if (!rows.length) return <p className="py-8 text-center text-sm text-gray-400">{empty}</p>;
    const max = Math.max(...rows.map((r) => (money && r.value !== undefined ? r.value : r.n)), 1);
    const total = rows.reduce((a, r) => a + (money && r.value !== undefined ? r.value : r.n), 0) || 1;
    return (
        <ul className="space-y-3">
            {rows.map((r) => {
                const v = money && r.value !== undefined ? r.value : r.n;
                const body = (
                    <>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="min-w-0 truncate font-medium text-gray-800">{r.label}{r.sub && <span className="ml-1.5 text-xs font-normal text-gray-400">{r.sub}</span>}</span>
                            <span className="shrink-0 tabular-nums text-gray-600">
                                <b className="font-semibold text-gray-900">{n(r.n)}</b> {r.n === 1 ? 'order' : 'orders'}
                                {money && r.value !== undefined && <> · {taka(r.value)}</>}
                                <span className="ml-1.5 text-xs text-gray-400">{Math.round((v / total) * 100)}%</span>
                            </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
                            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(2, (v / max) * 100)}%`, background: r.color || '#d44348' }} />
                        </div>
                    </>
                );
                return (
                    <li key={r.key}>
                        {r.href ? <Link href={r.href} className="block rounded-lg hover:bg-gray-50">{body}</Link>
                            : r.onClick ? (
                                <button type="button" onClick={r.onClick} aria-pressed={!!r.active}
                                    className={cx('block w-full rounded-lg px-1.5 py-1 text-left transition hover:bg-gray-50', r.active && 'bg-sky-50 ring-1 ring-sky-200')}>
                                    {body}
                                </button>
                            ) : body}
                    </li>
                );
            })}
        </ul>
    );
}

/** Small column chart (hours of the day, days of the week). */
export function Columns({ values, labels, every = 1 }: { values: number[]; labels: string[]; every?: number }) {
    const max = Math.max(...values, 1);
    const peak = values.indexOf(Math.max(...values));
    return (
        <div>
            <div className="flex h-36 items-end gap-[3px]">
                {values.map((v, i) => (
                    <div key={i} className="group relative flex h-full flex-1 items-end">
                        <div className={cx('w-full rounded-t transition-colors', i === peak && v ? 'bg-[#d44348]' : 'bg-[#d44348]/30 group-hover:bg-[#d44348]/60')}
                            style={{ height: `${v ? Math.max(4, (v / max) * 100) : 0}%` }} />
                        <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-gray-900 px-1.5 py-0.5 text-[10px] text-white group-hover:block">
                            {labels[i]}: {n(v)}
                        </span>
                    </div>
                ))}
            </div>
            <div className="mt-1.5 flex gap-[3px] text-[10px] text-gray-400">
                {labels.map((l, i) => <span key={i} className="flex-1 text-center">{i % every === 0 ? l : ''}</span>)}
            </div>
        </div>
    );
}

/** 0 → "12a", 15 → "3p". */
export const hourLabel = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);
