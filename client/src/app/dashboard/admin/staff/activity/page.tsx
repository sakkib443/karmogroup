"use client";

/**
 * Staff activity log — every action staff took, newest first: order steps (confirm, cancel,
 * hold, factory, courier, delivery, returns, payments, notes), desk orders taken, SMS, factory
 * scans and challans, inquiries called back, return requests, Accounts entries and account
 * actions. Filter by person, kind of work and date; search an order number.
 * Data: GET /api/roles/team/activity (staff.service.ts → activity).
 */
import React, { useEffect, useState } from 'react';
import PageGuide from '@/components/admin/PageGuide';
import { PageHeader, Card, SearchInput, SelectPill, Pager, cx } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/components/admin/access';
import { useGetTeamQuery, useGetStaffActivityQuery } from '@/redux/api/staffApi';
import { StaffTabs, GROUPS, n } from '@/components/admin/staff/shared';
import FeedList from '@/components/admin/staff/FeedList';
import RangeBar, { startRange } from '../../analytics/_components/RangeBar';
import { fmtPeriod } from '../../analytics/_components/period';

const LIMIT = 40;

function useDebounced<T>(value: T, ms = 350) {
    const [v, setV] = useState(value);
    useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
    return v;
}

export default function StaffActivityLogPage() {
    const [range, setRange] = useState(startRange('7d'));
    const [actor, setActor] = useState('all');
    const [group, setGroup] = useState('all');
    const [order, setOrder] = useState('');
    const [page, setPage] = useState(1);
    // From a profile: ?actor=<id> opens the log for that person.
    useEffect(() => {
        const a = new URLSearchParams(window.location.search).get('actor');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (a && /^[a-f0-9]{24}$/i.test(a)) setActor(a);
    }, []);
    const orderQ = useDebounced(order.trim());
    const { data: team } = useGetTeamQuery();
    const { data, isLoading, isFetching, isError, refetch } = useGetStaffActivityQuery({
        from: range.from, to: range.to, page, limit: LIMIT,
        actor: actor !== 'all' ? actor : undefined, group: group !== 'all' ? group : undefined, order: orderQ || undefined,
    });
    const rows = data?.data || [];
    const meta = data?.meta;
    const people = team?.data?.rows || [];
    const reset = () => setPage(1);

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <PageHeader title="Activity log" subtitle={meta ? `Every action staff took · ${fmtPeriod(meta.from, meta.to)}` : 'Every action staff took'} actions={<PageGuide page="staff" />} />
            <StaffTabs />

            <div className="mb-4 space-y-2 rounded-md border border-gray-200 bg-white p-3 shadow-sm">
                <RangeBar value={range} onChange={(v) => { setRange(v); reset(); }} />
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <SelectPill ariaLabel="Staff" value={actor} onChange={(v) => { setActor(v); reset(); }} className="sm:w-56"
                        options={[{ value: 'all', label: 'Everyone' }, ...people.map((p) => ({ value: p.id, label: `${p.name} · ${ROLE_LABEL[p.role] || p.role}` }))]} />
                    <SelectPill ariaLabel="Kind of work" value={group} onChange={(v) => { setGroup(v); reset(); }} className="sm:w-52"
                        options={[{ value: 'all', label: 'All kinds of work' }, ...GROUPS.map((g) => ({ value: g.value, label: g.label }))]} />
                    <SearchInput value={order} onChange={(v) => { setOrder(v); reset(); }} placeholder="Order number, e.g. KRM-0211" className="sm:w-64" />
                </div>
            </div>

            {/* How the period's work splits up; click one to filter */}
            {meta && Object.keys(meta.byGroup || {}).length > 0 && (
                <div className="mb-4 flex flex-wrap gap-1.5">
                    {GROUPS.filter((g) => meta.byGroup[g.value]).map((g) => (
                        <button key={g.value} type="button" onClick={() => { setGroup(group === g.value ? 'all' : g.value); reset(); }}
                            className={cx('rounded-md border px-2 py-1 text-xs font-medium transition', g.tone, group === g.value ? 'border-current' : 'border-transparent hover:border-gray-200')}>
                            {g.label} <span className="tabular-nums">{n(meta.byGroup[g.value])}</span>
                        </button>
                    ))}
                </div>
            )}

            <Card title="Actions" description={meta ? `${meta.capped ? `Newest ${n(meta.total)}` : n(meta.total)} actions${meta.capped ? ' — pick a shorter period or a person to see older ones' : ''}` : undefined}>
                {isError ? (
                    <p className="py-8 text-center text-sm text-gray-500">Could not load the log. <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)]">Try again</button></p>
                ) : <FeedList rows={rows} loading={isLoading} empty={orderQ ? 'No staff action on an order like that in this period.' : 'Nothing in this period.'} />}
                {meta && meta.totalPages > 1 && (
                    <div className="mt-3 border-t border-gray-100 pt-3">
                        <Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={LIMIT} count={rows.length} onPage={setPage} noun="actions" />
                    </div>
                )}
            </Card>
        </div>
    );
}
