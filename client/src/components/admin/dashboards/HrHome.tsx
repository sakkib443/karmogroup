"use client";

/**
 * HR's home page, in the look of the super admin's: today in four cards, applications day by
 * day beside where everyone stands, what is waiting, interviews, the newest applicants and
 * what the staff did today. Data: GET /applications/overview and GET /roles/team.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import {
    LuBriefcase, LuCalendarClock, LuCircleCheck, LuFileText, LuHistory, LuMailOpen, LuPlus, LuUserCheck, LuUsers,
} from 'react-icons/lu';
import { useGetHiringOverviewQuery } from '@/redux/api/jobApi';
import { useGetTeamQuery } from '@/redux/api/staffApi';
import { ROLE_LABEL } from '@/components/admin/access';
import { Badge, Btn, cx } from '@/components/admin/ui';
import { DailyChart, Panel, Row, Shortcuts, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import { InterviewLine, todos } from '@/components/admin/jobs/HrDashboard';
import { Avatar as ApplicantPhoto, J, STAGES, ago as since, daysFromToday, fmtWeekday, plural, stageOf } from '@/components/admin/jobs/careerUi';
import { Avatar, LoadError, STAFF_ROOT, ago, dhakaDayOf, n, workInWords } from '@/components/admin/staff/shared';

/** The colour mark of each stage in the totals panel. */
const STAGE_DOT: Record<string, string> = {
    new: '#0ea5e9', shortlisted: '#6d3fe0', interview: '#f59e0b', offered: '#0d9488', hired: '#10b981', rejected: '#9ca3af',
};
const LINE = 'flex items-center gap-3 border-t border-gray-100 py-3 first:border-t-0 first:pt-0 last:pb-0';

const SeeAll = ({ href }: { href: string }) => <Btn variant="ghost" href={href}>See all</Btn>;
const Nothing = ({ children }: { children: React.ReactNode }) => (
    <p className="rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">{children}</p>
);
const Waiting = () => <div className="h-40 animate-pulse rounded-md bg-gray-50" />;

export default function HrHome({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const [days, setDays] = useState<7 | 30>(30);
    const hiring = useGetHiringOverviewQuery(undefined, { refetchOnMountOrArgChange: 60 });
    const team = useGetTeamQuery({ as: 'hr' });
    const o = hiring.data?.data;
    const staff = team.data?.data?.rows || [];
    const today = team.data?.data?.today;

    const active = staff.filter((u) => u.lastActive && dhakaDayOf(u.lastActive) === today).length;
    const busiest = [...staff].filter((u) => u.status !== 'blocked')
        .sort((a, b) => b.today - a.today || String(b.lastActive || '').localeCompare(String(a.lastActive || ''))).slice(0, 6);
    const daily = (o?.daily || []).slice(-days).map((d) => ({ date: d.date, orders: d.n, revenue: 0 }));
    const waiting = o ? todos(o) : [];
    const hv = (x?: number) => (o ? n(x || 0) : hiring.isError ? '—' : '…');
    const tv = (x: number) => (team.data ? n(x) : team.isError ? '—' : '…');
    const hint = (text: string) => (o ? text : ' ');

    return (
        <div>
            <Hello subtitle="Hiring and staff at a glance."
                actions={<>
                    <Btn icon={<LuFileText size={15} />} href={`${J}/applications`}>Applications</Btn>
                    <Btn icon={<LuUsers size={15} />} href={STAFF_ROOT}>Staff</Btn>
                    <Btn variant="primary" icon={<LuPlus size={15} />} href={`${J}/new`}>New job post</Btn>
                </>} />

            {hiring.isError && !o && <div className="mb-5"><LoadError what="the hiring numbers" onRetry={hiring.refetch} /></div>}

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Unread applications" value={hv(o?.unread)} tone="bg-[#d44348]" icon={<LuMailOpen size={18} />}
                    hint={hint(o?.unread ? 'Nobody has opened these' : 'All read')} href={`${J}/applications?view=list&unread=true`} />
                <TodayCard label="Interviews today" value={hv(o?.interviewsToday.length)} tone="bg-amber-500" icon={<LuCalendarClock size={18} />}
                    hint={hint(`${n(o?.interviewsWeek.length || 0)} in the next 7 days`)} href={`${J}/interviews`} />
                <TodayCard label="Live job posts" value={hv(o?.jobs.published)} tone="bg-violet-500" icon={<LuBriefcase size={18} />}
                    hint={hint(`${n(o?.closingSoon.length || 0)} closing within 7 days · ${plural(o?.jobs.draft || 0, 'draft')}`)} href={J} />
                <TodayCard label="Staff active today" value={tv(active)} tone="bg-emerald-500" icon={<LuUserCheck size={18} />}
                    hint={team.data ? `of ${n(staff.length)} people` : ' '} href={STAFF_ROOT} />
            </div>

            <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title="Daily applications" description={`Last ${days} days`}
                    actions={<Toggle value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }]} />}>
                    {o ? <DailyChart daily={daily} metric="orders" noun="Applications" height={340} />
                        : hiring.isError ? <Nothing>Could not load the chart.</Nothing> : <div className="h-[250px] animate-pulse rounded-md bg-gray-50 sm:h-[340px]" />}
                </Panel>
                <Panel title="All applicants" description="Where everyone is now" actions={<SeeAll href={`${J}/applications`} />}>
                    <p className="flex items-baseline gap-2">
                        <span className="text-[34px] font-semibold leading-none tracking-tight text-gray-900">{hv(STAGES.reduce((a, s) => a + (o?.pipeline[s.value] || 0), 0))}</span>
                        <span className="text-sm text-gray-500">applications</span>
                    </p>
                    <div className="mt-4">
                        {STAGES.map((s) => (
                            <Link key={s.value} href={`${J}/applications?view=list&status=${s.value}`} className="block border-b border-gray-100 transition last:border-0 hover:bg-gray-50">
                                <Row label={s.label} value={hv(o?.pipeline[s.value])} dot={STAGE_DOT[s.value] || '#9ca3af'} />
                            </Link>
                        ))}
                    </div>
                </Panel>
            </div>

            <div className="mb-5 grid gap-5 xl:grid-cols-2">
                <Panel title="Needs attention" description={o && waiting.length ? `${plural(waiting.length, 'thing')} to look at` : 'What is waiting for you'}>
                    {!o ? (hiring.isError ? <Nothing>Could not load this.</Nothing> : <Waiting />) : !waiting.length ? <Nothing><LuCircleCheck size={24} className="mx-auto mb-2 text-gray-300" />Nothing is waiting.</Nothing> : (
                        <ul className="max-h-96 overflow-y-auto">
                            {waiting.map((t) => (
                                <li key={t.key} className="border-t border-gray-100 first:border-t-0">
                                    <Link href={t.href} className="group flex items-center gap-3 py-3">
                                        <span className={cx('h-2 w-2 shrink-0 rounded-full', t.dot)} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-medium text-gray-900 group-hover:text-[var(--color-primary)]">{t.title}</span>
                                            <span className="block text-xs text-gray-500">{t.text}</span>
                                        </span>
                                        <span className="shrink-0 text-xs font-medium text-[var(--color-primary)]">{t.go}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
                <Panel title="Interviews" description="The next 7 days" actions={<SeeAll href={`${J}/interviews`} />}>
                    {!o ? (hiring.isError ? <Nothing>Could not load this.</Nothing> : <Waiting />) : !o.interviewsWeek.length ? <Nothing>No interviews booked.</Nothing> : (
                        <div className="max-h-96 space-y-3 overflow-y-auto">
                            {[...new Set(o.interviewsWeek.map((i) => daysFromToday(i.at)))].map((d) => {
                                const rows = o.interviewsWeek.filter((i) => daysFromToday(i.at) === d);
                                return (
                                    <div key={d}>
                                        <h3 className="px-2 text-xs font-medium text-gray-500">{d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : fmtWeekday(rows[0].at)}</h3>
                                        <ul>{rows.map((i) => <InterviewLine key={i._id} i={i} />)}</ul>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Panel>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
                <Panel title="Latest applicants" description="Newest first" actions={<SeeAll href={`${J}/applications`} />}>
                    {!o ? (hiring.isError ? <Nothing>Could not load this.</Nothing> : <Waiting />) : !o.latest.length ? <Nothing>No applications yet.</Nothing>
                        : o.latest.slice(0, 6).map((a) => (
                            <Link key={a._id} href={`${J}/applications?open=${a._id}`} className={cx('group', LINE)}>
                                <ApplicantPhoto name={a.fullName} src={a.photoUrl} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-[var(--color-primary)]">{a.fullName}</span>
                                    <span className="block truncate text-xs text-gray-500">{a.jobTitle} · {since(a.createdAt)}</span>
                                </span>
                                <Badge tone={stageOf(a.status).tone}>{stageOf(a.status).label}</Badge>
                            </Link>
                        ))}
                </Panel>
                <Panel title="Staff today" description="What each person did since midnight" actions={<SeeAll href={STAFF_ROOT} />}>
                    {team.isError && !team.data ? <LoadError what="the staff" onRetry={team.refetch} /> : !team.data ? <Waiting /> : !busiest.length ? <Nothing>No staff yet.</Nothing>
                        : busiest.map((u) => (
                            <Link key={u.id} href={`${STAFF_ROOT}/${u.id}`} className={cx('group', LINE)}>
                                <Avatar name={u.name} src={u.avatar} size={36} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-[var(--color-primary)]">{u.name} <span className="font-normal text-gray-500">· {ROLE_LABEL[u.role] || u.role}</span></span>
                                    <span className="block truncate text-xs text-gray-500">{workInWords(u.todayCounts) || 'No work yet today'}</span>
                                </span>
                                <span className="shrink-0 text-xs text-gray-500">{u.lastActive ? ago(u.lastActive) : 'No sign-in yet'}</span>
                            </Link>
                        ))}
                </Panel>
            </div>

            <Shortcuts className="sm:grid-cols-3" links={[
                { href: J, icon: <LuBriefcase size={18} />, label: 'Job posts', note: 'Write, publish and close', color: '#6d3fe0' },
                { href: `${STAFF_ROOT}/performance`, icon: <LuUsers size={18} />, label: 'Staff performance', note: 'Who did how much', color: '#059467' },
                { href: `${STAFF_ROOT}/activity`, icon: <LuHistory size={18} />, label: 'Activity log', note: 'Everything staff did', color: '#0a7fd0' },
            ]} />
        </div>
    );
}
