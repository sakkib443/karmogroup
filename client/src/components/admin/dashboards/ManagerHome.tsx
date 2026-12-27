"use client";

/**
 * The manager's home, in the look of the super admin's: today and the running days, every order
 * step, the queues beside what is waiting for a decision, and the team's work.
 */
import React from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { LuArrowRight, LuChartColumn, LuPackage, LuPlus, LuShoppingCart, LuTruck, LuUserCog, LuUsers } from 'react-icons/lu';
import type { RootState } from '@/redux/store';
import { useGetOrderStatsQuery } from '@/redux/api/orderApi';
import { useGetAdminReturnsQuery } from '@/redux/api/returnApi';
import { useGetInquiriesQuery } from '@/redux/api/inquiryApi';
import { useGetAllReviewsQuery } from '@/redux/api/reviewApi';
import { useGetFraudOrdersQuery } from '@/redux/api/fraudApi';
import { useGetIncompleteOrdersQuery } from '@/redux/api/checkoutApi';
import { Btn } from '@/components/admin/ui';
import { LIVE, OrderPipeline, OrdersTrend, Panel, Shortcuts, TodayCards } from '@/components/admin/dashboards/OrdersOverview';
import { LINE, LatestChanges, Queue, TeamToday } from '@/components/admin/dashboards/DeskPanels';
import { STAFF_ROOT, n } from '@/components/admin/staff/shared';

const ADMIN = '/dashboard/admin';
const ORDERS = `${ADMIN}/orders`;
/** The people a manager runs: everyone who works on orders. */
const TEAM = ['manager', 'online_sales', 'agency', 'factory'];

/** What waits for someone to decide or call back, each with its count. */
function NeedsAttention() {
    const fraud = useGetFraudOrdersQuery({ tab: 'review', page: 1, limit: 1 });
    const returns = useGetAdminReturnsQuery({});
    const inquiries = useGetInquiriesQuery({ status: 'pending', page: 1, limit: 1 });
    const reviews = useGetAllReviewsQuery({ status: 'pending', page: 1, limit: 1 });
    const checkouts = useGetIncompleteOrdersQuery({ tab: 'all', follow: 'new', page: 1, limit: 1 });
    const asked = returns.data?.data as { status: string }[] | undefined;

    const rows: { href: string; label: string; note: string; count?: number; failed: boolean }[] = [
        { href: `${ADMIN}/fraud-check`, label: 'Orders to check', note: 'May be fake', count: fraud.data?.data?.summary?.review, failed: fraud.isError },
        { href: `${ADMIN}/returns?status=pending`, label: 'Return requests', note: 'Approve or reject', count: asked?.filter((r) => r.status === 'pending').length, failed: returns.isError },
        { href: `${ADMIN}/inquiries`, label: 'New inquiries', note: 'Nobody has answered yet', count: inquiries.data?.meta?.summary?.pending, failed: inquiries.isError },
        { href: `${ADMIN}/reviews?status=pending`, label: 'Reviews', note: 'Waiting to be shown', count: reviews.data?.meta?.summary?.pending, failed: reviews.isError },
        { href: `${ADMIN}/incomplete-orders`, label: 'Incomplete orders', note: 'Not called yet', count: checkouts.data?.meta?.total, failed: checkouts.isError },
    ];
    return (
        <Panel title="Needs attention" description="Waiting for a decision or a call">
            {rows.map((r) => (
                <Link key={r.href} href={r.href} className={LINE}>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-[var(--color-primary)]">{r.label}</span>
                        <span className="block truncate text-xs text-gray-500">{r.note}</span>
                    </span>
                    <span className={`shrink-0 text-base font-semibold tabular-nums ${r.count ? 'text-[#d44348]' : 'text-gray-400'}`}>{typeof r.count === 'number' ? n(r.count) : r.failed ? '—' : '…'}</span>
                    <LuArrowRight size={15} className="shrink-0 text-gray-300 group-hover:text-gray-700" />
                </Link>
            ))}
        </Panel>
    );
}

export default function ManagerHome({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const me = useSelector((s: RootState) => s.auth.user);
    const { data } = useGetOrderStatsQuery({}, LIVE);
    const s: Record<string, number> = data?.data || {};

    return (
        <div>
            <Hello subtitle="Every order, what needs you and your team."
                actions={<>
                    <Btn icon={<LuShoppingCart size={15} />} href={ORDERS}>Orders</Btn>
                    {me?.id && <Btn icon={<LuUserCog size={15} />} href={`${STAFF_ROOT}/${me.id}`}>My report</Btn>}
                    <Btn icon={<LuChartColumn size={15} />} href={`${ADMIN}/analytics`}>Analytics</Btn>
                    <Btn variant="primary" icon={<LuPlus size={15} />} href={`${ORDERS}/new`}>Add order</Btn>
                </>} />

            <TodayCards />
            <OrdersTrend />
            <OrderPipeline total={s.total} count={(k) => Number(s[k] || 0)} />

            <div className="mb-5 grid gap-5 xl:grid-cols-3">
                <NeedsAttention />
                <Queue title="Waiting for a call" description="Oldest first" status="pending" sort="createdAt" empty="No pending orders." />
                <Queue title="Ready for the courier" description="At courier entry, not sent yet" status="courier_entry" sort="updatedAt" empty="Nothing ready yet." />
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
                <TeamToday scope={{ as: 'manager' }} roles={TEAM} empty="Nobody on the team yet." />
                <LatestChanges scope={{ as: 'manager' }} hide={['account', 'hiring']} />
            </div>

            <Shortcuts className="sm:grid-cols-2 xl:grid-cols-4" links={[
                { href: `${ADMIN}/courier`, icon: <LuTruck size={18} />, label: 'Courier parcels', note: 'Book and follow parcels', color: '#0a7fd0' },
                { href: `${ADMIN}/products`, icon: <LuPackage size={18} />, label: 'Products', note: 'Add and edit', color: '#ea7c0c' },
                { href: `${ADMIN}/customers`, icon: <LuUsers size={18} />, label: 'Customers', note: 'Everyone with an account', color: '#6d3fe0' },
                { href: `${STAFF_ROOT}/performance`, icon: <LuChartColumn size={18} />, label: 'Staff performance', note: 'Who did how much', color: '#059467' },
            ]} />
        </div>
    );
}
