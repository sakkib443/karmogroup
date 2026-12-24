"use client";

/**
 * The call agency's home, in the look of the super admin's: today in four cards, the call queue
 * (confirm, hold or cancel without leaving the page) beside the orders to call again and the
 * ones confirmed today, then the caller's own work day by day and their latest calls.
 * An agent sees only their own numbers: GET /roles/team/me.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { LuCheck, LuCirclePause, LuClock, LuMessageSquare, LuPhoneCall, LuShoppingCart, LuX } from 'react-icons/lu';
import { useGetAdminOrdersQuery, useGetOrderStatsQuery, useUpdateOrderStatusMutation } from '@/redux/api/orderApi';
import { useGetMyWorkQuery, type StaffCounts } from '@/redux/api/staffApi';
import { Btn, cx, taka } from '@/components/admin/ui';
import { CancelOrderModal, SmsButton } from '@/components/admin/orders/OrderActions';
import { DailyChart, Panel, Row, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import FeedList from '@/components/admin/staff/FeedList';
import { LoadError, ago, dhakaDayOf, n } from '@/components/admin/staff/shared';
import { paymentMethodLabel } from '@/lib/orderStatus';
import { addDays, dhakaToday, fmtPeriod } from '@/app/dashboard/admin/analytics/_components/period';

const ORDERS = '/dashboard/admin/orders';

type CallOrder = {
    _id: string; orderId: string; status: string; total?: number; createdAt?: string; confirmedAt?: string; paymentMethod?: string; note?: string;
    shippingAddress?: { fullName?: string; phone?: string; address?: string; area?: string; city?: string };
    items?: { name: string; size?: string; quantity: number }[];
};

const MINE: { key: keyof StaffCounts; label: string; dot: string; value?: keyof StaffCounts }[] = [
    { key: 'confirmed', label: 'Confirmed', dot: '#10b981', value: 'confirmedValue' },
    { key: 'cancelled', label: 'Cancelled', dot: '#d44348' },
    { key: 'hold', label: 'Put on hold', dot: '#ea7c0c' },
    { key: 'sms', label: 'SMS sent', dot: '#0a7fd0' },
];

const Nothing = ({ children }: { children: React.ReactNode }) => (
    <p className="rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">{children}</p>
);
const Waiting = () => <div className="h-40 animate-pulse rounded-md bg-gray-50" />;

const Phone = ({ value }: { value?: string }) => (value ? (
    <a href={`tel:${value}`} className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-[var(--color-primary)] hover:underline">
        <LuPhoneCall size={14} /> {value}
    </a>
) : null);

export default function AgencyHome({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const [days, setDays] = useState<7 | 30>(30);
    const [cancelFor, setCancelFor] = useState<CallOrder | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const today = dhakaToday();
    const from = addDays(today, 1 - days);

    const { data: statsRes, isError: statsFailed } = useGetOrderStatsQuery({});
    const queue = useGetAdminOrdersQuery({ status: 'pending', limit: 50, sort: 'createdAt' });
    const held = useGetAdminOrdersQuery({ status: 'hold', limit: 20, sort: 'createdAt' });
    const done = useGetAdminOrdersQuery({ status: 'confirmed', limit: 30 });
    const mine = useGetMyWorkQuery({ from, to: today });
    const [updateStatus] = useUpdateOrderStatusMutation();

    const s = statsRes?.data || {};
    const sv = (v: unknown) => (statsRes ? n(Number(v) || 0) : statsFailed ? '—' : '…');
    const pending: CallOrder[] = queue.data?.data || [];
    const onHold: CallOrder[] = held.data?.data || [];
    // An agent is sent only today's; an admin looking at this page is sent every confirmed order.
    const confirmedToday = ((done.data?.data || []) as CallOrder[]).filter((o) => o.confirmedAt && dhakaDayOf(o.confirmedAt) === today);
    const p = mine.data?.data;
    const c = p?.counts;
    const cv = (v: number | undefined) => (p ? n(v || 0) : mine.isError ? '—' : '…');
    const daily = (p?.daily || []).map((d) => ({ date: d.date, orders: d.n, revenue: 0 }));

    const move = async (o: CallOrder, status: 'confirmed' | 'hold') => {
        setBusyId(o._id);
        try {
            await updateStatus({ id: o._id, status, note: status === 'confirmed' ? 'Confirmed by phone' : 'Call again' }).unwrap();
            toast.success(status === 'confirmed' ? `${o.orderId} confirmed. Send the SMS from "Confirmed today".` : `${o.orderId} is on hold. Call again later.`);
        } catch (e) {
            toast.error((e as { data?: { message?: string } })?.data?.message || 'Could not update the order');
        } finally {
            setBusyId(null);
        }
    };

    const buttons = (o: CallOrder) => (
        <div className="mt-3 flex flex-wrap gap-2">
            <Btn variant="primary" icon={<LuCheck size={15} />} disabled={busyId === o._id} onClick={() => move(o, 'confirmed')}>{busyId === o._id ? 'Saving…' : 'Confirm'}</Btn>
            {o.status === 'pending' && <Btn icon={<LuCirclePause size={15} />} disabled={busyId === o._id} onClick={() => move(o, 'hold')}>Hold</Btn>}
            <Btn icon={<LuX size={15} />} disabled={busyId === o._id} onClick={() => setCancelFor(o)}>Cancel</Btn>
        </div>
    );

    return (
        <div>
            <Hello subtitle="Call each customer, then confirm or cancel."
                actions={<>
                    <Btn icon={<LuShoppingCart size={15} />} href={ORDERS}>Orders</Btn>
                    <Btn icon={<LuMessageSquare size={15} />} href="/dashboard/admin/sms">SMS</Btn>
                </>} />

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Waiting for a call" value={sv(s.pending)} tone="bg-[#d44348]" icon={<LuPhoneCall size={18} />}
                    hint={pending[0] ? `Oldest came ${ago(pending[0].createdAt)}` : ' '} href={`${ORDERS}?status=pending`} />
                <TodayCard label="On hold" value={sv(s.hold)} tone="bg-amber-500" icon={<LuCirclePause size={18} />}
                    hint="Call them again" href={`${ORDERS}?status=hold`} />
                <TodayCard label="Confirmed today" value={sv(s.mine?.confirmedToday)} tone="bg-emerald-500" icon={<LuCheck size={18} />} hint="By you" />
                <TodayCard label="Cancelled today" value={sv(s.mine?.cancelledToday)} tone="bg-violet-500" icon={<LuX size={18} />} hint="By you" />
            </div>

            <div className="mb-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="Call queue" description="New orders, oldest first">
                    {queue.isError && !queue.data ? <LoadError what="the call queue" onRetry={queue.refetch} /> : !queue.data ? <Waiting />
                        : !pending.length ? <Nothing>No orders waiting for a call.</Nothing> : pending.map((o) => (
                            <div key={o._id} className="border-t border-gray-100 py-4 first:border-t-0 first:pt-0 last:pb-0">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate text-[15px] font-semibold text-gray-900">{o.shippingAddress?.fullName || 'No name'}</p>
                                        <Phone value={o.shippingAddress?.phone} />
                                        <p className="mt-1 text-xs text-gray-500">{[o.shippingAddress?.address, o.shippingAddress?.area, o.shippingAddress?.city].filter(Boolean).join(', ')}</p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p className="text-lg font-semibold tabular-nums text-gray-900">{taka(o.total)}</p>
                                        <p className="text-xs text-gray-500">{paymentMethodLabel(o.paymentMethod || '')}</p>
                                    </div>
                                </div>
                                <ul className="mt-2.5 space-y-0.5 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
                                    {(o.items || []).map((it, i) => (
                                        <li key={i}>{it.quantity}× {it.name}{it.size ? <span className="text-gray-500"> · {it.size}</span> : null}</li>
                                    ))}
                                </ul>
                                {o.note && <p className="mt-2 text-xs text-amber-700">Customer note: {o.note}</p>}
                                <div className="flex flex-wrap items-end justify-between gap-x-3">
                                    {buttons(o)}
                                    <p className="mt-3 flex items-center gap-1 text-xs text-gray-500">
                                        <LuClock size={12} /> {ago(o.createdAt)} · <Link href={`${ORDERS}/${o._id}`} className="font-medium text-gray-700 hover:text-[var(--color-primary)]">{o.orderId}</Link>
                                    </p>
                                </div>
                            </div>
                        ))}
                    {pending.length > 0 && Number(s.pending) > pending.length && (
                        <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-500">The oldest {pending.length} of {n(Number(s.pending))}. The next ones appear as you clear these.</p>
                    )}
                </Panel>

                <div className="grid gap-5">
                    <Panel title="Call again" description="Orders on hold">
                        {held.isError && !held.data ? <LoadError what="the orders on hold" onRetry={held.refetch} /> : !held.data ? <Waiting />
                            : !onHold.length ? <Nothing>Nothing on hold.</Nothing> : onHold.map((o) => (
                                <div key={o._id} className="border-t border-gray-100 py-3.5 first:border-t-0 first:pt-0 last:pb-0">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <Link href={`${ORDERS}/${o._id}`} className="block truncate text-sm font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.shippingAddress?.fullName || o.orderId}</Link>
                                            <Phone value={o.shippingAddress?.phone} />
                                        </div>
                                        <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-900">{taka(o.total)}</span>
                                    </div>
                                    {buttons(o)}
                                </div>
                            ))}
                    </Panel>
                    <Panel title="Confirmed today" description="Send the SMS so the customer knows">
                        {done.isError && !done.data ? <LoadError what="today's orders" onRetry={done.refetch} /> : !done.data ? <Waiting />
                            : !confirmedToday.length ? <Nothing>Orders you confirm today show here.</Nothing> : confirmedToday.map((o) => (
                                <div key={o._id} className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 py-3 first:border-t-0 first:pt-0 last:pb-0">
                                    <span className="min-w-0">
                                        <Link href={`${ORDERS}/${o._id}`} className="block truncate text-sm font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.shippingAddress?.fullName || o.orderId}</Link>
                                        <span className="block text-xs text-gray-500">{o.orderId} · {taka(o.total)}</span>
                                    </span>
                                    <SmsButton order={o} compact />
                                </div>
                            ))}
                    </Panel>
                </div>
            </div>

            <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="My work, day by day" description={fmtPeriod(from, today)}
                    actions={<Toggle value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }]} />}>
                    <div className={cx('transition-opacity', mine.isFetching && 'opacity-60')}>
                        {p ? <DailyChart daily={daily} metric="orders" noun="Actions" height={300} />
                            : mine.isError ? <LoadError what="your work" onRetry={mine.refetch} /> : <div className="h-[250px] animate-pulse rounded-md bg-gray-50 sm:h-[300px]" />}
                    </div>
                </Panel>
                <Panel title={`My last ${days} days`} description="What you did on orders">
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
                    {!!p?.cancelReasons.length && (
                        <div className="mt-5 border-t border-gray-100 pt-4">
                            <p className="mb-1 text-xs font-semibold text-gray-600">Why orders were cancelled</p>
                            {p.cancelReasons.slice(0, 4).map((r) => <Row key={r.reason} label={r.reason} value={n(r.n)} />)}
                        </div>
                    )}
                </Panel>
            </div>

            <Panel title="My latest work" description={`Last ${days} days, newest first`}>
                {mine.isError && !p ? <LoadError what="your work" onRetry={mine.refetch} />
                    : <FeedList rows={(p?.recent || []).slice(0, 10)} showWho={false} links={false} loading={mine.isLoading} empty={`No work in the last ${days} days.`} />}
            </Panel>

            {cancelFor && <CancelOrderModal order={cancelFor} open onClose={() => setCancelFor(null)} />}
        </div>
    );
}
