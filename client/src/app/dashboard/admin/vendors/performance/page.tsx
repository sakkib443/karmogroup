"use client";

/**
 * Vendors › Performance — every vendor side by side for the chosen days (Dhaka days): orders,
 * pieces, sale value at the vendor's price, MRP discount, commission, what Karmo gets, the
 * customer's money in and still to come, cancelled / returned, average order and top products.
 * The money is the same as Accounts › Vendor accounts and the vendor challan (the server works it
 * out with the same functions: vendor.performance.ts). The vendor's balance after payments is
 * Accounts data: only the super admin gets that column.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LuArrowDown, LuArrowUp, LuStore, LuTriangleAlert } from 'react-icons/lu';
import { PageHeader, cx } from '@/components/admin/ui';
import { useGetVendorPerformanceQuery, type VendorPerformanceRow } from '@/redux/api/vendorApi';
import { MoneyTile, PERF_RANGES, RangePicker, VendorTabs, rangeDays, taka } from '@/components/admin/vendors/vendorUi';

type Key = 'name' | 'orders' | 'pieces' | 'saleTotal' | 'mrpDiscount' | 'commission' | 'karmoGets' | 'received' | 'due' | 'cancelRate' | 'avgOrder' | 'balance';
const num = (n: number) => (n || 0).toLocaleString('en-IN');
const valueOf = (r: VendorPerformanceRow, k: Key): number | string =>
    k === 'name' ? r.name.toLowerCase() : k === 'balance' ? r.ledger?.closing ?? 0 : (r[k] as number) || 0;

type Sort = { key: Key; dir: 1 | -1 };

function Th({ k, children, left, sort, onSort }: { k: Key; children: React.ReactNode; left?: boolean; sort: Sort; onSort: (k: Key) => void }) {
    return (
        <th className={cx('px-3 py-3 whitespace-nowrap', left ? 'text-left' : 'text-right')}>
            <button type="button" onClick={() => onSort(k)}
                className={cx('inline-flex items-center gap-1 uppercase tracking-wide hover:text-gray-800', sort.key === k && 'text-gray-900')}>
                {children}
                {sort.key === k && (sort.dir === 1 ? <LuArrowUp size={12} /> : <LuArrowDown size={12} />)}
            </button>
        </th>
    );
}

export default function VendorPerformancePage() {
    const router = useRouter();
    const [preset, setPreset] = useState('this_month');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const range = rangeDays(preset, from, to);
    const waiting = preset === 'custom' && (!from || !to);
    const { data, isLoading, isFetching, isError, error, refetch } = useGetVendorPerformanceQuery(range, { skip: waiting });
    const [sort, setSort] = useState<Sort>({ key: 'saleTotal', dir: -1 });

    const rows = useMemo(() => {
        const list = [...(data?.vendors || [])];
        list.sort((a, b) => {
            const x = valueOf(a, sort.key), y = valueOf(b, sort.key);
            return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
        });
        return list;
    }, [data, sort]);
    const t = data?.totals;
    const ledger = !!data?.withLedger;
    const maxSale = Math.max(1, ...rows.map((r) => r.saleTotal));
    const noOrders = !!data && (t?.placed || 0) === 0;

    const onSort = (k: Key) => setSort((s) => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : k === 'name' ? 1 : -1 }));
    const thProps = { sort, onSort };
    const cols = ledger ? 13 : 12;

    return (
        <div className="space-y-5">
            <VendorTabs />
            <PageHeader
                title="Vendor performance"
                subtitle="Every vendor side by side. A sale is an order confirmed onwards (not cancelled, returned, refunded or on hold). Money is the same as Accounts › Vendor accounts and the vendor challan."
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
                <RangePicker ranges={PERF_RANGES} preset={preset} from={from} to={to} onPreset={setPreset} onFrom={setFrom} onTo={setTo} />
                {data && <p className="text-xs text-gray-500">{data.from ? `${data.from} to ${data.to || 'today'}` : 'All time'} · Dhaka days</p>}
            </div>

            {waiting && <p className="rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-500">Pick both dates.</p>}
            {isError && (
                <div className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    <span>{(error as { data?: { message?: string } })?.data?.message || 'Could not load the figures.'}</span>
                    <button type="button" onClick={() => refetch()} className="font-medium underline">Try again</button>
                </div>
            )}

            <div className={cx('grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6', isFetching && !isLoading && 'opacity-60')}>
                <MoneyTile label="Sold orders" value={isLoading ? '…' : num(t?.orders || 0)} hint={`${num(t?.placed || 0)} placed · ${num(t?.pieces || 0)} pieces`} tint="blue" />
                <MoneyTile label="Sale value" value={isLoading ? '…' : taka(t?.saleTotal)} hint={`MRP discount ${taka(t?.mrpDiscount)}`} tint="violet" />
                <MoneyTile label="Commission" value={isLoading ? '…' : taka(t?.commission)} hint={`${t?.commissionRate || 0}% of sales`} tint="amber" />
                <MoneyTile label="Karmo gets" value={isLoading ? '…' : taka(t?.karmoGets)} hint="Sale less commission" tint="green" />
                <MoneyTile label="Received" value={isLoading ? '…' : taka(t?.received)} hint={`Still to come ${taka(t?.due)}`} tint="gray" />
                <MoneyTile label="Cancelled / returned" value={isLoading ? '…' : `${num((t?.cancelled || 0) + (t?.returned || 0))}`} hint={`${t?.cancelRate || 0}% of placed · avg order ${taka(t?.avgOrder)}`} tint="gray" />
            </div>

            {/* Simple bars: each vendor's sale value, split into what Karmo gets and the commission. */}
            {!isLoading && !noOrders && rows.length > 0 && (
                <div className="rounded-md border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-[15px] font-semibold text-gray-900">Sale value by vendor</h2>
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/80" />Karmo gets</span>
                            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400/80" />Commission</span>
                        </div>
                    </div>
                    <div className="space-y-2.5">
                        {rows.map((r) => (
                            <button key={r.vendor} type="button" onClick={() => router.push(`/dashboard/admin/vendors/${r.vendor}`)} className="grid w-full grid-cols-[120px_1fr_110px] items-center gap-3 text-left sm:grid-cols-[160px_1fr_130px]">
                                <span className="inline-flex min-w-0 items-center gap-2 text-sm text-gray-800">
                                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                                    <span className="truncate">{r.name}</span>
                                </span>
                                <span className="flex h-3 overflow-hidden rounded-sm bg-gray-100">
                                    <span className="h-full bg-emerald-500/80" style={{ width: `${(r.karmoGets / maxSale) * 100}%` }} />
                                    <span className="h-full bg-amber-400/80" style={{ width: `${(r.commission / maxSale) * 100}%` }} />
                                </span>
                                <span className="text-right text-sm font-medium tabular-nums text-gray-900">{taka(r.saleTotal)}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1280px] text-sm">
                        <thead className="bg-gray-50/80 text-xs font-semibold text-gray-500">
                            <tr>
                                <Th {...thProps} k="name" left>Vendor</Th>
                                <Th {...thProps} k="orders">Orders</Th>
                                <Th {...thProps} k="pieces">Pieces</Th>
                                <Th {...thProps} k="saleTotal">Sale value</Th>
                                <Th {...thProps} k="mrpDiscount">MRP discount</Th>
                                <Th {...thProps} k="commission">Commission</Th>
                                <Th {...thProps} k="karmoGets">Karmo gets</Th>
                                <Th {...thProps} k="received">Received</Th>
                                <Th {...thProps} k="due">Still to come</Th>
                                <Th {...thProps} k="cancelRate">Cancel / return</Th>
                                <Th {...thProps} k="avgOrder">Avg order</Th>
                                {ledger && <Th {...thProps} k="balance">Vendor owes</Th>}
                                <th className="px-3 py-3 text-left uppercase tracking-wide">Top products</th>
                            </tr>
                        </thead>
                        <tbody className={cx(isFetching && !isLoading && 'opacity-60')}>
                            {isLoading && [0, 1, 2].map((i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={cols} className="px-4 py-4"><div className="h-4 w-full animate-pulse rounded bg-gray-100" /></td></tr>
                            ))}
                            {!isLoading && !rows.length && (
                                <tr className="border-t border-gray-100"><td colSpan={cols} className="px-4 py-12 text-center text-gray-500">
                                    <LuStore size={26} className="mx-auto mb-2 text-gray-300" />No vendors yet — add one on All vendors.
                                </td></tr>
                            )}
                            {rows.map((r) => (
                                <tr key={r.vendor} onClick={() => router.push(`/dashboard/admin/vendors/${r.vendor}`)} className="cursor-pointer border-t border-gray-100 transition hover:bg-gray-50/60">
                                    <td className="px-3 py-3">
                                        <Link href={`/dashboard/admin/vendors/${r.vendor}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-2 font-medium text-gray-900 hover:underline">
                                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />{r.name}
                                        </Link>
                                        {r.isDeleted && <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500">Removed</span>}
                                        {!r.isDeleted && !r.isActive && <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500">Paused</span>}
                                        {!!r.flagged && <span title="Orders with no price row for their day, a commission cut down or figures that no longer fit — open the vendor" className="ml-2 inline-flex items-center gap-0.5 rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700"><LuTriangleAlert size={11} />{r.flagged}</span>}
                                    </td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-800">{num(r.orders)}<div className="text-[11px] text-gray-400">{num(r.placed)} placed{r.pending ? ` · ${r.pending} pending` : ''}</div></td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-700">{num(r.pieces)}</td>
                                    <td className="px-3 py-3 text-right font-medium tabular-nums text-gray-900">{taka(r.saleTotal)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-600">{taka(r.mrpDiscount)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums text-amber-700">{taka(r.commission)}<div className="text-[11px] text-gray-400">{r.commissionRate}%</div></td>
                                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-emerald-700">{taka(r.karmoGets)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-700">{taka(r.received)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-700">{taka(r.due)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-700">
                                        {num(r.cancelled + r.returned)}<span className={cx('ml-1 text-[11px]', r.cancelRate >= 20 ? 'text-red-600' : 'text-gray-400')}>({r.cancelRate}%)</span>
                                        <div className="text-[11px] text-gray-400">{r.cancelled} cancelled · {r.returned} returned</div>
                                    </td>
                                    <td className="px-3 py-3 text-right tabular-nums text-gray-700">{taka(r.avgOrder)}</td>
                                    {ledger && (
                                        <td className="px-3 py-3 text-right tabular-nums" title="Accounts: what the vendor owes Karmo after payments, up to the end of these days (minus = Karmo owes the vendor)">
                                            <span className={cx('font-medium', (r.ledger?.closing || 0) < 0 ? 'text-red-600' : 'text-gray-900')}>{taka(r.ledger?.closing)}</span>
                                        </td>
                                    )}
                                    <td className="px-3 py-3 text-xs text-gray-600">
                                        {r.topProducts.length ? r.topProducts.slice(0, 3).map((p) => <div key={p.name} className="max-w-[220px] truncate">{p.name} <span className="text-gray-400">× {p.pieces}</span></div>) : <span className="text-gray-400">—</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        {!isLoading && rows.length > 1 && t && (
                            <tfoot className="border-t border-gray-200 bg-gray-50/60 text-sm font-semibold text-gray-900">
                                <tr>
                                    <td className="px-3 py-3">All vendors</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{num(t.orders)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{num(t.pieces)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.saleTotal)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.mrpDiscount)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.commission)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.karmoGets)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.received)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.due)}</td>
                                    <td className="px-3 py-3 text-right tabular-nums">{num(t.cancelled + t.returned)} <span className="text-[11px] font-normal text-gray-400">({t.cancelRate}%)</span></td>
                                    <td className="px-3 py-3 text-right tabular-nums">{taka(t.avgOrder)}</td>
                                    {ledger && <td className="px-3 py-3 text-right tabular-nums">{taka(t.ledger?.closing)}</td>}
                                    <td />
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
                {noOrders && rows.length > 0 && (
                    <p className="border-t border-gray-100 px-4 py-6 text-center text-sm text-gray-500">No vendor orders in these days yet. When an order is taken for a vendor (Order desk → vendor), it shows here.</p>
                )}
            </div>
            <p className="text-xs text-gray-500">
                Orders = sold orders; placed = every order in the days. Received / still to come = the customer&apos;s money on the sold orders.
                Cancel / return rate = cancelled + returned (or refunded) out of placed. {ledger ? 'Vendor owes = Accounts › Vendor accounts closing balance (super admin only).' : ''}
            </p>
        </div>
    );
}
