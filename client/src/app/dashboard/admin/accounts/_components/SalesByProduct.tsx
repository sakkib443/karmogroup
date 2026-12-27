"use client";

/**
 * Accounts › Sales › By product: one row per product (+ size + who sold it) for the period,
 * with totals; sortable; Excel / PDF download. Backend: GET /accounts/products.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { LuArrowDown, LuArrowUp } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { fmtPeriod } from '../../analytics/_components/period';
import type { ReportSpec } from '@/lib/reportFile';
import { cx } from '@/components/admin/ui';
import { useGetAccountsProductsQuery, type AccountsProductRow } from '@/redux/api/accountsApi';
import { AccountsFilterBar, Note, errorText, toQuery, useFilterWords, type AccountsFilters } from './shared';
import { SalesRangeBar } from './SalesDaily';
import type { RangeState } from '../../analytics/_components/RangeBar';
import { count, money } from './format';
import { soldBy } from './SalesDaily';

type Key = keyof AccountsProductRow;
type Col = { key: Key; label: string; num?: boolean; qty?: boolean; charge?: 'courier' | 'gateway' };

const COLS: Col[] = [
    { key: 'product', label: 'Product · size' },
    { key: 'source', label: 'Sold by' },
    { key: 'orders', label: 'Orders', num: true, qty: true },
    { key: 'qty', label: 'Qty', num: true, qty: true },
    { key: 'mrpTotal', label: 'MRP', num: true },
    { key: 'mrpDiscount', label: 'Discount', num: true },
    { key: 'saleTotal', label: 'Sale', num: true },
    { key: 'couponShare', label: 'Coupon', num: true },
    { key: 'deliveryShare', label: 'Delivery', num: true },
    { key: 'courierShare', label: 'Courier', num: true, charge: 'courier' },
    { key: 'gatewayShare', label: 'Gateway', num: true, charge: 'gateway' },
    { key: 'commission', label: 'Commission', num: true },
    { key: 'profit', label: 'Profit', num: true },
    { key: 'received', label: 'Received', num: true },
    { key: 'due', label: 'Still to collect', num: true },
];

const TH = 'whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-gray-700';
const TD = 'px-3 py-2.5 text-sm text-gray-700';
const NUM = 'whitespace-nowrap text-right tabular-nums';

/** range/setRange: Accounts › Sales passes its one period (shared with Day by day and Every line). */
export default function SalesByProduct({ f: base, set, range, setRange }: {
    f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void; range?: RangeState; setRange?: (r: RangeState) => void;
}) {
    const f = range ? { ...base, range } : base;
    const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: 'netSale', desc: true });
    const words = useFilterWords(f, { products: true });
    const [q, setQ] = useState(f.q);
    useEffect(() => {
        const t = setTimeout(() => { if (q !== f.q) set({ q }); }, 350);
        return () => clearTimeout(t);
    }, [q, f.q, set]);

    const { data, isLoading, isFetching, isError, error, refetch } = useGetAccountsProductsQuery(toQuery(f, { division: true }));
    const rows = useMemo(() => {
        const r = [...(data?.rows || [])];
        const { key, desc } = sort;
        r.sort((a, b) => {
            const x = key === 'source' ? `${a.source === 'own' ? '' : 'z'}${a.vendorName || ''}` : a[key];
            const y = key === 'source' ? `${b.source === 'own' ? '' : 'z'}${b.vendorName || ''}` : b[key];
            const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''));
            return desc ? -c : c;
        });
        return r;
    }, [data, sort]);
    const t = data?.totals || {};
    const off = (c: Col) => (c.charge === 'courier' && !f.withCourier) || (c.charge === 'gateway' && !f.withGateway);
    const sum = (k: Key) => (t[k] !== undefined ? Number(t[k]) : rows.reduce((s, r) => s + (Number(r[k]) || 0), 0));

    const cell = (c: Col, r: AccountsProductRow) => {
        if (c.key === 'product') return <><span className="text-gray-900">{r.product}</span>{r.size && <span className="text-gray-500"> · {r.size}</span>}</>;
        if (c.key === 'source') return soldBy(r);
        const v = Number(r[c.key]) || 0;
        return c.qty ? count(v) : money(v);
    };

    const report = (): ReportSpec => {
        const nums = COLS.filter((c) => c.num);
        const period = data?.from && data.to ? fmtPeriod(data.from, data.to) : f.range.from === 'all' ? 'All time' : fmtPeriod(f.range.from, f.range.to);
        return {
            name: `karmo-sales-by-product-${f.range.from === 'all' ? 'all' : f.range.from}-to-${f.range.to}`, title: 'Sales by product', period, filters: words,
            sections: [{
                title: 'Sales by product',
                columns: [{ label: 'Product' }, { label: 'Size' }, { label: 'Sold by' }, ...nums.map((c) => ({ label: c.label, type: c.qty ? 'num' as const : 'money' as const, excelOnly: c.key === 'orders' }))],
                rows: rows.map((r) => [r.product, r.size || '', r.source === 'vendor' ? r.vendorName || 'Vendor' : 'Karmo', ...nums.map((c) => Number(r[c.key]) || 0)]),
                total: ['Total', '', '', ...nums.map((c) => sum(c.key))],
            }],
            notes: ['One order can hold several products, so the orders of the lines can add up to more than the total.', data?.deliveryLeftOut && 'With a product filter on, delivery charges are left out.'],
        };
    };

    return (
        <div>
            <AccountsFilterBar f={{ ...f, q }} set={(p) => ('q' in p ? setQ(p.q || '') : set(p))} products
                rangeBar={range && setRange ? <SalesRangeBar value={range} onChange={setRange} /> : undefined} />

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-gray-500">{data ? `${count(rows.length)} products` : isLoading ? 'Loading…' : ''}</p>
                <DownloadMenu report={report} disabled={!rows.length} />
            </div>

            {isError && <Note tone="error" onRetry={refetch}>Could not load the sales by product. {errorText(error, 'Try again in a moment.')}</Note>}
            {data?.deliveryLeftOut && <Note>With a product type or product search picked, delivery charges are left out — the same as Analytics.</Note>}

            <div className={cx('overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50"><tr>
                            {COLS.map((c) => {
                                const on = sort.key === c.key;
                                return (
                                    <th key={c.key} className={cx(TH, c.num ? 'text-right' : 'text-left')}>
                                        <button type="button" onClick={() => setSort(on ? { key: c.key, desc: !sort.desc } : { key: c.key, desc: !!c.num })}
                                            className={cx('inline-flex items-center gap-1 hover:text-gray-900', on && 'text-[var(--color-primary)]')}>
                                            {c.label}{on && (sort.desc ? <LuArrowDown size={12} /> : <LuArrowUp size={12} />)}
                                        </button>
                                    </th>
                                );
                            })}
                        </tr></thead>
                        <tbody>
                            {isLoading ? Array.from({ length: 6 }).map((_, i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={COLS.length} className="px-3 py-3"><div className="h-4 animate-pulse rounded bg-gray-100" /></td></tr>
                            )) : !rows.length ? (
                                <tr><td colSpan={COLS.length} className="px-4 py-14 text-center text-sm text-gray-500">{isError ? 'Nothing to show — the sales did not load.' : 'No product sold with these dates and filters.'}</td></tr>
                            ) : rows.map((r, i) => (
                                <tr key={`${r.product}-${r.size || ''}-${r.vendorName || r.source}-${i}`} className="border-t border-gray-100 hover:bg-gray-50/70">
                                    {COLS.map((c) => (
                                        <td key={c.key} className={cx(TD, c.num && NUM, off(c) && 'text-gray-400', c.key === 'profit' && 'font-semibold text-gray-900', c.key === 'profit' && r.profit < 0 && 'text-red-600')}>{cell(c, r)}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                        {!!rows.length && (
                            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900">
                                <tr>
                                    {COLS.map((c, i) => (
                                        <td key={c.key} className={cx(TD, c.num && NUM, off(c) ? 'font-normal text-gray-400' : 'text-gray-900')}>
                                            {i === 0 ? 'Total' : !c.num ? '' : c.qty ? count(sum(c.key)) : money(sum(c.key))}
                                            {off(c) && <span className="block text-[11px]">(not taken off)</span>}
                                        </td>
                                    ))}
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
}
