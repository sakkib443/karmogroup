"use client";

/** People who came to the checkout and did not order: who, what, how many times, and what came of the call. */
/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
    LuChevronDown, LuCreditCard, LuEye, LuPhone, LuPhoneCall, LuShoppingBag, LuShoppingCart, LuUndo2, LuUserPen,
    LuCircleCheck, LuCircleX, LuLogIn, LuPhoneMissed, LuThumbsDown,
} from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useFollowCheckoutMutation, useGetIncompleteOrdersQuery, useOrderFromCheckoutMutation, type CheckoutTab, type FollowState, type ICheckoutVisit } from '@/redux/api/checkoutApi';
import { brandOf } from '@/components/payment/gateways';
import PageGuide from '@/components/admin/PageGuide';
import CountCard from '@/components/admin/CountCard';
import { PageHeader, LoadFailed, SelectPill, SearchInput, FilterBar, Badge, Btn, Pager, TableCard, Modal, Field, TEXTAREA, cx, fmtDateTime, taka, type Tone } from '@/components/admin/ui';

const PAGE_SIZE = 20;
const STAGE: Record<string, { label: string; tone: Tone }> = {
    payment: { label: 'Left at payment', tone: 'red' },
    details: { label: 'Typed details, left', tone: 'amber' },
    opened: { label: 'Only opened checkout', tone: 'gray' },
};
const FOLLOW: Record<string, { label: string; tone: Tone }> = {
    called: { label: 'Called', tone: 'green' },
    no_answer: { label: 'No answer', tone: 'amber' },
    not_interested: { label: 'Not interested', tone: 'gray' },
};
const EVENT: Record<string, { text: string; icon: React.ReactNode; tone: string }> = {
    visit: { text: 'Came to checkout', icon: <LuLogIn size={13} />, tone: 'bg-sky-50 text-sky-600' },
    details: { text: 'Typed their details', icon: <LuUserPen size={13} />, tone: 'bg-violet-50 text-violet-600' },
    payment: { text: 'Went to the payment page', icon: <LuCreditCard size={13} />, tone: 'bg-amber-50 text-amber-600' },
    left: { text: 'Cancelled the payment', icon: <LuUndo2 size={13} />, tone: 'bg-red-50 text-red-600' },
    failed: { text: 'Payment not finished', icon: <LuCircleX size={13} />, tone: 'bg-red-50 text-red-600' },
    ordered: { text: 'Ordered', icon: <LuCircleCheck size={13} />, tone: 'bg-emerald-50 text-emerald-600' },
    called: { text: 'We called', icon: <LuPhoneCall size={13} />, tone: 'bg-emerald-50 text-emerald-600' },
    no_answer: { text: 'We called, no answer', icon: <LuPhoneMissed size={13} />, tone: 'bg-amber-50 text-amber-600' },
    not_interested: { text: 'Not interested', icon: <LuThumbsDown size={13} />, tone: 'bg-gray-100 text-gray-500' },
};
const times = (n: number) => (n === 1 ? '1 time' : `${n} times`);
const errorText = (e: unknown, other: string) => (e as { data?: { message?: string } })?.data?.message || other;

function Count({ icon, label, n }: { icon: React.ReactNode; label: string; n: number }) {
    return (
        <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]', n > 1 ? 'font-semibold text-gray-900' : 'text-gray-500')}>
            <span className="text-gray-400">{icon}</span>{label} {times(n)}
        </span>
    );
}

function Row({ v, onCall, onOrder }: { v: ICheckoutVisit; onCall: () => void; onOrder: () => void }) {
    const [open, setOpen] = useState(false);
    const st = STAGE[v.stage];
    const done = v.status === 'ordered';
    const follow = v.followUp?.state ? FOLLOW[v.followUp.state] : null;
    const pieces = v.items.reduce((s, i) => s + i.quantity, 0);
    const place = [v.area, v.city].filter(Boolean).join(', ');
    return (
        <li className="p-4 sm:p-5">
            <div className="grid gap-x-6 gap-y-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto] lg:items-center">
                {/* Who */}
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-[15px] font-semibold text-gray-900">{v.name || 'No name typed'}</p>
                        {v.here && <Badge tone="green">Here now</Badge>}
                    </div>
                    {v.phone
                        ? <a href={`tel:${v.phone}`} className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-medium tabular-nums text-[var(--color-primary)] hover:underline"><LuPhone size={13} /> {v.phone}</a>
                        : <p className="mt-0.5 text-sm text-gray-400">No phone number</p>}
                    {place && <p className="truncate text-xs text-gray-500">{place}</p>}
                    {v.pastOrders > 0 && <p className="text-xs text-gray-500">Earlier: {v.pastOrders} order{v.pastOrders > 1 ? 's' : ''}, {v.pastDelivered} delivered</p>}
                </div>

                {/* What */}
                <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 text-gray-300">
                        {v.items[0]?.image ? <img src={v.items[0].image} alt="" className="h-full w-full object-cover" /> : <LuShoppingBag size={18} />}
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800">{v.items[0]?.name || 'No products'}</p>
                        <p className="text-xs text-gray-500">{pieces} piece{pieces === 1 ? '' : 's'}{v.items.length > 1 ? ` · ${v.items.length} products` : ''}</p>
                        <p className="text-sm font-semibold tabular-nums text-gray-900">{taka(v.total)}</p>
                    </div>
                </div>

                {/* How far, how often */}
                <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap gap-1.5">
                        {done ? <Badge tone="green">Ordered later</Badge> : <Badge tone={st.tone}>{st.label}</Badge>}
                        {follow && <Badge tone={follow.tone}>{follow.label}</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                        <Count icon={<LuShoppingCart size={14} />} label="Checkout" n={v.visits} />
                        {v.payVisits > 0 && <Count icon={<LuCreditCard size={14} />} label="Payment" n={v.payVisits} />}
                    </div>
                    <p className="text-xs text-gray-400">{done ? 'Ordered' : 'Last seen'} {fmtDateTime(done ? v.orderedAt : v.lastAt)}</p>
                </div>

                {/* What to do */}
                <div className="flex flex-wrap items-center gap-2 lg:w-[296px] lg:flex-nowrap lg:justify-end">
                    {done ? (
                        v.orderedId && <Btn className="h-9! px-3! text-xs!" href={`/dashboard/admin/orders/${v.orderedId}`}>Open {v.orderedNo}</Btn>
                    ) : (
                        <>
                            {v.phone && <Btn className="h-9! px-3! text-xs!" icon={<LuPhoneCall size={14} />} onClick={onCall}>{follow ? 'Update call' : 'Call result'}</Btn>}
                            {v.order && <Btn variant="primary" className="h-9! px-3! text-xs!" onClick={onOrder}>Make it an order</Btn>}
                        </>
                    )}
                    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Hide details' : 'Show details'}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50">
                        <LuChevronDown size={16} className={cx('transition-transform', open && 'rotate-180')} />
                    </button>
                </div>
            </div>
            {v.followUp?.note && <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-[13px] text-gray-600"><b className="font-semibold text-gray-800">{v.followUp.by?.name || 'Staff'}:</b> {v.followUp.note}</p>}

            {open && (
                <div className="mt-4 grid gap-6 rounded-xl border border-gray-100 bg-gray-50/60 p-4 sm:p-5 lg:grid-cols-2">
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900">What they did</h3>
                        <ol className="mt-3 space-y-3">
                            {[...v.events].reverse().map((e, i) => {
                                const k = EVENT[e.type] || { text: e.type, icon: <LuEye size={13} />, tone: 'bg-gray-100 text-gray-500' };
                                return (
                                    <li key={i} className="flex items-start gap-3">
                                        <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', k.tone)}>{k.icon}</span>
                                        <span className="min-w-0 text-[13px] leading-snug">
                                            <span className="font-medium text-gray-800">{k.text}</span>
                                            {e.note && <span className="text-gray-500"> · {e.note}</span>}
                                            <span className="block text-xs text-gray-400">{fmtDateTime(e.at)}{e.by ? ` · ${e.by}` : ''}</span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                    <div className="min-w-0 space-y-5">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900">In the bag</h3>
                            <ul className="mt-2 divide-y divide-gray-200/70">
                                {v.items.map((i, n) => (
                                    <li key={n} className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
                                        <span className="min-w-0 text-gray-700">{i.quantity} × {i.name}{(i.size || i.color) && <span className="block text-xs text-gray-400">{[i.size, i.color].filter(Boolean).join(' · ')}</span>}</span>
                                        <span className="shrink-0 tabular-nums text-gray-800">{taka(i.price * i.quantity)}</span>
                                    </li>
                                ))}
                                <li className="flex justify-between gap-4 py-2 text-[13px] font-semibold text-gray-900"><span>Total with delivery</span><span className="tabular-nums">{taka(v.total)}</span></li>
                            </ul>
                        </div>
                        <dl className="space-y-1.5 text-[13px]">
                            {([['Address', [v.address, v.area, v.city].filter(Boolean).join(', ')], ['Email', v.email], ['Payment chosen', v.method && brandOf(v.method).name], ['First came', fmtDateTime(v.firstAt)]] as [string, string][]).filter(([, x]) => x).map(([k, x]) => (
                                <div key={k} className="flex gap-3"><dt className="w-28 shrink-0 text-gray-400">{k}</dt><dd className="min-w-0 break-words text-gray-700">{x}</dd></div>
                            ))}
                        </dl>
                    </div>
                </div>
            )}
        </li>
    );
}

function CallModal({ v, onClose }: { v: ICheckoutVisit; onClose: () => void }) {
    const [state, setState] = useState<FollowState>(v.followUp?.state || 'called');
    const [note, setNote] = useState(v.followUp?.note || '');
    const [save, { isLoading }] = useFollowCheckoutMutation();
    const submit = async () => {
        try {
            await save({ id: v._id, state, note: note.trim() }).unwrap();
            toast.success('Saved');
            onClose();
        } catch (e) { toast.error(errorText(e, 'Could not save')); }
    };
    return (
        <Modal open onClose={onClose} title={`Call ${v.name || 'this customer'}`} subtitle={v.phone}
            footer={<><Btn onClick={onClose}>Close</Btn><Btn variant="primary" disabled={isLoading} onClick={submit}>{isLoading ? 'Saving…' : 'Save'}</Btn></>}>
            <div className="space-y-4">
                <Btn href={`tel:${v.phone}`} icon={<LuPhone size={15} />} className="w-full justify-center">Call {v.phone}</Btn>
                <Field label="What happened?">
                    <div className="grid grid-cols-3 gap-2">
                        {Object.entries(FOLLOW).map(([k, f]) => (
                            <button key={k} type="button" aria-pressed={state === k} onClick={() => setState(k as FollowState)}
                                className={cx('rounded-lg border px-2 py-2.5 text-[13px] font-medium', state === k ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-gray-200 text-gray-600 hover:border-gray-300')}>{f.label}</button>
                        ))}
                    </div>
                </Field>
                <Field label="Note">
                    <textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={TEXTAREA} placeholder="For example: will order tomorrow, delivery felt expensive" />
                </Field>
            </div>
        </Modal>
    );
}

export default function IncompleteOrdersPage() {
    const [tab, setTab] = useState<CheckoutTab>('all');
    const [days, setDays] = useState('all');
    const [follow, setFollow] = useState('all');
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [calling, setCalling] = useState<ICheckoutVisit | null>(null);
    useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);

    const { data, isLoading, isFetching, isError, refetch } = useGetIncompleteOrdersQuery({
        tab, page, limit: PAGE_SIZE, search: search || undefined,
        days: days !== 'all' ? days : undefined, follow: follow !== 'all' ? follow : undefined,
    }, { pollingInterval: 60000, refetchOnMountOrArgChange: true });
    const [makeOrder, { isLoading: making }] = useOrderFromCheckoutMutation();
    const rows = data?.data.list || [];
    const c = data?.data.counts;
    const pick = (t: CheckoutTab) => { setTab(tab === t ? 'all' : t); setPage(1); };
    const filtered = !!search || days !== 'all' || follow !== 'all';

    const order = async (v: ICheckoutVisit) => {
        if (making || !window.confirm(`Place this order for ${v.name} (${v.phone}), ${taka(v.total)}, to be paid on delivery?\n\nDo this only after they said yes on the phone.`)) return;
        try {
            const r = await makeOrder(v._id).unwrap();
            toast.success(`Order ${r.data.orderId} is placed`);
        } catch (e) { toast.error(errorText(e, 'Could not place the order')); }
    };
    const worth = (t: CheckoutTab) => (c ? `Worth ${taka(c[t].value)}` : undefined);

    return (
        <div>
            <PageHeader title="Incomplete orders" subtitle="They came to the checkout but did not order. None of these count as orders." actions={<PageGuide page="incompleteOrders" />} />

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <CountCard label="Left at payment" value={c?.payment.n} hint={worth('payment')} icon={<LuCreditCard size={17} />} tone="bg-red-500" active={tab === 'payment'} onClick={() => pick('payment')} />
                <CountCard label="Typed details, left" value={c?.details.n} hint={worth('details')} icon={<LuUserPen size={17} />} tone="bg-amber-500" active={tab === 'details'} onClick={() => pick('details')} />
                <CountCard label="Only opened checkout" value={c?.opened.n} hint="No name or number" icon={<LuEye size={17} />} tone="bg-sky-500" active={tab === 'opened'} onClick={() => pick('opened')} />
                <CountCard label="Came back and ordered" value={c?.recovered.n} hint="After leaving or a call" icon={<LuCircleCheck size={17} />} tone="bg-emerald-500" active={tab === 'recovered'} onClick={() => pick('recovered')} />
            </div>

            <FilterBar>
                <SearchInput value={typed} onChange={setTyped} placeholder="Name, phone or product…" />
                <SelectPill ariaLabel="Call" className="sm:w-44" value={follow} onChange={(v) => { setFollow(v); setPage(1); }}
                    options={[{ value: 'all', label: 'Called or not' }, { value: 'new', label: 'Not called yet' }, ...Object.entries(FOLLOW).map(([value, f]) => ({ value, label: f.label }))]} />
                <SelectPill ariaLabel="Time" className="sm:w-44" value={days} onChange={(v) => { setDays(v); setPage(1); }}
                    options={[{ value: 'all', label: 'All time' }, { value: '1', label: 'Today' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} />
            </FilterBar>

            <TableCard footer={<Pager page={page} totalPages={data?.meta.totalPages || 1} total={data?.meta.total || 0} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="people" />}>
                {!rows.length ? (
                    <div className="px-5 py-16 text-center text-sm text-gray-500">
                        <LuShoppingCart size={28} className="mx-auto mb-2 text-gray-300" />
                        {isLoading ? 'Loading…' : isError ? <LoadFailed onRetry={refetch} /> : filtered || tab !== 'all' ? 'Nobody matches.' : 'Nobody yet. People who leave the checkout show here by themselves.'}
                    </div>
                ) : (
                    <ul className={cx('divide-y divide-gray-100', isFetching && 'opacity-70')}>
                        {rows.map((v) => <Row key={v._id} v={v} onCall={() => setCalling(v)} onOrder={() => order(v)} />)}
                    </ul>
                )}
            </TableCard>
            <p className="mt-3 text-xs text-gray-400">Looking for a real order? It is in <Link href="/dashboard/admin/orders" className="underline underline-offset-2">Orders</Link>.</p>

            {calling && <CallModal key={calling._id} v={calling} onClose={() => setCalling(null)} />}
        </div>
    );
}
