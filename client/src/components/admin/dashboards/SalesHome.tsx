"use client";

/**
 * Online sales' home, in the look of the super admin's: what is waiting in four cards, their
 * own work day by day beside its totals, every order step, the next orders to handle, and the
 * team — who did how much today and the latest changes, each with the person's name.
 * Data: the order stats and list, and GET /roles/team* (online sales get their own team only).
 */
import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import {
    LuChartColumn, LuHistory, LuPackageCheck, LuPhoneCall, LuPlus, LuSend, LuShoppingBasket, LuShoppingCart, LuTruck, LuUndo2,
} from 'react-icons/lu';
import type { RootState } from '@/redux/store';
import { useGetOrderStatsQuery } from '@/redux/api/orderApi';
import { useGetStaffProfileQuery, type StaffCounts } from '@/redux/api/staffApi';
import { Btn, cx, taka } from '@/components/admin/ui';
import { DailyChart, OrderPipeline, Panel, Row, Shortcuts, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import { LatestChanges, Queue, SeeAll, TeamToday } from '@/components/admin/dashboards/DeskPanels';
import { LoadError, STAFF_ROOT, n } from '@/components/admin/staff/shared';
import { addDays, dhakaToday, fmtPeriod } from '@/app/dashboard/admin/analytics/_components/period';

const ORDERS = '/dashboard/admin/orders';
const TEAM = { as: 'online_sales' } as const;

/** The numbers beside the chart, in the order the work happens. */
const MINE: { key: keyof StaffCounts; label: string; dot: string; value?: keyof StaffCounts }[] = [
    { key: 'taken', label: 'Orders taken', dot: '#0ea5e9', value: 'takenValue' },
    { key: 'confirmed', label: 'Confirmed', dot: '#10b981', value: 'confirmedValue' },
    { key: 'edited', label: 'Edited', dot: '#c026d3' },
    { key: 'cancelled', label: 'Cancelled', dot: '#d44348' },
    { key: 'shipped', label: 'Sent to courier', dot: '#6d3fe0' },
    { key: 'returns', label: 'Returns', dot: '#ea7c0c' },
    { key: 'sms', label: 'SMS sent', dot: '#64748b' },
];

export default function SalesHome({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const me = useSelector((s: RootState) => s.auth.user);
    const [days, setDays] = useState<7 | 30>(30);
    const today = dhakaToday();
    const from = addDays(today, 1 - days);

    const { data: statsRes, isError: statsFailed } = useGetOrderStatsQuery({});
    // Their own numbers. An admin looking at this page sees the admin's own, so no team scope here.
    const mine = useGetStaffProfileQuery({ id: me?.id || '', from, to: today }, { skip: !me?.id });

    const s: Record<string, number> = statsRes?.data || {};
    const sv = (k: string) => (statsRes ? n(s[k] || 0) : statsFailed ? '—' : '…');
    const p = mine.data?.data;
    const c = p?.counts;
    const cv = (v: number | undefined) => (p ? n(v || 0) : mine.isError ? '—' : '…');
    const daily = (p?.daily || []).map((d) => ({ date: d.date, orders: d.n, revenue: 0 }));

    return (
        <div>
            <Hello subtitle="Every order, your work and your team."
                actions={<>
                    <Btn icon={<LuShoppingCart size={15} />} href={ORDERS}>Orders</Btn>
                    {me?.id && <Btn icon={<LuChartColumn size={15} />} href={`${STAFF_ROOT}/${me.id}`}>My report</Btn>}
                    <Btn variant="primary" icon={<LuPlus size={15} />} href={`${ORDERS}/new`}>Add order</Btn>
                </>} />

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Awaiting confirmation" value={sv('pending')} tone="bg-[#d44348]" icon={<LuPhoneCall size={18} />}
                    hint={statsRes ? `Call the customer${s.hold ? ` · ${n(s.hold)} on hold` : ''}` : ' '} href={`${ORDERS}?status=pending`} />
                <TodayCard label="Ready to pack" value={sv('challan_ready')} tone="bg-amber-500" icon={<LuPackageCheck size={18} />}
                    hint={statsRes ? `${n((s.confirmed || 0) + (s.factory || 0))} more at the factory` : ' '} href={`${ORDERS}?status=challan_ready`} />
                <TodayCard label="Courier entry" value={sv('courier_entry')} tone="bg-violet-500" icon={<LuTruck size={18} />}
                    hint="Book the parcel" href={`${ORDERS}?status=courier_entry`} />
                <TodayCard label="On the way" value={sv('shipped')} tone="bg-emerald-500" icon={<LuSend size={18} />}
                    hint={statsRes ? `${n(s.delivered || 0)} delivered so far` : ' '} href={`${ORDERS}?status=shipped`} />
            </div>

            <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="My work, day by day" description={fmtPeriod(from, today)}
                    actions={<Toggle value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }]} />}>
                    <div className={cx('transition-opacity', mine.isFetching && 'opacity-60')}>
                        {p ? <DailyChart daily={daily} metric="orders" noun="Actions" height={360} />
                            : mine.isError ? <LoadError what="your work" onRetry={mine.refetch} /> : <div className="h-[250px] animate-pulse rounded-md bg-gray-50 sm:h-[360px]" />}
                    </div>
                </Panel>
                <Panel title={`My last ${days} days`} description="What you did on orders" actions={me?.id && <SeeAll href={`${STAFF_ROOT}/${me.id}`} />}>
                    <p className="flex items-baseline gap-2">
                        <span className="text-[34px] font-semibold leading-none tracking-tight text-gray-900">{cv(c?.total)}</span>
                        <span className="text-sm text-gray-500">actions</span>
                    </p>
                    <div className="mt-4">
                        {MINE.map((m) => (
                            <Row key={m.key} label={m.label} dot={m.dot}
                                value={<>{m.value && c?.[m.value] ? <span className="mr-2 text-xs font-normal text-gray-500">{taka(c[m.value])}</span> : null}{cv(c?.[m.key])}</>} />
                        ))}
                    </div>
                </Panel>
            </div>

            <OrderPipeline total={s.total} count={(k) => Number(s[k] || 0)} />

            <div className="mb-5 grid gap-5 xl:grid-cols-3">
                <Queue title="Waiting for a call" description="Oldest first" status="pending" sort="createdAt" empty="No pending orders." />
                <Queue title="Ready to pack" description="Every challan issued" status="challan_ready" sort="updatedAt" empty="Nothing ready yet." />
                <Queue title="Courier entry" description="Book them and they move to Shipped" status="courier_entry" sort="updatedAt" empty="No parcels waiting for the courier." />
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
                <TeamToday scope={TEAM} empty="Nobody in online sales yet." />
                <LatestChanges scope={TEAM} />
            </div>

            <Shortcuts className="sm:grid-cols-2 xl:grid-cols-4" links={[
                { href: '/dashboard/admin/incomplete-orders', icon: <LuShoppingBasket size={18} />, label: 'Incomplete orders', note: 'Came to checkout, did not order', color: '#ea7c0c' },
                { href: '/dashboard/admin/courier', icon: <LuTruck size={18} />, label: 'Courier parcels', note: 'Book and follow parcels', color: '#0a7fd0' },
                { href: '/dashboard/admin/returns', icon: <LuUndo2 size={18} />, label: 'Returns', note: 'Parcels that came back', color: '#d44348' },
                { href: `${STAFF_ROOT}/activity`, icon: <LuHistory size={18} />, label: 'Activity log', note: 'Every change and who made it', color: '#6d3fe0' },
            ]} />
        </div>
    );
}
