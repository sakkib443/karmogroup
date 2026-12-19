"use client";

/** The last 30 days' parcels as bars, on the Courier dashboard and the Payouts page. */
import React from 'react';
import type { ICourierOverview } from '@/redux/api/payoutApi';

export const OUTCOME = {
    delivered: { label: 'Delivered', color: '#10b981' },
    progress: { label: 'In progress', color: '#f59e0b' },
    partial: { label: 'Partly delivered', color: '#0ea5e9' },
    returned: { label: 'Returned', color: '#ef4444' },
} as const;
type Outcome = keyof typeof OUTCOME;
export const OUTCOMES = Object.keys(OUTCOME) as Outcome[];

/** Parcels booked each day, stacked by how they ended. */
export function DailyBars({ daily }: { daily: ICourierOverview['daily'] }) {
    const W = 620, H = 170, L = 26, B = 18;
    const max = Math.max(1, ...daily.map((d) => d.delivered + d.progress + d.partial + d.returned));
    const top = Math.ceil(max / 2) * 2;
    const slot = (W - L) / daily.length;
    const bar = Math.max(3, slot * 0.72);
    const y = (v: number) => (H - B) - (v / top) * (H - B - 6);
    const label = (s: string) => new Date(`${s}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Parcels booked each day">
            {[0, top / 2, top].map((v) => (
                <g key={v}>
                    <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="#f1f5f9" />
                    <text x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="9" fill="#9ca3af">{v}</text>
                </g>
            ))}
            {daily.map((d, i) => {
                let acc = 0;
                const x = L + i * slot + (slot - bar) / 2;
                return (
                    <g key={d.date}>
                        <title>{`${label(d.date)}: ${OUTCOMES.map((k) => `${OUTCOME[k].label} ${d[k]}`).join(', ')}`}</title>
                        {OUTCOMES.map((k) => {
                            const v = d[k];
                            if (!v) return null;
                            const y1 = y(acc + v), y0 = y(acc);
                            acc += v;
                            return <rect key={k} x={x} y={y1} width={bar} height={Math.max(1, y0 - y1)} fill={OUTCOME[k].color} rx={1.5} />;
                        })}
                    </g>
                );
            })}
            {[0, Math.floor(daily.length / 2), daily.length - 1].map((i) => daily[i] && (
                <text key={i} x={L + i * slot + slot / 2} y={H - 4} textAnchor={i === 0 ? 'start' : i === daily.length - 1 ? 'end' : 'middle'} fontSize="9" fill="#9ca3af">{label(daily[i].date)}</text>
            ))}
        </svg>
    );
}
