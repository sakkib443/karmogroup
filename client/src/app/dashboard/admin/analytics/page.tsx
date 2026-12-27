"use client";

/**
 * Analytics: choose dates and any mix of filters, read the whole picture on one page, and
 * download the very orders behind it. The cards, chart and pipeline are the admin dashboard's.
 * Which place, product or customer is ahead is the Compare page's job.
 * Super admin, admin, manager. Data: GET /api/reports/sales, /breakdown and /orders.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuArrowRight, LuChartColumnBig, LuFactory, LuPackageCheck, LuPhoneCall, LuShoppingCart } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import PageGuide from '@/components/admin/PageGuide';
import { Btn, Card, PageHeader, cx, fmtDate, taka } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/components/admin/access';
import { Collected, DailyChart, OrderPipeline, Row, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import { Bars, Columns, hourLabel } from '@/components/admin/insights/charts';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import { getStatusConfig, paymentMethodLabel } from '@/lib/orderStatus';
import { partName, typeColor, typeName } from '@/lib/productTypes';
import { useGetBreakdownQuery, useGetSalesQuery, useLazyGetReportOrdersQuery, type ISalesReport } from '@/redux/api/reportApi';
import FilterBar from './_components/FilterBar';
import { EMPTY_FILTERS, SOURCE_NAME, useFilterWords, useReportFilters } from './_components/filters';
import { Delta, Empty, Meters, num, ordersText, pct } from './_components/parts';
import { fmtPeriod } from './_components/period';

const ORDERS = '/dashboard/admin/orders';
const IN_PROCESS = ['confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'];
const ON_THE_WAY = ['shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];
const WEEK = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const HOURS = Array.from({ length: 24 }, (_, h) => hourLabel(h));
/** The Orders page's names for the same dates. */
const ORDERS_DATE: Record<string, string> = { today: 'today', yesterday: 'yesterday', '7d': '7d', '30d': '30d', month: 'this_month', lastMonth: 'last_month', year: 'this_year' };
/** Over about three months the chart shows months: a line of 300 days cannot be read. */
const MONTHS_FROM = 93;

function trendOf(r?: ISalesReport) {
    const monthly = (r?.days || 0) > MONTHS_FROM;
    const by = new Map<string, { date: string; orders: number; revenue: number }>();
    for (const d of r?.daily || []) {
        const date = monthly ? d.date.slice(0, 7) : d.date;
        const m = by.get(date) || { date, orders: 0, revenue: 0 };
        m.orders += d.orders; m.revenue += d.revenue; by.set(date, m);
    }
    return { trend: [...by.values()], monthly };
}

const TH = 'border-b border-gray-200 pb-2 pl-4 text-right text-xs font-medium text-gray-500 first:pl-0 first:text-left';
const TD = 'py-2.5 pl-4 text-right tabular-nums first:pl-0 first:text-left';

export default function AnalyticsPage() {
    const filters = useReportFilters();
    const { range, f, set, query, zones } = filters;
    const words = useFilterWords(f, zones);
    const [metric, setMetric] = useState<'orders' | 'revenue'>('orders');
    const { data, isLoading, isFetching, isError } = useGetSalesQuery(query);
    const more = useGetBreakdownQuery(query);
    const [getOrders] = useLazyGetReportOrdersQuery();
    const r = data?.data;
    const b = more.data?.data;
    const t = r?.totals;
    const p = r?.previous;
    const { trend, monthly } = useMemo(() => trendOf(r), [r]);

    const allTime = range.from === 'all';
    const filtered = Object.values(f).some((x) => x !== 'all');
    const change = (now?: number, before?: number) => (allTime ? null : <Delta now={now} before={before} />);
    const v = (x: unknown) => (r && b ? num(x) : '…');
    const count = (s: string) => b?.byStatus.find((x) => x.status === s)?.n || 0;
    const sum = (keys: string[]) => keys.reduce((a, k) => a + count(k), 0);
    const period = r ? fmtPeriod(r.from, r.to) : 'Loading…';

    // The Orders page knows these dates by name, and the vendor; it does not take the other filters.
    const date = ORDERS_DATE[range.preset];
    const dateQuery = date ? `date=${date}` : '';
    const link = (status?: string) => `${ORDERS}?${[status && `status=${status}`, dateQuery, f.vendor !== 'all' && `vendor=${f.vendor}`].filter(Boolean).join('&')}`;

    const hours = b?.hours || Array(24).fill(0);
    const week = b?.weekdays || Array(7).fill(0);
    const busiest = (values: number[], labels: string[]) => {
        const top = Math.max(0, ...values);
        return top ? `Busiest: ${labels[values.indexOf(top)]}, ${ordersText(top)}.` : 'No orders with these dates and filters.';
    };

    /** The page as a file: its figures, its lists, and every order behind them. */
    const report = async (): Promise<ReportSpec | null> => {
        const { data: d } = await getOrders(query).unwrap();
        if (!d.rows.length || !r || !b || !t) return null;
        const product = f.division !== 'all';
        const count2 = (label: string, type: 'num' | 'money' = 'num') => ({ label, type });
        const list = (title: string, first: string, rows: { name: string; orders: number; value: number }[]) => ({
            title, columns: [{ label: first }, count2('Orders'), count2('Sales', 'money')],
            rows: rows.map((x) => [x.name, x.orders, x.value]), total: ['Total', sumOf(rows, (x) => x.orders), sumOf(rows, (x) => x.value)],
        });
        const pieces = (o: (typeof d.rows)[number]) => sumOf(o.items, (i) => i.quantity);
        return {
            name: `karmo-analytics-${d.from}-to-${d.to}`, title: 'Sales report', period, filters: words,
            cards: [
                { label: 'Orders', value: t.orders, type: 'num' }, { label: 'Confirmed (sold)', value: t.sold, type: 'num' },
                { label: 'Sales', value: t.soldValue, type: 'money' }, { label: 'Received', value: t.earned, type: 'money' },
                { label: 'Still to collect', value: t.due, type: 'money' }, { label: 'Average order', value: t.average, type: 'money' },
                { label: 'Pieces sold', value: t.pieces, type: 'num' }, { label: 'Delivered', value: t.delivered, type: 'num' },
                { label: 'Not confirmed yet', value: t.pending, type: 'num' }, { label: 'On hold', value: t.hold, type: 'num' },
                { label: 'Cancelled', value: t.cancelled, type: 'num' }, { label: 'Returned', value: t.returned, type: 'num' },
            ],
            sections: [
                {
                    title: monthly ? 'Month by month' : 'Day by day', columns: [monthly ? { label: 'Month' } : { label: 'Date', type: 'date' as const }, count2('Orders'), count2('Sales', 'money')],
                    rows: trend.filter((x) => x.orders || x.revenue).map((x) => [monthly ? new Date(`${x.date}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : x.date, x.orders, x.revenue]),
                    total: ['Total', t.orders, sumOf(trend, (x) => x.revenue)],
                },
                {
                    title: 'By product type', note: 'After discount, without delivery', columns: [{ label: 'Product type' }, count2('Pieces'), count2('Sales', 'money')],
                    rows: r.divisions.map((x) => [typeName(x.division), x.pieces, x.value]), total: ['Total', sumOf(r.divisions, (x) => x.pieces), sumOf(r.divisions, (x) => x.value)],
                },
                { title: 'Top products', note: 'The ten that sold most, after discount, without delivery', columns: [{ label: 'Product' }, count2('Pieces'), count2('Sales', 'money')], rows: r.products.map((x) => [x.name, x.pieces, x.value]) },
                list('By vendor', 'Sold by', r.sellers),
                list('By source', 'Source', r.sources.map((x) => ({ ...x, name: SOURCE_NAME[x.source] || x.source }))),
                list('By payment', 'Payment', r.payments.map((x) => ({ ...x, name: paymentMethodLabel(x.method) }))),
                ...(r.staff.length ? [{
                    title: 'Sales by staff', note: 'One order can be taken by one person and confirmed by another', columns: [{ label: 'Staff' }, { label: 'Role' }, count2('Taken'), count2('Confirmed'), count2('Delivered'), count2('Sales', 'money')],
                    rows: r.staff.map((x) => [x.name || '—', ROLE_LABEL[x.role as keyof typeof ROLE_LABEL] || x.role, x.taken, x.confirmed, x.delivered, x.value]),
                }] : []),
                ...(b.cancelReasons.length ? [{ title: 'Why orders are cancelled', columns: [{ label: 'Reason' }, count2('Orders')], rows: b.cancelReasons.map((x) => [x.reason, x.n]) }] : []),
                ...(b.coupons.length ? [{ title: 'Coupons used', columns: [{ label: 'Coupon' }, count2('Orders')], rows: b.coupons.map((x) => [x.code, x.n]) }] : []),
                {
                    title: 'Orders', note: 'Every order with these dates and filters, also the ones not confirmed or cancelled',
                    columns: [
                        { label: 'Order' }, { label: 'Date' }, { label: 'Status' }, { label: 'Sold by' }, { label: 'Vendor order ID', excelOnly: true }, { label: 'Customer' }, { label: 'Phone' },
                        { label: 'District' }, { label: 'Thana', excelOnly: true }, { label: 'Address', excelOnly: true }, { label: 'Products' }, { ...count2('Pieces'), excelOnly: true },
                        ...(product ? [count2('Chosen product', 'money')] : []), { ...count2('Delivery', 'money'), excelOnly: true }, { ...count2('Discount', 'money'), excelOnly: true }, count2('Order total', 'money'),
                        { label: 'Payment' }, { label: 'Paid', excelOnly: true }, { label: 'Source', excelOnly: true },
                    ],
                    rows: d.rows.map((o) => [
                        o.orderId, fmtDate(o.createdAt), getStatusConfig(o.status).label, o.vendor || 'Karmo', o.vendorOrderId, o.name || '', o.phone || '', o.city || '', o.area || '', o.address || '',
                        o.items.map((i) => `${i.quantity} × ${i.name}`).join('\n'), pieces(o), ...(product ? [o.amount] : []), o.delivery, o.discount, o.total,
                        paymentMethodLabel(o.paymentMethod), o.paymentStatus === 'paid' ? 'Yes' : 'No', SOURCE_NAME[o.source] || o.source,
                    ]),
                    total: ['Total', '', '', '', '', '', '', '', '', '', '', sumOf(d.rows, pieces), ...(product ? [sumOf(d.rows, (o) => o.amount)] : []), sumOf(d.rows, (o) => o.delivery), sumOf(d.rows, (o) => o.discount), sumOf(d.rows, (o) => o.total), '', '', ''],
                },
            ],
            notes: ['Sales = confirmed orders that were not cancelled or returned.', product && 'The money is for the chosen product only: other items in the same order, delivery and discounts are left out.'],
        };
    };

    return (
        <div className={cx('transition-opacity', (isFetching || more.isFetching) && !isLoading && 'opacity-70')}>
            <PageHeader title="Analytics" subtitle={r ? `${period}${allTime ? '' : ` · compared with ${fmtPeriod(r.previous.from, r.previous.to)}`}` : 'Loading…'}
                actions={<div className="flex flex-wrap gap-2 [&>*]:!h-9 [&>*]:!rounded-md">
                    <Btn icon={<LuChartColumnBig size={15} />} href="/dashboard/admin/compare">Compare</Btn>
                    <PageGuide page="sales" />
                    <DownloadMenu report={report} disabled={!t?.orders || !b} label={`Download ${t ? ordersText(t.orders) : 'orders'}`} />
                </div>} />

            <FilterBar {...filters} sellable={r?.sellable} />

            {(isError || more.isError) && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load the numbers. Try again in a moment.</p>}

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Orders" value={v(t?.orders)} tone="bg-[#d44348]" icon={<LuShoppingCart size={18} />} href={link()}
                    hint={<>{change(t?.orders, p?.orders)} {taka((t?.soldValue || 0) + (t?.pendingValue || 0))} placed{t?.cancelled ? ` · ${num(t.cancelled)} cancelled` : ''}</>} />
                <TodayCard label="Awaiting confirmation" value={v(t?.pending)} tone="bg-amber-500" icon={<LuPhoneCall size={18} />} href={link('pending')} hint="Waiting for the call" />
                <TodayCard label="In process" value={v(sum(IN_PROCESS))} tone="bg-violet-500" icon={<LuFactory size={18} />} href={link('in_process')}
                    hint={`Confirmed to courier · ${num(sum(ON_THE_WAY))} on the way`} />
                <TodayCard label="Delivered" value={v(t?.delivered)} tone="bg-emerald-500" icon={<LuPackageCheck size={18} />} href={link('delivered')}
                    hint={<>{change(t?.delivered, p?.delivered)} {taka(t?.deliveredValue)} of these orders{r?.onDates ? ` · ${num(r.onDates.delivered)} delivered on these dates` : ''}</>} />
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Card className="min-w-0" title={monthly ? 'Month by month' : 'Day by day'} description={period}
                    actions={<Toggle value={metric} onChange={setMetric} options={[{ value: 'orders', label: 'Orders' }, { value: 'revenue', label: 'Sales' }]} />}>
                    {r ? <DailyChart daily={trend} metric={metric} by={monthly ? 'month' : 'day'} height={370} /> : <div className="h-[370px] animate-pulse rounded-xl bg-gray-50" />}
                </Card>
                <Card className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500">Sales</p>
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
                        <span className="text-[28px] font-semibold leading-none tracking-tight text-gray-900">{r ? taka(t?.soldValue) : '…'}</span>
                        <span className="text-xs">{change(t?.soldValue, p?.soldValue)}</span>
                    </p>
                    <p className="mt-1.5 text-sm text-gray-500">{ordersText(t?.sold || 0)} confirmed · {num(t?.pieces)} {t?.pieces === 1 ? 'piece' : 'pieces'} ordered</p>
                    <div className="mt-3">
                        <Row label="Received" value={taka(t?.earned)} tone="text-emerald-600" />
                        <Row label="Still to collect" value={taka(t?.due ?? (t?.soldValue || 0) - (t?.earned || 0))} tone="text-amber-600" />
                        <Row label={`Not confirmed yet · ${num(t?.pending)}`} value={taka(t?.pendingValue)} tone="text-gray-500" />
                        <Row label={`On hold · ${num(t?.hold)}`} value={taka(t?.holdValue)} tone="text-gray-500" />
                        <Row label="Delivery charge (in sales)" value={f.division === 'all' ? taka(t?.shipping) : 'Not counted'} />
                        <Row label="Average order" value={taka(t?.average)} />
                        <Row label={`Cancelled · ${num(t?.cancelled)}`} value={taka(t?.cancelledValue)} tone="text-gray-500" />
                        <Row label={`Returned · ${num(t?.returned)}`} value={taka(t?.returnedValue)} tone="text-gray-500" />
                    </div>
                    {r?.onDates && (
                        <div className="mt-3 border-t border-gray-100 pt-2">
                            <p className="text-[11px] text-gray-500">On these dates, whatever day it was ordered:</p>
                            <Row label={filtered ? 'Money that came in' : 'Money that came in (= Payments)'} value={taka(r.onDates.received)} tone="text-emerald-600" />
                            <Row label={`Delivered · ${num(r.onDates.delivered)}`} value={taka(r.onDates.deliveredValue)} />
                        </div>
                    )}
                    <Collected pct={pct(t?.earned || 0, t?.soldValue || 0)} />
                </Card>
            </div>

            <OrderPipeline className="mb-4" total={t?.orders} count={count} query={dateQuery}
                description={filtered ? 'Click a step to open those orders. The Orders page opens without the filters above.' : date || allTime ? undefined : 'Click a step to open those orders, for all dates'} />

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-4">
                <Card title="By product type" description="After discount, without delivery. Press one to see only that type">
                    <Meters empty="No sales with these filters." rows={(r?.divisions || []).map((d) => ({
                        key: d.division, label: typeName(d.division), value: d.value, text: taka(d.value), color: typeColor(d.division),
                        active: f.division.split(':')[0] === d.division, onClick: () => set({ division: f.division === 'all' ? d.division : EMPTY_FILTERS.division }),
                        parts: d.parts.some((x) => x.part) ? d.parts.map((x) => ({ key: x.part || 'other', label: partName(d.division, x.part), text: taka(x.value) })) : undefined,
                    }))} />
                </Card>
                <Card title="By source" description="Press one to see only that source">
                    <Meters empty="No sales with these filters." rows={[...(r?.sources || [])].sort((x, y) => y.value - x.value).map((s) => ({
                        key: s.source, label: SOURCE_NAME[s.source] || s.source, value: s.value, text: taka(s.value), sub: ordersText(s.orders),
                        active: f.source === s.source, onClick: () => set({ source: f.source === s.source ? 'all' : s.source }),
                    }))} />
                </Card>
                <Card title="By vendor" description="Karmo's own orders next to each vendor's" actions={<Link href="/dashboard/admin/vendors/performance" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline">Report <LuArrowRight size={13} /></Link>}>
                    <Meters empty="No sales with these filters." rows={(r?.sellers || []).map((s) => ({
                        key: s.key, label: s.name, value: s.value, text: taka(s.value), sub: ordersText(s.orders), color: s.color,
                        active: f.vendor === s.key, onClick: () => set({ vendor: f.vendor === s.key ? 'all' : s.key }),
                    }))} />
                    {!!r?.vendors?.orders && (
                        <div className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-500">
                            <p className="font-medium text-gray-700">Through vendors: {ordersText(r.vendors.orders)} · {taka(r.vendors.value)}</p>
                            <p className="mt-0.5">Products {taka(r.vendors.goods)} · vendors&apos; commission {taka(r.vendors.commission)} · profit {taka(r.vendors.karmoGets)}{r.vendors.collectedByVendors > 0 && ` · ${taka(r.vendors.collectedByVendors)} was collected by the vendors`}</p>
                            {r.vendors.rows.length > 1 && r.vendors.rows.map((v) => (
                                <p key={v.vendor} className="mt-0.5">{v.name}: {ordersText(v.orders)} · {taka(v.value)} · commission {taka(v.commission)}</p>
                            ))}
                        </div>
                    )}
                </Card>
                <Card title="By payment" description="Press one to see only that payment">
                    <Meters empty="No sales with these filters." rows={[...(r?.payments || [])].sort((x, y) => y.value - x.value).map((s) => ({
                        key: s.method, label: paymentMethodLabel(s.method), value: s.value, text: taka(s.value), sub: ordersText(s.orders),
                        active: f.paymentMethod === s.method, onClick: () => set({ paymentMethod: f.paymentMethod === s.method ? 'all' : s.method }),
                    }))} />
                </Card>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card title="Top products" description="The ten that sold most, after discount" actions={<Link href="/dashboard/admin/compare" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline">Compare all <LuArrowRight size={13} /></Link>}>
                    {!r?.products.length ? <Empty>Nothing sold with these filters.</Empty> : (
                        <ol className="divide-y divide-gray-100 text-sm">{r.products.map((x, i) => (
                            <li key={x.name} className="flex items-center gap-3 py-2">
                                <span className="w-5 text-xs text-gray-400">{i + 1}</span>
                                <span className="min-w-0 flex-1 truncate text-gray-800">{x.name}</span>
                                <span className="text-xs text-gray-500">{num(x.pieces)} pcs</span>
                                <span className="w-24 text-right font-medium tabular-nums text-gray-900">{taka(x.value)}</span>
                            </li>
                        ))}</ol>
                    )}
                </Card>
                <Card title="Sales by staff" description="Orders taken by phone, and orders confirmed. An order counts once in Sales">
                    {!r?.staff.length ? <Empty>No staff sales with these filters.</Empty> : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[440px] text-sm text-gray-600">
                                <thead><tr>{['Staff', 'Taken', 'Confirmed', 'Delivered', 'Sales'].map((x) => <th key={x} className={TH}>{x}</th>)}</tr></thead>
                                <tbody>{r.staff.map((s) => (
                                    <tr key={s.id} className="border-b border-gray-100 last:border-0">
                                        <td className={TD}><span className="font-medium text-gray-900">{s.name || '—'}</span><span className="block text-xs text-gray-500">{ROLE_LABEL[s.role as keyof typeof ROLE_LABEL] || s.role}</span></td>
                                        <td className={TD}>{num(s.taken)}</td><td className={TD}>{num(s.confirmed)}</td><td className={TD}>{num(s.delivered)}</td>
                                        <td className={cx(TD, 'font-semibold text-gray-900')}>{taka(s.value)}</td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card title="Orders by hour" description={busiest(hours, HOURS.map((_, h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`))}><Columns values={hours} labels={HOURS} every={3} /></Card>
                <Card title="Orders by day of the week" description={busiest(week, WEEK)}><Columns values={week} labels={WEEK} /></Card>
                <Card title="Why orders are cancelled">
                    <Bars money={false} empty="No cancellations with these filters." rows={(b?.cancelReasons || []).map((x) => ({ key: x.reason, label: x.reason, n: x.n, color: '#9ca3af' }))} />
                </Card>
                <Card title="Coupons used">
                    <Bars money={false} empty="No coupon was used with these filters." rows={(b?.coupons || []).map((x) => ({ key: x.code, label: x.code, n: x.n, color: '#8b5cf6' }))} />
                </Card>
            </div>

            <Card title="Every day" description="Newest first">
                <div className="max-h-[420px] overflow-auto pr-3">
                    <table className="w-full min-w-[560px] text-sm text-gray-600">
                        <thead className="sticky top-0 bg-white"><tr>{['Date', 'Orders', 'Sold', 'Delivered', 'Cancelled', 'Sales'].map((x) => <th key={x} className={TH}>{x}</th>)}</tr></thead>
                        <tbody>{[...(r?.daily || [])].reverse().map((d) => (
                            <tr key={d.date} className={cx('border-b border-gray-100 last:border-0', !d.orders && 'opacity-50')}>
                                <td className={TD}>{fmtDate(d.date)}</td><td className={TD}>{d.orders}</td><td className={TD}>{d.sold}</td><td className={TD}>{d.delivered}</td><td className={TD}>{d.cancelled}</td>
                                <td className={cx(TD, 'font-semibold text-gray-900')}>{taka(d.revenue)}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
