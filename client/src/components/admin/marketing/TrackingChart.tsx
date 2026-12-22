"use client";

/**
 * The Tracking report's daily chart: visitors, product views, add to cart or orders per
 * day, as the same smooth area chart as the dashboard home (monotonePath, niceTicks from
 * OrdersOverview). Hovering a day shows all its numbers.
 */
import React, { useEffect, useRef, useState } from 'react';
import { monotonePath, niceTicks, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import type { TrackingOverview } from '@/redux/api/trackingApi';

type Day = TrackingOverview['daily'][number];
export type ChartMetric = 'visitors' | 'productViews' | 'addToCart' | 'orders';

const METRICS: { value: ChartMetric; label: string; color: string }[] = [
    { value: 'visitors', label: 'Visitors', color: '#0a7fd0' },
    { value: 'productViews', label: 'Product views', color: '#6d3fe0' },
    { value: 'addToCart', label: 'Add to cart', color: '#ea7c0c' },
    { value: 'orders', label: 'Orders', color: '#d44348' },
];
const ROWS: { key: keyof Day; label: string }[] = [
    { key: 'visitors', label: 'Visitors' },
    { key: 'productViews', label: 'Product views' },
    { key: 'addToCart', label: 'Add to cart' },
    { key: 'checkouts', label: 'Checkouts' },
    { key: 'orders', label: 'Orders' },
    { key: 'confirmed', label: 'Confirmed' },
];
const n = (v: number) => Number(v || 0).toLocaleString('en-IN');
const TODAY = () => new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
const dayLabel = (iso: string) => iso.length === 7
    ? new Date(`${iso}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
    : new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const longLabel = (iso: string) => iso.length === 7
    ? new Date(`${iso}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** Over about three months a line per day is too thin to read: add the days up by month ("YYYY-MM"). */
function byMonth(days: Day[]): Day[] {
    const out: Day[] = [];
    for (const d of days) {
        const ym = d.date.slice(0, 7);
        const last = out[out.length - 1];
        if (last && last.date === ym) {
            for (const r of ROWS) (last[r.key] as number) += Number(d[r.key]) || 0;
            last.pageViews += Number(d.pageViews) || 0;
        } else out.push({ ...d, date: ym });
    }
    return out;
}

export function MetricToggle({ value, onChange }: { value: ChartMetric; onChange: (v: ChartMetric) => void }) {
    return <Toggle value={value} onChange={onChange} options={METRICS.map((m) => ({ value: m.value, label: m.label }))} />;
}

export default function TrackingChart({ daily: days, metric, height = 300 }: { daily: Day[]; metric: ChartMetric; height?: number }) {
    const daily = days.length > 92 ? byMonth(days) : days;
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

    const color = METRICS.find((m) => m.value === metric)?.color || '#d44348';
    const H = w < 560 ? Math.min(height, 240) : height;
    const pad = { l: 44, r: 14, t: 14, b: 30 };
    const values = daily.map((d) => Number(d[metric]) || 0);
    const ticks = niceTicks(Math.max(0, ...values), 4);
    const top = ticks[ticks.length - 1] || 1;
    const innerW = w - pad.l - pad.r;
    const innerH = H - pad.t - pad.b;
    const x = (i: number) => pad.l + (daily.length > 1 ? (i / (daily.length - 1)) * innerW : innerW / 2);
    const y = (v: number) => pad.t + innerH - (v / top) * innerH;
    const pts = daily.map((_, i) => ({ x: x(i), y: y(values[i]) }));
    const line = monotonePath(pts);
    const area = pts.length ? `${line} L${pts[pts.length - 1].x},${y(0)} L${pts[0].x},${y(0)} Z` : '';
    const fit = Math.max(2, Math.min(8, Math.floor(innerW / 58)));
    const every = Math.max(1, Math.ceil(daily.length / fit));
    const allZero = values.every((v) => !v);
    const gradId = `track-area-${metric}`;

    const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        const i = Math.round(((e.clientX - r.left - pad.l) / innerW) * (daily.length - 1));
        setHover(Math.min(daily.length - 1, Math.max(0, i)));
    };
    const h = hover != null ? daily[hover] : null;

    return (
        <div ref={wrap} className="relative w-full min-w-0 overflow-hidden">
            <svg width={w} height={H} className="block" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img"
                aria-label={`${METRICS.find((m) => m.value === metric)?.label} per day`}>
                <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                    </linearGradient>
                </defs>
                {ticks.map((tv) => (
                    <g key={tv}>
                        <line x1={pad.l} x2={w - pad.r} y1={y(tv)} y2={y(tv)} stroke="#eef0f3" strokeDasharray={tv ? '4 4' : undefined} />
                        <text x={pad.l - 10} y={y(tv) + 4} textAnchor="end" fontSize="11" fill="#9ca3af">{n(tv)}</text>
                    </g>
                ))}
                {daily.map((d, i) => (i % every === 0 || i === daily.length - 1) && (i === daily.length - 1 || x(daily.length - 1) - x(i) >= 62) ? (
                    <text key={d.date} x={x(i)} y={H - 8} textAnchor={i === daily.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize="11" fill="#9ca3af">
                        {d.date === TODAY() ? 'Today' : dayLabel(d.date)}
                    </text>
                ) : null)}
                <path d={area} fill={`url(#${gradId})`} />
                <path d={line} fill="none" stroke={color} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
                {h && hover != null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke="#d1d5db" strokeDasharray="3 3" />
                        <circle cx={x(hover)} cy={y(values[hover])} r={4.5} fill="#fff" stroke={color} strokeWidth={2} />
                    </g>
                )}
            </svg>

            {allZero && <p className="pointer-events-none absolute inset-x-0 top-[42%] text-center text-sm text-gray-400">Nothing counted in these days yet.</p>}

            {h && hover != null && (
                <div className="pointer-events-none absolute top-2 z-10 min-w-[170px] rounded-md border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
                    style={{ left: Math.min(Math.max(x(hover) - 85, 0), w - 180) }}>
                    <p className="font-semibold text-gray-900">{longLabel(h.date)}</p>
                    {ROWS.map((r) => (
                        <p key={r.key} className="mt-0.5 flex justify-between gap-4 text-gray-600">
                            <span>{r.label}</span><span className={r.key === metric ? 'font-semibold text-gray-900' : 'text-gray-800'}>{n(Number(h[r.key]))}</span>
                        </p>
                    ))}
                </div>
            )}
        </div>
    );
}
