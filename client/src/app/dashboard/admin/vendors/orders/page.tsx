"use client";

/**
 * Vendors › Vendor orders — every order sold through a marketplace, with a tab per vendor,
 * status / date filters and a search by order no, vendor order ID, phone or name. Each row has
 * the vendor figures of the challan: sale at the vendor's price, commission and what Karmo
 * gets (saved on the order when it was taken). Click a row to open the order.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LuSearch, LuShoppingCart } from 'react-icons/lu';
import { PageHeader, Pager, cx } from '@/components/admin/ui';
import { useGetVendorOrdersQuery, useGetVendorsQuery } from '@/redux/api/vendorApi';
import { BOX, PERF_RANGES, RangePicker, VendorTabs, fmtDay, rangeDays, taka } from '@/components/admin/vendors/vendorUi';
import { getStatusConfig } from '@/lib/orderStatus';

const STATUSES = [
    { value: 'all', label: 'Every status' },
    { value: 'sold', label: 'Sold (confirmed onwards)' },
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'factory', label: 'Factory' },
    { value: 'challan_ready', label: 'Challan ready' },
    { value: 'courier_entry', label: 'Courier entry' },
    { value: 'shipped', label: 'Shipped' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'hold', label: 'On hold' },
    { value: 'closed', label: 'Cancelled / returned' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'returned', label: 'Returned' },
    { value: 'refunded', label: 'Refunded' },
];
const PAY_STYLE: Record<string, string> = {
    paid: 'bg-emerald-50 text-emerald-700', pending: 'bg-amber-50 text-amber-700', refunded: 'bg-gray-100 text-gray-600', failed: 'bg-red-50 text-red-700',
};
const LIMIT = 25;

export default function VendorOrdersPage() {
    const router = useRouter();
    const [vendor, setVendor] = useState('all');
    const [status, setStatus] = useState('all');
    const [preset, setPreset] = useState('all');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [typed]);

    const range = rangeDays(preset, from, to);
    const waiting = preset === 'custom' && (!from || !to);
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const { data, isLoading, isFetching, isError, error, refetch } = useGetVendorOrdersQuery(
        { ...range, vendor: vendor === 'all' ? undefined : vendor, status, search, page, limit: LIMIT },
        { skip: waiting },
    );
    const counts = data?.counts || {};
    // Tabs: every live vendor, and a removed one only when it has orders here.
    const tabs = vendors.filter((v) => !v.isDeleted || counts[v._id]);
    const filtered = status !== 'all' || !!search || preset !== 'all';
    const rows = data?.orders || [];
    const go = (fn: () => void) => { fn(); setPage(1); };

    return (
        <div className="space-y-5">
            <VendorTabs />
            <PageHeader title="Vendor orders" subtitle="Every order sold through a vendor, with the challan's figures: sale at the vendor's price, its commission and what Karmo gets." />

            {/* A tab per vendor. */}
            <div className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gray-200">
                {[{ _id: 'all', name: 'All', color: '#111827' }, ...tabs].map((v) => {
                    const on = vendor === v._id;
                    const n = v._id === 'all' ? counts.all : counts[v._id];
                    return (
                        <button key={v._id} type="button" onClick={() => go(() => setVendor(v._id))}
                            className={cx('-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2 text-sm font-medium transition',
                                on ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800')}>
                            {v._id !== 'all' && <span className="h-2 w-2 rounded-full" style={{ background: v.color }} />}
                            {v.name}
                            <span className={cx('rounded px-1.5 py-0.5 text-[11px]', on ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500')}>{n || 0}</span>
                        </button>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-72">
                    <LuSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Order no, vendor order ID, phone, name" className={cx(BOX, 'w-full pl-9')} />
                </div>
                <select value={status} onChange={(e) => go(() => setStatus(e.target.value))} className={cx(BOX, 'pr-8')} aria-label="Status">
                    {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <RangePicker ranges={PERF_RANGES} preset={preset} from={from} to={to} onPreset={(v) => go(() => setPreset(v))} onFrom={(v) => go(() => setFrom(v))} onTo={(v) => go(() => setTo(v))} />
            </div>

            {isError && (
                <div className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    <span>{(error as { data?: { message?: string } })?.data?.message || 'Could not load the orders.'}</span>
                    <button type="button" onClick={() => refetch()} className="font-medium underline">Try again</button>
                </div>
            )}

            <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1100px] text-sm">
                        <thead className="bg-gray-50/80 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-3 py-3">Order no</th>
                                <th className="px-3 py-3">Vendor order ID</th>
                                <th className="px-3 py-3">Vendor</th>
                                <th className="px-3 py-3">Date</th>
                                <th className="px-3 py-3">Items</th>
                                <th className="px-3 py-3 text-right">Sale</th>
                                <th className="px-3 py-3 text-right">Commission</th>
                                <th className="px-3 py-3 text-right">Karmo gets</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3">Payment</th>
                            </tr>
                        </thead>
                        <tbody className={cx(isFetching && !isLoading && 'opacity-60')}>
                            {(isLoading || waiting) && [0, 1, 2, 3].map((i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={10} className="px-4 py-4"><div className="h-4 w-full animate-pulse rounded bg-gray-100" /></td></tr>
                            ))}
                            {!isLoading && !waiting && !rows.length && (
                                <tr className="border-t border-gray-100"><td colSpan={10} className="px-4 py-12 text-center text-gray-500">
                                    <LuShoppingCart size={26} className="mx-auto mb-2 text-gray-300" />
                                    {filtered ? 'No vendor orders match these filters.' : 'No vendor orders yet. When an order is taken for a vendor on the order desk, it shows here.'}
                                </td></tr>
                            )}
                            {rows.map((o) => {
                                const st = getStatusConfig(o.status);
                                return (
                                    <tr key={o._id} onClick={() => router.push(`/dashboard/admin/orders/${o._id}`)} className="cursor-pointer border-t border-gray-100 transition hover:bg-gray-50/60">
                                        <td className="px-3 py-3">
                                            <Link href={`/dashboard/admin/orders/${o._id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-[13px] font-semibold text-gray-900 hover:underline">{o.orderId}</Link>
                                            <div className="text-[11px] text-gray-400">{o.customer.phone}</div>
                                        </td>
                                        <td className="px-3 py-3 font-mono text-[13px] text-gray-700">{o.vendorOrderId || <span className="text-gray-300">—</span>}</td>
                                        <td className="px-3 py-3">
                                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-gray-800"><span className="h-2 w-2 rounded-full" style={{ background: o.color }} />{o.vendorName}</span>
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap text-gray-600">{fmtDay(o.createdAt)}</td>
                                        <td className="px-3 py-3 text-gray-600" title={o.itemNames.join('\n')}>
                                            <div className="max-w-[240px] truncate">{o.itemNames[0]}</div>
                                            {o.items > 1 && <div className="text-[11px] text-gray-400">+{o.items - 1} more · {o.pieces} pieces</div>}
                                        </td>
                                        <td className="px-3 py-3 text-right font-medium tabular-nums text-gray-900">{taka(o.saleTotal)}</td>
                                        <td className="px-3 py-3 text-right tabular-nums text-amber-700">{taka(o.commission)}</td>
                                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-emerald-700">
                                            {taka(o.karmoGets)}
                                            {o.figures !== 'saved' && <div className="text-[10px] font-normal text-gray-400" title="No saved vendor figures on this order — worked out from today's price list">from today&apos;s prices</div>}
                                        </td>
                                        <td className="px-3 py-3">
                                            <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium', st.badgeBg, st.badgeText)}>
                                                <span className={cx('h-1.5 w-1.5 rounded-full', st.dot)} />{st.label}
                                            </span>
                                        </td>
                                        <td className="px-3 py-3">
                                            <span className={cx('rounded px-2 py-0.5 text-xs font-medium capitalize', PAY_STYLE[o.paymentStatus] || 'bg-gray-100 text-gray-600')}>{o.paymentStatus}</span>
                                            <div className="mt-0.5 text-[11px] text-gray-400">{o.collectedBy === 'vendor' ? 'Vendor collected' : o.due > 0 ? `${taka(o.due)} to come` : 'Karmo collected'}</div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
            {!!data && data.total > LIMIT && (
                <Pager page={data.page} totalPages={data.pages} total={data.total} pageSize={LIMIT} count={rows.length} onPage={setPage} noun="orders" />
            )}
        </div>
    );
}
