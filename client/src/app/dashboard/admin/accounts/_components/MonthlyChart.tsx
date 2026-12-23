"use client";

import React, { useState } from 'react';
import { Segmented, cx } from '@/components/admin/ui';
import type { AccountsMonth } from '@/redux/api/accountsApi';
import { compactTaka, fmtMonth, money } from './format';
import { Panel } from './shared';

const SERIES = [
    { key: 'netSale', label: 'Net sale', cls: 'bg-[var(--color-primary)]' },
    { key: 'profit', label: 'Total value', cls: 'bg-emerald-500' },
] as const;

function niceMax(v: number) {
    if (v <= 0) return 1;
    const p = 10 ** Math.floor(Math.log10(v));
    for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
}

/** Net sale against profit, month by month; hover a month for its costs. The table has every figure. */
export default function MonthlyChart({ months, loading }: { months: AccountsMonth[]; loading?: boolean }) {
    const [view, setView] = useState<'chart' | 'table'>('chart');
    const [active, setActive] = useState<number | null>(null);
    const top = niceMax(Math.max(0, ...months.map((m) => Math.max(m.netSale, m.profit))));
    const pct = (v: number) => (v > 0 ? `${Math.max(1.5, (v / top) * 100)}%` : '0%');
    const shown = months[active ?? months.length - 1];
    const TH = 'border-b border-gray-200 pb-2 pl-3 text-right text-xs font-medium text-gray-500 first:pl-0 first:text-left';
    const TD = 'py-2 pl-3 text-right tabular-nums first:pl-0 first:text-left';

    return (
        <Panel title="Month by month" description="Bangladesh time"
            actions={<Segmented value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} />}>
            {loading ? <div className="h-[220px] animate-pulse rounded bg-gray-50" />
                : !months.length || months.every((m) => !m.netSale && !m.profit) ? (
                    <p className="py-12 text-center text-sm text-gray-500">No sales in these months.</p>
                ) : view === 'chart' ? (
                    <>
                        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                            {SERIES.map((s) => <span key={s.key} className="inline-flex items-center gap-1.5"><span className={cx('h-2.5 w-2.5 rounded-sm', s.cls)} />{s.label}</span>)}
                        </div>
                        <div className="relative h-[200px]" onMouseLeave={() => setActive(null)}>
                            {[1, 0.5].map((x) => (
                                <div key={x} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-gray-100" style={{ bottom: `${x * 100}%` }}>
                                    <span className="absolute left-0 top-0 -translate-y-1/2 bg-white pr-1 text-[10px] tabular-nums text-gray-400">{compactTaka(top * x)}</span>
                                </div>
                            ))}
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-gray-200" />
                            <div className="absolute inset-y-0 left-11 right-0 flex items-end gap-1 sm:gap-2">
                                {months.map((m, i) => (
                                    <button key={m.month} type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}
                                        aria-label={`${fmtMonth(m.month, true)}: net sale ${money(m.netSale)}, total value ${money(m.profit)}`}
                                        className={cx('flex h-full flex-1 items-end justify-center gap-0.5 rounded-sm outline-none', active === i && 'bg-gray-50')}>
                                        <span className="w-full max-w-[18px] rounded-t-sm bg-[var(--color-primary)]" style={{ height: pct(m.netSale) }} />
                                        <span className="w-full max-w-[18px] rounded-t-sm bg-emerald-500" style={{ height: pct(m.profit) }} />
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="ml-11 mt-1 flex gap-1 sm:gap-2">
                            {months.map((m) => <span key={m.month} className="flex-1 text-center text-[10px] text-gray-400">{fmtMonth(m.month)}</span>)}
                        </div>
                        {shown && (
                            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-gray-100 pt-3 sm:grid-cols-5">
                                <div><dt className="text-xs text-gray-500">{fmtMonth(shown.month, true)} · net sale</dt><dd className="text-sm font-semibold tabular-nums">{money(shown.netSale)}</dd></div>
                                <div><dt className="text-xs text-gray-500">Courier</dt><dd className="text-sm font-semibold tabular-nums">{money(shown.courier)}</dd></div>
                                <div><dt className="text-xs text-gray-500">Gateway</dt><dd className="text-sm font-semibold tabular-nums">{money(shown.gateway)}</dd></div>
                                <div><dt className="text-xs text-gray-500">Commission</dt><dd className="text-sm font-semibold tabular-nums">{money(shown.commission)}</dd></div>
                                <div><dt className="text-xs text-gray-500">Total value</dt><dd className={cx('text-sm font-semibold tabular-nums', shown.profit < 0 ? 'text-red-600' : 'text-emerald-700')}>{money(shown.profit)}</dd></div>
                            </dl>
                        )}
                    </>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[520px] text-sm text-gray-700">
                            <thead><tr>{['Month', 'Net sale', 'Courier', 'Gateway', 'Commission', 'Total value'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
                            <tbody>{[...months].reverse().map((m) => (
                                <tr key={m.month} className="border-b border-gray-100 last:border-0">
                                    <td className={TD}>{fmtMonth(m.month, true)}</td><td className={TD}>{money(m.netSale)}</td><td className={TD}>{money(m.courier)}</td>
                                    <td className={TD}>{money(m.gateway)}</td><td className={TD}>{money(m.commission)}</td>
                                    <td className={cx(TD, 'font-semibold', m.profit < 0 ? 'text-red-600' : 'text-gray-900')}>{money(m.profit)}</td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </div>
                )}
        </Panel>
    );
}
