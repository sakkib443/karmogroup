"use client";

/**
 * The factory's home, in the look of the super admin's: the challans in four cards, the ones to
 * work on beside what has to be made and what left today, then the person's own work day by day.
 * No price or total anywhere: the factory never sees money.
 * Data: GET /orders/factory/queue (their divisions only) and GET /roles/team/me.
 */
import React, { useState } from 'react';
import { LuArrowRight, LuClipboardCheck, LuClock, LuFactory, LuPackageCheck, LuScanBarcode, LuShoppingCart } from 'react-icons/lu';
import { useGetFactoryQueueQuery } from '@/redux/api/orderApi';
import { useGetMyWorkQuery, type StaffCounts } from '@/redux/api/staffApi';
import { Btn, cx } from '@/components/admin/ui';
import { DailyChart, Panel, Row, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import FeedList from '@/components/admin/staff/FeedList';
import { LoadError, ago, dhakaDayOf, n } from '@/components/admin/staff/shared';
import { addDays, dhakaToday, fmtPeriod } from '@/app/dashboard/admin/analytics/_components/period';

const STATION = '/dashboard/admin/factory';
const SHOWN = 15;

type QueueRow = {
    order: { _id: string; orderId: string; createdAt?: string; confirmedAt?: string; customer?: { name?: string }; note?: string };
    job: {
        _id: string; label: string; challanNo: string; unitsTotal: number; unitsScanned: number; issuedAt?: string; issuedBy?: { name?: string };
        lines: { name: string; size?: string; color?: string; quantity: number; scanned: number }[];
    };
};

const MINE: { key: keyof StaffCounts; label: string; dot: string }[] = [
    { key: 'scans', label: 'Pieces scanned', dot: '#6d3fe0' },
    { key: 'challans', label: 'Challans issued', dot: '#10b981' },
    { key: 'notes', label: 'Notes written', dot: '#64748b' },
];

const Nothing = ({ children }: { children: React.ReactNode }) => (
    <p className="rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">{children}</p>
);
const Waiting = () => <div className="h-40 animate-pulse rounded-md bg-gray-50" />;
const pcs = (v: number) => `${n(v)} ${v === 1 ? 'piece' : 'pieces'}`;

export default function FactoryHome({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const [days, setDays] = useState<7 | 30>(30);
    const today = dhakaToday();
    const from = addDays(today, 1 - days);

    const queue = useGetFactoryQueueQuery(undefined);
    const mine = useGetMyWorkQuery({ from, to: today });

    const rows: QueueRow[] = queue.data?.data || [];
    const open = rows.filter((r) => !r.job.issuedAt);
    const isReady = (r: QueueRow) => r.job.unitsTotal > 0 && r.job.unitsScanned >= r.job.unitsTotal;
    const ready = open.filter(isReady);
    const started = open.filter((r) => !isReady(r) && r.job.unitsScanned > 0);
    const waiting = open.filter((r) => !isReady(r) && r.job.unitsScanned === 0);
    const work = [...ready, ...started, ...waiting];
    const issued = rows.filter((r) => r.job.issuedAt && dhakaDayOf(r.job.issuedAt) === today)
        .sort((a, b) => String(b.job.issuedAt).localeCompare(String(a.job.issuedAt)));
    const left = (list: QueueRow[]) => list.reduce((sum, r) => sum + r.job.unitsTotal - r.job.unitsScanned, 0);
    const qv = (v: number) => (queue.data ? n(v) : queue.isError ? '—' : '…');
    const hint = (text: string) => (queue.data ? text : ' ');

    // The same product in the same size and colour on several challans is one line to make.
    const toMake = new Map<string, { name: string; detail: string; n: number }>();
    for (const r of open) {
        for (const l of r.job.lines) {
            const rest = l.quantity - l.scanned;
            if (rest <= 0) continue;
            const detail = [l.size, l.color].filter(Boolean).join(' · ');
            const key = `${l.name}|${detail}`;
            const have = toMake.get(key);
            if (have) have.n += rest;
            else toMake.set(key, { name: l.name, detail, n: rest });
        }
    }
    const make = [...toMake.entries()].sort((a, b) => b[1].n - a[1].n);

    const p = mine.data?.data;
    const c = p?.counts;
    const cv = (v: number | undefined) => (p ? n(v || 0) : mine.isError ? '—' : '…');
    const daily = (p?.daily || []).map((d) => ({ date: d.date, orders: d.n, revenue: 0 }));

    return (
        <div>
            <Hello subtitle="Scan each product once, then issue its challan."
                actions={<>
                    <Btn icon={<LuShoppingCart size={15} />} href="/dashboard/admin/orders">Orders</Btn>
                    <Btn variant="primary" icon={<LuScanBarcode size={16} />} href={STATION}>Open scan station</Btn>
                </>} />

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Not started" value={qv(waiting.length)} tone="bg-[#d44348]" icon={<LuClock size={18} />}
                    hint={hint(waiting[0] ? `Oldest confirmed ${ago(waiting[0].order.confirmedAt || waiting[0].order.createdAt)}` : 'No challan waiting')} href={STATION} />
                <TodayCard label="In progress" value={qv(started.length)} tone="bg-amber-500" icon={<LuFactory size={18} />}
                    hint={hint(started.length ? `${pcs(left(started))} still to scan` : 'None half scanned')} href={STATION} />
                <TodayCard label="Ready to issue" value={qv(ready.length)} tone="bg-violet-500" icon={<LuPackageCheck size={18} />}
                    hint="Every piece scanned" href={STATION} />
                <TodayCard label="Issued today" value={qv(issued.length)} tone="bg-emerald-500" icon={<LuClipboardCheck size={18} />}
                    hint={hint(`${pcs(issued.reduce((sum, r) => sum + r.job.unitsTotal, 0))} left the factory`)} />
            </div>

            <div className="mb-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="Challans to work on" description="Ready to issue first, then in progress, then the oldest waiting">
                    {queue.isError && !queue.data ? <LoadError what="the challans" onRetry={queue.refetch} /> : !queue.data ? <Waiting />
                        : !work.length ? <Nothing>Nothing waiting at the factory.</Nothing> : work.slice(0, SHOWN).map((r) => {
                            const { order, job } = r;
                            const done = isReady(r);
                            return (
                                <div key={job._id} className="flex flex-col gap-3 border-t border-gray-100 py-4 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                                    <div className="min-w-0 flex-1">
                                        <p className="flex flex-wrap items-baseline gap-x-2">
                                            <span className="text-[15px] font-semibold tabular-nums text-gray-900">{job.challanNo}</span>
                                            <span className="text-xs font-medium text-gray-700">{job.label}</span>
                                            <span className="text-xs text-gray-500">{order.orderId} · {order.customer?.name} · confirmed {ago(order.confirmedAt || order.createdAt)}</span>
                                        </p>
                                        <ul className="mt-1.5 space-y-0.5 text-sm text-gray-700">
                                            {job.lines.map((l, i) => (
                                                <li key={i}>{l.quantity}× {l.name}{(l.size || l.color) && <span className="text-gray-500"> · {[l.size, l.color].filter(Boolean).join(' · ')}</span>}</li>
                                            ))}
                                        </ul>
                                        {order.note && <p className="mt-1 text-xs text-amber-700">Customer note: {order.note}</p>}
                                        <div className="mt-2.5 flex items-center gap-3">
                                            <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-gray-100">
                                                <div className={cx('h-full rounded-full', done ? 'bg-emerald-500' : 'bg-violet-500')} style={{ width: `${job.unitsTotal ? (job.unitsScanned / job.unitsTotal) * 100 : 0}%` }} />
                                            </div>
                                            <span className="shrink-0 text-xs font-medium tabular-nums text-gray-600">{job.unitsScanned} of {job.unitsTotal} scanned</span>
                                        </div>
                                    </div>
                                    <Btn variant={done ? 'primary' : 'secondary'} href={`${STATION}?challan=${job.challanNo}`}>
                                        {done ? 'Issue challan' : 'Scan'} <LuArrowRight size={14} />
                                    </Btn>
                                </div>
                            );
                        })}
                    {work.length > SHOWN && (
                        <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-500">The first {SHOWN} of {n(work.length)}. The rest are in the scan station.</p>
                    )}
                </Panel>

                <div className="grid gap-5">
                    <Panel title="To prepare" description={hint(`${pcs(left(open))} not scanned yet`)}>
                        {queue.isError && !queue.data ? <LoadError what="the products" onRetry={queue.refetch} /> : !queue.data ? <Waiting />
                            : !make.length ? <Nothing>Every piece is scanned.</Nothing> : make.slice(0, 10).map(([key, m]) => (
                                <div key={key} className="flex items-center justify-between gap-3 border-t border-gray-100 py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium text-gray-900" title={m.name}>{m.name}</span>
                                        {m.detail && <span className="block truncate text-xs text-gray-500">{m.detail}</span>}
                                    </span>
                                    <span className="shrink-0 text-base font-semibold tabular-nums text-gray-900">{n(m.n)}</span>
                                </div>
                            ))}
                        {make.length > 10 && <p className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-500">And {n(make.length - 10)} more products.</p>}
                    </Panel>
                    <Panel title="Issued today" description="Challans that left the factory">
                        {queue.isError && !queue.data ? <LoadError what="today's challans" onRetry={queue.refetch} /> : !queue.data ? <Waiting />
                            : !issued.length ? <Nothing>No challan issued yet today.</Nothing> : issued.slice(0, 8).map(({ order, job }) => (
                                <div key={job._id} className="flex items-center justify-between gap-3 border-t border-gray-100 py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                                    <span className="min-w-0">
                                        <span className="block text-sm font-semibold tabular-nums text-gray-900">{job.challanNo}</span>
                                        <span className="block truncate text-xs text-gray-500">{order.orderId} · {pcs(job.unitsTotal)}{job.issuedBy?.name ? ` · ${job.issuedBy.name}` : ''}</span>
                                    </span>
                                    <span className="shrink-0 text-xs text-gray-500">{ago(job.issuedAt)}</span>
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
                <Panel title={`My last ${days} days`} description="What you did at the factory">
                    <p className="flex items-baseline gap-2">
                        <span className="text-[34px] font-semibold leading-none tracking-tight text-gray-900">{cv(c?.total)}</span>
                        <span className="text-sm text-gray-500">actions</span>
                    </p>
                    <div className="mt-4">{MINE.map((m) => <Row key={m.key} label={m.label} dot={m.dot} value={cv(c?.[m.key] as number | undefined)} />)}</div>
                </Panel>
            </div>

            <Panel title="My latest work" description={`Last ${days} days, newest first`}>
                {mine.isError && !p ? <LoadError what="your work" onRetry={mine.refetch} />
                    : <FeedList rows={(p?.recent || []).slice(0, 10)} showWho={false} links={false} loading={mine.isLoading} empty={`No work in the last ${days} days.`} />}
            </Panel>
        </div>
    );
}
