"use client";

/**
 * Analytics: choose dates and any mix of filters, read the headline numbers, see the very
 * orders behind them in the list at the bottom, and download them. The cards, chart and pipeline are the admin dashboard's.
 * Which place, product or customer is ahead is the Compare page's job.
 * Super admin, admin, manager. Data: GET /api/reports/sales, /breakdown and /orders.
 */
import React, { useMemo, useRef, useState } from 'react';
import { LuChartColumnBig, LuFactory, LuPackageCheck, LuPhoneCall, LuShoppingCart } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { Btn, Card, PageHeader, cx, fmtDate, taka } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/components/admin/access';
import { Collected, DailyChart, OrderPipeline, Row, TodayCard, Toggle, type Step } from '@/components/admin/dashboards/OrdersOverview';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import { getStatusConfig, paymentMethodLabel } from '@/lib/orderStatus';
import { typeName } from '@/lib/productTypes';
import { useGetBreakdownQuery, useGetSalesQuery, useLazyGetReportOrdersQuery, type ISalesReport } from '@/redux/api/reportApi';
import FilterBar from './_components/FilterBar';
import OrderList from './_components/OrderList';
import { SOURCE_NAME, useFilterWords, useReportFilters } from './_components/filters';
import { Delta, num, ordersText, pct } from './_components/parts';
import { fmtPeriod } from './_components/period';

const ALL: Step = { key: 'all', label: 'All orders' };
const IN_PROCESS = ['confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'];
const ON_THE_WAY = ['shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];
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

export default function AnalyticsPage() {
    const filters = useReportFilters();
    const { range, f, query, zones } = filters;
    const words = useFilterWords(f, zones);
    const [metric, setMetric] = useState<'orders' | 'revenue'>('orders');
    const [step, setStep] = useState<Step>(ALL);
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

    // A card or a pipeline step shows its orders in the list at the bottom, under the same filters.
    const listRef = useRef<HTMLDivElement>(null);
    const show = (x: Step) => {
        setStep(x);
        listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const inStep = step.key === ALL.key ? t?.orders : b && sum(step.of || [step.key]);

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
                    <DownloadMenu report={report} disabled={!t?.orders || !b} label={`Download ${t ? ordersText(t.orders) : 'orders'}`} />
                </div>} />

            <FilterBar {...filters} sellable={r?.sellable} />

            {(isError || more.isError) && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load the numbers. Try again in a moment.</p>}

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Orders" value={v(t?.orders)} tone="bg-[#d44348]" icon={<LuShoppingCart size={18} />} onClick={() => show(ALL)}
                    hint={<>{change(t?.orders, p?.orders)} {taka((t?.soldValue || 0) + (t?.pendingValue || 0))} placed{t?.cancelled ? ` · ${num(t.cancelled)} cancelled` : ''}</>} />
                <TodayCard label="Pending orders" value={v(t?.pending)} tone="bg-amber-500" icon={<LuPhoneCall size={18} />} onClick={() => show({ key: 'pending', label: 'Pending' })} hint="Waiting for the call" />
                <TodayCard label="In process" value={v(sum(IN_PROCESS))} tone="bg-violet-500" icon={<LuFactory size={18} />} onClick={() => show({ key: 'in_process', label: 'In process', of: IN_PROCESS })}
                    hint={`Confirmed to courier · ${num(sum(ON_THE_WAY))} on the way`} />
                <TodayCard label="Delivered" value={v(t?.delivered)} tone="bg-emerald-500" icon={<LuPackageCheck size={18} />} onClick={() => show({ key: 'delivered', label: 'Delivered' })}
                    hint={<>{change(t?.delivered, p?.delivered)} {taka(t?.deliveredValue)} of these orders{r?.onDates ? ` · ${num(r.onDates.delivered)} delivered on these dates` : ''}</>} />
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Card className="min-w-0" title={monthly ? 'Month by month' : r?.hourly?.length ? 'Hour by hour' : 'Day by day'} description={period}
                    actions={<Toggle value={metric} onChange={setMetric} options={[{ value: 'orders', label: 'Orders' }, { value: 'revenue', label: 'Sales' }]} />}>
                    {r ? <DailyChart daily={r.hourly?.length ? r.hourly : trend} metric={metric} by={monthly ? 'month' : r.hourly?.length ? 'hour' : 'day'} height={370} /> : <div className="h-[370px] animate-pulse rounded-xl bg-gray-50" />}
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

            <OrderPipeline className="mb-4" total={t?.orders} count={count} active={step.key} onPick={show}
                description="With the dates and filters above. Click a step to see only those orders below" />

            <div ref={listRef} className="scroll-mt-20">
                <OrderList query={query} total={inStep} filters={words} product={f.division !== 'all'}
                    step={step.key === ALL.key ? undefined : step} onClear={() => setStep(ALL)} />
            </div>
        </div>
    );
}
