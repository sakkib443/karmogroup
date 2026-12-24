/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * One dashboard per staff role — everyone signs in to their own work first.
 *   agency        the call queue: confirm or cancel, then send the SMS
 *   factory       challans waiting to be scanned and issued
 *   online_sales  the order desk, their own work and their team's (SalesHome.tsx)
 *   accounts      today's money and whether the books match
 *   hr            hiring and staff (HrHome.tsx)
 *   manager       the whole pipeline, what needs a decision, the team (ManagerHome.tsx)
 *   admin / superadmin  the whole pipeline at a glance
 */
import React from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useViewRole } from '@/components/admin/viewRole';
import {
    LuPhoneCall, LuScanBarcode, LuUndo2,
    LuPackageCheck, LuShoppingCart, LuShoppingBasket, LuUsers, LuChartColumn,
} from 'react-icons/lu';
import { useGetAdminOrdersQuery, useGetOrderStatsQuery } from '@/redux/api/orderApi';
import { PageHeader, Btn, taka, cx } from '@/components/admin/ui';
import { getStatusConfig } from '@/lib/orderStatus';
import { ROLE_LABEL, can } from '@/components/admin/access';
import AccountsDashboard from '@/components/admin/dashboards/AccountsDashboard';
import SalesHome from '@/components/admin/dashboards/SalesHome';
import AgencyHome from '@/components/admin/dashboards/AgencyHome';
import FactoryHome from '@/components/admin/dashboards/FactoryHome';
import ManagerHome from '@/components/admin/dashboards/ManagerHome';
import HrHome from '@/components/admin/dashboards/HrHome';
import { OrderPipeline, OrdersTrend, Panel, Shortcuts, TodayCards } from '@/components/admin/dashboards/OrdersOverview';

const ORDERS = '/dashboard/admin/orders';

function greeting() {
    const h = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Dhaka' }));
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function ago(d?: string) {
    if (!d) return '';
    const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} h ago`;
    return `${Math.round(h / 24)} d ago`;
}

const itemsLine = (o: any) => (o.items || []).map((it: any) => `${it.quantity}× ${it.name}`).join(', ');

function Hello({ subtitle, actions }: { subtitle: React.ReactNode; actions?: React.ReactNode }) {
    const user = useSelector((s: RootState) => s.auth.user);
    const { role: viewedRole } = useViewRole();
    const first = (user?.name || '').trim().split(/\s+/)[0];
    const label = ROLE_LABEL[viewedRole || ''] || 'Staff';
    return (
        <PageHeader
            title={`${label} Dashboard`}
            subtitle={<>{greeting()}{first && first.toLowerCase() !== 'super' ? `, ${first}` : ''}. {subtitle}</>}
            actions={actions}
        />
    );
}

/** A steady colour for a name, so the same customer always looks the same. */
const HUES = ['#d44348', '#ea7c0c', '#6d3fe0', '#059467', '#0a7fd0', '#be185d'];
const hueOf = (name: string) => HUES[[...name].reduce((sum, ch) => sum + (ch.codePointAt(0) || 0), 0) % HUES.length];

/** Squarer corners for the shared buttons and tiles on the dashboard home. */
function Screen({ children }: { children: React.ReactNode }) {
    return (
        <div className="[&_.rounded-2xl]:rounded-md [&_.rounded-full.h-9]:rounded-md [&_.rounded-xl]:rounded-md">
            {children}
        </div>
    );
}

/** A small order row used by several dashboards. `badge` off where every row has the same step. */
function OrderRow({ o, right, badge = true }: { o: any; right?: React.ReactNode; badge?: boolean }) {
    const cfg = getStatusConfig(o.status);
    const name = String(o.shippingAddress?.fullName || '').trim();
    return (
        <div className="flex flex-col gap-3 border-t border-gray-100 py-3.5 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-sm font-semibold"
                    style={{ background: `${hueOf(name)}1f`, color: hueOf(name) }}>{[...name][0]?.toUpperCase() || '?'}</span>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <Link href={`${ORDERS}/${o._id}`} className="truncate text-sm font-semibold text-gray-900 hover:text-[var(--color-primary)]">{name || o.orderId}</Link>
                        {badge && <span className={cx('shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium', cfg.badgeBg, cfg.badgeText)}>{cfg.label}</span>}
                    </div>
                    <p className="truncate text-xs text-gray-500"><span className="font-medium tabular-nums text-gray-700">{o.orderId}</span> · <span className="tabular-nums">{o.shippingAddress?.phone}</span> · {ago(o.createdAt)}</p>
                    <p className="truncate text-xs text-gray-400">{itemsLine(o)}</p>
                </div>
            </div>
            {right && <div className="flex shrink-0 flex-wrap items-center gap-2 pl-[54px] sm:pl-0">{right}</div>}
        </div>
    );
}

function EmptyState({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
    return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">
            <span className="mb-2 text-gray-300">{icon}</span>
            {children}
        </div>
    );
}

/* ═══ Admin — the whole pipeline ══════════════════ */

/** Every order is in exactly one step, so the steps add up to All orders. */
export function OverviewDashboard() {
    const { role } = useViewRole();
    const { data: statsRes } = useGetOrderStatsQuery({});
    const { data: pendingRes } = useGetAdminOrdersQuery({ status: 'pending', limit: 6, sort: 'createdAt' });
    const { data: readyRes } = useGetAdminOrdersQuery({ status: 'challan_ready', limit: 6, sort: 'updatedAt' });
    const s = statsRes?.data || {};
    const pending: any[] = pendingRes?.data || [];
    const ready: any[] = readyRes?.data || [];

    return (
        <div>
            <Hello subtitle="The order desk at a glance."
                actions={<>
                    <Btn icon={<LuShoppingCart size={15} />} href={ORDERS}>Orders</Btn>
                    <Btn icon={<LuScanBarcode size={15} />} href="/dashboard/admin/factory">Factory scan</Btn>
                    <Btn variant="primary" icon={<LuChartColumn size={15} />} href="/dashboard/admin/analytics">Sales reports</Btn>
                </>} />

            {/* Today first, then the running 7 / 30 days day by day (super admin, admin, manager). */}
            <TodayCards />
            <OrdersTrend />

            <OrderPipeline total={s.total} count={(k) => Number(s[k] || 0)} />

            <div className="grid gap-5 xl:grid-cols-2">
                <Panel title="Waiting for a call" description="Pending orders, oldest first — the agency's queue"
                    actions={<Btn variant="ghost" href={`${ORDERS}?status=pending`}>See all</Btn>}>
                    {pending.length === 0 ? <EmptyState icon={<LuPhoneCall size={26} />}>No pending orders.</EmptyState>
                        : pending.map((o) => <OrderRow key={o._id} o={o} badge={false} right={<span className="text-[15px] font-semibold tabular-nums text-gray-900">{taka(o.total)}</span>} />)}
                </Panel>
                <Panel title="Ready for the courier" description="Every challan issued"
                    actions={<Btn variant="ghost" href={`${ORDERS}?status=challan_ready`}>See all</Btn>}>
                    {ready.length === 0 ? <EmptyState icon={<LuPackageCheck size={26} />}>Nothing ready yet.</EmptyState>
                        : ready.map((o) => <OrderRow key={o._id} o={o} badge={false} right={<span className="text-[15px] font-semibold tabular-nums text-gray-900">{taka(o.total)}</span>} />)}
                </Panel>
            </div>

            {can(role, 'createOrder') && (
                <Shortcuts className="sm:grid-cols-3" links={[
                    { href: '/dashboard/admin/incomplete-orders', icon: <LuShoppingBasket size={18} />, label: 'Incomplete orders', note: 'Came to checkout, did not order', color: '#ea7c0c' },
                    { href: '/dashboard/admin/customers', icon: <LuUsers size={18} />, label: 'Customers', note: 'Everyone with an account', color: '#6d3fe0' },
                    { href: '/dashboard/admin/returns', icon: <LuUndo2 size={18} />, label: 'Returns', note: 'Parcels that came back', color: '#d44348' },
                ]} />
            )}
        </div>
    );
}

/** The right dashboard for whoever is signed in. Nothing renders until the role is known. */
export default function RoleDashboard() {
    const { role } = useViewRole();
    if (!role) return null;
    return (
        <Screen>
            {role === 'agency' ? <AgencyHome hello={Hello} />
                : role === 'factory' ? <FactoryHome hello={Hello} />
                    : role === 'online_sales' ? <SalesHome hello={Hello} />
                        : role === 'accounts' ? <AccountsDashboard hello={Hello} />
                        : role === 'manager' ? <ManagerHome hello={Hello} />
                        : role === 'hr' ? <HrHome hello={Hello} />
                        : <OverviewDashboard />}
        </Screen>
    );
}
