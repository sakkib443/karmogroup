"use client";

import { useState } from 'react';
import Link from 'next/link';
import {
    LuUsers, LuShoppingCart, LuCircleCheck, LuPhoneCall, LuCircleAlert, LuArrowUpRight, LuRadar, LuChartLine, LuActivity,
} from 'react-icons/lu';
import { PageHeader, taka, fmtDateTime, fmtDate, cx } from '@/components/admin/ui';
import { Panel, TodayCard, Toggle, SURFACE } from '@/components/admin/dashboards/OrdersOverview';
import { useGetTrackingOverviewQuery, type TrackingOverview, type TrackingPeriod, type TrackingGroup } from '@/redux/api/trackingApi';
import PeriodFilter, { type PeriodValue } from '@/components/admin/marketing/PeriodFilter';
import OrdersBySource from '@/components/admin/marketing/OrdersBySource';
import TrackingChart, { MetricToggle, type ChartMetric } from '@/components/admin/marketing/TrackingChart';

/**
 * Tracking report (super admin): what our server told Meta, GA4 and TikTok and what
 * failed, orders waiting to be confirmed, orders by ad, the visitor steps, and the
 * products people look at. Numbers only: no visitor's name or phone. Built from the
 * dashboard home's parts (OrdersOverview), so both pages look alike.
 */

const NAME = { meta: 'Facebook', ga4: 'Google Analytics', tiktok: 'TikTok' } as const;
const ICON = { meta: <LuRadar size={18} />, ga4: <LuChartLine size={18} />, tiktok: <LuActivity size={18} /> } as const;
const COLOR = { meta: ['#3b82f6', '#1d4ed8'], ga4: ['#fbb034', '#ea7c0c'], tiktok: ['#374151', '#111827'] } as const;
const KIND = { purchase: 'Purchase', delivered: 'Delivered', refund: 'Refund' } as const;
const ORDER = (id: string) => `/dashboard/admin/orders/${id}`;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const n = (v: number) => Number(v || 0).toLocaleString('en-IN');
const STEP_COLOR = ['#0a7fd0', '#6d3fe0', '#ea7c0c', '#c22f3d', '#374151', '#059467'];
const TH = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500';
const TD = 'px-4 py-3 text-sm text-gray-700';
const EMPTY = 'rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-400';

const QUICK: TrackingPeriod[] = ['1', '7', '30'];

/** The platform filter: each covers the channels whose ads it runs. */
const GROUPS: { value: TrackingGroup; label: string; color?: string; covers: string }[] = [
    { value: 'all', label: 'All', covers: '' },
    { value: 'meta', label: 'Meta', color: '#1877f2', covers: 'Facebook, Instagram, Messenger and WhatsApp' },
    { value: 'google', label: 'Google', color: '#ea7c0c', covers: 'Google search and YouTube' },
    { value: 'tiktok', label: 'TikTok', color: '#111827', covers: 'TikTok' },
];

export default function TrackingReportPage() {
    const [when, setWhen] = useState<PeriodValue>({ period: '7' });
    const [platform, setPlatform] = useState<TrackingGroup>('all');
    const { data, isLoading, isError, isFetching } = useGetTrackingOverviewQuery({ ...when, platform });
    const r = data?.data;
    const group = GROUPS.find((g) => g.value === platform);

    return (
        <div>
            <PageHeader
                title="Tracking report"
                subtitle="What our server sent to Facebook, Google and TikTok, and how visitors move through the shop."
                actions={
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <div className="inline-flex rounded-md bg-gray-100 p-0.5" role="group" aria-label="Platform">
                            {GROUPS.map((g) => (
                                <button key={g.value} type="button" onClick={() => setPlatform(g.value)} aria-pressed={platform === g.value}
                                    className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold transition',
                                        platform === g.value ? 'bg-gray-900 text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)]' : 'text-gray-500 hover:text-gray-800')}>
                                    {g.color && <span className="h-2 w-2 rounded-full" style={{ background: g.color }} />}{g.label}
                                </button>
                            ))}
                        </div>
                        <Toggle value={QUICK.includes(when.period) ? when.period : ('' as TrackingPeriod)} onChange={(p) => setWhen({ period: p })}
                            options={QUICK.map((q) => ({ value: q, label: q === '1' ? 'Today' : `${q} days` }))} />
                        <PeriodFilter value={when} onChange={setWhen} />
                    </div>
                }
            />
            {platform !== 'all' && group && (
                <p className="mb-4 flex items-center gap-2 rounded-md border border-gray-900/[0.07] bg-white px-3.5 py-2.5 text-[13px] text-gray-600">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: group.color }} />
                    <span>Showing <b className="text-gray-900">{group.label}</b> only: visitors and orders that came from {group.covers}, and what was sent to {group.label}.</span>
                    <button type="button" onClick={() => setPlatform('all')} className="ml-auto shrink-0 text-xs font-semibold text-gray-500 hover:text-gray-900">Show all</button>
                </p>
            )}
            {isError && <div className={cx(SURFACE, 'p-6 text-sm text-red-600')}>Could not load the report.</div>}
            {isLoading && <div className="h-64 animate-pulse rounded-md bg-gray-50" />}
            {r && <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}><Report r={r} /></div>}
        </div>
    );
}

function Report({ r }: { r: TrackingOverview }) {
    const [metric, setMetric] = useState<ChartMetric>('visitors');
    const f = r.funnel;
    const alerts = r.platforms.filter((p) => p.alert);
    const steps = [
        { label: 'Visitors', value: f.visitors },
        { label: 'Viewed a product', value: f.productViews },
        { label: 'Added to cart', value: f.addToCart },
        { label: 'Went to checkout', value: f.checkouts },
        { label: 'Placed an order', value: f.orders },
        { label: 'Confirmed', value: f.confirmed },
    ];
    const period = `${fmtDate(r.from)} – ${fmtDate(r.to)}`;
    const topViews = Math.max(1, ...r.products.map((p) => p.views));

    return (
        <div className="space-y-5">
            {alerts.map((p) => (
                <div key={p.platform} className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <LuCircleAlert className="mt-0.5 shrink-0" size={18} />
                    <div>
                        <b>{NAME[p.platform]}: the last {p.failStreak} sends failed.</b> The key may have expired or been removed.
                        {p.lastError && <> Last answer: <code className="break-all">{p.lastError}</code></>}{' '}
                        Check the key on the <Link className="font-medium underline" href={p.platform === 'ga4' ? '/dashboard/admin/marketing/analytics' : '/dashboard/admin/marketing/pixels'}>{p.platform === 'ga4' ? 'Google Analytics' : 'Facebook & TikTok'} page</Link>.
                    </div>
                </div>
            ))}

            {/* The period at a glance, like the dashboard home's top row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Visitors" value={n(f.visitors)} tone="bg-sky-500" icon={<LuUsers size={18} />}
                    hint={`${n(f.pageViews)} page views · bots left out: ${n(f.bots)}`} />
                <TodayCard label="Website orders" value={n(f.orders)} tone="bg-[#d44348]" icon={<LuShoppingCart size={18} />}
                    hint={`${pct(f.orders, f.visitors)}% of visitors ordered`} />
                <TodayCard label="Confirmed sales" value={n(f.confirmed)} tone="bg-emerald-500" icon={<LuCircleCheck size={18} />}
                    hint={`${pct(f.confirmed, f.orders)}% of orders · sent as Purchase`} />
                <TodayCard label="Waiting to be confirmed" value={n(r.waitingCod.count)} tone="bg-amber-500" icon={<LuPhoneCall size={18} />}
                    hint={`${taka(r.waitingCod.total)} not counted as sales yet`} href="/dashboard/admin/orders?status=pending" />
            </div>

            {/* The chart on the left, the period's steps beside it, as on the dashboard home */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="Day by day" description="Hover a day to see all its numbers. The chart always shows at least the last 7 days."
                    actions={<MetricToggle value={metric} onChange={setMetric} />}>
                    <TrackingChart daily={r.daily || []} metric={metric} height={280} />
                </Panel>

                <Panel title="Visitor steps" description={period}>
                    <ul>
                        {steps.map((s, i) => (
                            <li key={s.label} className="flex items-center justify-between gap-3 border-b border-gray-100 py-[9px] text-sm last:border-0">
                                <span className="flex min-w-0 items-center gap-2.5 text-gray-600">
                                    <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: STEP_COLOR[i] }} /><span className="truncate">{s.label}</span>
                                </span>
                                <span className="flex shrink-0 items-baseline gap-2">
                                    {i > 0 && <span className="text-[11px] text-gray-400">{pct(s.value, steps[i - 1].value)}%</span>}
                                    <span className="w-12 text-right font-semibold tabular-nums text-gray-900">{n(s.value)}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2 text-[11px] text-gray-400">% = share of the step above · Phone/WhatsApp taps: {n(f.contacts)}</p>
                </Panel>
            </div>

            {/* What each platform was told */}
            <div className="grid gap-4 md:grid-cols-3">
                {r.platforms.map((p) => {
                    const [from, to] = COLOR[p.platform];
                    const sent = p.orderEvents.sent + (p.browserEvents?.sent || 0);
                    const failed = p.orderEvents.failed + (p.browserEvents?.failed || 0);
                    return (
                        <section key={p.platform} className={cx(SURFACE, 'p-5')}>
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-[13px] font-medium text-gray-700">{NAME[p.platform]}</p>
                                    <p className="mt-2 text-[30px] font-semibold leading-none tabular-nums tracking-tight text-gray-900">{n(sent)}</p>
                                    <p className="mt-1 text-xs text-gray-500">events sent by our server</p>
                                </div>
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>{ICON[p.platform]}</span>
                            </div>
                            <dl className="mt-4 space-y-2 border-t border-gray-900/[0.06] pt-3 text-[13px]">
                                <div className="flex justify-between"><dt className="text-gray-500">Order events</dt><dd className="font-semibold tabular-nums text-gray-900">{n(p.orderEvents.sent)}</dd></div>
                                {p.browserEvents && <div className="flex justify-between"><dt className="text-gray-500">Shop events passed on</dt><dd className="font-semibold tabular-nums text-gray-900">{n(p.browserEvents.sent)}</dd></div>}
                                <div className="flex justify-between"><dt className="text-gray-500">Failed</dt><dd className={cx('font-semibold tabular-nums', failed ? 'text-red-600' : 'text-gray-900')}>{n(failed)}</dd></div>
                                {p.orderEvents.expired > 0 && <div className="flex justify-between"><dt className="text-gray-500">Given up</dt><dd className="font-semibold tabular-nums text-gray-900">{n(p.orderEvents.expired)}</dd></div>}
                            </dl>
                            {!p.on && <p className="mt-3 rounded bg-gray-50 px-2.5 py-1.5 text-xs text-gray-500">Server sending is off for {NAME[p.platform]}.</p>}
                        </section>
                    );
                })}
            </div>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <OrdersBySource r={r} />

                <Panel title="Waiting to be confirmed" description="Unpaid website orders. Confirming one sends its Purchase to Facebook, Google and TikTok."
                    actions={<Link href="/dashboard/admin/orders?status=pending" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-900">All <LuArrowUpRight size={13} /></Link>}>
                    {r.waitingCod.oldest.length === 0 ? (
                        <p className={EMPTY}>None waiting.</p>
                    ) : (
                        <ul>
                            {r.waitingCod.oldest.map((o) => (
                                <li key={o._id} className="flex items-center justify-between gap-3 border-t border-gray-100 py-3 first:border-t-0 first:pt-0">
                                    <div className="min-w-0">
                                        <Link href={ORDER(o._id)} className="text-sm font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.orderId}</Link>
                                        <p className="text-xs text-gray-500">{fmtDateTime(o.createdAt)}</p>
                                    </div>
                                    <span className="text-[15px] font-semibold tabular-nums text-gray-900">{taka(o.total)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {r.waitingCod.count > r.waitingCod.oldest.length && <p className="mt-3 text-xs text-gray-400">The oldest {r.waitingCod.oldest.length} of {n(r.waitingCod.count)}.</p>}
                </Panel>
            </div>

            <Panel title="Products: looked at, added to cart" description="Many views but few carts: worth checking the price, photos or description.">
                {r.products.length === 0 ? (
                    <p className={EMPTY}>No product views counted yet.</p>
                ) : (
                    <ul className="space-y-3">
                        {r.products.map((p) => (
                            <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1">
                                <span className="truncate text-sm font-medium text-gray-900">{p.name || p.id}</span>
                                <span className="text-xs tabular-nums text-gray-500">{n(p.views)} views · {n(p.carts)} carts · <b className="text-gray-800">{pct(p.carts, p.views)}%</b></span>
                                <span className="col-span-2 block h-1.5 overflow-hidden rounded-full bg-gray-900/[0.06]">
                                    <span className="relative block h-full rounded-full bg-sky-500/40" style={{ width: `${Math.max(3, (p.views / topViews) * 100)}%` }}>
                                        <span className="absolute inset-y-0 left-0 rounded-full bg-[#d44348]" style={{ width: `${p.views ? Math.min(100, (p.carts / p.views) * 100) : 0}%` }} />
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
                <p className="mt-4 flex gap-4 text-[11px] text-gray-400">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-500/40" /> views</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#d44348]" /> share added to cart</span>
                </p>
            </Panel>

            <Panel title="Recent failures" description="Failed sends are tried again by themselves after 5, 15, 60 and 240 minutes. An order's page has a Send again button.">
                {r.recentFailed.length === 0 ? (
                    <p className={EMPTY}>Nothing failed in this period.</p>
                ) : (
                    <div className="-mx-5 overflow-x-auto sm:-mx-6">
                        <table className="w-full min-w-[640px]">
                            <thead className="border-y border-gray-100 bg-gray-50/60"><tr><th className={TH}>When</th><th className={TH}>Platform</th><th className={TH}>Order</th><th className={TH}>Answer</th><th className={TH}>Next try</th></tr></thead>
                            <tbody>
                                {r.recentFailed.map((l) => (
                                    <tr key={l._id} className="border-b border-gray-100 align-top last:border-0">
                                        <td className={cx(TD, 'whitespace-nowrap')}>{fmtDateTime(l.at)}</td>
                                        <td className={TD}>{NAME[l.platform]} · {KIND[l.kind]}</td>
                                        <td className={TD}>{l.order ? <Link className="font-medium text-[var(--color-primary)] hover:underline" href={ORDER(l.order)}>{l.orderNo}</Link> : l.orderNo}</td>
                                        <td className={TD}><span className="break-all text-xs">{l.status === 'expired' ? `Given up: ${l.error}` : l.error}</span></td>
                                        <td className={cx(TD, 'whitespace-nowrap')}>{l.nextTryAt ? fmtDateTime(l.nextTryAt) : '–'} <span className="text-xs text-gray-400">({l.attempts} tries)</span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </div>
    );
}
