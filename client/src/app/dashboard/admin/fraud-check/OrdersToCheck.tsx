"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuLayers, LuPhone, LuRefreshCw, LuShieldAlert, LuShieldCheck, LuShieldX, LuTriangleAlert } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import CountCard from '@/components/admin/CountCard';
import { Btn, LoadFailed, Pager, SearchInput, cx, fmtDateTime, taka } from '@/components/admin/ui';
import { getStatusConfig, paymentMethodLabel } from '@/lib/orderStatus';
import { DemoMark, RiskBadge, RiskReasons, FakeOrderModal, useVerdict } from '@/components/admin/orders/orderRisk';
import { useCheckOpenOrdersMutation, useGetFraudOrdersQuery, type FraudOrderTab, type IFraudOrder } from '@/redux/api/fraudApi';

const ORDERS = '/dashboard/admin/orders';
const LIMIT = 20;
const CARDS: { value: Exclude<FraudOrderTab, 'all'>; label: string; hint: string; icon: React.ReactNode; tone: string }[] = [
    { value: 'review', label: 'To check', hint: 'Call before you confirm', icon: <LuTriangleAlert size={17} />, tone: 'bg-amber-500' },
    { value: 'high', label: 'High risk', hint: 'Most likely fake', icon: <LuShieldAlert size={17} />, tone: 'bg-red-500' },
    { value: 'fake', label: 'Fake', hint: 'Marked by staff', icon: <LuShieldX size={17} />, tone: 'bg-gray-700' },
    { value: 'genuine', label: 'Genuine', hint: 'Marked by staff', icon: <LuShieldCheck size={17} />, tone: 'bg-emerald-500' },
];
const EMPTY: Record<FraudOrderTab, string> = {
    review: 'Nothing to check. New risky orders show up here by themselves.',
    high: 'No high-risk order is waiting.',
    fake: 'No order has been marked fake.',
    genuine: 'No order has been marked genuine.',
    all: 'No order has shown any risk yet.',
};

/** Orders the fake-order check stopped at: see why, call, then say genuine or fake. */
export default function OrdersToCheck() {
    const [tab, setTab] = useState<FraudOrderTab>('review');
    const [page, setPage] = useState(1);
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    const [fake, setFake] = useState<IFraudOrder | null>(null);
    const { judge, isLoading: saving } = useVerdict();
    const [checkOpen, { isLoading: checking }] = useCheckOpenOrdersMutation();
    const pick = (t: FraudOrderTab) => { setTab(t); setPage(1); };
    const checkNow = async () => {
        try { toast.success((await checkOpen().unwrap()).message || 'Checked'); } catch { toast.error('Could not check the orders'); }
    };
    useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);

    const { data, isLoading, isFetching, isError, refetch } = useGetFraudOrdersQuery({ tab, search: search || undefined, page, limit: LIMIT });
    const list = data?.data?.list || [];
    const counts = data?.data?.summary;
    const meta = data?.meta || { total: 0, totalPages: 1 };

    return (
        <>
            {!!counts?.unchecked && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    <span className="flex items-start gap-2.5">
                        <LuTriangleAlert size={17} className="mt-0.5 shrink-0" />
                        {counts.unchecked} older open website order{counts.unchecked === 1 ? ' was' : 's were'} never checked. New orders are checked by themselves.
                    </span>
                    <Btn variant="primary" icon={<LuRefreshCw size={14} className={checking ? 'animate-spin' : ''} />} disabled={checking} onClick={checkNow}>{checking ? 'Checking…' : 'Check them now'}</Btn>
                </div>
            )}
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {CARDS.map(({ value, ...c }) => <CountCard key={value} {...c} value={counts?.[value]} active={tab === value} onClick={() => pick(value)} />)}
            </div>
            <section className={cx('rounded-2xl border border-gray-200 bg-white transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                <div className="flex flex-col gap-3 border-b border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-semibold text-gray-900">
                        {CARDS.find((c) => c.value === tab)?.label || 'Every order with some risk'} <span className="ml-1 font-normal tabular-nums text-gray-400">{meta.total}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <SearchInput value={typed} onChange={setTyped} placeholder="Order no, name or phone…" />
                        <Btn icon={<LuLayers size={14} />} onClick={() => pick(tab === 'all' ? 'review' : 'all')}>{tab === 'all' ? 'Only to check' : 'Show all'}</Btn>
                    </div>
                </div>

                {!list.length ? (
                    <p className="px-5 py-12 text-center text-sm text-gray-500">{isLoading ? 'Loading…' : isError ? <LoadFailed onRetry={refetch} /> : search ? 'No order matches.' : EMPTY[tab]}</p>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {list.map((o) => {
                            const st = getStatusConfig(o.status);
                            const a = o.shippingAddress || {};
                            const verdict = o.risk?.verdict || '';
                            return (
                                <li key={o._id} className="flex flex-col gap-3 px-4 py-4 xl:flex-row xl:items-start xl:gap-5">
                                    <div className="min-w-0 xl:w-72 xl:shrink-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <Link href={`${ORDERS}/${o._id}`} className="font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.orderId}</Link>
                                            <RiskBadge order={o} />
                                            <span className={cx('rounded-md px-2 py-0.5 text-[11px] font-medium', st.badgeBg, st.badgeText)}>{st.label}</span>
                                        </div>
                                        <p className="mt-1 truncate text-sm font-medium text-gray-800">{a.fullName || '—'}</p>
                                        <p className="break-words text-xs text-gray-500">{[a.address, a.city].filter(Boolean).join(', ') || '—'}</p>
                                        <p className="mt-1 text-xs text-gray-400">{fmtDateTime(o.createdAt)}</p>
                                    </div>

                                    <div className="min-w-0 flex-1 text-sm">
                                        {o.risk?.reasons?.length ? <RiskReasons risk={o.risk} className="text-gray-700" /> : <p className="text-gray-400">No risk found.</p>}
                                        {verdict && (
                                            <p className="mt-1.5 break-words text-xs text-gray-500">
                                                {verdict === 'fake' ? 'Fake' : 'Genuine'}{o.risk?.verdictBy?.name ? ` · ${o.risk.verdictBy.name}` : ''}{o.risk?.verdictAt ? ` · ${fmtDateTime(o.risk.verdictAt)}` : ''}
                                                {o.risk?.verdictNote ? ` — ${o.risk.verdictNote}` : ''}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 xl:w-[340px] xl:shrink-0 xl:flex-col xl:items-end">
                                        <p className="text-sm xl:text-right">
                                            <span className="font-semibold tabular-nums text-gray-900">{taka(o.total)}</span>
                                            <span className="ml-1.5 text-xs text-gray-400">{paymentMethodLabel(o.paymentMethod)} · {o.paymentStatus === 'paid' ? 'paid' : o.paymentStatus === 'refunded' ? 'refunded' : 'unpaid'}</span> <DemoMark order={o} />
                                        </p>
                                        <div className="flex flex-wrap gap-1.5 xl:justify-end">
                                            {a.phone && (
                                                <a href={`tel:${a.phone}`} title={`Call ${a.phone}`} aria-label={`Call ${a.phone}`}
                                                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                                                    <LuPhone size={13} /> {a.phone}
                                                </a>
                                            )}
                                            {verdict !== 'genuine' && (
                                                <Btn className="px-3! text-xs!" icon={<LuShieldCheck size={14} className="text-emerald-600" />} disabled={saving} onClick={() => judge(o, 'genuine')}>Genuine</Btn>
                                            )}
                                            {verdict !== 'fake' && (
                                                <Btn className="px-3! text-xs!" icon={<LuShieldX size={14} className="text-red-600" />} disabled={saving} onClick={() => setFake(o)}>Fake</Btn>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {meta.totalPages > 1 && <div className="border-t border-gray-100 px-4 pb-3"><Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={LIMIT} count={list.length} onPage={setPage} noun="orders" /></div>}
                {fake && <FakeOrderModal order={fake} onClose={() => setFake(null)} />}
            </section>
        </>
    );
}
