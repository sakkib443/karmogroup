"use client";

/** Goods sent, goods that came back and money given back: one line each, with who did it. No stock is counted. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuBanknote, LuPackageCheck, LuTruck, LuUndo2 } from 'react-icons/lu';
import { useGetMovementsQuery, type IMovement, type MovementKind } from '@/redux/api/orderApi';
import PageGuide from '@/components/admin/PageGuide';
import CountCard from '@/components/admin/CountCard';
import { ROLE_LABEL } from '@/components/admin/access';
import { PageHeader, LoadFailed, SelectPill, SearchInput, FilterBar, Badge, TableCard, TH, TD, TR, EmptyRow, SkeletonRows, Pager, INPUT, cx, fmtDateTime, taka, type Tone } from '@/components/admin/ui';

const PAGE_SIZE = 20;
const KIND: Record<MovementKind, { label: string; tone: Tone }> = {
    sent: { label: 'Sent', tone: 'blue' },
    returned: { label: 'Came back', tone: 'amber' },
    refunded: { label: 'Money given back', tone: 'red' },
};
const label = (r: IMovement) => (r.part ? (r.kind === 'returned' ? 'Part came back' : 'Part given back') : KIND[r.kind].label);
const COURIER: Record<string, string> = { steadfast: 'Steadfast', pathao: 'Pathao' };
/** "2026-12-24" in Dhaka, `ago` days back. */
const day = (ago = 0) => new Date(Date.now() + 6 * 36e5 - ago * 864e5).toISOString().slice(0, 10);
const plural = (n: number, w: string) => `${n.toLocaleString('en-IN')} ${w}${n === 1 ? '' : 's'}`;

function Who({ r }: { r: IMovement }) {
    if (r.by) return <><span className="font-medium text-gray-900">{r.by.name}</span><span className="block text-xs text-gray-400">{ROLE_LABEL[r.by.role || ''] || 'Staff'}</span></>;
    const courier = COURIER[r.carrier] || (r.carrier ? r.carrier : '');
    return courier && r.kind !== 'refunded'
        ? <><span className="font-medium text-gray-900">{courier}</span><span className="block text-xs text-gray-400">Courier</span></>
        : <span className="text-gray-400">Not recorded</span>;
}

function Goods({ r }: { r: IMovement }) {
    const names = r.items.map((i) => `${i.name}${i.size ? ` (${i.size})` : ''} × ${i.quantity}`);
    const back = r.kind === 'returned' && r.part ? `${plural(r.pieces, 'piece')} came back` : '';
    return (
        <>
            <span className="line-clamp-2" title={names.join(', ')}>{names.join(', ') || '—'}</span>
            {(back || r.note) && <span className="mt-0.5 block text-xs text-gray-400">{[back, r.note].filter(Boolean).join(' · ')}</span>}
        </>
    );
}

export default function SentReturnedPage() {
    const [kind, setKind] = useState<MovementKind | 'all'>('all');
    const [time, setTime] = useState('30');
    const [from, setFrom] = useState(day(29));
    const [to, setTo] = useState(day());
    const [by, setBy] = useState('all');
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);

    const dates = time === 'all' ? {} : time === 'own' ? { from: from || undefined, to: to || undefined } : { from: day(Number(time) - 1), to: day() };
    const { data, isLoading, isFetching, isError, refetch } = useGetMovementsQuery({
        page, limit: PAGE_SIZE, ...dates, search: search || undefined,
        kind: kind !== 'all' ? kind : undefined, by: by !== 'all' ? by : undefined,
    });
    const rows = (!isError && data?.data?.rows) || [];
    const t = data?.data?.totals;
    const staff = data?.data?.staff || [];
    const meta = data?.meta;
    const pick = (k: MovementKind | 'all') => { setKind(kind === k ? 'all' : k); setPage(1); };
    const filtered = !!search || kind !== 'all' || by !== 'all' || time !== 'all';
    const empty = isError ? <LoadFailed onRetry={refetch} /> : filtered ? 'Nothing in this time or filter.' : 'Nothing has been sent yet.';
    const hint = (x?: { pieces: number; amount: number }) => (x ? `${plural(x.pieces, 'piece')} · ${taka(x.amount)}` : undefined);

    return (
        <div>
            <PageHeader title="Sent & returned" subtitle="What was sent, what came back and what money was given back, with who did it." actions={<PageGuide page="sent" />} />

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <CountCard label="Sent" value={t?.sent.lines} hint={hint(t?.sent)} icon={<LuTruck size={17} />} tone="bg-sky-500" active={kind === 'sent'} onClick={() => pick('sent')} />
                <CountCard label="Came back" value={t?.returned.lines} hint={hint(t?.returned)} icon={<LuUndo2 size={17} />} tone="bg-amber-500" active={kind === 'returned'} onClick={() => pick('returned')} />
                <CountCard label="Money given back" value={t?.refunded.lines} hint={t ? taka(t.refunded.amount) : undefined} icon={<LuBanknote size={17} />} tone="bg-red-500" active={kind === 'refunded'} onClick={() => pick('refunded')} />
                <Link href="/dashboard/admin/courier" className="flex items-start justify-between gap-2 rounded-md border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:shadow-[0_2px_4px_rgba(16,24,40,0.05),0_12px_24px_-14px_rgba(16,24,40,0.18)]">
                    <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-gray-700">With the courier now</span>
                        <span className="mt-1.5 block text-[26px] font-semibold leading-none tabular-nums tracking-tight text-gray-900">{t ? t.outNow.toLocaleString('en-IN') : '…'}</span>
                        <span className="mt-2 block text-xs text-gray-500">Open Courier parcels</span>
                    </span>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-500"><LuPackageCheck size={17} /></span>
                </Link>
            </div>

            <FilterBar>
                <SearchInput value={typed} onChange={setTyped} placeholder="Order no, name or phone…" />
                <SelectPill ariaLabel="Who did it" className="sm:w-48" value={by} onChange={(v) => { setBy(v); setPage(1); }}
                    options={[{ value: 'all', label: 'Everyone' }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
                <SelectPill ariaLabel="Time" className="sm:w-44" value={time} onChange={(v) => { setTime(v); setPage(1); }}
                    options={[{ value: '1', label: 'Today' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: 'all', label: 'All time' }, { value: 'own', label: 'Own dates' }]} />
                {time === 'own' && (
                    <div className="flex items-center gap-2">
                        <input type="date" aria-label="From" className={cx(INPUT, 'w-auto!')} value={from} max={to || day()} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
                        <span className="text-sm text-gray-400">to</span>
                        <input type="date" aria-label="To" className={cx(INPUT, 'w-auto!')} value={to} min={from} max={day()} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
                    </div>
                )}
            </FilterBar>

            <TableCard footer={<Pager page={page} totalPages={meta?.totalPages || 1} total={meta?.total || 0} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="lines" />}>
                <table className={cx('hidden w-full lg:table', isFetching && !isLoading && 'opacity-60')}>
                    <thead>
                        <tr>{['Time', 'What', 'Order', 'Goods', 'Money', 'Who'].map((h) => <th key={h} className={cx(TH, h === 'Money' && 'text-right!')}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {isLoading ? <SkeletonRows cols={6} /> : !rows.length ? (
                            <EmptyRow colSpan={6}>{!isError && <LuTruck size={28} className="mx-auto mb-2 text-gray-300" />}{empty}</EmptyRow>
                        ) : rows.map((r, i) => (
                            <tr key={`${r.order}-${r.at}-${r.kind}-${i}`} className={TR}>
                                <td className={`${TD} whitespace-nowrap text-gray-500`}>{fmtDateTime(r.at)}</td>
                                <td className={`${TD} whitespace-nowrap`}><Badge tone={KIND[r.kind].tone}>{label(r)}</Badge></td>
                                <td className={TD}>
                                    <Link href={`/dashboard/admin/orders/${r.order}`} className="whitespace-nowrap font-semibold text-gray-900 hover:text-[var(--color-primary)]">{r.orderId}</Link>
                                    <span className="block text-xs text-gray-400">{r.customer}</span>
                                    <span className="block text-xs tabular-nums text-gray-400">{r.phone}</span>
                                </td>
                                <td className={`${TD} w-[340px]`}><Goods r={r} /></td>
                                <td className={`${TD} whitespace-nowrap text-right font-medium tabular-nums text-gray-900`}>{taka(r.amount)}</td>
                                <td className={`${TD} whitespace-nowrap`}><Who r={r} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Phone and tablet */}
                <div className={cx('divide-y divide-gray-100 lg:hidden', isFetching && !isLoading && 'opacity-60')}>
                    {!rows.length ? <div className="px-5 py-12 text-center text-sm text-gray-500">{isLoading ? 'Loading…' : empty}</div> : rows.map((r, i) => (
                        <div key={`${r.order}-${r.at}-${r.kind}-${i}`} className="space-y-2 p-4 text-sm text-gray-700">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <Link href={`/dashboard/admin/orders/${r.order}`} className="font-semibold text-gray-900">{r.orderId}</Link>
                                    <p className="truncate text-xs text-gray-500">{[r.customer, r.phone].filter(Boolean).join(' · ')}</p>
                                </div>
                                <div className="shrink-0 text-right"><Badge tone={KIND[r.kind].tone}>{label(r)}</Badge><p className="mt-1 font-medium tabular-nums text-gray-900">{taka(r.amount)}</p></div>
                            </div>
                            <Goods r={r} />
                            <div className="flex items-end justify-between gap-3 text-xs text-gray-400"><span>{fmtDateTime(r.at)}</span><span className="text-right"><Who r={r} /></span></div>
                        </div>
                    ))}
                </div>
            </TableCard>
        </div>
    );
}
