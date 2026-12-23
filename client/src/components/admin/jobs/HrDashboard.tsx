"use client";

/**
 * Hiring overview: what needs doing now first, then the pipeline, 30 days of applications and
 * the newest applicants. Also the home page of someone with the HR role (no props).
 */
import React from 'react';
import Link from 'next/link';
import { LuArrowRight, LuCalendarClock, LuCircleCheck, LuPlus } from 'react-icons/lu';
import { useGetHiringOverviewQuery, type HiringOverview, type InterviewRow } from '@/redux/api/jobApi';
import { Badge, Btn, cx } from '@/components/admin/ui';
import ApplicationsChart from './ApplicationsChart';
import { Avatar, Empty, FOCUS, Failed, Head, J, PANEL, SQ, STAGES, Section, ago, daysFromToday, fmtDay, fmtTime, fmtWeekday, modeLabel, num, plural, stageOf } from './careerUi';

const person = (id: string) => `${J}/applications?open=${id}`;

function Tile({ label, value, hint, href, tint, urgent }: { label: string; value: number; hint: string; href: string; tint: string; urgent?: boolean }) {
    return (
        <Link href={href} className={cx('group rounded-md border border-gray-200/80 p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-gray-300', FOCUS, value ? tint : 'bg-white')}>
            <span className="flex items-center justify-between gap-2 text-xs font-medium text-gray-600">{label}<LuArrowRight size={13} className="text-gray-300 transition group-hover:text-gray-600" /></span>
            <span className={cx('mt-1 block text-xl font-semibold tabular-nums', !value ? 'text-gray-400' : urgent ? 'text-[var(--color-primary)]' : 'text-gray-900')}>{num(value)}</span>
            <span className="mt-0.5 block text-xs text-gray-500">{hint}</span>
        </Link>
    );
}

type Todo = { key: string; title: string; text: string; href: string; go: string; dot: string };

/** Everything waiting for someone, most pressing first. */
function todos(o: HiringOverview): Todo[] {
    const out: Todo[] = [];
    if (o.unread) out.push({ key: 'unread', title: `${plural(o.unread, 'application')} nobody has opened`, text: 'Read the CV, then shortlist or reject', href: `${J}/applications`, go: 'Read them', dot: 'bg-red-500' });
    for (const i of o.needResult.slice(0, 4)) out.push({ key: `r${i._id}`, title: `How did ${i.application.fullName}'s interview go?`, text: `${fmtWeekday(i.at)}, ${fmtTime(i.at)} · ${i.application.jobTitle || ''}`, href: person(i.application._id), go: 'Add result', dot: 'bg-amber-500' });
    if (o.needResult.length > 4) out.push({ key: 'rmore', title: `${o.needResult.length - 4} more interviews need a result`, text: 'All of them are on the Interviews page', href: `${J}/interviews`, go: 'Open', dot: 'bg-amber-500' });
    for (const p of o.expired) out.push({ key: `e${p._id}`, title: `${p.title}: the deadline has passed`, text: `Ended ${fmtDay(p.deadline)}. It is still on the website, but nobody can apply`, href: `${J}/${p._id}`, go: 'Extend or close', dot: 'bg-red-500' });
    for (const p of o.closingSoon) {
        const n = daysFromToday(p.deadline!);
        out.push({ key: `c${p._id}`, title: `${p.title} closes ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`}`, text: `Deadline ${fmtDay(p.deadline)}`, href: `${J}/applications?job=${p._id}`, go: 'See applicants', dot: 'bg-amber-500' });
    }
    for (const p of o.noApplicants) out.push({ key: `n${p._id}`, title: `${p.title} has no applicants yet`, text: `Posted ${ago(p.createdAt).toLowerCase()} · ${plural(p.views || 0, 'view')}`, href: `${J}/${p._id}`, go: 'Improve the post', dot: 'bg-gray-400' });
    return out;
}

const InterviewLine = ({ i }: { i: InterviewRow }) => (
    <li>
        <Link href={person(i.application._id)} className={cx('flex items-center gap-3 rounded-md px-2 py-2 hover:bg-gray-50', FOCUS)}>
            <span className="w-16 shrink-0 text-sm font-semibold tabular-nums text-gray-900">{fmtTime(i.at)}</span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-gray-800">{i.application.fullName}</span>
                <span className="block truncate text-xs text-gray-500">{[i.application.jobTitle, modeLabel(i.mode), i.interviewer && `with ${i.interviewer}`].filter(Boolean).join(' · ')}</span>
            </span>
        </Link>
    </li>
);

function Body({ o }: { o: HiringOverview }) {
    const list = todos(o);
    const most = Math.max(1, ...STAGES.map((s) => o.pipeline[s.value] || 0));
    const days = [...new Set(o.interviewsWeek.map((i) => daysFromToday(i.at)))];
    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile label="Unread applications" value={o.unread} urgent tint="bg-rose-50/50" hint={o.unread ? 'Nobody has opened these' : 'All read'} href={`${J}/applications?view=list&unread=true`} />
                <Tile label="Interviews today" value={o.interviewsToday.length} tint="bg-amber-50/60" hint={`${o.interviewsWeek.length} in the next 7 days`} href={`${J}/interviews`} />
                <Tile label="Closing soon" value={o.closingSoon.length} tint="bg-sky-50/60" hint="Deadline within 7 days" href={`${J}?sort=deadline`} />
                <Tile label="Live posts" value={o.jobs.published} tint="bg-emerald-50/60" hint={`${num(o.noApplicants.length)} with no applicants · ${plural(o.jobs.draft, 'draft')}`} href={J} />
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                <Section title="Needs attention" hint={list.length ? plural(list.length, 'thing') + ' to look at' : undefined}>
                    {list.length ? (
                        <ul className="-mx-2 max-h-80 divide-y divide-gray-100 overflow-y-auto">
                            {list.map((t) => (
                                <li key={t.key}>
                                    <Link href={t.href} className={cx('flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-gray-50', FOCUS)}>
                                        <span className={cx('h-2 w-2 shrink-0 rounded-full', t.dot)} />
                                        <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-gray-800">{t.title}</span><span className="block text-xs text-gray-500">{t.text}</span></span>
                                        <span className="shrink-0 text-xs font-medium text-[var(--color-primary)]">{t.go}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : <Empty icon={<LuCircleCheck size={24} />} title="Nothing is waiting">Interview results and deadlines are all up to date.</Empty>}
                </Section>

                <Section title="Interviews, next 7 days" actions={<Link href={`${J}/interviews`} className="text-xs font-medium text-[var(--color-primary)] hover:underline">See all</Link>}>
                    {o.interviewsWeek.length ? (
                        <div className="-mx-2 max-h-80 space-y-2 overflow-y-auto">
                            {days.map((d) => {
                                const rows = o.interviewsWeek.filter((i) => daysFromToday(i.at) === d);
                                return (
                                    <div key={d}>
                                        <h3 className="px-2 text-xs font-medium text-gray-500">{d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : fmtWeekday(rows[0].at)}</h3>
                                        <ul>{rows.map((i) => <InterviewLine key={i._id} i={i} />)}</ul>
                                    </div>
                                );
                            })}
                        </div>
                    ) : <Empty icon={<LuCalendarClock size={24} />} title="No interviews booked">Open an applicant to schedule one.</Empty>}
                </Section>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Section title="Pipeline" hint="Everyone who applied, by where they are now">
                    <ul className="space-y-1">
                        {STAGES.map((s) => {
                            const n = o.pipeline[s.value] || 0;
                            return (
                                <li key={s.value}>
                                    <Link href={`${J}/applications?view=list&status=${s.value}`} className={cx('grid grid-cols-[6rem_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-md px-1 py-1.5 text-sm hover:bg-gray-50', FOCUS)}>
                                        <span className="text-gray-700">{s.label}</span>
                                        <span className="h-2 rounded-sm bg-gray-100"><span className={cx('block h-2 rounded-sm', s.dot)} style={{ width: n ? `${Math.max(2, (n / most) * 100)}%` : 0 }} /></span>
                                        <span className="text-right font-semibold tabular-nums text-gray-900">{num(n)}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </Section>
                <Section title="Applications per day"><ApplicationsChart daily={o.daily} /></Section>
            </div>

            <Section title="Latest applicants" actions={<Link href={`${J}/applications`} className="text-xs font-medium text-[var(--color-primary)] hover:underline">See all</Link>}>
                {o.latest.length ? (
                    <ul className="-mx-2 grid sm:grid-cols-2">
                        {o.latest.map((a) => (
                            <li key={a._id}>
                                <Link href={person(a._id)} className={cx('flex items-center gap-3 rounded-md px-2 py-2 hover:bg-gray-50', FOCUS)}>
                                    <Avatar name={a.fullName} src={a.photoUrl} />
                                    <span className="min-w-0 flex-1">
                                        <span className={cx('block truncate text-sm text-gray-900', a.status === 'new' && !a.seenAt ? 'font-semibold' : 'font-medium')}>{a.fullName}</span>
                                        <span className="block truncate text-xs text-gray-500">{a.jobTitle} · {ago(a.createdAt)}</span>
                                    </span>
                                    <Badge tone={stageOf(a.status).tone}>{stageOf(a.status).label}</Badge>
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : <Empty title="No applications yet">They appear here as soon as someone applies on the website.</Empty>}
            </Section>
        </div>
    );
}

export default function HrDashboard() {
    const { data, isLoading, isError, refetch } = useGetHiringOverviewQuery(undefined, { refetchOnMountOrArgChange: 60 });
    return (
        <div>
            <Head title="Hiring overview" subtitle="Who applied, who is coming in, and what is waiting for you."
                actions={<Btn href={`${J}/new`} variant="primary" className={SQ} icon={<LuPlus size={15} />}>New job post</Btn>} />
            {data ? <Body o={data.data} /> : isError ? <Failed onRetry={refetch} what="the hiring overview" /> : isLoading ? (
                <div className="space-y-4" aria-busy="true" aria-label="Loading">
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[92px] animate-pulse rounded-md bg-gray-100" />)}</div>
                    <div className={cx('h-64 animate-pulse', PANEL)} /><div className={cx('h-64 animate-pulse', PANEL)} />
                </div>
            ) : null}
        </div>
    );
}
