"use client";

/** Panels the online sales and manager homes share: an order queue, the team today, the latest changes. */
import React from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import type { RootState } from '@/redux/store';
import { useGetAdminOrdersQuery } from '@/redux/api/orderApi';
import { useGetStaffActivityQuery, useGetTeamQuery, type Scope } from '@/redux/api/staffApi';
import { Btn, taka } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/components/admin/access';
import { Panel } from '@/components/admin/dashboards/OrdersOverview';
import FeedList from '@/components/admin/staff/FeedList';
import { Avatar, LoadError, STAFF_ROOT, ago, n, workInWords } from '@/components/admin/staff/shared';
import { addDays, dhakaToday } from '@/app/dashboard/admin/analytics/_components/period';

const ORDERS = '/dashboard/admin/orders';
export const LINE = 'group flex items-center gap-3 border-t border-gray-100 py-3 first:border-t-0 first:pt-0 last:pb-0';

type OrderLite = { _id: string; orderId: string; total?: number; createdAt?: string; shippingAddress?: { fullName?: string }; items?: { name: string; quantity: number }[] };

export const Nothing = ({ children }: { children: React.ReactNode }) => (
    <p className="rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">{children}</p>
);
export const Waiting = () => <div className="h-40 animate-pulse rounded-md bg-gray-50" />;
export const SeeAll = ({ href }: { href: string }) => <Btn variant="ghost" href={href}>See all</Btn>;

/** The next few orders at one step, oldest first. */
export function Queue({ title, description, status, sort, empty }: { title: string; description: string; status: string; sort: string; empty: string }) {
    const { data, isError, refetch } = useGetAdminOrdersQuery({ status, limit: 5, sort });
    const rows: OrderLite[] = data?.data || [];
    return (
        <Panel title={title} description={description} actions={<SeeAll href={`${ORDERS}?status=${status}`} />}>
            {isError && !data ? <LoadError what="these orders" onRetry={refetch} /> : !data ? <Waiting /> : !rows.length ? <Nothing>{empty}</Nothing> : rows.map((o) => (
                <Link key={o._id} href={`${ORDERS}/${o._id}`} className={LINE}>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-[var(--color-primary)]">{o.shippingAddress?.fullName || o.orderId}</span>
                        <span className="block truncate text-xs text-gray-500">{o.orderId} · {ago(o.createdAt)} · {(o.items || []).map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-900">{taka(o.total)}</span>
                </Link>
            ))}
        </Panel>
    );
}

/** Who did how much today, the busiest first. `roles` keeps only those jobs and names each person's. */
export function TeamToday({ scope, roles, empty }: { scope?: Scope; roles?: string[]; empty: string }) {
    const me = useSelector((s: RootState) => s.auth.user);
    const team = useGetTeamQuery(scope);
    const people = (team.data?.data?.rows || []).filter((u) => u.status !== 'blocked' && (!roles || roles.includes(u.role)))
        .sort((a, b) => b.today - a.today || a.name.localeCompare(b.name));
    return (
        <Panel title="Team today" description="Who did how much since midnight" actions={<SeeAll href={`${STAFF_ROOT}/performance`} />}>
            {team.isError && !team.data ? <LoadError what="the team" onRetry={team.refetch} /> : !team.data ? <Waiting /> : !people.length ? <Nothing>{empty}</Nothing>
                : people.slice(0, 8).map((u) => (
                    <Link key={u.id} href={`${STAFF_ROOT}/${u.id}`} className={LINE}>
                        <Avatar name={u.name} src={u.avatar} size={36} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-[var(--color-primary)]">{u.name}{u.id === me?.id && <span className="font-normal text-gray-500"> (you)</span>}</span>
                            <span className="block truncate text-xs text-gray-500">{roles ? `${ROLE_LABEL[u.role] || u.role} · ` : ''}{workInWords(u.todayCounts) || 'No work yet today'}</span>
                        </span>
                        <span className="shrink-0 text-right">
                            <span className="block text-base font-semibold tabular-nums text-gray-900">{n(u.today)}</span>
                            <span className="block text-[11px] text-gray-500">{u.lastActive ? ago(u.lastActive) : 'No sign-in yet'}</span>
                        </span>
                    </Link>
                ))}
        </Panel>
    );
}

/** The last 7 days' newest changes. `hide` leaves out kinds of work that are not this viewer's business. */
export function LatestChanges({ scope, hide = [] }: { scope?: Scope; hide?: string[] }) {
    const today = dhakaToday();
    const log = useGetStaffActivityQuery({ ...scope, from: addDays(today, -6), to: today, page: 1, limit: hide.length ? 50 : 8 });
    const rows = (log.data?.data || []).filter((r) => !hide.includes(r.group)).slice(0, 8);
    return (
        <Panel title="Latest changes" description="Who changed what, last 7 days" actions={<SeeAll href={`${STAFF_ROOT}/activity`} />}>
            {log.isError && !log.data ? <LoadError what="the changes" onRetry={log.refetch} />
                : <FeedList rows={rows} loading={log.isLoading} empty="No changes in the last 7 days." />}
        </Panel>
    );
}
