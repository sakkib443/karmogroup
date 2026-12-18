"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuPhone, LuShieldCheck, LuShieldX } from 'react-icons/lu';
import { Btn, Pager, SearchInput, Segmented, cx, fmtDateTime, taka } from '@/components/admin/ui';
import { getStatusConfig, paymentMethodLabel } from '@/lib/orderStatus';
import { DemoMark, RiskBadge, RiskReasons, FakeOrderModal, useVerdict } from '@/components/admin/orders/orderRisk';
import { useGetFraudOrdersQuery, type FraudOrderTab, type IFraudOrder } from '@/redux/api/fraudApi';

const ORDERS = '/dashboard/admin/orders';
const LIMIT = 20;
const TABS: { value: FraudOrderTab; label: string }[] = [
    { value: 'review', label: 'Review' },
    { value: 'high', label: 'High risk' },
    { value: 'fake', label: 'Fake' },
    { value: 'genuine', label: 'Genuine' },
    { value: 'all', label: 'All' },
];
const EMPTY: Record<FraudOrderTab, string> = {
    review: 'Nothing to check. New risky orders show up here by themselves.',
    high: 'No high-risk order is waiting.',
    fake: 'No order has been marked fake.',
    genuine: 'No order has been marked genuine.',
    all: 'No orders.',
};

/** Orders the fake-order check stopped at: see why, call, then say genuine or fake. */
export default function OrdersToCheck() {
    const [tab, setTab] = useState<FraudOrderTab>('review');
    const [page, setPage] = useState(1);
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    const [fake, setFake] = useState<IFraudOrder | null>(null);
    const { judge, isLoading: saving } = useVerdict();
    useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);

    const { data, isLoading, isFetching, isError } = useGetFraudOrdersQuery({ tab, search: search || undefined, page, limit: LIMIT });
    const list = data?.data?.list || [];
    const counts = data?.data?.summary;
    const meta = data?.meta || { total: 0, totalPages: 1 };

    return (
        <section className={cx('rounded-2xl border border-gray-200 bg-white transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <div className="flex flex-col gap-3 border-b border-gray-100 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="scrollbar-hide -mx-4 overflow-x-auto px-4 xl:mx-0 xl:px-0">
                    <Segmented value={tab} onChange={(t) => { setTab(t); setPage(1); }}
                        options={TABS.map((t) => ({
                            value: t.value,
                            label: <span className="whitespace-nowrap">{t.label}{t.value !== 'all' && counts ? <span className="ml-1 tabular-nums text-gray-400">{counts[t.value]}</span> : null}</span>,
                        }))} />
                </div>
                <SearchInput value={typed} onChange={setTyped} placeholder="Order no, name or phone…" />
            </div>

            {!list.length ? (
                <p className="px-5 py-12 text-center text-sm text-gray-500">{isLoading ? 'Loading…' : isError ? 'Could not load the orders.' : search ? 'No order matches.' : EMPTY[tab]}</p>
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
    );
}
