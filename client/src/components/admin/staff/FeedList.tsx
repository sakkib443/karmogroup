"use client";

/** One line per action a staff member did: time, who, what, which order, the note and any taka. */
import React from 'react';
import Link from 'next/link';
import { cx, fmtDateTime } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/components/admin/access';
import type { StaffFeedRow } from '@/redux/api/staffApi';
import { groupOf, STAFF_ROOT, tk } from './shared';

export default function FeedList({ rows, showWho = true, empty = 'Nothing in this period.', loading }: {
    rows: StaffFeedRow[]; showWho?: boolean; empty?: string; loading?: boolean;
}) {
    if (loading && !rows.length) {
        return <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-9 animate-pulse rounded bg-gray-50" />)}</div>;
    }
    if (!rows.length) return <p className="py-8 text-center text-sm text-gray-400">{empty}</p>;
    return (
        <ul className="divide-y divide-gray-100">
            {rows.map((l, i) => {
                const g = groupOf(l.group);
                return (
                    <li key={`${l.at}-${l.kind}-${l.orderObjectId || ''}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                        <span className="w-36 shrink-0 text-xs tabular-nums text-gray-400">{fmtDateTime(l.at)}</span>
                        {showWho && (l.by?.id
                            ? <Link href={`${STAFF_ROOT}/${l.by.id}`} className="font-medium text-gray-900 hover:text-[var(--color-primary)]" title={ROLE_LABEL[l.by.role] || l.by.role}>{l.by.name || '—'}</Link>
                            : <span className="font-medium text-gray-500">{l.by?.name || '—'}</span>)}
                        <span className={cx('rounded-md px-2 py-0.5 text-xs font-semibold', g.tone)}>{l.label}</span>
                        {l.orderId && (l.orderObjectId
                            ? <Link href={`/dashboard/admin/orders/${l.orderObjectId}`} className="font-semibold text-gray-700 hover:text-[var(--color-primary)]">{l.orderId}</Link>
                            : <span className="font-semibold text-gray-700">{l.orderId}</span>)}
                        {typeof l.amount === 'number' && l.amount > 0 && <span className="tabular-nums text-gray-700">{tk(l.amount)}</span>}
                        {l.note && <span className="min-w-0 flex-1 truncate text-xs text-gray-500" title={l.note}>{l.note}</span>}
                    </li>
                );
            })}
        </ul>
    );
}
