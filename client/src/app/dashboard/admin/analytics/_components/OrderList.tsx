"use client";

/** The orders behind the numbers above, under the same dates and filters, newest first. */
import React, { useState } from 'react';
import Link from 'next/link';
import { EmptyRow, LoadFailed, Pager, SkeletonRows, TD, TH, TR, TableCard, cx, fmtDate, taka } from '@/components/admin/ui';
import { getStatusConfig, paymentMethodLabel } from '@/lib/orderStatus';
import type { Step } from '@/components/admin/dashboards/OrdersOverview';
import { useGetReportOrderPageQuery, type AnalyticsQuery } from '@/redux/api/reportApi';
import { ordersText } from './parts';

const SIZE = 20;
const HEADS = ['Date', 'Order', 'Customer', 'Products', 'Sold by', 'Payment', 'Total', 'Status'];

export default function OrderList({ query, total, filters, product, step, onClear }: {
    query: AnalyticsQuery; total?: number; filters: string[];
    /** Only the orders at this step; `onClear` goes back to all of them. */
    step?: Step; onClear: () => void;
    /** One product type is picked: also show what that product alone comes to. */
    product: boolean;
}) {
    const status = step && (step.of || [step.key]).join(',');
    // Other dates, filters or step start again from the first page.
    const key = JSON.stringify([query, status]);
    const [at, setAt] = useState({ key, page: 1 });
    const page = at.key === key ? at.page : 1;
    const { currentData, isError, refetch } = useGetReportOrderPageQuery({ ...query, status, page, limit: SIZE });
    const rows = currentData?.data.rows;
    const all = total || 0;

    return (
        <section aria-label="Orders">
            <div className="mb-3">
                <h2 className="text-base font-semibold text-gray-900"><span>{step ? `${step.label} orders` : 'Orders'}</span>{total !== undefined && <span className="ml-2 text-sm font-normal text-gray-500">{ordersText(total)}</span>}
                    {step && <button type="button" onClick={onClear} className="ml-3 text-xs font-semibold text-[var(--color-primary)] hover:underline">Show all</button>}</h2>
                <p className="mt-0.5 text-sm text-gray-500">{filters.length ? filters.join(' · ') : 'Every order on these dates'}</p>
            </div>
            <TableCard footer={!!all && <Pager page={page} totalPages={Math.ceil(all / SIZE)} total={all} pageSize={SIZE} count={rows?.length} noun="orders" onPage={(p) => setAt({ key, page: p })} />}>
                <table className="w-full min-w-[980px]">
                    <thead className="bg-gray-50"><tr>{HEADS.map((h) => <th key={h} className={cx(TH, h === 'Total' && 'text-right')}>{h}</th>)}</tr></thead>
                    <tbody>
                        {isError ? <EmptyRow colSpan={HEADS.length}><LoadFailed onRetry={refetch} /></EmptyRow>
                            : !rows ? <SkeletonRows rows={8} cols={HEADS.length} />
                                : !rows.length ? <EmptyRow colSpan={HEADS.length}>No orders with these dates and filters.</EmptyRow>
                                    : rows.map((o) => {
                                        const st = getStatusConfig(o.status);
                                        return (
                                            <tr key={o._id} className={TR}>
                                                <td className={cx(TD, 'whitespace-nowrap')}>{fmtDate(o.createdAt)}</td>
                                                <td className={cx(TD, 'whitespace-nowrap')}><Link href={`/dashboard/admin/orders/${o._id}`} className="font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.orderId}</Link></td>
                                                <td className={TD}>
                                                    <span className="block font-medium text-gray-900">{o.name || '—'}</span>
                                                    <span className="block text-xs text-gray-500">{[o.phone, [o.area, o.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</span>
                                                </td>
                                                <td className={TD}>{o.items.map((i, k) => <span key={k} className="block">{i.quantity} × {i.name}</span>)}</td>
                                                <td className={cx(TD, 'whitespace-nowrap')}>{o.vendor || 'Karmo'}</td>
                                                <td className={cx(TD, 'whitespace-nowrap')}>{paymentMethodLabel(o.paymentMethod)}</td>
                                                <td className={cx(TD, 'whitespace-nowrap text-right font-semibold tabular-nums text-gray-900')}>
                                                    {taka(o.total)}
                                                    {product && Math.round(o.amount) !== Math.round(o.total) && <span className="block text-xs font-normal text-gray-500">this product {taka(o.amount)}</span>}
                                                </td>
                                                <td className={cx(TD, 'whitespace-nowrap')}><span className={cx('rounded-md px-2 py-1 text-xs font-semibold', st.badgeBg, st.badgeText)}>{st.label}</span></td>
                                            </tr>
                                        );
                                    })}
                    </tbody>
                </table>
            </TableCard>
        </section>
    );
}
