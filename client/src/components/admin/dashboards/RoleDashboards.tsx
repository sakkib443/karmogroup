/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * One dashboard per staff role — everyone signs in to their own work first.
 *   agency        the call queue: confirm or cancel, then send the SMS
 *   factory       challans waiting to be scanned and issued
 *   online_sales  orders ready for the courier, in transit, returns
 *   accounts      today's money and whether the books match
 *   hr            the hiring desk
 *   admin / superadmin / manager  the whole pipeline at a glance
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useViewRole } from '@/components/admin/viewRole';
import {
    LuPhoneCall, LuCheck, LuX, LuArrowRight, LuScanBarcode, LuTruck, LuUndo2, LuClock, LuFactory,
    LuPackageCheck, LuClipboardList, LuShoppingCart, LuShoppingBasket, LuUsers, LuChartColumn, LuSend,
} from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useGetAdminOrdersQuery, useGetOrderStatsQuery, useUpdateOrderStatusMutation, useGetFactoryQueueQuery } from '@/redux/api/orderApi';
import { PageHeader, Btn, StatTile, Badge, taka, cx } from '@/components/admin/ui';
import { getStatusConfig, paymentMethodLabel } from '@/lib/orderStatus';
import { ROLE_LABEL, can } from '@/components/admin/access';
import AccountsDashboard from '@/components/admin/dashboards/AccountsDashboard';
import HrDashboard from '@/components/admin/jobs/HrDashboard';
import { CancelOrderModal, SmsButton } from '@/components/admin/orders/OrderActions';
import { LIFT, OrderPipeline, OrdersTrend, Panel, SURFACE, TodayCards } from '@/components/admin/dashboards/OrdersOverview';

const ORDERS = '/dashboard/admin/orders';

const apiError = (e: unknown, fallback: string) =>
    (e as { data?: { message?: string } })?.data?.message || fallback;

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

const n = (v: unknown) => (Number(v) || 0).toLocaleString('en-IN');
const pieces = (o: any) => (o.items || []).reduce((s: number, it: any) => s + (it.quantity || 0), 0);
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

/** The shortcuts at the foot of a dashboard. */
function Shortcuts({ links, className }: { links: { href: string; icon: React.ReactNode; label: string; note: string; color: string }[]; className: string }) {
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

function EmptyState({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
    return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">
            <span className="mb-2 text-gray-300">{icon}</span>
            {children}
        </div>
    );
}

/* ═══ Agency — the call queue ═══════════════════════════════ */

export function AgencyDashboard() {
    const { data: statsRes } = useGetOrderStatsQuery({});
    const { data: pendingRes, isLoading } = useGetAdminOrdersQuery({ status: 'pending', limit: 50, sort: 'createdAt' });
    const { data: doneRes } = useGetAdminOrdersQuery({ status: 'confirmed', limit: 30 });
    const [updateStatus, { isLoading: isConfirming }] = useUpdateOrderStatusMutation();
    const [cancelFor, setCancelFor] = useState<any>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const s = statsRes?.data || {};
    const pending: any[] = pendingRes?.data || [];
    const confirmedToday: any[] = doneRes?.data || [];

    const confirm = async (o: any) => {
        setBusyId(o._id);
        try {
            await updateStatus({ id: o._id, status: 'confirmed', note: 'Confirmed by phone' }).unwrap();
            toast.success(`${o.orderId} confirmed — send the SMS from "Confirmed today"`);
        } catch (e) {
            toast.error(apiError(e, 'Could not confirm'));
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div>
            <Hello subtitle="Call each customer, then confirm or cancel. Oldest first." />

            <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatTile label="Waiting for a call" value={n(s.pending)} icon={<LuPhoneCall size={18} />} hint="Pending orders" />
                <StatTile label="Confirmed by you today" value={n(s.mine?.confirmedToday)} icon={<LuCheck size={18} />} />
                <StatTile label="Cancelled by you today" value={n(s.mine?.cancelledToday)} icon={<LuX size={18} />} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <Panel title="Call queue" description="New orders from the website, oldest first">
                    {isLoading ? <div className="h-40 animate-pulse rounded-xl bg-gray-100" /> : pending.length === 0 ? (
                        <EmptyState icon={<LuCheck size={30} />}>No pending orders. Well done!</EmptyState>
                    ) : pending.map((o) => (
                        <div key={o._id} className="border-t border-gray-100 py-4 first:border-t-0 first:pt-0">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <Link href={`${ORDERS}/${o._id}`} className="font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.orderId}</Link>
                                        <span className="inline-flex items-center gap-1 text-xs text-gray-400"><LuClock size={12} /> {ago(o.createdAt)}</span>
                                    </div>
                                    <p className="mt-1 text-[15px] font-medium text-gray-900">{o.shippingAddress?.fullName}</p>
                                    <a href={`tel:${o.shippingAddress?.phone}`} className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)]">
                                        <LuPhoneCall size={14} /> {o.shippingAddress?.phone}
                                    </a>
                                    <p className="mt-1 text-xs text-gray-500">{[o.shippingAddress?.address, o.shippingAddress?.area, o.shippingAddress?.city].filter(Boolean).join(', ')}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-lg font-semibold text-gray-900">{taka(o.total)}</p>
                                    <p className="text-xs text-gray-500">{paymentMethodLabel(o.paymentMethod || '')} · {pieces(o)} pcs</p>
                                </div>
                            </div>
                            <ul className="mt-2 space-y-0.5 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-700">
                                {(o.items || []).map((it: any, i: number) => (
                                    <li key={i}>{it.quantity}× {it.name}{it.size ? <span className="text-gray-500"> · {it.size}</span> : null}</li>
                                ))}
                            </ul>
                            {o.note && <p className="mt-2 text-xs text-amber-700">Customer note: {o.note}</p>}
                            <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    disabled={isConfirming && busyId === o._id}
                                    onClick={() => confirm(o)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
                                >
                                    <LuCheck size={15} /> {isConfirming && busyId === o._id ? 'Confirming…' : 'Confirm'}
                                </button>
                                <Btn variant="secondary" icon={<LuX size={15} />} onClick={() => setCancelFor(o)}>Cancel</Btn>
                                <Btn variant="ghost" href={`${ORDERS}/${o._id}`}>Open</Btn>
                            </div>
                        </div>
                    ))}
                </Panel>

                <Panel title="Confirmed today" description="Send the SMS so the customer knows">
                    {confirmedToday.length === 0 ? (
                        <EmptyState icon={<LuSend size={26} />}>Orders you confirm today show up here.</EmptyState>
                    ) : confirmedToday.map((o) => (
                        <OrderRow key={o._id} o={o} right={<SmsButton order={o} compact />} />
                    ))}
                </Panel>
            </div>

            {cancelFor && <CancelOrderModal order={cancelFor} open={!!cancelFor} onClose={() => setCancelFor(null)} />}
        </div>
    );
}

/* ═══ Factory — the scan queue ══════════════════════════════ */

export function FactoryDashboard() {
    const { data, isLoading } = useGetFactoryQueueQuery(undefined);
    const rows: any[] = data?.data || [];
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const groups = useMemo(() => {
        const waiting = rows.filter((r) => !r.job.issuedAt && r.job.unitsScanned === 0);
        const progress = rows.filter((r) => !r.job.issuedAt && r.job.unitsScanned > 0 && r.job.unitsScanned < r.job.unitsTotal);
        const ready = rows.filter((r) => !r.job.issuedAt && r.job.unitsTotal > 0 && r.job.unitsScanned >= r.job.unitsTotal);
        const issuedToday = rows.filter((r) => r.job.issuedAt && new Date(r.job.issuedAt) >= today);
        return { waiting, progress, ready, issuedToday };
    }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

    const open = [...groups.ready, ...groups.progress, ...groups.waiting];

    return (
        <div>
            <Hello subtitle="Scan each product once, then issue its challan."
                actions={<Btn variant="primary" icon={<LuScanBarcode size={16} />} href="/dashboard/admin/factory">Open scan station</Btn>} />

            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Waiting" value={n(groups.waiting.length)} icon={<LuClock size={18} />} hint="Not started" />
                <StatTile label="In progress" value={n(groups.progress.length)} icon={<LuFactory size={18} />} hint="Some pieces scanned" />
                <StatTile label="Ready to issue" value={n(groups.ready.length)} icon={<LuPackageCheck size={18} />} hint="All pieces scanned" />
                <StatTile label="Issued today" value={n(groups.issuedToday.length)} icon={<LuClipboardList size={18} />} />
            </div>

            <Panel title="Challans to work on" description="Ready to issue first, then the ones in progress, then the oldest waiting">
                {isLoading ? <div className="h-40 animate-pulse rounded-xl bg-gray-100" /> : open.length === 0 ? (
                    <EmptyState icon={<LuFactory size={30} />}>Nothing waiting at the factory.</EmptyState>
                ) : open.slice(0, 20).map(({ order, job }) => {
                    const pct = job.unitsTotal ? Math.round((job.unitsScanned / job.unitsTotal) * 100) : 0;
                    const ready = job.unitsScanned >= job.unitsTotal;
                    return (
                        <div key={job._id} className="flex flex-col gap-3 border-t border-gray-100 py-3.5 first:border-t-0 first:pt-0 sm:flex-row sm:items-center">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-[15px] font-semibold text-gray-900">{job.challanNo}</span>
                                    <Badge tone="purple">{job.label}</Badge>
                                    <span className="text-xs text-gray-400">#{order.orderId} · confirmed {ago(order.confirmedAt || order.createdAt)}</span>
                                </div>
                                <p className="mt-0.5 truncate text-sm text-gray-600">{order.customer?.name} · {job.lines.map((l: any) => `${l.quantity}× ${l.name}`).join(', ')}</p>
                                <div className="mt-2 flex items-center gap-3">
                                    <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-gray-100">
                                        <div className={cx('h-full rounded-full', ready ? 'bg-emerald-500' : 'bg-violet-500')} style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="text-xs font-medium text-gray-600">{job.unitsScanned}/{job.unitsTotal} pcs</span>
                                </div>
                            </div>
                            <Btn variant={ready ? 'primary' : 'secondary'} href={`/dashboard/admin/factory?challan=${job.challanNo}`}>
                                {ready ? 'Issue challan' : 'Scan'} <LuArrowRight size={14} />
                            </Btn>
                        </div>
                    );
                })}
            </Panel>
        </div>
    );
}

/* ═══ Online sales — after confirmation ═════════════════════ */

export function SalesDashboard() {
    const { data: statsRes } = useGetOrderStatsQuery({});
    const { data: readyRes } = useGetAdminOrdersQuery({ status: 'challan_ready', limit: 10, sort: 'updatedAt' });
    const { data: courierRes } = useGetAdminOrdersQuery({ status: 'courier_entry', limit: 10, sort: 'updatedAt' });
    const s = statsRes?.data || {};
    const ready: any[] = readyRes?.data || [];
    const courier: any[] = courierRes?.data || [];
    const atFactory = (s.confirmed || 0) + (s.factory || 0);

    const tile = (label: string, value: unknown, status: string, icon: React.ReactNode, hint?: string) => (
        <Link href={`${ORDERS}?status=${status}`} className="block"><StatTile label={label} value={n(value)} icon={icon} hint={hint} /></Link>
    );

    return (
        <div>
            <Hello subtitle="Challans, memos, courier and returns."
                actions={<Btn variant="primary" icon={<LuShoppingCart size={16} />} href={ORDERS}>All orders</Btn>} />

            <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {tile('Pending', s.pending, 'pending', <LuPhoneCall size={18} />, 'Backup to agency')}
                <StatTile label="At the factory" value={n(atFactory)} icon={<LuFactory size={18} />} hint="Confirmed + in production" />
                {tile('Challan ready', s.challan_ready, 'challan_ready', <LuPackageCheck size={18} />, 'Pack & memo')}
                {tile('Courier entry', s.courier_entry, 'courier_entry', <LuTruck size={18} />, 'Book the parcel')}
                {tile('Shipped', s.shipped, 'shipped', <LuSend size={18} />, 'In transit')}
                {tile('Returned', s.returned, 'returned', <LuUndo2 size={18} />)}
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
                <Panel title="Ready to pack" description="Every challan issued — issue the memo and move to courier entry"
                    actions={<Btn variant="ghost" href={`${ORDERS}?status=challan_ready`}>See all</Btn>}>
                    {ready.length === 0 ? <EmptyState icon={<LuPackageCheck size={26} />}>Nothing ready yet.</EmptyState>
                        : ready.map((o) => <OrderRow key={o._id} o={o} right={<Btn href={`${ORDERS}/${o._id}`}>Open</Btn>} />)}
                </Panel>
                <Panel title="Courier entry" description="Book with Pathao and they move to Shipped"
                    actions={<Btn variant="ghost" href={`${ORDERS}?status=courier_entry`}>See all</Btn>}>
                    {courier.length === 0 ? <EmptyState icon={<LuTruck size={26} />}>No parcels waiting for the courier.</EmptyState>
                        : courier.map((o) => <OrderRow key={o._id} o={o} right={<Btn variant="primary" href={`${ORDERS}/${o._id}`}>Send</Btn>} />)}
                </Panel>
            </div>

            <Shortcuts className="sm:grid-cols-2" links={[
                { href: '/dashboard/admin/returns', icon: <LuUndo2 size={18} />, label: 'Returns', note: 'Parcels that came back', color: '#d44348' },
                { href: '/dashboard/admin/courier', icon: <LuTruck size={18} />, label: 'Courier parcels', note: 'Book and follow parcels', color: '#0a7fd0' },
            ]} />
        </div>
    );
}

/* ═══ Admin / manager — the whole pipeline ══════════════════ */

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
                    {role !== 'manager' && <Btn icon={<LuScanBarcode size={15} />} href="/dashboard/admin/factory">Factory scan</Btn>}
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
            {role === 'agency' ? <AgencyDashboard />
                : role === 'factory' ? <FactoryDashboard />
                    : role === 'online_sales' ? <SalesDashboard />
                        : role === 'accounts' ? <AccountsDashboard />
                        : role === 'hr' ? <HrDashboard />
                        : <OverviewDashboard />}
        </Screen>
    );
}
