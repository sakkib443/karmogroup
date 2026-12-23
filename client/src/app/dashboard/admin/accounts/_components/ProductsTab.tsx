"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import OrderLink from '@/components/admin/OrderLink';
import toast from 'react-hot-toast';
import { LuArrowDown, LuArrowUp, LuColumns3, LuDownload } from 'react-icons/lu';
import { Badge, Btn, Pager, cx } from '@/components/admin/ui';
import { useGetAccountsLinesQuery, type AccountsLine, type AccountsLineTotals } from '@/redux/api/accountsApi';
import { AccountsFilterBar, Note, downloadFile, errorText, toQuery, type AccountsFilters } from './shared';
import { count, fmtDhakaDate, money } from './format';
import { SalesRangeBar } from './SalesDaily';
import type { RangeState } from '../../analytics/_components/RangeBar';

const PAGE_SIZE = 50;

type Col = {
    key: string;
    label: string;
    /** field the server sorts by */
    sort?: string;
    num?: boolean;
    total?: keyof AccountsLineTotals;
    /** hidden until switched on */
    off?: boolean;
    cell: (r: AccountsLine) => React.ReactNode;
};

const est = (on: boolean | undefined, title: string) => (on ? <span title={title} className="ml-0.5 cursor-help text-amber-500">*</span> : null);

const COLS: Col[] = [
    { key: 'date', label: 'Date', sort: 'date', cell: (r) => <span className="whitespace-nowrap">{fmtDhakaDate(r.date)}</span> },
    {
        key: 'order', label: 'Order', sort: 'orderNo', cell: (r) => (
            <OrderLink id={r.orderId} className="font-semibold text-gray-800 hover:text-[var(--color-primary)]">{r.orderNo}</OrderLink>
        ),
    },
    {
        key: 'product', label: 'Product / size', sort: 'product', cell: (r) => (
            <div className="min-w-[10rem] max-w-[16rem]">
                <p className="truncate text-gray-900" title={r.product}>{r.product}</p>
                {r.size && <p className="text-xs text-gray-500">{r.size}</p>}
            </div>
        ),
    },
    { key: 'qty', label: 'Qty', sort: 'qty', num: true, total: 'qty', cell: (r) => count(r.qty) },
    {
        key: 'source', label: 'Sold by (Karmo / vendor)', sort: 'source', cell: (r) => r.source === 'vendor'
            ? <Badge tone="purple">{r.vendorName || 'Vendor'}</Badge> : <Badge tone="blue">Karmo</Badge>,
    },
    { key: 'mrp', label: 'MRP', sort: 'mrp', num: true, total: 'mrp', cell: (r) => money(r.mrp * r.qty) },
    { key: 'mrpDiscount', label: 'Discount', sort: 'mrpDiscount', num: true, total: 'mrpDiscount', cell: (r) => money(r.mrpDiscount) },
    { key: 'lineSale', label: 'Sale', sort: 'lineSale', num: true, total: 'lineSale', cell: (r) => money(r.lineSale) },
    { key: 'couponShare', label: 'Coupon', sort: 'couponShare', num: true, total: 'couponShare', cell: (r) => money(r.couponShare) },
    { key: 'netSale', label: 'Net sale', sort: 'netSale', num: true, total: 'netSale', off: true, cell: (r) => money(r.netSale) },
    // Shown by default: sale − coupon + delivery − courier − gateway − commission = total value.
    { key: 'deliveryShare', label: 'Delivery', sort: 'deliveryShare', num: true, total: 'deliveryShare', cell: (r) => money(r.deliveryShare) },
    { key: 'courierShare', label: 'Courier', sort: 'courierShare', num: true, total: 'courierShare', cell: (r) => <>{money(r.courierShare)}{est(r.courierEstimated, 'Estimated: the courier has not reported its charge yet')}</> },
    { key: 'gatewayShare', label: 'Gateway', sort: 'gatewayShare', num: true, total: 'gatewayShare', cell: (r) => <>{money(r.gatewayShare)}{est(r.gatewayShare > 0 && r.gatewayEstimated !== false, `Estimated from the ${r.gatewayMethod || 'gateway'} rate in Settings`)}</> },
    { key: 'commission', label: 'Commission', sort: 'commission', num: true, total: 'commission', cell: (r) => money(r.commission) },
    { key: 'profit', label: 'Total value', sort: 'profit', num: true, total: 'profit', cell: (r) => <span className={cx('font-semibold', r.profit < 0 ? 'text-red-600' : 'text-gray-900')}>{money(r.profit)}</span> },
];

let savedHidden: string[] | null = null;

function ColumnPicker({ hidden, setHidden }: { hidden: string[]; setHidden: (h: string[]) => void }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);
    return (
        <div ref={ref} className="relative">
            <Btn icon={<LuColumns3 size={15} />} className="!rounded-md" onClick={() => setOpen((o) => !o)}>Columns</Btn>
            {open && (
                <div className="absolute right-0 top-10 z-30 w-52 rounded-md border border-gray-200 bg-white p-1 shadow-lg">
                    {COLS.map((c) => (
                        <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                            <input type="checkbox" className="accent-[var(--color-primary)]" checked={!hidden.includes(c.key)}
                                onChange={() => setHidden(hidden.includes(c.key) ? hidden.filter((k) => k !== c.key) : [...hidden, c.key])} />
                            {c.label}
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
}

/** range/setRange: Accounts › Sales passes its one period (shared with Day by day and By product). */
export default function ProductsTab({ f: baseF, set, range, setRange }: {
    f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void; range?: RangeState; setRange?: (r: RangeState) => void;
}) {
    const f = useMemo(() => (range ? { ...baseF, range } : baseF), [baseF, range]);
    const [page, setPage] = useState(1);
    const [sort, setSort] = useState('-date');
    const [hidden, setHiddenState] = useState<string[]>(() => savedHidden || COLS.filter((c) => c.off).map((c) => c.key));
    const setHidden = (h: string[]) => { savedHidden = h; setHiddenState(h); };
    const [q, setQ] = useState(f.q);
    const [downloading, setDownloading] = useState(false);

    // Typing waits a moment before it asks the server.
    useEffect(() => {
        const t = setTimeout(() => { if (q !== f.q) { set({ q }); setPage(1); } }, 350);
        return () => clearTimeout(t);
    }, [q, f.q, set]);

    const base = useMemo(() => toQuery(f, { division: true }), [f]);
    const { data, isLoading, isFetching, isError, error, refetch } = useGetAccountsLinesQuery({ ...base, page, limit: PAGE_SIZE, sort });
    const cols = COLS.filter((c) => !hidden.includes(c.key));
    const rows = data?.rows || [];
    const t = data?.totals || {};
    // A total whose checkbox is off is still the real sum, shown grey: it is not taken off the profit.
    const fl = data?.flags || { withCourier: f.withCourier, withGateway: f.withGateway, withCost: f.withCost };
    const notInProfit = (k: keyof AccountsLineTotals) => (k === 'courierShare' && !fl.withCourier) || (k === 'gatewayShare' && !fl.withGateway) || (k === 'goodsCost' && !fl.withCost);
    const flagged = rows.some((r) => r.courierEstimated || (r.gatewayShare > 0 && r.gatewayEstimated !== false));

    const setFilters = (p: Partial<AccountsFilters>) => {
        if ('q' in p) { setQ(p.q || ''); return; }
        set(p); setPage(1);
    };
    const sortBy = (c: Col) => {
        if (!c.sort) return;
        setSort(sort === `-${c.sort}` ? c.sort : `-${c.sort}`);
        setPage(1);
    };
    const exportXlsx = async () => {
        setDownloading(true);
        try {
            await downloadFile('/accounts/lines/export', { ...base, sort }, `karmo-accounts-${f.range.from === 'all' ? 'all' : f.range.from}-to-${f.range.to}.xlsx`);
            toast.success('Excel downloaded.');
        } catch {
            toast.error('Could not download the Excel file. Try again in a moment.');
        } finally { setDownloading(false); }
    };

    const TH = 'whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-gray-700';
    const TD = 'px-3 py-2.5 text-sm text-gray-700 align-middle';

    return (
        <div>
            <AccountsFilterBar f={{ ...f, q }} set={setFilters} products
                rangeBar={range && setRange ? <SalesRangeBar value={range} onChange={(r) => { setRange(r); setPage(1); }} /> : undefined} />

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-gray-500">{data ? `${count(data.total)} order lines` : isLoading ? 'Loading…' : ''}</p>
                <div className="flex gap-2">
                    <ColumnPicker hidden={hidden} setHidden={setHidden} />
                    <Btn variant="primary" className="!rounded-md" icon={<LuDownload size={15} />} onClick={exportXlsx} disabled={downloading || !data?.total}>
                        {downloading ? 'Preparing…' : 'Excel'}
                    </Btn>
                </div>
            </div>

            {isError && <Note tone="error" onRetry={refetch}>Could not load the order lines. {errorText(error, 'Try again in a moment.')}</Note>}
            {data?.deliveryLeftOut && (
                <Note>With a product type or product search picked, each line counts its own money after its share of the coupon, without the order&rsquo;s delivery charge — the same as Analytics with a product type picked.</Note>
            )}
            {flagged && <p className="mb-2 text-xs text-gray-500"><span className="text-amber-500">*</span> estimate — hover it to see why.</p>}

            <div className={cx('overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                {cols.map((c) => {
                                    const on = sort === c.sort || sort === `-${c.sort}`;
                                    return (
                                        <th key={c.key} className={cx(TH, c.num ? 'text-right' : 'text-left')}>
                                            <button type="button" onClick={() => sortBy(c)} className={cx('inline-flex items-center gap-1 hover:text-gray-900', on && 'text-[var(--color-primary)]')}>
                                                {c.label}
                                                {on && (sort.startsWith('-') ? <LuArrowDown size={12} /> : <LuArrowUp size={12} />)}
                                            </button>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? Array.from({ length: 8 }).map((_, i) => (
                                <tr key={i} className="border-t border-gray-100">{cols.map((c) => <td key={c.key} className="px-3 py-3"><div className="h-4 animate-pulse rounded bg-gray-100" /></td>)}</tr>
                            )) : !rows.length ? (
                                <tr><td colSpan={cols.length} className="px-4 py-14 text-center text-sm text-gray-500">{isError ? 'Nothing to show — the order lines did not load.' : 'No sold order lines with these dates and filters.'}</td></tr>
                            ) : rows.map((r, i) => (
                                <tr key={`${r.orderId}-${i}`} className="border-t border-gray-100 hover:bg-gray-50/70">
                                    {cols.map((c) => <td key={c.key} className={cx(TD, c.num && 'whitespace-nowrap text-right tabular-nums')}>{c.cell(r)}</td>)}
                                </tr>
                            ))}
                        </tbody>
                        {!!rows.length && (
                            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900">
                                <tr>
                                    {cols.map((c, i) => {
                                        const out = c.total ? notInProfit(c.total) : false;
                                        return (
                                            <td key={c.key} className={cx(TD, out ? 'font-normal text-gray-400' : 'text-gray-900', c.num && 'whitespace-nowrap text-right tabular-nums')}>
                                                {c.total ? (c.total === 'qty' ? count(t.qty) : money(t[c.total])) : i === 0 ? 'Total (all pages)' : ''}
                                                {out && <span className="block text-[11px]">(not taken off)</span>}
                                            </td>
                                        );
                                    })}
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
            {data && data.total > 0 && (
                <Pager page={data.page || page} totalPages={data.pages} total={data.total} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="lines" />
            )}
        </div>
    );
}
