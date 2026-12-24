"use client";

/**
 * One staff member: who they are, their numbers for a chosen period, day by day, why they
 * cancelled, everything they did, and what their job may open (from access.ts).
 * Data: GET /api/roles/team/:id (staff.service.ts → profile).
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { LuPencil, LuKeyRound, LuBan, LuCircleCheck, LuCheck, LuChevronDown, LuMail, LuMinus, LuPhone } from 'react-icons/lu';
import { RootState } from '@/redux/store';
import { useViewRole } from '@/components/admin/viewRole';
import { useGetStaffProfileQuery } from '@/redux/api/staffApi';
import { canManageUser, ROLE_LABEL, ROLE_HINT, ROLE_ACCESS, type StaffRole } from '@/components/admin/access';
import { UserFormModal, useUserActions, divisionsText, ROLE_TONE, STATUS_TONE } from '@/components/admin/users/UserForm';
import { PageHeader, Badge, Btn, cx, fmtDate } from '@/components/admin/ui';
import { StaffTabs, StaffRange, PageTitle, Panel, Tile, Bar, Avatar, LoadError, FLAT, METRICS, PAGES, ACTIONS, STAFF_ROOT, jobWorkOf, opens, allowed, lastSeen, dhakaDateTime, n, tk, useTeamScope } from '@/components/admin/staff/shared';
import PasswordDialog from '@/components/admin/staff/PasswordDialog';
import FeedList from '@/components/admin/staff/FeedList';
import { startRange } from '../../analytics/_components/RangeBar';
import { fmtPeriod, fmtDay } from '../../analytics/_components/period';

const SHORT = 15;
const LONG = 50;

/** One column per Dhaka day; point at a day to read it. */
function DayBars({ days }: { days: { date: string; n: number }[] }) {
    const [at, setAt] = useState<number | null>(null);
    const top = days.reduce((a, d) => (d.n > a.n ? d : a), days[0] || { date: '', n: 0 });
    const total = days.reduce((a, d) => a + d.n, 0);
    const worked = days.filter((d) => d.n > 0).length;
    if (!total) return <p className="py-10 text-center text-sm text-gray-500">No recorded work in this period.</p>;
    const say = (d: { date: string; n: number }) => `${fmtDay(d.date)}: ${n(d.n)} ${d.n === 1 ? 'action' : 'actions'}`;
    return (
        <div>
            <p className="mb-2 text-xs text-gray-600">
                {at !== null && days[at] ? <span className="font-medium text-gray-900">{say(days[at])}</span> : <>Worked on {n(worked)} of {n(days.length)} days. Busiest: {say(top)}</>}
            </p>
            <div className="overflow-x-auto" onMouseLeave={() => setAt(null)}>
                <div role="img" aria-label={`Actions per day. Worked on ${worked} of ${days.length} days, busiest ${say(top)}.`}
                    className="flex h-32 min-w-full border-b border-gray-200" style={{ minWidth: `${days.length * 6}px` }}>
                    {days.map((d, i) => (
                        <div key={d.date} onMouseEnter={() => setAt(i)} onClick={() => setAt(i)} className={cx('flex h-full flex-1 items-end justify-center px-px', at === i && 'bg-gray-50')}>
                            {d.n > 0 && <span className={cx('w-full max-w-6 rounded-t-[3px] bg-[var(--color-primary)]', at === i ? 'opacity-100' : 'opacity-80')} style={{ height: `${Math.max(3, (d.n / top.n) * 100)}%` }} />}
                        </div>
                    ))}
                </div>
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-gray-500"><span>{fmtDay(days[0].date)}</span>{days.length > 1 && <span>{fmtDay(days[days.length - 1].date)}</span>}</div>
        </div>
    );
}

export default function StaffProfilePage() {
    const { id } = useParams<{ id: string }>();
    const me = useSelector((s: RootState) => s.auth.user);
    /* The role on screen: your own, or the one you logged in as from the account menu. */
    const { role: myRole } = useViewRole();
    const [range, setRange] = useState(startRange('30d'));
    const [editing, setEditing] = useState(false);
    const [password, setPassword] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const scope = useTeamScope();
    const { data, isLoading, isFetching, isError, error, refetch } = useGetStaffProfileQuery({ id, from: range.from, to: range.to, ...scope }, { skip: !id });
    const { toggleBlock } = useUserActions();
    const p = data?.data;
    const s = p?.staff;
    const c = p?.counts;
    const isMe = s?.id === me?.id;
    const manage = !!s && canManageUser(myRole, s.role) && !isMe;
    const role = (s?.role || 'agency') as StaffRole;

    if (isError && !p) {
        return (
            <div>
                <PageHeader title={<PageTitle>Staff member</PageTitle>} back={{ href: STAFF_ROOT, label: 'Staff' }} />
                {(error as { status?: number })?.status === 404
                    ? <Panel><p className="py-8 text-center text-sm text-gray-500">This person is not on the staff any more. <Link href={STAFF_ROOT} className="font-medium text-[var(--color-primary)] hover:underline">See the staff list</Link></p></Panel>
                    : <LoadError what="this profile" onRetry={refetch} />}
            </div>
        );
    }

    // The job's own numbers first (even at zero), then anything else they did.
    const main = jobWorkOf(role).metrics.filter((k) => k !== 'money' || !scope.as);
    const tiles = [...main.map((k) => METRICS.find((m) => m.key === k)!), ...METRICS.filter((m) => !main.includes(m.key) && (c?.[m.key] || 0) > 0)];
    const maxReason = Math.max(1, ...(p?.cancelReasons || []).map((r) => r.n));
    const facts: [string, React.ReactNode][] = s ? [
        ['Last active', s.lastActive ? lastSeen(s.lastActive) : 'Not yet'],
        ['Last sign-in', s.lastLoginAt ? dhakaDateTime(s.lastLoginAt) : 'Not recorded yet'],
        ['Last action', s.lastAction ? dhakaDateTime(s.lastAction) : 'No recorded work yet'],
        ['Joined', fmtDate(s.joined)],
        ...(s.role === 'factory' ? [['Divisions', divisionsText(s.divisions)] as [string, React.ReactNode]] : []),
    ] : [];

    return (
        <div>
            <PageHeader back={{ href: STAFF_ROOT, label: 'Staff' }} title={<PageTitle>{s?.name || 'Staff member'}</PageTitle>}
                actions={s && <>
                    {(manage || (isMe && myRole !== 'online_sales')) && <Btn className={FLAT} icon={<LuPencil size={15} />} onClick={() => setEditing(true)}>Edit</Btn>}
                    {manage && <Btn className={FLAT} icon={<LuKeyRound size={15} />} onClick={() => setPassword(true)}>Password</Btn>}
                    {manage && (s.status === 'blocked'
                        ? <Btn className={FLAT} icon={<LuCircleCheck size={15} />} onClick={() => toggleBlock(s)}>Unblock</Btn>
                        : <Btn className={cx(FLAT, '!text-red-600')} icon={<LuBan size={15} />} onClick={() => toggleBlock(s)}>Block</Btn>)}
                </>} />
            <StaffTabs />

            {/* Who */}
            <Panel className="mb-4">
                {!s ? <div className="h-20 animate-pulse rounded bg-gray-50" /> : (
                    <>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                            <Avatar name={s.name} src={s.avatar} size={52} />
                            <div className="min-w-0 flex-1">
                                <p className="flex flex-wrap items-center gap-1.5">
                                    <Badge tone={ROLE_TONE[s.role] || 'gray'}>{ROLE_LABEL[s.role] || s.role}</Badge>
                                    <Badge tone={STATUS_TONE[s.status] || 'gray'}><span className="capitalize">{s.status}</span></Badge>
                                    {isMe && <span className="text-xs text-gray-500">This is you</span>}
                                </p>
                                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700">
                                    <a href={`mailto:${s.email}`} className="inline-flex min-w-0 items-center gap-1.5 hover:text-[var(--color-primary)]"><LuMail size={14} className="shrink-0 text-gray-400" /><span className="break-all">{s.email}</span></a>
                                    {s.phone && <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-[var(--color-primary)]"><LuPhone size={14} className="text-gray-400" />{s.phone}</a>}
                                </p>
                            </div>
                        </div>
                        <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-gray-100 pt-3 min-[480px]:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                            {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-gray-500">{k}</dt><dd className="text-sm text-gray-900">{v}</dd></div>)}
                        </dl>
                    </>
                )}
            </Panel>

            <div className="mb-4 rounded-md border border-gray-200 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"><StaffRange value={range} onChange={(v) => { setRange(v); setShowAll(false); }} /></div>

            {isError ? <LoadError what="this period" onRetry={refetch} /> : (
                <div className={cx('space-y-4 transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                    <section>
                        <h2 className="mb-2 text-sm font-semibold text-gray-900">Work done{p && <span className="font-normal text-gray-500"> · {fmtPeriod(p.from, p.to)}</span>}</h2>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                            <Tile label="All work" value={n(c?.total)} hint="every action" tone="blue" loading={isLoading} />
                            {tiles.map((m) => <Tile key={m.key} label={m.label} value={n(c?.[m.key])} hint={m.value && c?.[m.value] ? tk(c[m.value]) : undefined} loading={isLoading} title={m.hint} />)}
                        </div>
                    </section>

                    <div className="grid items-start gap-4 lg:grid-cols-3">
                        <Panel className={c?.cancelled ? 'lg:col-span-2' : 'lg:col-span-3'} title="Day by day" description="Actions per day, Dhaka dates.">
                            {isLoading ? <div className="h-36 animate-pulse rounded bg-gray-50" /> : <DayBars key={`${p?.from}${p?.to}`} days={p?.daily || []} />}
                        </Panel>
                        {!!c?.cancelled && (
                            <Panel title="Why they cancelled" description={`${n(c.cancelled)} ${c.cancelled === 1 ? 'order' : 'orders'}`}>
                                <ul className="space-y-2.5">
                                    {p!.cancelReasons.map((x) => (
                                        <li key={x.reason}>
                                            <p className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words text-gray-700">{x.reason}</span><span className="font-semibold tabular-nums text-gray-900">{n(x.n)}</span></p>
                                            <Bar value={x.n} max={maxReason} className="mt-1 !h-1.5" />
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        )}
                    </div>

                    <Panel title="Activity" description={p ? `${n(p.feedTotal)} actions in this period, newest first` : undefined}
                        actions={s && <Link href={`${STAFF_ROOT}/activity?actor=${s.id}`} className="text-xs font-medium text-[var(--color-primary)] hover:underline">Open in Activity log</Link>}>
                        <FeedList rows={(p?.recent || []).slice(0, showAll ? LONG : SHORT)} showWho={false} loading={isLoading} />
                        {(p?.recent.length || 0) > SHORT && (
                            <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-4 h-8 w-full rounded-md border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50">
                                {showAll ? 'Show fewer' : `Show the latest ${Math.min(LONG, p!.recent.length)}`}
                            </button>
                        )}
                    </Panel>

                    {s && (
                        <details className="group rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                                <span className="min-w-0"><span className="block text-sm font-semibold text-gray-900">What {ROLE_LABEL[role] || role} can do</span><span className="block text-xs text-gray-500">{ROLE_HINT[role]}</span></span>
                                <LuChevronDown size={16} className="shrink-0 text-gray-500 transition group-open:rotate-180" />
                            </summary>
                            <div className="grid grid-cols-1 gap-5 border-t border-gray-100 p-4 md:grid-cols-2">
                                <ul className="space-y-1.5">
                                    {ROLE_ACCESS[role]?.map((line) => {
                                        const no = line.startsWith('Not:');
                                        return (
                                            <li key={line} className="flex gap-2 text-sm text-gray-700">
                                                {no ? <LuMinus size={14} className="mt-[3px] shrink-0 text-gray-400" /> : <LuCheck size={14} className="mt-[3px] shrink-0 text-emerald-600" />}
                                                <span className={no ? 'text-gray-500' : ''}>{line}</span>
                                            </li>
                                        );
                                    })}
                                </ul>
                                <div>
                                    <p className="mb-1.5 text-xs font-semibold text-gray-600">Pages they can open</p>
                                    <div className="flex flex-wrap gap-1">
                                        {PAGES.filter((pg) => opens(role, pg.path)).map((pg) => <span key={pg.path} className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[11px] text-gray-700">{pg.label}</span>)}
                                    </div>
                                    {ACTIONS.some((a) => allowed(role, a.key)) && <>
                                        <p className="mb-1.5 mt-3 text-xs font-semibold text-gray-600">What they can do to orders</p>
                                        <div className="flex flex-wrap gap-1">
                                            {ACTIONS.filter((a) => allowed(role, a.key)).map((a) => <span key={a.key} className="rounded-md border border-emerald-100 bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-800">{a.label}</span>)}
                                        </div>
                                    </>}
                                </div>
                            </div>
                        </details>
                    )}
                </div>
            )}

            {editing && s && <UserFormModal staffOnly user={s} onClose={() => setEditing(false)} />}
            {password && s && <PasswordDialog user={s} onClose={() => setPassword(false)} />}
        </div>
    );
}
