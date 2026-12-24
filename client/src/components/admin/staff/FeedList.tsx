"use client";

/**
 * What staff did, as a timeline: one block per Dhaka day, newest first; each line says the
 * time, who, what, on which order, any taka and the note.
 */
import React, { useMemo } from 'react';
import Link from 'next/link';
import { useViewRole } from '@/components/admin/viewRole';
import { cx } from '@/components/admin/ui';
import { ROLE_LABEL, canOpen } from '@/components/admin/access';
import type { StaffFeedRow } from '@/redux/api/staffApi';
import { addDays, bucketLabel, dhakaToday } from '@/app/dashboard/admin/analytics/_components/period';
import { dhakaDateTime, dhakaDayOf, groupOf, STAFF_ROOT, tk } from './shared';

const timeOf = (d: string) => new Date(d).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });

function dayTitle(day: string) {
    const today = dhakaToday();
    const date = bucketLabel(day, 'day', true);
    return day === today ? `Today · ${date}` : day === addDays(today, -1) ? `Yesterday · ${date}` : date;
}

export default function FeedList({ rows, showWho = true, links = true, empty = 'Nothing in this period.', loading }: {
    /** `links` off where the viewer may no longer open the older orders. */
    rows: StaffFeedRow[]; showWho?: boolean; links?: boolean; empty?: string; loading?: boolean;
}) {
    const { role } = useViewRole();
    const seesOrders = links && canOpen(role, '/dashboard/admin/orders');
    const days = useMemo(() => {
        const out: { day: string; rows: StaffFeedRow[] }[] = [];
        for (const r of rows) {
            const day = dhakaDayOf(r.at);
            if (out[out.length - 1]?.day !== day) out.push({ day, rows: [] });
            out[out.length - 1].rows.push(r);
        }
        return out;
    }, [rows]);

    if (loading && !rows.length) {
        return (
            <div className="space-y-4">
                {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <span className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-gray-100" />
                        <span className="h-4 animate-pulse rounded bg-gray-100" style={{ width: `${70 - i * 6}%` }} />
                    </div>
                ))}
            </div>
        );
    }
    if (!rows.length) return <p className="py-10 text-center text-sm text-gray-500">{empty}</p>;
    return (
        <div className="space-y-5">
            {days.map((d) => (
                <section key={d.day}>
                    <h3 className="mb-2.5 border-b border-gray-100 pb-1.5 text-xs font-semibold text-gray-600">{dayTitle(d.day)}</h3>
                    <ol>
                        {d.rows.map((l, i) => {
                            const g = groupOf(l.group);
                            const Icon = g.icon;
                            return (
                                <li key={`${l.at}-${l.kind}-${l.orderObjectId || ''}-${i}`} className="relative flex gap-3 pb-3.5 last:pb-0">
                                    {i < d.rows.length - 1 && <span aria-hidden className="absolute bottom-0 left-[13.5px] top-7 w-px bg-gray-200" />}
                                    <span className={cx('relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full', g.tone)} title={g.label}><Icon size={14} /></span>
                                    <div className="min-w-0 flex-1 pt-0.5">
                                        <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm leading-6 text-gray-700">
                                            {showWho && (l.by?.id
                                                ? <Link href={`${STAFF_ROOT}/${l.by.id}`} className="font-semibold text-gray-900 hover:text-[var(--color-primary)]" title={ROLE_LABEL[l.by.role] || l.by.role}>{l.by.name || 'Someone'}</Link>
                                                : <span className="font-semibold text-gray-500">{l.by?.name || 'Someone'}</span>)}
                                            <span>{l.label}</span>
                                            {l.orderId && (l.orderObjectId && seesOrders
                                                ? <Link href={`/dashboard/admin/orders/${l.orderObjectId}`} className="font-medium text-gray-900 underline decoration-gray-300 underline-offset-2 hover:text-[var(--color-primary)]">{l.orderId}</Link>
                                                : <span className="font-medium text-gray-900">{l.orderId}</span>)}
                                            {typeof l.amount === 'number' && l.amount > 0 && <span className="font-medium tabular-nums text-gray-900">{tk(l.amount)}</span>}
                                        </p>
                                        {l.note && <p className="line-clamp-2 break-words text-xs text-gray-500" title={l.note}>{l.note}</p>}
                                    </div>
                                    <time dateTime={l.at} title={dhakaDateTime(l.at)} className="shrink-0 pt-1.5 text-xs tabular-nums text-gray-500">{timeOf(l.at)}</time>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            ))}
        </div>
    );
}
