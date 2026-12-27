"use client";

/** The pieces Analytics and Compare are made of: switch, the ranked table and the CSV file. */
import React from 'react';
import { LuArrowDown, LuArrowUp, LuChevronDown, LuSearch, LuTrendingDown, LuTrendingUp } from 'react-icons/lu';
import { cx, taka } from '@/components/admin/ui';

export const num = (v: unknown) => Number(v || 0).toLocaleString('en-IN');
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export const ordersText = (v: number) => `${num(v)} ${v === 1 ? 'order' : 'orders'}`;

/** The highest one is solid, the rest pale, so the eye lands on it first. */
const TOP = '#d44348';
const REST = '#edb6b8';

/** ▲ 12% / ▼ 8% against the other dates. */
export function Delta({ now, before }: { now?: number; before?: number }) {
    if (now === undefined || before === undefined || (!now && !before)) return null;
    const up = now > before;
    const tone = up ? 'text-emerald-700' : 'text-red-600';
    if (!before) return <span className={cx('font-semibold', tone)}>New</span>;
    const p = Math.round(((now - before) / before) * 100);
    if (!p) return <span className="text-gray-400">No change</span>;
    return <span className={cx('inline-flex items-center gap-0.5 font-semibold', tone)}>{up ? <LuTrendingUp size={12} /> : <LuTrendingDown size={12} />}{Math.abs(p)}%</span>;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-8 text-center text-sm text-gray-400">{children}</p>;

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; label?: string }) {
    return (
        <div role="group" aria-label={label} className="inline-flex rounded-md bg-gray-100 p-0.5">
            {options.map((o) => (
                <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
                    className={cx('whitespace-nowrap rounded px-2.5 py-1 text-xs font-semibold transition', value === o.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900')}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
    return (
        <label className="block min-w-0">
            <span className="mb-1 block text-xs font-medium text-gray-500">{label}</span>
            <span className="relative block">
                <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
                    className={cx('h-9 w-full cursor-pointer appearance-none rounded-md border bg-white pl-3 pr-8 text-sm outline-none transition focus:border-gray-500',
                        value === 'all' ? 'border-gray-200 text-gray-700' : 'border-[var(--color-primary)] font-medium text-gray-900')}>
                    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <LuChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            </span>
        </label>
    );
}

export function Find({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
    return (
        <label className="relative block w-full sm:w-52">
            <LuSearch size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
                className="h-8 w-full rounded-md border border-gray-200 bg-white pl-8 pr-2 text-sm outline-none focus:border-gray-500" />
        </label>
    );
}

const Bar = ({ width, color }: { width: number; color: string }) => (
    <div className="h-1.5 overflow-hidden rounded-sm bg-gray-100">
        <div className="h-full rounded-sm" style={{ width: `${width ? Math.max(1.5, width) : 0}%`, background: color }} />
    </div>
);

/* ─── Ranked table ───────────────────────────────────────── */

export type Sort<K extends string> = { key: K; dir: 'desc' | 'asc' };
export type Col<T, K extends string> = { key: K; label: string; money?: boolean; get: (row: T) => number };

export const sortRows = <T, K extends string>(rows: T[], cols: Col<T, K>[], sort: Sort<K>) => {
    const get = cols.find((c) => c.key === sort.key)!.get;
    return [...rows].sort((a, b) => (sort.dir === 'asc' ? 1 : -1) * (get(a) - get(b)));
};

/**
 * Rows in order with the sorted number drawn as a bar. A press on a column heading sorts by
 * it; a second press turns the order round. `all` is what the bar and share are measured
 * against, so searching does not change them.
 */
export function RankTable<T, K extends string>({ rows, all = rows, cols, sort, onSort, id, name, nameLabel, extra, total, empty, start = 15, showShare = true }: {
    rows: T[]; all?: T[]; cols: Col<T, K>[]; sort: Sort<K>; onSort: (s: Sort<K>) => void;
    id: (r: T) => string; name: (r: T) => React.ReactNode; nameLabel: string;
    extra?: { label: string; cell: (r: T) => React.ReactNode }[];
    total?: number; empty: string; start?: number; showShare?: boolean;
}) {
    const [open, setOpen] = React.useState(false);
    const col = cols.find((c) => c.key === sort.key)!;
    const max = Math.max(1, ...all.map(col.get));
    const sum = total ?? all.reduce((a, r) => a + col.get(r), 0);
    if (!rows.length) return <Empty>{empty}</Empty>;
    const TH = 'whitespace-nowrap border-b border-gray-200 pb-2 text-xs font-medium text-gray-500';
    return (
        <>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead><tr className="text-left">
                        <th className={TH}><span className="block w-7">#</span></th>
                        <th className={cx(TH, 'pr-4')}>{nameLabel}</th>
                        {cols.map((c) => {
                            const on = c.key === sort.key;
                            const Arrow = on && sort.dir === 'asc' ? LuArrowUp : LuArrowDown;
                            return (
                                <th key={c.key} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className={cx(TH, 'pl-4 text-right')}>
                                    <button type="button" onClick={() => onSort({ key: c.key, dir: on && sort.dir === 'desc' ? 'asc' : 'desc' })}
                                        className={cx('inline-flex items-center gap-1 hover:text-gray-900', on && 'font-semibold text-gray-900')}>
                                        <Arrow size={12} className={on ? 'text-[var(--color-primary)]' : 'text-gray-300'} />{c.label}
                                    </button>
                                </th>
                            );
                        })}
                        {showShare && <th className={cx(TH, 'pl-4 text-right')}>Share</th>}
                        {extra?.map((x) => <th key={x.label} className={cx(TH, 'pl-4 text-right')}>{x.label}</th>)}
                    </tr></thead>
                    <tbody>{(open ? rows : rows.slice(0, start)).map((r, i) => {
                        const v = col.get(r);
                        return (
                            <tr key={id(r)} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                                <td className="py-2.5 align-top text-xs leading-5 text-gray-400">{i + 1}</td>
                                <td className="w-full min-w-[170px] py-2.5 pr-4">
                                    <div className="mb-1.5 leading-5 text-gray-900">{name(r)}</div>
                                    <Bar width={(v / max) * 100} color={v === max ? TOP : REST} />
                                </td>
                                {cols.map((c) => <td key={c.key} className={cx('whitespace-nowrap py-2.5 pl-4 text-right tabular-nums', c.key === sort.key ? 'font-semibold text-gray-900' : 'text-gray-600')}>{c.money ? taka(c.get(r)) : num(c.get(r))}</td>)}
                                {showShare && <td className="py-2.5 pl-4 text-right tabular-nums text-gray-500">{pct(v, sum)}%</td>}
                                {extra?.map((x) => <td key={x.label} className="whitespace-nowrap py-2.5 pl-4 text-right text-gray-500">{x.cell(r)}</td>)}
                            </tr>
                        );
                    })}</tbody>
                </table>
            </div>
            {rows.length > start && (
                <button type="button" onClick={() => setOpen(!open)} className="mt-3 w-full rounded-md border border-gray-200 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                    {open ? 'Show fewer' : `Show all ${num(rows.length)}`}
                </button>
            )}
        </>
    );
}
