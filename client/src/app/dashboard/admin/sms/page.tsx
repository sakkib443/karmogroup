"use client";

/** Every SMS from the order desk, newest first: did it go, and if not, why. Agency staff see their own. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuCircleCheck, LuCircleX, LuMessageSquareText, LuPlugZap, LuSend, LuTriangleAlert } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useGetSmsLogQuery, useSendOrderSmsMutation, type ISmsRow } from '@/redux/api/orderApi';
import PageGuide from '@/components/admin/PageGuide';
import CountCard from '@/components/admin/CountCard';
import { PageHeader, LoadFailed, SelectPill, SearchInput, FilterBar, Badge, Btn, TableCard, TH, TD, TR, EmptyRow, SkeletonRows, Pager, cx, fmtDateTime, type Tone } from '@/components/admin/ui';

const PAGE_SIZE = 25;
const STATUS: Record<string, { label: string; tone: Tone }> = {
    sent: { label: 'Sent', tone: 'green' },
    failed: { label: 'Failed', tone: 'red' },
    not_configured: { label: 'Not sent · no gateway', tone: 'amber' },
};
const KIND: Record<string, string> = { confirmed: 'Order confirmed', cancelled: 'Order cancelled' };
/** 8801712345678 → 01712345678 */
const local = (p?: string) => String(p || '').replace(/^88(?=01)/, '');

function Message({ text }: { text?: string }) {
    const [open, setOpen] = useState(false);
    return (
        <button type="button" onClick={() => setOpen(!open)} title={open ? 'Show less' : 'Show the whole message'}
            className="block w-full text-left text-xs leading-relaxed text-gray-600 hover:text-gray-900">
            <span className={cx(!open && 'line-clamp-2')}>{text || '—'}</span>
        </button>
    );
}

export default function SmsLogPage() {
    const [status, setStatus] = useState('all');
    const [kind, setKind] = useState('all');
    const [days, setDays] = useState('all');
    const [typed, setTyped] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    useEffect(() => { const t = setTimeout(() => { setSearch(typed.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [typed]);

    const { data, isLoading, isFetching, isError, refetch } = useGetSmsLogQuery({
        page, limit: PAGE_SIZE, search: search || undefined,
        status: status !== 'all' ? status : undefined,
        kind: kind !== 'all' ? kind : undefined,
        days: days !== 'all' ? days : undefined,
    });
    const [sendSms, { isLoading: sending }] = useSendOrderSmsMutation();
    const rows = data?.data || [];
    const meta = data?.meta;
    const c = meta?.counts;
    const pick = (s: string) => { setStatus(s); setPage(1); };
    const filtered = !!search || status !== 'all' || kind !== 'all' || days !== 'all';
    const empty = isError ? <LoadFailed onRetry={refetch} /> : filtered ? 'No SMS matches.' : 'No SMS yet. Send one from an order after confirming or cancelling it.';

    const again = async (r: ISmsRow) => {
        if (!window.confirm(`Send this SMS again to ${local(r.sms.to)}?`)) return;
        try {
            const res = await sendSms({ id: r.orderObjectId, kind: r.sms.kind }).unwrap();
            if (res?.data?.sms?.status === 'sent') toast.success('SMS sent');
            else toast.error(res?.message || 'SMS failed');
        } catch (e) {
            toast.error((e as { data?: { message?: string } })?.data?.message || 'Could not send the SMS');
        }
    };
    const result = (r: ISmsRow) => {
        const st = STATUS[r.sms.status] || { label: r.sms.status, tone: 'gray' as Tone };
        return (
            <>
                <Badge tone={st.tone}>{st.label}</Badge>
                {r.sms.status === 'failed' && r.sms.error && <p className="mt-1 max-w-[220px] text-xs text-red-600">{r.sms.error}</p>}
                {r.sentLater && <p className="mt-1 text-xs text-emerald-700">Went later</p>}
                {r.canResend && meta?.configured && (
                    <Btn className="mt-1.5 h-8! px-3! text-xs!" icon={<LuSend size={13} />} disabled={sending} onClick={() => again(r)}>Send again</Btn>
                )}
            </>
        );
    };

    return (
        <div>
            <PageHeader title="SMS log" subtitle="Every SMS to customers: who sent it, when, and whether it went." actions={<PageGuide page="sms" />} />

            {meta && !meta.configured && (
                <p className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    <LuTriangleAlert size={17} className="mt-0.5 shrink-0" /> The SMS gateway is not connected yet, so no SMS reaches a customer. It needs the BulkSMSBD API key and sender ID on the server.
                </p>
            )}

            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <CountCard label="All SMS" value={c?.all} icon={<LuMessageSquareText size={17} />} tone="bg-sky-500" active={status === 'all'} onClick={() => pick('all')} />
                <CountCard label="Sent" value={c?.sent} icon={<LuCircleCheck size={17} />} tone="bg-emerald-500" active={status === 'sent'} onClick={() => pick('sent')} />
                <CountCard label="Failed" value={c?.failed} icon={<LuCircleX size={17} />} tone="bg-red-500" active={status === 'failed'} onClick={() => pick('failed')} />
                <CountCard label="Not sent · no gateway" value={c?.not_configured} icon={<LuPlugZap size={17} />} tone="bg-amber-500" active={status === 'not_configured'} onClick={() => pick('not_configured')} />
            </div>

            <FilterBar>
                <SearchInput value={typed} onChange={setTyped} placeholder="Order no, name or phone…" />
                <SelectPill ariaLabel="Type" className="sm:w-48" value={kind} onChange={(v) => { setKind(v); setPage(1); }}
                    options={[{ value: 'all', label: 'All types' }, ...Object.entries(KIND).map(([value, label]) => ({ value, label }))]} />
                <SelectPill ariaLabel="Time" className="sm:w-44" value={days} onChange={(v) => { setDays(v); setPage(1); }}
                    options={[{ value: 'all', label: 'All time' }, { value: '1', label: 'Today' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} />
            </FilterBar>

            <TableCard footer={<Pager page={page} totalPages={meta?.totalPages || 1} total={meta?.total || 0} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="SMS" />}>
                <table className={cx('hidden w-full lg:table', isFetching && !isLoading && 'opacity-60')}>
                    <thead>
                        <tr>{['Time', 'Order', 'Phone', 'Type', 'Result', 'Sent by', 'Message'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {isLoading ? <SkeletonRows cols={7} /> : !rows.length ? (
                            <EmptyRow colSpan={7}><LuMessageSquareText size={28} className="mx-auto mb-2 text-gray-300" />{empty}</EmptyRow>
                        ) : rows.map((r, i) => (
                            <tr key={r.sms._id || i} className={TR}>
                                <td className={`${TD} whitespace-nowrap text-gray-500`}>{fmtDateTime(r.sms.at)}</td>
                                <td className={TD}>
                                    <Link href={`/dashboard/admin/orders/${r.orderObjectId}`} className="whitespace-nowrap font-semibold text-gray-900 hover:text-[var(--color-primary)]">{r.orderId}</Link>
                                    <p className="text-xs text-gray-400">{r.customer}</p>
                                </td>
                                <td className={`${TD} whitespace-nowrap tabular-nums`}>{local(r.sms.to)}</td>
                                <td className={`${TD} whitespace-nowrap`}>{KIND[r.sms.kind] || r.sms.kind}</td>
                                <td className={TD}>{result(r)}</td>
                                <td className={`${TD} whitespace-nowrap`}>{r.sms.by?.name || '—'}</td>
                                <td className={`${TD} w-[320px]`}><Message text={r.sms.message} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Phone and tablet */}
                <div className={cx('divide-y divide-gray-100 lg:hidden', isFetching && !isLoading && 'opacity-60')}>
                    {!rows.length ? <p className="px-5 py-12 text-center text-sm text-gray-500">{isLoading ? 'Loading…' : empty}</p> : rows.map((r, i) => (
                        <div key={r.sms._id || i} className="space-y-2 p-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <Link href={`/dashboard/admin/orders/${r.orderObjectId}`} className="font-semibold text-gray-900">{r.orderId}</Link>
                                    <p className="truncate text-xs text-gray-500">{r.customer} · {local(r.sms.to)}</p>
                                </div>
                                <div className="shrink-0 text-right">{result(r)}</div>
                            </div>
                            <Message text={r.sms.message} />
                            <p className="text-xs text-gray-400">{KIND[r.sms.kind] || r.sms.kind} · {fmtDateTime(r.sms.at)}{r.sms.by?.name ? ` · ${r.sms.by.name}` : ''}</p>
                        </div>
                    ))}
                </div>
            </TableCard>
        </div>
    );
}
