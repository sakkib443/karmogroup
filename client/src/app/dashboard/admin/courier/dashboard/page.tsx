"use client";

/**
 * Courier dashboard: where every parcel is, what needs a person today, and (super admin and
 * admin only) what the couriers still owe. The numbers are the parcel board's and the payouts
 * page's own, so each one opens the list it counts.
 */
import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
    LuArrowRight, LuCirclePause, LuPackage, LuPackageCheck, LuSend, LuTruck, LuTriangleAlert, LuUndo2, LuWallet,
} from 'react-icons/lu';
import PageGuide from '@/components/admin/PageGuide';
import { Btn, Card, PageHeader, cx, fmtDate, taka } from '@/components/admin/ui';
import { canOpen } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';
import { Row, StepTile, TodayCard } from '@/components/admin/dashboards/OrdersOverview';
import { PARCEL_COLOR } from '@/components/admin/tones';
import CarrierTabs, { CARRIER_NAME, carrierTab } from '@/components/admin/courier/CarrierTabs';
import { DailyBars, OUTCOME, OUTCOMES } from '@/components/admin/courier/DailyBars';
import { useGetCourierCountsQuery, useGetCourierPackagesQuery, type CourierTab } from '@/redux/api/courierApi';
import { useGetCourierOverviewQuery } from '@/redux/api/payoutApi';
import { useGetAdminReturnsQuery } from '@/redux/api/returnApi';

const COURIER = '/dashboard/admin/courier';
const PAYOUTS = '/dashboard/admin/courier-payouts';
const RETURNS = '/dashboard/admin/returns';
const n = (v: unknown) => Number(v || 0).toLocaleString('en-IN');

/** Every parcel is in one of these, in the order it moves through them. */
const STEPS: { key: CourierTab | 'all'; label: string }[] = [
    { key: 'all', label: 'All parcels' },
    { key: 'new', label: 'Not ready' },
    { key: 'ready', label: 'Ready to ship' },
    { key: 'sent', label: 'Sent' },
    { key: 'in_transit', label: 'In transit' },
    { key: 'on_hold', label: 'On hold' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'returned', label: 'Returned' },
    { key: 'cancelled', label: 'Cancelled' },
];

const waited = (iso: string) => {
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    return d <= 0 ? 'Today' : d === 1 ? '1 day' : `${n(d)} days`;
};
const MORE = 'inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline';

// useSearchParams needs a Suspense boundary.
export default function CourierDashboardPage() {
    return <Suspense fallback={null}><CourierDashboard /></Suspense>;
}

function CourierDashboard() {
    // ?courier=pathao keeps the tab on a refresh and when coming back.
    const courier = carrierTab(useSearchParams().get('courier'));
    const router = useRouter();
    const only = courier === 'all' ? undefined : courier;
    const board = (tab: string) => `${COURIER}?tab=${tab}${only ? `&courier=${only}` : ''}`;
    const { role } = useViewRole();
    const money = canOpen(role, PAYOUTS);
    const { data, isError } = useGetCourierCountsQuery({ carrier: only });
    const ready = useGetCourierPackagesQuery({ tab: 'ready', carrier: only, limit: 6 });
    const returns = useGetAdminReturnsQuery({ status: 'pending', limit: 1 });
    const { data: overview } = useGetCourierOverviewQuery({ carrier: only }, { skip: !money });

    const c = data?.data?.counts;
    const setup = data?.data?.setup;
    const o = overview?.data;
    const v = (x?: number) => (c ? n(x) : '…');
    const waiting = ready.data?.data || [];
    const asked: number = returns.data?.meta?.total || 0;
    const todo = [
        { label: 'Courier is holding the parcel', hint: 'Call the customer', value: data?.data?.attention.onHold || 0, href: board('on_hold'), icon: <LuCirclePause size={17} />, tone: 'bg-orange-50 text-orange-600' },
        { label: 'Coming back from the courier', hint: 'Confirm the return on the order', value: data?.data?.attention.confirmReturn || 0, href: board('returned'), icon: <LuUndo2 size={17} />, tone: 'bg-red-50 text-red-500' },
        // A customer's own request: no courier is part of it.
        ...(only ? [] : [{ label: 'Return requests from customers', hint: 'Approve or reject', value: asked, href: `${RETURNS}?status=pending`, icon: <LuPackage size={17} />, tone: 'bg-sky-50 text-sky-600' }]),
    ];
    const missing = !setup ? [] : (only ? [only] : (['pathao', 'steadfast'] as const)).filter((k) => !setup[k]).map((k) => CARRIER_NAME[k]);
    // Parcels not packed yet, or cancelled before going out, belong to no courier.
    const steps = STEPS.filter((x) => !only || !['new', 'cancelled'].includes(x.key) || !!c?.[x.key]);

    return (
        <div>
            <PageHeader title="Courier dashboard" subtitle="Where every parcel is, and what needs you today"
                actions={<div className="flex flex-wrap items-center gap-2 [&>a]:!h-9 [&>a]:!rounded-md [&>button]:!h-9 [&>button]:!rounded-md">
                    <PageGuide page="courierDashboard" />
                    <Btn variant="primary" icon={<LuSend size={15} />} href={board('ready')}>Send parcels</Btn>
                </div>} />

            {isError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load the parcels. Try again in a moment.</p>}
            <CarrierTabs className="mb-4" value={courier} onChange={(v) => router.replace(v === 'all' ? `${COURIER}/dashboard` : `${COURIER}/dashboard?courier=${v}`, { scroll: false })} status={setup} />
            {missing.length > 0 && (
                <p className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    <LuTriangleAlert size={17} className="mt-0.5 shrink-0" /> {missing.join(' and ')} {missing.length > 1 ? 'are' : 'is'} not connected yet. Parcels can be sent once the account keys are on the server.
                </p>
            )}

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Ready to ship" value={v(c?.ready)} tone="bg-amber-500" icon={<LuPackage size={18} />} href={board('ready')} hint="Waiting to go to the courier" />
                <TodayCard label="With the courier" value={v((c?.sent || 0) + (c?.in_transit || 0) + (c?.on_hold || 0))} tone="bg-sky-500" icon={<LuTruck size={18} />} href={board('in_transit')}
                    hint={`${v(c?.sent)} sent · ${v(c?.in_transit)} in transit · ${v(c?.on_hold)} on hold`} />
                <TodayCard label="Delivered" value={v(c?.delivered)} tone="bg-emerald-500" icon={<LuPackageCheck size={18} />} href={board('delivered')}
                    hint={c && c.delivered + c.returned > 0 ? `${Math.round((c.delivered / (c.delivered + c.returned)) * 100)}% of finished parcels` : 'Reached the customer'} />
                <TodayCard label="Returned" value={v(c?.returned)} tone="bg-[#d44348]" icon={<LuUndo2 size={18} />} href={board('returned')} hint="Came back" />
            </div>

            <Card className="mb-4" title="Where the parcels are" description="One order is one parcel. Click a step to open it.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-9">
                    {steps.map((s) => (
                        <StepTile key={s.key} href={board(s.key)} label={s.label} value={v(c?.[s.key])} color={PARCEL_COLOR[s.key]}
                            share={c?.all ? ((c[s.key] || 0) / c.all) * 100 : 0} />
                    ))}
                </div>
            </Card>

            <div className={cx('mb-4 grid grid-cols-1 gap-4', money ? 'xl:grid-cols-3' : 'xl:grid-cols-2')}>
                <Card title="Needs you today">
                    <ul className="-my-1 divide-y divide-gray-100">{todo.map((x) => (
                        <li key={x.label}>
                            <Link href={x.href} className="flex items-center gap-3 rounded-lg py-3 hover:bg-gray-50">
                                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', x.value ? x.tone : 'bg-gray-50 text-gray-400')}>{x.icon}</span>
                                <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-gray-900">{x.label}</span><span className="block text-xs text-gray-500">{x.hint}</span></span>
                                <span className={cx('text-lg font-semibold tabular-nums', x.value ? 'text-gray-900' : 'text-gray-400')}>{n(x.value)}</span>
                            </Link>
                        </li>
                    ))}</ul>
                </Card>

                <Card title="Ready to ship" description="Longest waiting first" actions={<Link href={board('ready')} className={MORE}>See all <LuArrowRight size={13} /></Link>}>
                    {!waiting.length ? <p className="py-8 text-center text-sm text-gray-500">{ready.isLoading ? 'Loading…' : 'Nothing is waiting to go out.'}</p> : (
                        <ul className="-my-1 divide-y divide-gray-100 text-sm">{waiting.map((p) => (
                            <li key={p.orderId} className="flex items-center gap-3 py-2.5">
                                <span className="min-w-0 flex-1">
                                    <Link href={`/dashboard/admin/orders/${p.orderId}`} className="font-semibold text-gray-900 hover:underline">{p.orderNo}</Link>
                                    <span className="block truncate text-xs text-gray-500">{[p.customer, p.city].filter(Boolean).join(' · ')}</span>
                                </span>
                                <span className="text-right"><span className="block font-medium tabular-nums text-gray-900">{p.codAmount ? taka(p.codAmount) : 'Paid'}</span><span className="block text-xs text-gray-500">{waited(p.createdAt)}</span></span>
                            </li>
                        ))}</ul>
                    )}
                </Card>

                {money && (
                    <Card title="Courier money" actions={<Link href={PAYOUTS} className={MORE}>Payouts <LuArrowRight size={13} /></Link>}>
                        <p className="flex items-center gap-1.5 text-xs text-gray-500"><LuWallet size={14} /> {only ? CARRIER_NAME[only] : 'Courier'} owes you</p>
                        <p className="mb-3 mt-1 text-[26px] font-semibold leading-none tracking-tight text-amber-600">{o ? taka(o.stillToCome.value) : '…'}</p>
                        <Row label="Delivered, not paid yet" value={taka(o?.last30.notPaid.value)} />
                        {!!o?.stillToCome.onAccount?.value && <Row label="Paid without parcel numbers" value={`−${taka(o.stillToCome.onAccount.value)}`} tone="text-gray-500" />}
                        <Row label="On parcels still on the way" value={taka(o?.accounts.stillWithCourier)} />
                        <Row label="Paid to you so far" value={taka(o?.paidAllTime.value)} tone="text-emerald-600" />
                        <Row label="Last payout" value={o?.lastPayout ? `${taka(o.lastPayout.amount)}, ${fmtDate(o.lastPayout.paidAt)}` : 'None yet'} tone="text-gray-500" />
                    </Card>
                )}
            </div>

            {money && (
                <Card title={`Sent with ${only ? CARRIER_NAME[only] : 'couriers'}, last 30 days`} description={o ? `${n(o.ended.total)} parcels, coloured by how they ended` : 'Loading…'}>
                    {o && !o.ended.total ? <p className="py-8 text-center text-sm text-gray-500">No parcel was booked with a courier in the last 30 days.</p> : o && (
                        <>
                            <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
                                {OUTCOMES.map((k) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: OUTCOME[k].color }} />{OUTCOME[k].label} <b className="font-semibold text-gray-900">{n(o.ended[k])}</b></span>)}
                                {!!o.ended.cancelled && <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gray-300" />Cancelled before pickup <b className="font-semibold text-gray-900">{n(o.ended.cancelled)}</b></span>}
                            </div>
                            <DailyBars daily={o.daily} />
                        </>
                    )}
                </Card>
            )}
        </div>
    );
}
