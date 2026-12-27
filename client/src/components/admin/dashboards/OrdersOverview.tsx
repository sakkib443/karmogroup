"use client";

/**
 * The super admin / admin / manager dashboard's numbers, from GET /reports/overview (the
 * period there is Analytics' sales report for the same days, so both pages agree):
 *   TodayCards   — today at a glance (Dhaka day, midnight to midnight)
 *   OrdersTrend  — orders or sales per day for the running 7 or 30 days, or per hour for 1 or 2, a smooth area
 *                  chart, with that period's totals in the panel beside it
 * OrderPipeline (orders per step) and the pieces above also make up Analytics' Orders tab.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { LuArrowRight, LuArrowUpRight, LuShoppingCart, LuPhoneCall, LuFactory, LuPackageCheck } from 'react-icons/lu';
import { useGetOverviewQuery } from '@/redux/api/reportApi';
import { taka, cx } from '@/components/admin/ui';
import { toneOf } from '@/components/admin/tones';
import { STATUS_COLOR } from '@/lib/orderStatus';

const ORDERS = '/dashboard/admin/orders';
const BRAND = '#d44348';
const n = (v: unknown) => Number(v || 0).toLocaleString('en-IN');

/* ─── The look of every box here ─────────────────────────── */

/** A hairline edge and a soft, wide shadow: the box lifts off the white page without a hard line. */
export const SURFACE = 'rounded-md border border-gray-900/[0.07] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_16px_-10px_rgba(16,24,40,0.10)]';
export const LIFT = 'transition duration-200 hover:border-gray-900/[0.12] hover:shadow-[0_2px_4px_rgba(16,24,40,0.05),0_12px_24px_-14px_rgba(16,24,40,0.18)]';

export function Panel({ title, description, actions, children, className }: {
    title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
    return (
        <section className={cx('min-w-0 p-5 sm:p-6', SURFACE, className)}>
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold text-gray-900">{title}</h2>
                    {description && <p className="mt-0.5 text-[13px] text-gray-500">{description}</p>}
                </div>
                {actions}
            </div>
            {children}
        </section>
    );
}

/** The shortcuts at the foot of a dashboard. */
export function Shortcuts({ links, className }: { links: { href: string; icon: React.ReactNode; label: string; note: string; color: string }[]; className: string }) {
    return (
        <div className={cx('mt-5 grid gap-4', className)}>
            {links.map((l) => (
                <Link key={l.href} href={l.href} className={cx('group flex items-center gap-3.5 p-4', SURFACE, LIFT)}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white" style={{ background: l.color }}>{l.icon}</span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-gray-900">{l.label}</span>
                        <span className="block truncate text-xs text-gray-500">{l.note}</span>
                    </span>
                    <LuArrowRight size={16} className="shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-700" />
                </Link>
            ))}
        </div>
    );
}

/* ─── Today ──────────────────────────────────────────────── */

export function TodayCard({ label, value, hint, icon, tone, href, onClick }: {
    label: string; value: React.ReactNode; hint?: React.ReactNode; icon: React.ReactNode; tone: string; href?: string;
    /** Instead of `href`, where the page shows those orders itself. */
    onClick?: () => void;
}) {
    const [from, to, ground, edge] = toneOf(tone);
    const body = (
        <>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[13px] font-medium text-gray-700">{label}</p>
                    <p className="mt-2 text-[30px] font-semibold leading-none tabular-nums tracking-tight text-gray-900">{value}</p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white"
                    style={{ background: `linear-gradient(135deg, ${from}, ${to})`, boxShadow: `0 4px 10px -6px ${to}80` }}>{icon}</span>
            </div>
            {hint && (
                <p className="mt-4 flex items-center justify-between gap-2 border-t border-gray-900/[0.06] pt-3 text-xs text-gray-600">
                    <span className="min-w-0">{hint}</span>
                    {(href || onClick) && <LuArrowUpRight size={14} className="shrink-0 text-gray-400 transition-colors group-hover:text-gray-800" />}
                </p>
            )}
        </>
    );
    const cls = cx('group block p-5', SURFACE);
    const paint = { backgroundColor: ground, borderColor: edge };
    if (onClick) return <button type="button" onClick={onClick} className={cx(cls, LIFT, 'w-full text-left')} style={paint}>{body}</button>;
    return href
        ? <Link href={href} className={cx(cls, LIFT)} style={paint}>{body}</Link>
        : <div className={cls} style={paint}>{body}</div>;
}

/** An open dashboard asks for new numbers every minute, but not while its tab is hidden. */
export const LIVE = { pollingInterval: 60_000, skipPollingIfUnfocused: true };

export function TodayCards() {
    const { data, isLoading } = useGetOverviewQuery(30, LIVE);
    const t: Partial<NonNullable<typeof data>['data']['today']> = data?.data?.today || {};
    const v = (x: unknown) => (isLoading ? '…' : n(x));
    return (
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TodayCard
                label="Today's orders" value={v(t.placed)} tone="bg-[#d44348]" icon={<LuShoppingCart size={18} />}
                hint={isLoading ? ' ' : <>{taka(t.placedValue)} placed today{t.cancelled ? ` · ${n(t.cancelled)} cancelled` : ''}</>}
                href={`${ORDERS}?date=today`}
            />
            <TodayCard
                label="Pending orders" value={v(t.pending)} tone="bg-amber-500" icon={<LuPhoneCall size={18} />}
                hint={isLoading ? 'Waiting for the call' : `Waiting for the call${t.hold ? ` · ${n(t.hold)} on hold` : ''}`} href={`${ORDERS}?status=pending`}
            />
            <TodayCard
                label="In process" value={v(t.inProcess)} tone="bg-violet-500" icon={<LuFactory size={18} />}
                hint={isLoading ? ' ' : `${n(t.onTheWay)} more are on the way`} href={`${ORDERS}?status=in_process`}
            />
            <TodayCard
                label="Delivered today" value={v(t.delivered)} tone="bg-emerald-500" icon={<LuPackageCheck size={18} />}
                hint={isLoading ? ' ' : `${taka(t.deliveredValue)} delivered`} href={`${ORDERS}?status=delivered_today`}
            />
        </div>
    );
}

/* ─── The chart ──────────────────────────────────────────── */

/** Smooth line through the points that never overshoots a value (monotone cubic, like d3's curveMonotoneX). */
export function monotonePath(pts: { x: number; y: number }[]) {
    const len = pts.length;
    if (!len) return '';
    if (len === 1) return `M${pts[0].x},${pts[0].y}`;
    const m: number[] = [];
    for (let i = 0; i < len - 1; i++) m[i] = (pts[i + 1].y - pts[i].y) / (pts[i + 1].x - pts[i].x);
    const t: number[] = new Array(len);
    t[0] = m[0];
    t[len - 1] = m[len - 2];
    for (let i = 1; i < len - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
    for (let i = 0; i < len - 1; i++) {
        if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
        const a = t[i] / m[i];
        const b = t[i + 1] / m[i];
        const s = a * a + b * b;
        if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
    }
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < len - 1; i++) {
        const h = (pts[i + 1].x - pts[i].x) / 3;
        d += ` C${pts[i].x + h},${pts[i].y + t[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - t[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
    }
    return d;
}

/** A round top for the y axis: 0, step, 2·step… with 4 steps. */
export function niceTicks(max: number, floor: number) {
    const top = Math.max(max, floor);
    const raw = top / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) || 10 * p;
    return [0, 1, 2, 3, 4].map((i) => i * step);
}

const compactTaka = (v: number) =>
    v >= 100000 ? `৳${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `৳${+(v / 1000).toFixed(1)}k` : `৳${v}`;

/** Today in Dhaka, as the chart's dates are written. */
const TODAY = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** "2026-10" → "Oct 26" (Analytics' long ranges are drawn month by month). */
const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });

/** "2026-12-28T14" → "2 pm". */
const hourOf = (key: string) => Number(key.slice(11));
const hourText = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;
/** An hour under the chart; midnight carries the day's name. */
const hourLabel = (key: string) => (hourOf(key) ? hourText(hourOf(key)) : key.slice(0, 10) === TODAY() ? 'Today' : dayLabel(key.slice(0, 10)));

/** Orders or sales per day (per month or hour with `by`), as a smooth area chart. */
export function DailyChart({ daily, metric, by = 'day', height = 280, money = 'Sales', noun }: {
    daily: { date: string; orders: number; revenue: number }[]; metric: 'orders' | 'revenue'; by?: 'day' | 'month' | 'hour'; height?: number;
    /** What `revenue` is called here. */
    money?: string;
    /** Counts something other than orders ("Applications"): no money line. */
    noun?: string;
}) {
    const wrap = useRef<HTMLDivElement>(null);
    const [w, setW] = useState(720);
    const [hover, setHover] = useState<number | null>(null);

    useEffect(() => {
        const el = wrap.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const H = w < 560 ? Math.min(height, 250) : height;   // a phone does not need the tall one
    const pad = { l: 52, r: 14, t: 14, b: 30 };
    const values = daily.map((d) => d[metric]);
    const ticks = niceTicks(Math.max(0, ...values), metric === 'orders' ? 4 : 1000);
    const top = ticks[ticks.length - 1];
    const innerW = w - pad.l - pad.r;
    const innerH = H - pad.t - pad.b;
    const x = (i: number) => pad.l + (daily.length > 1 ? (i / (daily.length - 1)) * innerW : innerW / 2);
    const y = (v: number) => pad.t + innerH - (v / top) * innerH;
    const pts = daily.map((d, i) => ({ x: x(i), y: y(d[metric]) }));
    const line = monotonePath(pts);
    const area = pts.length ? `${line} L${pts[pts.length - 1].x},${y(0)} L${pts[0].x},${y(0)} Z` : '';
    /* As many date labels as fit (~58px each, at most 8), so they never run into each other on a phone. */
    const fit = Math.max(2, Math.min(8, Math.floor(innerW / 58)));
    const least = Math.max(1, Math.ceil(daily.length / fit));
    const every = by === 'hour' ? [1, 2, 3, 4, 6, 12].find((k) => k >= least) || 24 : least;
    const fmt = metric === 'orders' ? (v: number) => n(v) : compactTaka;
    const allZero = values.every((v) => !v);

    const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - r.left;
        const i = Math.round(((px - pad.l) / innerW) * (daily.length - 1));
        setHover(Math.min(daily.length - 1, Math.max(0, i)));
    };

    const h = hover != null ? daily[hover] : null;

    return (
        <div ref={wrap} className="relative w-full min-w-0 overflow-hidden">
            <svg width={w} height={H} className="block" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img"
                aria-label={`${metric === 'orders' ? noun || 'Orders' : money} per ${by}`}>
                <defs>
                    <linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={BRAND} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={BRAND} stopOpacity={0.02} />
                    </linearGradient>
                </defs>
                {ticks.map((tv) => (
                    <g key={tv}>
                        <line x1={pad.l} x2={w - pad.r} y1={y(tv)} y2={y(tv)} stroke="#eef0f3" strokeDasharray={tv ? '4 4' : undefined} />
                        <text x={pad.l - 10} y={y(tv) + 4} textAnchor="end" fontSize="11" fill="#9ca3af">{fmt(tv)}</text>
                    </g>
                ))}
                {daily.map((d, i) => (i % every === 0 || i === daily.length - 1) && (i === daily.length - 1 || x(daily.length - 1) - x(i) >= 62) ? (
                    <text key={d.date} x={x(i)} y={H - 8} textAnchor={i === daily.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize="11" fill="#9ca3af">
                        {by === 'month' ? monthLabel(d.date) : by === 'hour' ? hourLabel(d.date) : d.date === TODAY() ? 'Today' : dayLabel(d.date)}
                    </text>
                ) : null)}
                <path d={area} fill="url(#dash-area)" />
                <path d={line} fill="none" stroke={BRAND} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
                {h && hover != null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke="#d1d5db" strokeDasharray="3 3" />
                        <circle cx={x(hover)} cy={y(h[metric])} r={4.5} fill="#fff" stroke={BRAND} strokeWidth={2} />
                    </g>
                )}
            </svg>

            {allZero && (
                <p className="pointer-events-none absolute inset-x-0 top-[42%] text-center text-sm text-gray-400">No {(noun || 'Orders').toLowerCase()} {by === 'hour' ? 'in these hours' : 'in these days'} yet.</p>
            )}

            {h && hover != null && (
                <div
                    className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-md border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
                    style={{ left: Math.min(Math.max(x(hover) - 75, 0), w - 160) }}
                >
                    <p className="font-semibold text-gray-900">{by === 'month'
                        ? new Date(`${h.date}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
                        : `${new Date(`${h.date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}${by === 'hour' ? `, ${hourText(hourOf(h.date))} – ${hourText(hourOf(h.date) + 1)}` : ''}`}</p>
                    <p className="mt-1 flex justify-between gap-4 text-gray-600"><span>{noun || 'Orders'}</span><span className="font-semibold text-gray-900">{n(h.orders)}</span></p>
                    {!noun && <p className="flex justify-between gap-4 text-gray-600"><span>{money}</span><span className="font-semibold text-gray-900">{taka(h.revenue)}</span></p>}
                </div>
            )}
        </div>
    );
}

/* ─── Chart card + the period's totals ───────────────────── */

export function Toggle<T extends string | number>({ value, options, onChange }: {
    value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
    return (
        <div className="inline-flex rounded-md bg-gray-100 p-0.5">
            {options.map((o) => (
                <button key={String(o.value)} type="button" onClick={() => onChange(o.value)}
                    className={cx('whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold transition',
                        value === o.value ? 'bg-[#d44348] text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)]' : 'text-gray-500 hover:text-gray-800')}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

/** `dot` is the colour mark in front of the label. */
export function Row({ label, value, tone, dot }: { label: string; value: React.ReactNode; tone?: string; dot?: string }) {
    return (
        <div className="flex items-center justify-between gap-4 border-b border-gray-100 py-[11px] text-sm last:border-0">
            <span className="flex items-center gap-2.5 text-gray-600">{dot && <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: dot }} />}{label}</span>
            <span className={cx('font-semibold tabular-nums', tone || 'text-gray-900')}>{value}</span>
        </div>
    );
}

/** How much of the sold money has come in, under the totals panel. */
export function Collected({ pct }: { pct: number }) {
    return (
        <div className="mt-4">
            <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-gray-600">Collected</span>
                <span className="font-semibold text-gray-900">{n(pct)}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-[width] duration-500" style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <p className="mt-2 text-[11px] leading-snug text-gray-400">Sold counts an order once it is confirmed, delivery charge included. Received = paid in full (online or cash on delivery) or the advance so far. Pending, on hold, cancelled, returned and refunded orders are left out.</p>
        </div>
    );
}

export function OrdersTrend() {
    const [days, setDays] = useState<1 | 2 | 7 | 30>(30);
    const [metric, setMetric] = useState<'orders' | 'revenue'>('orders');
    const { data, isLoading, isError } = useGetOverviewQuery(days, LIVE);
    const o = data?.data;
    const daily = useMemo(() => o?.daily || [], [o]);
    const p: Partial<NonNullable<typeof o>['period']> = o?.period || {};
    const vendors = o?.vendors;
    // The words follow the numbers on screen: the last ones stay until the new ones are in.
    const shown = o?.days || days;
    const hourly = shown <= 2;
    const range = o ? (shown === 1 ? `Today, ${dayLabel(p.to || '')}` : `${dayLabel(p.from || '')} → ${dayLabel(p.to || '')}`) : '';
    // The hour with the most orders (or sales), said in words above the hourly chart.
    const top = hourly ? daily.reduce<(typeof daily)[number] | null>((a, d) => (d[metric] > (a?.[metric] || 0) ? d : a), null) : null;
    const busiest = top && top.orders > 1 ? ` · most at ${hourText(hourOf(top.date))}${shown === 2 ? (top.date.slice(0, 10) === p.to ? ' today' : ' yesterday') : ''} (${metric === 'orders' ? n(top.orders) : taka(top.revenue)})` : '';

    return (
        <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
            {/* grid-cols-1 = minmax(0,1fr): the column follows the screen, not the chart's width. */}
            <Panel title={`${metric === 'orders' ? 'Orders' : 'Sales'} ${hourly ? 'by hour' : 'by day'}`} description={range ? (hourly ? `${range}${busiest}` : `${range}, last ${shown} days`) : 'Loading…'}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Toggle value={days} onChange={setDays} options={[{ value: 1, label: '1 day' }, { value: 2, label: '2 days' }, { value: 7, label: '7 days' }, { value: 30, label: '30 days' }]} />
                        <Toggle value={metric} onChange={setMetric} options={[{ value: 'orders', label: 'Orders' }, { value: 'revenue', label: 'Sales' }]} />
                    </div>
                }>
                <div className={cx('transition-opacity', !!o && shown !== days && 'opacity-60')}>
                    {isError && !o ? <p className="py-24 text-center text-sm text-red-600">Could not load the chart.</p>
                        : isLoading || !daily.length ? <div className="h-[250px] sm:h-[430px] animate-pulse rounded-md bg-gray-50" />
                            : <DailyChart daily={daily} metric={metric} by={hourly ? 'hour' : 'day'} height={430} />}
                </div>
            </Panel>

            <Panel title={shown === 1 ? 'Today' : `Last ${shown} days`} description="Orders and money">
                <p className="flex items-baseline gap-2">
                    <span className="text-[34px] font-semibold leading-none tracking-tight text-gray-900">{isLoading ? '…' : n(p.orders)}</span>
                    <span className="text-sm text-gray-500">{p.orders === 1 ? 'order' : 'orders'} · {n(p.pieces)} {p.pieces === 1 ? 'piece' : 'pieces'}</span>
                </p>
                <div className="mt-4">
                    <Row label={`Sold · ${n(p.soldOrders)} confirmed`} value={taka(p.sold)} dot="#d44348" />
                    <Row label={`Not confirmed yet · ${n(p.pending)}`} value={taka(p.pendingValue)} tone="text-gray-500" dot="#9ca3af" />
                    <Row label={`On hold · ${n(p.hold)}`} value={taka(p.holdValue)} tone="text-gray-500" dot="#a855f7" />
                    <Row label="Received" value={taka(p.earned)} tone="text-emerald-600" dot="#10b981" />
                    <Row label="Still to collect" value={taka(p.toCollect)} tone="text-amber-600" dot="#f59e0b" />
                    <Row label="Delivery charge (in sold)" value={taka(p.delivery)} dot="#0ea5e9" />
                    {!!vendors?.orders && <Row label={`Through vendors (in sold) · ${n(vendors.orders)}`} value={taka(vendors.value)} dot="#4f46e5" />}
                    {!!vendors?.orders && <Row label="Vendors’ commission" value={`−${taka(vendors.commission)}`} tone="text-gray-500" dot="#4f46e5" />}
                    <Row label="Average order" value={taka(p.average)} dot="#8b5cf6" />
                    <Row label="Cancelled" value={n(p.cancelled)} tone="text-gray-500" dot="#475569" />
                    <Row label="Returned / refunded" value={n(p.returned)} tone="text-gray-500" dot="#475569" />
                </div>
                <Collected pct={Number(p.collectedPct || 0)} />
            </Panel>
        </div>
    );
}

/* ─── Pipeline ───────────────────────────────────────────── */

const PIPELINE: Step[] = [
    { key: 'all', label: 'All orders' },
    { key: 'pending', label: 'Pending' },
    { key: 'hold', label: 'Hold' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'factory', label: 'Factory' },
    { key: 'courier_entry', label: 'Courier entry' },
    { key: 'shipped', label: 'Shipped' },
    { key: 'out_on_road', label: 'On the way', of: ['on_the_way', 'out_for_delivery', 'delivery_attempt'] },
    { key: 'delivered', label: 'Delivered' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'returned', label: 'Returned' },
    { key: 'refunded', label: 'Refunded' },
];

/** One step with how many are in it: a link, or a button where the page shows them itself. */
export function StepTile({ label, value, color, share, href, onClick, active, mark }: {
    label: string; value: React.ReactNode; color: string;
    /** This step's part of the whole, 0 to 100. */
    share?: number; href?: string; onClick?: () => void; active?: boolean; mark?: string;
}) {
    const body = (
        <>
            <span className="flex items-center gap-2 text-[13px] font-medium text-gray-700">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} /> <span className="truncate">{label}</span>
            </span>
            <span className="mt-1.5 block text-2xl font-semibold tabular-nums leading-tight tracking-tight" style={{ color }}>{value}</span>
            <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-gray-900/[0.07]">
                <span className="block h-full rounded-full" style={{ width: `${share ? Math.max(3, Math.min(100, share)) : 0}%`, background: color }} />
            </span>
            {mark && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-amber-500" aria-label={mark} />}
        </>
    );
    const cls = cx('relative block min-w-0 rounded-md border bg-white px-4 py-3.5 text-left transition',
        active ? 'border-[var(--color-primary)] shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.10)]'
            : 'border-gray-900/[0.08] hover:border-gray-900/[0.16] hover:shadow-[0_10px_20px_-12px_rgba(16,24,40,0.35)]');
    return href
        ? <Link href={href} className={cls}>{body}</Link>
        : <button type="button" onClick={onClick} aria-pressed={active} className={cls}>{body}</button>;
}

/** Orders at every step. `query` is added to each step's link to the Orders page. */
export type Step = { key: string; label: string; of?: string[] };
export function OrderPipeline({ total, count, query = '', description = 'All time. Click a step to open those orders', className = 'mb-5', active, onPick }: {
    total?: number; count: (status: string) => number; query?: string; description?: string; className?: string;
    /** The page shows the step's orders itself: `active` is the one chosen. */
    active?: string; onPick?: (step: Step) => void;
}) {
    return (
        <Panel title="Order pipeline" description={description} className={className}>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {PIPELINE.map((p) => {
                    const step = p.of?.[0] || p.key;
                    const color = p.key === 'all' ? '#374151' : STATUS_COLOR[step] || '#9ca3af';
                    const value = p.key === 'all' ? total : (p.of || [p.key]).reduce((sum, k) => sum + count(k), 0);
                    const share = total ? (Number(value || 0) / total) * 100 : 0;
                    const params = [p.key !== 'all' && `status=${p.key}`, query].filter(Boolean).join('&');
                    return (
                        <StepTile key={p.key} {...(onPick ? { onClick: () => onPick(p), active: active === p.key } : { href: params ? `${ORDERS}?${params}` : ORDERS })} label={p.label} value={n(value)} color={color}
                            share={p.key === 'all' ? 100 : share} />
                    );
                })}
            </div>
        </Panel>
    );
}
