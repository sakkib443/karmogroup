"use client";

/**
 * Accounts › Sales › By order — the owner's order sheet (31 Dec 2026), one order to a block:
 *   1. the products: MRP → the sale price (percent off) → the total;
 *   2. delivery: what the customer paid (or free) and what the courier charges Karmo;
 *   3. a vendor's commission on the sale price, and whether the vendor has paid for the order;
 *   4. Karmo's own orders: how the money comes (advance + the rest, or all at once), each way's
 *      charge at its flat rate (Accounts › Settings), each part's and the total.
 */
import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import OrderLink from '@/components/admin/OrderLink';
import { Badge, Pager, cx } from '@/components/admin/ui';
import { useGetOrderSheetQuery, useSetVendorPaidMutation, type SheetPayPart, type SheetRow } from '@/redux/api/accountsApi';
import { AccountsFilterBar, Note, errorText, toQuery, type AccountsFilters } from './shared';
import { count, fmtDhakaDate, money } from './format';
import { SalesRangeBar } from './SalesDaily';
import type { RangeState } from '../../analytics/_components/RangeBar';

const PAGE_SIZE = 25;

const STATUSES = ['all', 'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'returned'];
const WAY: Record<string, string> = { sslcommerz: 'SSL', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', cod: 'COD', cash: 'Cash', bank: 'Bank' };
const way = (m: string) => WAY[m] || m || '—';
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : '—');
const pct = (n: number) => `${Number(n.toFixed(2))}%`;
const KIND: Record<SheetPayPart['kind'], string> = { advance: 'Advance', full: 'Full payment', due: 'Due' };

/** The parts of one order paid one way (COD, SSL, or bKash / Nagad / Rocket). */
const partsBy = (r: SheetRow, ways: string[]) => (r.payment?.parts || []).filter((p) => ways.includes(p.method));

function FeeCell({ parts }: { parts: SheetPayPart[] }) {
    if (!parts.length) return <span className="text-gray-300">0</span>;
    return (
        <div className="space-y-1.5">
            {parts.map((p, i) => (
                <div key={i} className="leading-tight">
                    <p className="text-[11px] text-gray-500">{way(p.method)} amount = {money(p.amount)}</p>
                    <p className="font-medium text-gray-900">
                        Fee ({pct(p.rate)}) = {money(p.fee)}
                        {p.method === 'cod' && !p.feeActual && <span title="By the rate. The courier's own charge replaces it once it is reported." className="ml-0.5 cursor-help text-amber-500">*</span>}
                    </p>
                </div>
            ))}
        </div>
    );
}

function VendorPaid({ r }: { r: SheetRow }) {
    const [save, { isLoading }] = useSetVendorPaidMutation();
    const v = r.vendor!;
    const flip = async () => {
        try { await save({ id: r.id, paid: !v.paid }).unwrap(); toast.success(v.paid ? `${r.orderNo}: marked unpaid` : `${r.orderNo}: ${v.name} has paid`); }
        catch (e) { toast.error(errorText(e, 'Could not save')); }
    };
    return (
        <div className="space-y-1">
            <Badge tone={v.paid ? 'green' : 'amber'}>{v.paid ? 'Paid' : 'Unpaid'}</Badge>
            {v.paid && v.paidAt && <p className="text-[11px] text-gray-500">{fmtDhakaDate(v.paidAt)}{v.paidBy ? ` · ${v.paidBy}` : ''}</p>}
            <button type="button" disabled={isLoading} onClick={flip}
                className="block text-xs font-medium text-[var(--color-primary)] hover:underline disabled:opacity-50">
                {v.paid ? 'Mark unpaid' : 'Mark paid'}
            </button>
        </div>
    );
}

const TH = 'whitespace-nowrap border-b border-gray-200 px-3 py-2.5 text-left text-xs font-semibold text-gray-700';
const TD = 'border-b border-gray-100 px-3 py-2 align-top text-sm text-gray-700';
const NUM = 'whitespace-nowrap text-right tabular-nums';

function OrderBlock({ r }: { r: SheetRow }) {
    const n = Math.max(1, r.lines.length);
    const span = { rowSpan: n };
    const pay = r.payment;
    const v = r.vendor;
    const rest = (
        <>
            <td {...span} className={cx(TD, NUM, 'font-semibold text-gray-900')}>
                {money(r.goods)}
                {r.coupon > 0 && <p className="text-[11px] font-normal text-gray-500">Coupon{r.couponCode ? ` ${r.couponCode}` : ''} −{money(r.coupon)}</p>}
                <p className="mt-1 text-[11px] font-normal text-gray-500">Order total {money(r.total)}</p>
            </td>
            <td {...span} className={cx(TD, NUM)}>
                {r.delivery.free ? <Badge tone="green">Free</Badge> : money(r.delivery.charged)}
                {r.delivery.free && r.delivery.freeReason && <p className="text-[11px] text-gray-500">{cap(r.delivery.freeReason)}</p>}
            </td>
            <td {...span} className={cx(TD, NUM)}>
                {r.courier.booked ? money(r.courier.fee) : <span className="text-gray-400">Not booked</span>}
                {r.courier.carrier && <p className="text-[11px] text-gray-500">{cap(r.courier.carrier)}</p>}
            </td>
            <td {...span} className={TD}>
                {pay ? (
                    <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{pay.plan === 'advance' ? 'Advance' : pay.plan === 'cod' ? 'Cash on delivery' : 'Full payment'}</p>
                        {pay.parts.map((p, i) => (
                            <p key={i} className="whitespace-nowrap">
                                {KIND[p.kind]} = <span className="font-medium text-gray-900">{money(p.amount)}</span> ({way(p.method)})
                                <span className={cx('ml-1 text-[11px]', p.status === 'received' ? 'text-emerald-600' : 'text-amber-600')}>{p.status === 'received' ? 'received' : 'due'}</span>
                            </p>
                        ))}
                    </div>
                ) : (
                    <div className="space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Vendor payment</p>
                        <VendorPaid r={r} />
                    </div>
                )}
            </td>
            <td {...span} className={TD}><FeeCell parts={partsBy(r, ['cod'])} /></td>
            <td {...span} className={TD}><FeeCell parts={partsBy(r, ['sslcommerz'])} /></td>
            <td {...span} className={TD}><FeeCell parts={partsBy(r, ['bkash', 'nagad', 'rocket'])} /></td>
            <td {...span} className={cx(TD, 'whitespace-nowrap')}>
                {pay && pay.feeTotal > 0 ? (
                    <div className="space-y-0.5 tabular-nums">
                        {pay.plan === 'advance' && <>
                            <p>Advance charge = {money(pay.advanceFee)}</p>
                            <p>Due charge = {money(pay.dueFee)}</p>
                        </>}
                        <p className="font-semibold text-gray-900">Total = {money(pay.feeTotal)}</p>
                    </div>
                ) : <span className="text-gray-300">0</span>}
            </td>
            <td {...span} className={cx(TD, 'whitespace-nowrap')}>
                {v ? (
                    <div className="space-y-0.5 tabular-nums">
                        <p>Sale amount = {money(v.sale)}</p>
                        <p className="font-semibold text-gray-900">{v.name} ({v.fixed ? 'fixed' : pct(v.pct)}) = {money(v.commission)}</p>
                        <p className="text-[11px] text-gray-500">Vendor pays Karmo {money(v.payable)}</p>
                        {pay && <div className="pt-1"><VendorPaid r={r} /></div>}
                    </div>
                ) : <span>Karmo = 0%</span>}
            </td>
        </>
    );
    const head = (
        <td {...span} className={cx(TD, 'min-w-[9rem]')}>
            <OrderLink id={r.id} className="font-semibold text-[var(--color-primary)] hover:underline">{r.orderNo || '—'}</OrderLink>
            <p className="text-[11px] text-gray-500">{fmtDhakaDate(r.createdAt)}</p>
            <p className="mt-1"><Badge tone={r.source === 'vendor' ? 'blue' : 'gray'}>{r.source === 'vendor' ? v?.name || 'Vendor' : 'Karmo'}</Badge></p>
            {r.vendorOrderId && <p className="text-[11px] text-gray-500">#{r.vendorOrderId}</p>}
            <p className="mt-1 text-xs">{cap(r.status)}</p>
            <p className="mt-1 text-xs font-medium text-gray-900">{r.customer || '—'}</p>
        </td>
    );
    const lines = r.lines.length ? r.lines : [{ product: '—', size: '', qty: 0, mrp: 0, price: 0, offPct: 0, mrpTotal: 0, total: 0, commission: 0 }];
    return (
        <tbody className="border-t-2 border-gray-200">
            {lines.map((l, i) => (
                <tr key={i} className="hover:bg-gray-50/60">
                    {i === 0 && head}
                    <td className={cx(TD, 'min-w-[14rem]')}>
                        <p className="font-medium text-gray-900">{l.product}</p>
                        {l.size && <p className="text-[11px] text-gray-500">{l.size}</p>}
                    </td>
                    <td className={cx(TD, NUM)}>{count(l.qty)}</td>
                    <td className={cx(TD, NUM)}>{money(l.mrp)}</td>
                    <td className={cx(TD, NUM)}>
                        {money(l.price)}
                        <span className={cx('ml-1 text-[11px]', l.offPct > 0 ? 'text-emerald-600' : 'text-gray-400')}>(−{pct(l.offPct)})</span>
                    </td>
                    {i === 0 && rest}
                </tr>
            ))}
        </tbody>
    );
}

export default function OrderSheet({ f: baseF, set, range, setRange }: {
    f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void; range?: RangeState; setRange?: (r: RangeState) => void;
}) {
    const f = useMemo(() => (range ? { ...baseF, range } : baseF), [baseF, range]);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState('all');
    const [term, setTerm] = useState('');
    const [order, setOrder] = useState('');
    useEffect(() => { const t = setTimeout(() => { setOrder(term.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [term]);

    const base = useMemo(() => toQuery(f), [f]);
    const { data, isLoading, isFetching, isError, error, refetch } = useGetOrderSheetQuery({ ...base, page, limit: PAGE_SIZE, status, order: order || undefined });
    const rows = data?.rows || [];
    const rates = data?.gatewayRates;

    return (
        <div>
            <AccountsFilterBar f={f} set={(p) => { set(p); setPage(1); }} checks={false}
                rangeBar={range && setRange ? <SalesRangeBar value={range} onChange={(r) => { setRange(r); setPage(1); }} /> : undefined} />

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Order ID or customer"
                        className="h-9 w-52 rounded-md border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[var(--color-primary)]" />
                    <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Order status"
                        className="h-9 cursor-pointer rounded-md border border-gray-200 bg-white px-2.5 text-sm outline-none focus:border-[var(--color-primary)]">
                        {STATUSES.map((s) => <option key={s} value={s}>{s === 'all' ? 'Every status' : cap(s)}</option>)}
                    </select>
                    <p className="text-sm text-gray-500">{data ? `${count(data.total)} orders` : isLoading ? 'Loading…' : ''}</p>
                </div>
                {rates && (
                    <p className="text-xs text-gray-500">
                        Rates: SSL {pct(rates.sslcommerz)} · bKash {pct(rates.bkash)} · Nagad {pct(rates.nagad)} · Pathao COD {pct(data?.codChargePct?.pathao || 0)} — change them in Accounts › Settings
                    </p>
                )}
            </div>

            {isError && <Note tone="error" onRetry={refetch}>Could not load the orders. {errorText(error, 'Try again in a moment.')}</Note>}

            <div className={cx('overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                {['Order', 'Product', 'Qty', 'Main price', 'Discount price'].map((h, i) => <th key={h} className={cx(TH, i >= 2 && 'text-right')}>{h}</th>)}
                                <th className={cx(TH, 'text-right')}>Total sale price</th>
                                <th className={cx(TH, 'text-right')}>Karmo delivery fee</th>
                                <th className={cx(TH, 'text-right')}>Courier delivery fee</th>
                                <th className={TH}>Payment</th>
                                <th className={TH}>Pathao COD fee</th>
                                <th className={TH}>SSL fee</th>
                                <th className={TH}>bKash / Nagad fee</th>
                                <th className={TH}>Payment charges</th>
                                <th className={TH}>Vendor commission</th>
                            </tr>
                        </thead>
                        {isLoading ? (
                            <tbody>{Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={14} className="px-3 py-3"><div className="h-5 animate-pulse rounded bg-gray-100" /></td></tr>)}</tbody>
                        ) : !rows.length ? (
                            <tbody><tr><td colSpan={14} className="px-4 py-14 text-center text-sm text-gray-500">{isError ? 'Nothing to show — the orders did not load.' : 'No orders with these dates and filters.'}</td></tr></tbody>
                        ) : rows.map((r) => <OrderBlock key={r.id} r={r} />)}
                    </table>
                </div>
            </div>
            <p className="mt-2 text-xs text-gray-500"><span className="text-amber-500">*</span> COD fee by the rate until the courier reports its own charge. Fees are on the money each way brings, at the flat rates of Accounts › Settings.</p>
            {data && data.total > 0 && (
                <Pager page={data.page || page} totalPages={data.pages} total={data.total} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="orders" />
            )}
        </div>
    );
}
