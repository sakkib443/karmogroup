"use client";

/**
 * The factory's home, in the look of the super admin's: the orders in four cards, then each
 * challan with its products and its PDF, beside what has to be made in all.
 * No price or total anywhere: the factory never sees money.
 * Data: GET /orders/factory/queue (their divisions only). An order leaves the page when the
 * desk moves it to Courier Entry.
 */
import React from 'react';
import { toast } from 'react-hot-toast';
import { LuClock, LuDownload, LuFactory, LuFileText, LuPackage, LuShoppingCart } from 'react-icons/lu';
import { useGetFactoryQueueQuery } from '@/redux/api/orderApi';
import { Btn } from '@/components/admin/ui';
import { Panel, TodayCard } from '@/components/admin/dashboards/OrdersOverview';
import { LoadError, ago, n } from '@/components/admin/staff/shared';
import { openChallan } from '@/components/admin/orders/orderPapers';
import { getStatusConfig } from '@/lib/orderStatus';

const ORDERS = '/dashboard/admin/orders';
const SHOWN = 30;

type QueueRow = {
    order: { _id: string; orderId: string; status: string; createdAt?: string; confirmedAt?: string; customer?: { name?: string; phone?: string }; note?: string };
    job: {
        _id: string; division: string; label: string; challanNo: string; unitsTotal: number;
        lines: { name: string; size?: string; color?: string; quantity: number }[];
    };
};

const Nothing = ({ children }: { children: React.ReactNode }) => (
    <p className="rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">{children}</p>
);
const Waiting = () => <div className="h-40 animate-pulse rounded-md bg-gray-50" />;
const pcs = (v: number) => `${n(v)} ${v === 1 ? 'piece' : 'pieces'}`;

const download = ({ order, job }: QueueRow) => {
    try {
        openChallan({ ...order, shippingAddress: { fullName: order.customer?.name, phone: order.customer?.phone } }, job);
    } catch (e) {
        toast.error((e as Error).message || 'Could not open the challan');
    }
};

export default function FactoryHome({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const queue = useGetFactoryQueueQuery(undefined);
    const rows: QueueRow[] = queue.data?.data || [];
    const coming = rows.filter((r) => r.order.status === 'confirmed');
    const here = rows.filter((r) => r.order.status === 'factory');
    const work = [...here, ...coming];
    const orders = (list: QueueRow[]) => new Set(list.map((r) => r.order._id)).size;
    const pieces = (list: QueueRow[]) => list.reduce((sum, r) => sum + r.job.unitsTotal, 0);
    const qv = (v: number) => (queue.data ? n(v) : queue.isError ? '—' : '…');
    const hint = (text: string) => (queue.data ? text : ' ');

    // The same product in the same size and colour on several challans is one line to make.
    const toMake = new Map<string, { name: string; detail: string; n: number }>();
    for (const r of work) {
        for (const l of r.job.lines) {
            const detail = [l.size, l.color].filter(Boolean).join(' · ');
            const key = `${l.name}|${detail}`;
            const have = toMake.get(key);
            if (have) have.n += l.quantity;
            else toMake.set(key, { name: l.name, detail, n: l.quantity });
        }
    }
    const make = [...toMake.entries()].sort((a, b) => b[1].n - a[1].n);

    return (
        <div>
            <Hello subtitle="What to make, and the challan of each order."
                actions={<Btn icon={<LuShoppingCart size={15} />} href={ORDERS}>Orders</Btn>} />

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="At the factory" value={qv(orders(here))} tone="bg-violet-500" icon={<LuFactory size={18} />}
                    hint={hint(`${pcs(pieces(here))} to make`)} href={`${ORDERS}?status=factory`} />
                <TodayCard label="Coming next" value={qv(orders(coming))} tone="bg-amber-500" icon={<LuClock size={18} />}
                    hint="Confirmed, not sent to the factory yet" href={`${ORDERS}?status=confirmed`} />
                <TodayCard label="Challans" value={qv(work.length)} tone="bg-sky-500" icon={<LuFileText size={18} />} hint="One for each product type" />
                <TodayCard label="Pieces" value={qv(pieces(work))} tone="bg-emerald-500" icon={<LuPackage size={18} />} hint="In all these orders" />
            </div>

            <div className="mb-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="Challans" description="At the factory first, then the ones coming next">
                    {queue.isError && !queue.data ? <LoadError what="the challans" onRetry={queue.refetch} /> : !queue.data ? <Waiting />
                        : !work.length ? <Nothing>Nothing waiting at the factory.</Nothing> : work.slice(0, SHOWN).map((r) => {
                            const { order, job } = r;
                            const look = getStatusConfig(order.status);
                            return (
                                <div key={job._id} className="flex flex-col gap-3 border-t border-gray-100 py-4 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                                    <div className="min-w-0 flex-1">
                                        <p className="flex flex-wrap items-baseline gap-x-2">
                                            <span className="text-[15px] font-semibold tabular-nums text-gray-900">{job.challanNo}</span>
                                            <span className="text-xs font-medium text-gray-700">{job.label}</span>
                                            <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${look.badgeBg} ${look.badgeText}`}>{look.label}</span>
                                            <span className="text-xs text-gray-500">{order.orderId} · {order.customer?.name} · confirmed {ago(order.confirmedAt || order.createdAt)}</span>
                                        </p>
                                        <ul className="mt-1.5 space-y-0.5 text-sm text-gray-700">
                                            {job.lines.map((l, i) => (
                                                <li key={i}>{l.quantity}× {l.name}{(l.size || l.color) && <span className="text-gray-500"> · {[l.size, l.color].filter(Boolean).join(' · ')}</span>}</li>
                                            ))}
                                        </ul>
                                        {order.note && <p className="mt-1 text-xs text-amber-700">Customer note: {order.note}</p>}
                                    </div>
                                    <Btn icon={<LuDownload size={14} />} onClick={() => download(r)}>Challan PDF</Btn>
                                </div>
                            );
                        })}
                    {work.length > SHOWN && (
                        <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-500">The first {SHOWN} of {n(work.length)}. The rest are in Orders.</p>
                    )}
                </Panel>

                <Panel title="To prepare" description={hint(`${pcs(pieces(work))} in all`)}>
                    {queue.isError && !queue.data ? <LoadError what="the products" onRetry={queue.refetch} /> : !queue.data ? <Waiting />
                        : !make.length ? <Nothing>Nothing to make.</Nothing> : make.slice(0, 15).map(([key, m]) => (
                            <div key={key} className="flex items-center justify-between gap-3 border-t border-gray-100 py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium text-gray-900" title={m.name}>{m.name}</span>
                                    {m.detail && <span className="block truncate text-xs text-gray-500">{m.detail}</span>}
                                </span>
                                <span className="shrink-0 text-base font-semibold tabular-nums text-gray-900">{n(m.n)}</span>
                            </div>
                        ))}
                    {make.length > 15 && <p className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-500">And {n(make.length - 15)} more products.</p>}
                </Panel>
            </div>
        </div>
    );
}
