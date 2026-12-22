"use client";

/**
 * Inquiries — messages from the website: the contact form above the footer, the chat
 * bubble's "Leave a message", and product pages. The desk hands each to someone, calls or
 * replies (SMS / email), keeps notes, and moves it New → In progress → Replied → Closed.
 * Super admin, admin, manager, online sales.
 */
import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LuPhone, LuMessageSquare, LuX, LuUserCheck } from 'react-icons/lu';
import { FaWhatsapp } from 'react-icons/fa';
import PageGuide from '@/components/admin/PageGuide';
import { useViewRole } from '@/components/admin/viewRole';
import {
    PageHeader, SearchInput, Segmented, SelectPill, StatTile, Badge, Btn, Pager, fmtDateTime, cx,
} from '@/components/admin/ui';
import { useGetInquiriesQuery, useGetInquiryStaffQuery } from '@/redux/api/inquiryApi';
import InquiryDetail, { INQ_STATUS, INQ_SOURCE, isMobile, waLink } from '@/components/admin/inquiries/InquiryDetail';

type Inquiry = {
    _id: string; name: string; phone: string; email?: string; message: string; status: string;
    source?: string; page?: string; adminReply?: string; createdAt: string;
    product?: { name?: string; slug?: string } | null; handledBy?: { name?: string }; handledAt?: string;
    assignedTo?: { id?: string; name?: string } | null;
};
type StatusFilter = 'open' | 'pending' | 'in_progress' | 'replied' | 'closed' | 'all';

const PAGE_SIZE = 20;
const DATE_INPUT = 'h-9 rounded-md border border-gray-200 bg-white px-2.5 text-sm text-gray-700 outline-none focus:border-[var(--color-primary)]';

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
    return v;
}

function InquiriesInner() {
    const params = useSearchParams();
    const initialSearch = params.get('search') || '';
    const [status, setStatus] = useState<StatusFilter>(initialSearch ? 'all' : 'open');
    const [search, setSearch] = useState(initialSearch);
    const [source, setSource] = useState('all');
    const [assigned, setAssigned] = useState('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [page, setPage] = useState(1);
    const [openId, setOpenId] = useState<string | null>(null);
    const { role } = useViewRole();
    const q = useDebounced(search);

    const { data, isLoading, isFetching, isError, refetch } = useGetInquiriesQuery({
        status, searchTerm: q.trim() || undefined, source: source !== 'all' ? source : undefined,
        assigned: assigned !== 'all' ? assigned : undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
        page, limit: PAGE_SIZE,
    });
    const { data: staffData } = useGetInquiryStaffQuery();
    const staff: { _id: string; name: string }[] = staffData?.data || [];
    const rows: Inquiry[] = data?.data || [];
    const meta = data?.meta || { total: 0, totalPages: 1 };
    const sum = meta.summary || { pending: 0, in_progress: 0, replied: 0, closed: 0, total: 0, today: 0, unassignedOpen: 0, mineOpen: 0 };
    const pick = (s: StatusFilter) => { setStatus(s); setPage(1); };
    const filtered = !!(search || source !== 'all' || assigned !== 'all' || dateFrom || dateTo);
    const reset = () => { setSearch(''); setSource('all'); setAssigned('all'); setDateFrom(''); setDateTo(''); setPage(1); };

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <PageHeader title="Inquiries" subtitle="Messages from the website — hand them out, call or reply, and close them." actions={<PageGuide page="inquiries" />} />

            <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="New" value={sum.pending} hint={`${sum.today} came in today`} active={status === 'pending'} onClick={() => pick('pending')} />
                <StatTile label="In progress" value={sum.in_progress} hint={`${sum.unassignedOpen} open with nobody assigned`} active={status === 'in_progress'} onClick={() => pick('in_progress')} />
                <StatTile label="Replied" value={sum.replied} active={status === 'replied'} onClick={() => pick('replied')} />
                <StatTile label="Closed" value={sum.closed} hint={`${sum.total} in all`} active={status === 'closed'} onClick={() => pick('closed')} />
            </div>

            <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="overflow-x-auto">
                    <Segmented value={status} onChange={pick} options={[
                        { value: 'open', label: 'Open' }, { value: 'pending', label: 'New' }, { value: 'in_progress', label: 'In progress' },
                        { value: 'replied', label: 'Replied' }, { value: 'closed', label: 'Closed' }, { value: 'all', label: 'All' },
                    ]} />
                </div>
                <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, phone, message…" className="lg:w-72" />
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <SelectPill ariaLabel="Source" value={source} onChange={(v) => { setSource(v); setPage(1); }} className="w-40"
                    options={[{ value: 'all', label: 'All sources' }, ...Object.entries(INQ_SOURCE).map(([value, label]) => ({ value, label }))]} />
                <SelectPill ariaLabel="Assigned" value={assigned} onChange={(v) => { setAssigned(v); setPage(1); }} className="w-48"
                    options={[{ value: 'all', label: 'Anyone' }, { value: 'me', label: `Assigned to me${sum.mineOpen ? ` (${sum.mineOpen} open)` : ''}` }, { value: 'none', label: 'Nobody assigned' },
                        ...staff.map((s) => ({ value: String(s._id), label: s.name }))]} />
                <label className="flex w-full min-w-0 items-center gap-1.5 text-xs text-gray-500 sm:w-auto">From
                    <input type="date" aria-label="From" className={`${DATE_INPUT} min-w-0 flex-1 sm:flex-none`} value={dateFrom} max={dateTo || undefined} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
                    to
                    <input type="date" aria-label="To" className={`${DATE_INPUT} min-w-0 flex-1 sm:flex-none`} value={dateTo} min={dateFrom || undefined} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
                </label>
                {filtered && <Btn variant="ghost" icon={<LuX size={14} />} onClick={reset}>Clear filters</Btn>}
            </div>

            <section className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
                {isLoading ? (
                    <ul className="divide-y divide-gray-100">{[0, 1, 2, 3].map((i) => <li key={i} className="px-5 py-4"><div className="h-4 w-48 animate-pulse rounded bg-gray-100" /><div className="mt-2 h-3 w-full animate-pulse rounded bg-gray-100" /></li>)}</ul>
                ) : isError ? (
                    <div className="px-5 py-14 text-center text-sm text-gray-500">
                        Could not load messages. <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)] underline">Try again</button>
                    </div>
                ) : !rows.length ? (
                    <div className="px-5 py-14 text-center text-sm text-gray-500">
                        <LuMessageSquare size={28} className="mx-auto mb-2 text-gray-300" />
                        {filtered ? 'Nothing matches these filters.' : status === 'open' ? 'No open messages — all caught up.' : 'Nothing here.'}
                    </div>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {rows.map((r) => {
                            const st = INQ_STATUS[r.status] || { label: r.status, tone: 'gray' as const };
                            return (
                                <li key={r._id} className="flex flex-col gap-3 px-5 py-4 hover:bg-gray-50/60 sm:flex-row sm:items-start">
                                    <button type="button" onClick={() => setOpenId(r._id)} className="min-w-0 flex-1 text-left">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="break-all font-semibold text-gray-900">{r.name}</span>
                                            <span className="font-mono text-xs text-gray-500">{r.phone}</span>
                                            <Badge tone={st.tone}>{st.label}</Badge>
                                            {r.assignedTo?.name
                                                ? <Badge tone="purple"><LuUserCheck size={12} className="mr-1" />{r.assignedTo.name}</Badge>
                                                : r.status === 'pending' || r.status === 'in_progress' ? <Badge tone="gray">Unassigned</Badge> : null}
                                        </div>
                                        <p className="mt-1 line-clamp-2 break-words text-sm text-gray-700">{r.message}</p>
                                        <p className="mt-1 break-words text-xs text-gray-400">
                                            {fmtDateTime(r.createdAt)} · {INQ_SOURCE[r.source || 'contact_form']}{r.product?.name ? ` · ${r.product.name}` : r.page ? ` · ${r.page}` : ''}
                                            {r.handledBy?.name && ` · last handled by ${r.handledBy.name}`}
                                        </p>
                                        {r.adminReply && <p className="mt-1 line-clamp-1 text-xs text-sky-700">Note: {r.adminReply}</p>}
                                    </button>
                                    <div className="flex shrink-0 items-center gap-2">
                                        {isMobile(r.phone) && <>
                                            <a href={`tel:${r.phone}`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"><LuPhone size={14} /> Call</a>
                                            <a href={waLink(r.phone)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-emerald-600 hover:bg-emerald-50"><FaWhatsapp size={16} /></a>
                                        </>}
                                        <Btn onClick={() => setOpenId(r._id)}>Open</Btn>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {meta.totalPages > 1 && <div className="border-t border-gray-100 px-5 py-3"><Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="messages" /></div>}
            </section>

            {openId && <InquiryDetail id={openId} onClose={() => setOpenId(null)} canDelete={role === 'superadmin' || role === 'admin'} />}
        </div>
    );
}

// useSearchParams needs a Suspense boundary.
export default function InquiriesPage() {
    return <Suspense fallback={<div className="p-8 text-center text-sm text-gray-500">Loading…</div>}><InquiriesInner /></Suspense>;
}
