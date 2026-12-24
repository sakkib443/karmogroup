"use client";

/**
 * Staff activity log — every action staff took, newest first, as a timeline by day: order
 * steps (confirm, cancel, hold, factory, courier, delivery, returns, payments, notes), desk
 * orders taken, SMS, factory scans and challans, inquiries, return requests, Accounts entries,
 * hiring and account actions. Filter by person, kind of work and date; search an order number.
 * Data: GET /api/roles/team/activity (staff.service.ts → activity).
 */
import React, { useEffect, useState } from 'react';
import PageGuide from '@/components/admin/PageGuide';
import { PageHeader, SearchInput, SelectPill, Pager, cx } from '@/components/admin/ui';
import { ROLE_LABEL } from '@/components/admin/access';
import { useGetTeamQuery, useGetStaffActivityQuery } from '@/redux/api/staffApi';
import { StaffTabs, StaffRange, PageTitle, Panel, LoadError, FLAT, GROUPS, n, useTeamScope } from '@/components/admin/staff/shared';
import FeedList from '@/components/admin/staff/FeedList';
import { startRange } from '../../analytics/_components/RangeBar';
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
    const scope = useTeamScope();
    const { data: team } = useGetTeamQuery(scope);
    const { data, isLoading, isFetching, isError, refetch } = useGetStaffActivityQuery({
        ...scope, from: range.from, to: range.to, page, limit: LIMIT,
        actor: actor !== 'all' ? actor : undefined, group: group !== 'all' ? group : undefined, order: orderQ || undefined,
    });
    const rows = data?.data || [];
    const meta = data?.meta;
    const people = team?.data?.rows || [];
    const reset = () => setPage(1);
    const kinds = GROUPS.filter((g) => meta?.byGroup?.[g.value]);
    const filtered = actor !== 'all' || group !== 'all' || !!order;
    const clear = () => { setActor('all'); setGroup('all'); setOrder(''); reset(); };

    return (
        <div>
            <PageHeader title={<PageTitle>Activity log</PageTitle>} subtitle={meta ? `Everything staff did, ${fmtPeriod(meta.from, meta.to)}` : 'Everything staff did'} actions={<PageGuide page="staff" />} />
            <StaffTabs />

            <div className="mb-4 space-y-2.5 rounded-md border border-gray-200 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <StaffRange value={range} onChange={(v) => { setRange(v); reset(); }} />
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <SelectPill ariaLabel="Staff" value={actor} onChange={(v) => { setActor(v); reset(); }} className="sm:w-56" selectClassName={FLAT}
                        options={[{ value: 'all', label: 'Everyone' }, ...people.map((p) => ({ value: p.id, label: `${p.name} · ${ROLE_LABEL[p.role] || p.role}` }))]} />
                    <SelectPill ariaLabel="Kind of work" value={group} onChange={(v) => { setGroup(v); reset(); }} className="sm:w-48" selectClassName={FLAT}
                        options={[{ value: 'all', label: 'All kinds of work' }, ...GROUPS.filter((g) => g.value !== 'money' || !scope.as).map((g) => ({ value: g.value, label: g.label }))]} />
                    <SearchInput value={order} onChange={(v) => { setOrder(v); reset(); }} placeholder="Order number, e.g. KRM-0211" className="sm:w-60" inputClassName={FLAT} />
                    {filtered && <button type="button" onClick={clear} className="self-start text-xs font-medium text-[var(--color-primary)] hover:underline sm:self-center">Clear</button>}
                </div>
                {/* How the period's work splits up; click one to filter */}
                {kinds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-gray-100 pt-2.5">
                        {kinds.map((g) => (
                            <button key={g.value} type="button" aria-pressed={group === g.value} onClick={() => { setGroup(group === g.value ? 'all' : g.value); reset(); }}
                                className={cx('inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition', g.tone, group === g.value ? 'border-current' : 'border-transparent hover:border-gray-300')}>
                                <g.icon size={12} /> {g.label} <span className="tabular-nums">{n(meta!.byGroup[g.value])}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {isError ? <LoadError what="the log" onRetry={refetch} /> : (
                <Panel className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')} title={meta ? `${n(meta.total)}${meta.capped ? ' newest' : ''} actions` : 'Actions'}
                    description={meta?.capped ? 'Pick a shorter period or one person to see older ones.' : 'Newest first, Dhaka time.'}>
                    <FeedList rows={rows} loading={isLoading} empty={orderQ ? 'No staff action on an order like that in this period.' : filtered ? 'Nothing like this in this period.' : 'Nothing in this period.'} />
                    {meta && meta.totalPages > 1 && (
                        <div className="mt-4 border-t border-gray-100 [&_button]:!rounded-md">
                            <Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={LIMIT} count={rows.length} onPage={setPage} noun="actions" />
                        </div>
                    )}
                </Panel>
            )}
        </div>
    );
}
