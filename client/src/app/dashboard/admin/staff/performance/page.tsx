"use client";

/**
 * Staff performance — who did how much in a period. From the top: the headline numbers, a
 * ranking by all work, people compared inside their own job on the work that job does
 * (shared.tsx → JOB_WORK), and the full table to sort.
 * Every number comes from the records (staff.service.ts). Data: GET /api/roles/team/performance.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuArrowDown, LuArrowUp } from 'react-icons/lu';
import PageGuide from '@/components/admin/PageGuide';
import { PageHeader, Badge, SelectPill, cx } from '@/components/admin/ui';
import { ROLE_LABEL, STAFF_ROLES } from '@/components/admin/access';
import { ROLE_TONE } from '@/components/admin/users/UserForm';
import { useGetStaffPerformanceQuery, type StaffCounts, type StaffPerson } from '@/redux/api/staffApi';
import { StaffTabs, StaffRange, PageTitle, Panel, Tile, Bar, Avatar, LoadError, FLAT, JOB_WORK, METRICS, STAFF_ROOT, metricOf, n, tk, workInWords } from '@/components/admin/staff/shared';
import { startRange } from '../../analytics/_components/RangeBar';
import { fmtPeriod } from '../../analytics/_components/period';

type Row = StaffPerson & StaffCounts;
type SortKey = keyof StaffCounts | 'name';
const TOP = 8;

const Skeleton = () => <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-8 animate-pulse rounded bg-gray-50" />)}</div>;

/** Everyone by all work: rank, name, bar, number; what the work was, in words. */
function Ranking({ rows }: { rows: Row[] }) {
    const [more, setMore] = useState(false);
    const did = rows.filter((x) => x.total > 0).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
    const idle = rows.filter((x) => !x.total);
    const max = did[0]?.total || 1;
    if (!did.length) return <p className="py-8 text-center text-sm text-gray-500">No recorded work in this period.</p>;
    return (
        <>
            <ol className="space-y-1">
                {(more ? did : did.slice(0, TOP)).map((x, i) => (
                    <li key={x.id}>
                        <Link href={`${STAFF_ROOT}/${x.id}`} title={workInWords(x, 20)}
                            className="group -mx-2 grid grid-cols-[1.25rem_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md px-2 py-2 hover:bg-gray-50 sm:grid-cols-[1.25rem_auto_minmax(0,15rem)_minmax(0,1fr)_3.5rem]">
                            <span className="text-right text-xs tabular-nums text-gray-500">{i + 1}</span>
                            <Avatar name={x.name} src={x.avatar} size={30} />
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-gray-900 group-hover:text-[var(--color-primary)]">{x.name} <span className="text-xs font-normal text-gray-500">{ROLE_LABEL[x.role] || x.role}</span></span>
                                <span className="block truncate text-xs text-gray-500">{workInWords(x, 2)}</span>
                            </span>
                            <Bar value={x.total} max={max} className="col-span-3 col-start-2 row-start-2 sm:col-span-1 sm:col-start-auto sm:row-start-auto" />
                            <span className="text-right text-sm font-semibold tabular-nums text-gray-900">{n(x.total)}</span>
                        </Link>
                    </li>
                ))}
            </ol>
            {did.length > TOP && <button type="button" onClick={() => setMore((v) => !v)} className="mt-2 text-xs font-medium text-[var(--color-primary)] hover:underline">{more ? 'Show fewer' : `Show all ${did.length}`}</button>}
            {idle.length > 0 && <p className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-500"><span className="font-medium text-gray-700">No recorded work:</span> {idle.map((x) => x.name).join(', ')}</p>}
        </>
    );
}

/** One job: each person on that job's own numbers, every number with a bar against the best in the job. */
function JobPanel({ job, rows }: { job: (typeof JOB_WORK)[number]; rows: Row[] }) {
    // Beyond the job's first two numbers, leave out the ones nobody has.
    const cols = job.metrics.filter((k, i) => i < 2 || rows.some((x) => x[k] > 0)).map(metricOf);
    const best = Object.fromEntries(cols.map((m) => [m.key, Math.max(1, ...rows.map((x) => x[m.key]))]));
    const list = [...rows].sort((a, b) => b[cols[0].key] - a[cols[0].key] || b.total - a.total || a.name.localeCompare(b.name));
    const template = { '--cols': `minmax(0,1.4fr) repeat(${cols.length}, minmax(0,1fr))` } as React.CSSProperties;
    return (
        <Panel title={job.label} description={job.text} flush>
            <div style={template}>
                <div className="hidden gap-x-4 border-y border-gray-100 bg-gray-50/70 px-4 py-1.5 text-xs font-medium text-gray-600 sm:grid sm:[grid-template-columns:var(--cols)]">
                    <span>Person</span>{cols.map((m) => <span key={m.key} title={m.hint}>{m.label}</span>)}
                </div>
                <ul className="divide-y divide-gray-100 border-t border-gray-100 sm:border-t-0">
                    {list.map((x) => (
                        <li key={x.id} className="grid grid-cols-2 gap-x-4 gap-y-2 px-4 py-2.5 sm:items-center sm:[grid-template-columns:var(--cols)]">
                            <Link href={`${STAFF_ROOT}/${x.id}`} className="col-span-2 flex min-w-0 items-center gap-2 text-sm font-medium text-gray-900 hover:text-[var(--color-primary)] sm:col-span-1">
                                <Avatar name={x.name} src={x.avatar} size={26} />
                                <span className="min-w-0"><span className="block truncate">{x.name}</span>{job.role.length > 1 && <span className="block text-xs font-normal text-gray-500">{ROLE_LABEL[x.role]}</span>}</span>
                            </Link>
                            {cols.some((m) => x[m.key] > 0) ? cols.map((m) => (
                                <div key={m.key} className="min-w-0" title={`${m.label}: ${n(x[m.key])}${m.value && x[m.value] ? ` · ${tk(x[m.value])}` : ''}`}>
                                    <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm tabular-nums">
                                        <span className={x[m.key] ? 'font-semibold text-gray-900' : 'text-gray-400'}>{n(x[m.key])}</span>
                                        <span className="text-xs text-gray-500 sm:hidden">{m.label}</span>
                                        {m.value && x[m.value] > 0 && <span className="text-[11px] text-gray-500">{tk(x[m.value])}</span>}
                                    </p>
                                    <Bar value={x[m.key]} max={best[m.key]} className="mt-1 !h-1.5" />
                                </div>
                            )) : <p className="col-span-2 text-xs text-gray-500 sm:[grid-column:2/-1]">{x.total ? `None of this work. Did: ${workInWords(x, 3)}` : 'No recorded work in this period.'}</p>}
                        </li>
                    ))}
                </ul>
            </div>
        </Panel>
    );
}

function FullTable({ rows: all }: { rows: Row[] }) {
    const [role, setRole] = useState('all');
    const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'total', desc: true });
    const [idle, setIdle] = useState(false);
    const rows = useMemo(() => {
        const k = sort.key;
        return all.filter((x) => (role === 'all' || x.role === role) && (idle || x.total > 0)).sort((a, b) => {
            const d = k === 'name' ? a.name.localeCompare(b.name) : a[k] - b[k];
            return sort.desc ? -d : d;
        });
    }, [all, role, sort, idle]);
    // Only the numbers someone in the table has.
    const cols = METRICS.filter((m) => rows.some((x) => x[m.key] > 0));
    const sum = (k: keyof StaffCounts) => rows.reduce((a, x) => a + (x[k] || 0), 0);
    const head = (key: SortKey, label: string, hint?: string) => {
        const on = sort.key === key;
        const left = key === 'name';
        return (
            <th key={key} scope="col" title={hint} aria-sort={on ? (sort.desc ? 'descending' : 'ascending') : 'none'}
                className={cx('whitespace-nowrap bg-gray-50 px-3 py-2 text-xs font-medium text-gray-600', left ? 'sticky left-0 z-[1] text-left' : 'text-right')}>
                <button type="button" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : !left }))} className={cx('inline-flex items-center gap-1 hover:text-gray-900', on && 'text-gray-900')}>
                    {label}{on && (sort.desc ? <LuArrowDown size={12} /> : <LuArrowUp size={12} />)}
                </button>
            </th>
        );
    };
    return (
        <Panel title="All numbers" description="Click a column to sort, a name for the person's profile." flush
            actions={<div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-gray-600"><input type="checkbox" checked={idle} onChange={(e) => setIdle(e.target.checked)} className="accent-[var(--color-primary)]" /> Show people with no work</label>
                <SelectPill ariaLabel="Job" value={role} onChange={setRole} className="w-40" selectClassName={FLAT}
                    options={[{ value: 'all', label: 'Every job' }, ...STAFF_ROLES.map((x) => ({ value: x, label: ROLE_LABEL[x] }))]} />
            </div>}>
            {!rows.length ? <p className="border-t border-gray-100 py-8 text-center text-sm text-gray-500">No recorded work to show.</p> : (
                <div className="overflow-x-auto border-t border-gray-100">
                    <table className="w-full text-sm">
                        <thead><tr>{head('name', 'Person')}{head('total', 'All work', 'Every action counted in this period')}{cols.map((m) => head(m.key, m.label, m.hint))}</tr></thead>
                        <tbody>
                            {rows.map((x) => (
                                <tr key={x.id} className="group border-t border-gray-100">
                                    <td className="sticky left-0 max-w-[11rem] bg-white px-3 py-2 group-hover:bg-gray-50 sm:max-w-none">
                                        <Link href={`${STAFF_ROOT}/${x.id}`} className="block truncate font-medium text-gray-900 hover:text-[var(--color-primary)]">{x.name}</Link>
                                        <span className="mt-0.5 flex gap-1"><Badge tone={ROLE_TONE[x.role] || 'gray'}>{ROLE_LABEL[x.role] || x.role}</Badge>{x.status === 'blocked' && <Badge tone="red">Blocked</Badge>}</span>
                                    </td>
                                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-gray-900 group-hover:bg-gray-50">{n(x.total)}</td>
                                    {cols.map((m) => (
                                        <td key={m.key} className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-700 group-hover:bg-gray-50">
                                            {x[m.key] ? n(x[m.key]) : <span className="text-gray-300">–</span>}
                                            {m.value && x[m.value] ? <span className="block text-[11px] text-gray-500">{tk(x[m.value])}</span> : null}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                        {rows.length > 1 && (
                            <tfoot><tr className="border-t border-gray-200 font-semibold text-gray-900">
                                <td className="sticky left-0 bg-white px-3 py-2">Total</td>
                                <td className="px-3 py-2 text-right tabular-nums">{n(sum('total'))}</td>
                                {cols.map((m) => <td key={m.key} className="px-3 py-2 text-right tabular-nums">{n(sum(m.key))}</td>)}
                            </tr></tfoot>
                        )}
                    </table>
                </div>
            )}
        </Panel>
    );
}

export default function StaffPerformancePage() {
    const [range, setRange] = useState(startRange('30d'));
    const { data, isLoading, isFetching, isError, refetch } = useGetStaffPerformanceQuery({ from: range.from, to: range.to });
    const r = data?.data;
    const t = r?.totals;
    const rows = r?.rows || [];
    const worked = rows.filter((x) => x.total > 0).length;

    return (
        <div>
            <PageHeader title={<PageTitle>Performance</PageTitle>} subtitle={r ? `Who did how much, ${fmtPeriod(r.from, r.to)}` : 'Who did how much'} actions={<PageGuide page="staff" />} />
            <StaffTabs />

            <div className="mb-4 rounded-md border border-gray-200 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"><StaffRange value={range} onChange={setRange} /></div>

            {isError ? <LoadError what="the numbers" onRetry={refetch} /> : (
                <div className={cx('space-y-4 transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
                        <Tile label="People who worked" value={<>{n(worked)} <span className="text-sm font-normal text-gray-500">of {n(rows.length)}</span></>} hint={`${n(t?.total)} actions in all`} loading={isLoading} />
                        <Tile label="Orders taken" value={n(t?.taken)} hint={tk(t?.takenValue)} tone="blue" loading={isLoading} title={metricOf('taken').hint} />
                        <Tile label="Confirmed" value={n(t?.confirmed)} hint={tk(t?.confirmedValue)} tone="green" loading={isLoading} title={metricOf('confirmed').hint} />
                        <Tile label="Cancelled" value={n(t?.cancelled)} hint={`${n(t?.hold)} put on hold`} tone="red" loading={isLoading} title={metricOf('cancelled').hint} />
                        <Tile label="Sent to courier" value={n(t?.shipped)} hint={`${n(t?.returns)} returns`} tone="violet" loading={isLoading} title={metricOf('shipped').hint} />
                        <Tile label="Factory scans" value={n(t?.scans)} hint={`${n(t?.challans)} challans`} tone="teal" loading={isLoading} title={metricOf('scans').hint} />
                    </div>

                    <Panel title="Who did the most" description="All recorded work added together. Jobs differ, so compare people inside their own job below.">
                        {isLoading ? <Skeleton /> : <Ranking rows={rows} />}
                    </Panel>

                    {!isLoading && rows.length > 0 && (
                        <section>
                            <h2 className="mb-2 text-sm font-semibold text-gray-900">By job</h2>
                            <div className="grid items-start gap-4 xl:grid-cols-2">
                                {JOB_WORK.map((job) => {
                                    const people = rows.filter((x) => (job.role as string[]).includes(x.role));
                                    return people.length ? <JobPanel key={job.key} job={job} rows={people} /> : null;
                                })}
                            </div>
                        </section>
                    )}

                    {!isLoading && <FullTable rows={rows} />}
                    <p className="text-xs text-gray-500">Confirmed and cancelled go to the person the order names as “confirmed by” or “cancelled by”. Dhaka dates.</p>
                </div>
            )}
        </div>
    );
}
