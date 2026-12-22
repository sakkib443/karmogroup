"use client";

/**
 * Staff performance — every staff member side by side for a period: orders taken, confirmed,
 * cancelled, put on hold, sent to the courier, returns, factory scans and challans, SMS,
 * discounts and money recorded. Click a column to sort; bars compare the chosen number.
 * Every number comes from the records (staff.service.ts). Data: GET /api/roles/team/performance.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuArrowDown, LuArrowUp } from 'react-icons/lu';
import PageGuide from '@/components/admin/PageGuide';
import { PageHeader, Card, Badge, SelectPill, cx } from '@/components/admin/ui';
import { ROLE_LABEL, STAFF_ROLES } from '@/components/admin/access';
import { ROLE_TONE } from '@/components/admin/users/UserForm';
import { useGetStaffPerformanceQuery, type StaffCounts } from '@/redux/api/staffApi';
import { StaffTabs, Avatar, METRICS, STAFF_ROOT, n, tk } from '@/components/admin/staff/shared';
import RangeBar, { startRange } from '../../analytics/_components/RangeBar';
import { fmtPeriod } from '../../analytics/_components/period';

type SortKey = keyof StaffCounts | 'name';

export default function StaffPerformancePage() {
    const [range, setRange] = useState(startRange('30d'));
    const [role, setRole] = useState('all');
    const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'total', desc: true });
    const [bar, setBar] = useState<keyof StaffCounts>('total');
    const [hideIdle, setHideIdle] = useState(false);
    const { data, isLoading, isFetching, isError, refetch } = useGetStaffPerformanceQuery({ from: range.from, to: range.to });
    const r = data?.data;

    const rows = useMemo(() => {
        const list = (r?.rows || []).filter((x) => (role === 'all' || x.role === role) && (!hideIdle || x.total > 0));
        const k = sort.key;
        return [...list].sort((a, b) => {
            const d = k === 'name' ? a.name.localeCompare(b.name) : (Number(a[k]) || 0) - (Number(b[k]) || 0);
            return sort.desc ? -d : d;
        });
    }, [r, role, sort, hideIdle]);
    // Only the columns someone has a number in (plus the main three), so the table stays readable.
    const cols = useMemo(() => METRICS.filter((m) => ['taken', 'confirmed', 'cancelled'].includes(m.key) || (r?.totals?.[m.key] || 0) > 0), [r]);
    const max = Math.max(1, ...rows.map((x) => Number(x[bar]) || 0));
    const head = (key: SortKey, label: string, hint?: string, right = true) => (
        <th className={cx('whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-gray-600', right ? 'text-right' : 'text-left')} title={hint}>
            <button type="button" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : true }))} className="inline-flex items-center gap-1 hover:text-gray-900">
                {label}
                {sort.key === key && (sort.desc ? <LuArrowDown size={12} /> : <LuArrowUp size={12} />)}
            </button>
        </th>
    );

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <PageHeader title="Staff performance" subtitle={r ? `Who did how much · ${fmtPeriod(r.from, r.to)}` : 'Who did how much'} actions={<PageGuide page="staff" />} />
            <StaffTabs />

            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-gray-200 bg-white p-3 shadow-sm">
                <RangeBar value={range} onChange={setRange} />
                <SelectPill ariaLabel="Role" value={role} onChange={setRole} className="sm:w-44"
                    options={[{ value: 'all', label: 'Every role' }, ...STAFF_ROLES.map((x) => ({ value: x, label: ROLE_LABEL[x] }))]} />
                <label className="flex items-center gap-1.5 text-xs text-gray-600">
                    <input type="checkbox" checked={hideIdle} onChange={(e) => setHideIdle(e.target.checked)} /> Hide staff with no work
                </label>
            </div>

            {/* The period at a glance */}
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
                {METRICS.filter((m) => ['taken', 'confirmed', 'cancelled', 'shipped', 'scans', 'sms'].includes(m.key)).map((m) => (
                    <div key={m.key} className="rounded-md border border-gray-200 bg-white px-3 py-2.5 shadow-sm" title={m.hint}>
                        <p className="text-xs text-gray-500">{m.label}</p>
                        <p className="mt-0.5 text-xl font-semibold tabular-nums text-gray-900">{isLoading ? '…' : n(r?.totals?.[m.key])}</p>
                        {m.value && <p className="text-[11px] text-gray-400">{isLoading ? '' : tk(r?.totals?.[m.value])}</p>}
                    </div>
                ))}
            </div>

            <Card className="mb-4" title="Compare" description="Bars show the number you pick."
                actions={<SelectPill ariaLabel="Bars show" value={bar} onChange={(v) => setBar(v as keyof StaffCounts)} className="sm:w-48"
                    options={[{ value: 'total', label: 'All work' }, ...METRICS.map((m) => ({ value: m.key, label: m.label }))]} />}>
                {isLoading ? <div className="h-40 animate-pulse rounded-md bg-gray-50" /> : !rows.length ? <p className="py-6 text-center text-sm text-gray-400">No staff to show.</p> : (
                    <ul className="space-y-1.5">
                        {rows.slice().sort((a, b) => (Number(b[bar]) || 0) - (Number(a[bar]) || 0)).map((x) => (
                            <li key={x.id} className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-2 text-sm sm:grid-cols-[12rem_1fr_4rem]">
                                <Link href={`${STAFF_ROOT}/${x.id}`} className="truncate text-gray-700 hover:text-[var(--color-primary)]">{x.name}</Link>
                                <span className="h-4 rounded-sm bg-gray-50">
                                    <span className="block h-4 rounded-sm bg-[var(--color-primary)] opacity-70" style={{ width: `${((Number(x[bar]) || 0) / max) * 100}%` }} />
                                </span>
                                <span className="text-right tabular-nums text-gray-900">{n(x[bar])}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <Card title="Every staff member" description="Click a column to sort. Click a name for their profile and every action.">
                {isError ? (
                    <p className="py-8 text-center text-sm text-gray-500">Could not load the numbers. <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)]">Try again</button></p>
                ) : (
                    <div className="-mx-4 overflow-x-auto px-4">
                        <table className="w-full min-w-[900px] text-sm">
                            <thead><tr className="border-b border-gray-100">
                                {head('name', 'Staff', undefined, false)}
                                {cols.map((m) => <React.Fragment key={m.key}>{head(m.key, m.label, m.hint)}</React.Fragment>)}
                                {head('total', 'All work', 'Every action counted in this period')}
                            </tr></thead>
                            <tbody>
                                {isLoading ? Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i}><td colSpan={cols.length + 2} className="py-2"><div className="h-8 animate-pulse rounded bg-gray-50" /></td></tr>
                                )) : rows.map((x) => (
                                    <tr key={x.id} className={cx('border-t border-gray-100 hover:bg-gray-50/70', !x.total && 'text-gray-400')}>
                                        <td className="px-3 py-2">
                                            <Link href={`${STAFF_ROOT}/${x.id}`} className="flex items-center gap-2">
                                                <Avatar name={x.name} src={x.avatar} size={28} />
                                                <span className="min-w-0">
                                                    <span className="block truncate font-medium text-gray-900 hover:text-[var(--color-primary)]">{x.name}</span>
                                                    <Badge tone={ROLE_TONE[x.role] || 'gray'}>{ROLE_LABEL[x.role] || x.role}</Badge>
                                                    {x.status === 'blocked' && <Badge tone="red" className="ml-1">Blocked</Badge>}
                                                </span>
                                            </Link>
                                        </td>
                                        {cols.map((m) => (
                                            <td key={m.key} className="px-3 py-2 text-right tabular-nums">
                                                {x[m.key] ? n(x[m.key]) : <span className="text-gray-300">–</span>}
                                                {m.value && x[m.value] ? <span className="block text-[11px] text-gray-400">{tk(x[m.value])}</span> : null}
                                            </td>
                                        ))}
                                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{n(x.total)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            {!isLoading && rows.length > 1 && r && (
                                <tfoot><tr className="border-t-2 border-gray-200 font-semibold">
                                    <td className="px-3 py-2">Total</td>
                                    {cols.map((m) => <td key={m.key} className="px-3 py-2 text-right tabular-nums">{n(r.totals[m.key])}</td>)}
                                    <td className="px-3 py-2 text-right tabular-nums">{n(r.totals.total)}</td>
                                </tr></tfoot>
                            )}
                        </table>
                    </div>
                )}
                <p className="mt-3 text-[11px] text-gray-400">Confirmed and cancelled go to the person the order shows as “confirmed by” / “cancelled by”. Dhaka dates. The total row is for every role, whatever the filter.</p>
            </Card>
        </div>
    );
}
