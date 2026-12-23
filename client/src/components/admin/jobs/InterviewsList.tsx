"use client";

/** Every interview, soonest first: Today, Tomorrow, This week (next 7 days), Later, then Past with results. */
import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { LuCalendarClock, LuPencil, LuPhone } from 'react-icons/lu';
import { useGetInterviewsQuery, useGetJobOptionsQuery, useUpdateApplicationStatusMutation, type InterviewRow, type Stage } from '@/redux/api/jobApi';
import { Badge, Btn, SearchInput, SelectPill, cx } from '@/components/admin/ui';
import ApplicantPanel, { OutcomeButtons } from './ApplicantPanel';
import InterviewForm from './InterviewForm';
import { Bones, Empty, FOCUS, Failed, Head, J, PANEL, SQ, daysFromToday, errorText, fmtTime, fmtWeekday, modeLabel, num, plural, stageOf, useDebounced, webUrl } from './careerUi';

/** What usually comes next after a result; only while they are still at the interview stage. */
const NEXT: Record<string, Stage> = { passed: 'offered', not_passed: 'rejected', no_show: 'rejected' };

function Item({ i, onOpen, onEdit }: { i: InterviewRow; onOpen: () => void; onEdit: () => void }) {
    const [move, { isLoading }] = useUpdateApplicationStatusMutation();
    const a = i.application;
    const next = i.outcome && a.status === 'interview' ? NEXT[i.outcome] : undefined;
    const link = i.mode === 'online' ? webUrl(i.place) : '';
    const late = !i.outcome && daysFromToday(i.at) < 0;
    const go = async (status: Stage) => {
        try { await move({ id: a._id, status }).unwrap(); toast.success(`${a.fullName}: ${stageOf(status).label}.`); } catch (e) { toast.error(errorText(e, 'Could not move this person.')); }
    };
    return (
        <li className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-4">
            <div className="flex w-40 shrink-0 items-baseline gap-2 md:block">
                <p className="text-sm font-semibold tabular-nums text-gray-900">{fmtTime(i.at)}</p><p className="text-xs text-gray-500">{fmtWeekday(i.at)}</p>
            </div>
            <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={onOpen} className={cx('rounded text-left text-sm font-medium text-gray-900 hover:underline', FOCUS)}>{a.fullName}</button>
                    {a.status !== 'interview' && <Badge tone={stageOf(a.status).tone}>{stageOf(a.status).label}</Badge>}
                    {late && <span className="text-xs font-medium text-amber-700">Result missing</span>}
                </p>
                <p className="mt-0.5 break-words text-xs text-gray-500">
                    {a.jobTitle} · {modeLabel(i.mode)}{i.place && <> · {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] underline">Meeting link</a> : i.place}</>}{i.interviewer && ` · with ${i.interviewer}`}
                </p>
                {i.note && <p className="mt-0.5 whitespace-pre-wrap text-xs text-gray-600">{i.note}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2 empty:hidden">
                <OutcomeButtons id={a._id} interview={i} />
                {next && <Btn className={cx(SQ, '!h-8 !px-3 !text-xs')} variant={next === 'offered' ? 'primary' : 'secondary'} disabled={isLoading} onClick={() => go(next)}>Move to {stageOf(next).label}</Btn>}
                {!i.outcome && <>
                    <a href={`tel:${(a.phone || '').replace(/[^\d+]/g, '')}`} className={cx('inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 px-3 text-xs font-semibold text-gray-800 hover:bg-gray-50', FOCUS)}><LuPhone size={13} /> Call</a>
                    <Btn className={cx(SQ, '!h-8 !px-3 !text-xs')} icon={<LuPencil size={13} />} onClick={onEdit}>Change</Btn>
                </>}
            </div>
        </li>
    );
}

export default function InterviewsList() {
    const [text, setText] = useState('');
    const [job, setJob] = useState('all');
    const [pastLimit, setPastLimit] = useState(30);
    const [openId, setOpenId] = useState<string | null>(null);
    const [edit, setEdit] = useState<InterviewRow | null>(null);
    const search = useDebounced(text.trim());
    const { data, isError, isFetching, refetch } = useGetInterviewsQuery({ search, job, pastLimit }, { refetchOnMountOrArgChange: 30 });
    const { data: jobs } = useGetJobOptionsQuery();
    const close = useCallback(() => setOpenId(null), []);

    const d = data?.data;
    const up = d?.upcoming || [];
    const between = (from: number, to: number) => up.filter((i) => { const n = daysFromToday(i.at); return n >= from && n <= to; });
    const groups = [
        { title: 'Today', rows: between(0, 0) }, { title: 'Tomorrow', rows: between(1, 1) }, { title: 'This week', hint: 'in the next 7 days', rows: between(2, 7) }, { title: 'Later', rows: between(8, Infinity) },
        { title: 'Past', rows: d?.past || [], total: d?.pastTotal },
    ].filter((g) => g.rows.length);
    const ids = [...new Set(groups.flatMap((g) => g.rows.map((i) => i.application._id)))];
    const filtered = !!search || job !== 'all';

    return (
        <div>
            <Head title="Interviews" subtitle={d ? `${plural(up.filter((i) => !i.outcome).length, 'interview')} coming up. Bangladesh time.` : 'Bangladesh time.'}
                actions={<Btn href={`${J}/applications`} className={SQ}>Pick someone to interview</Btn>} />
            <div className="mb-4 flex flex-col gap-2 sm:flex-row">
                <SearchInput value={text} onChange={setText} placeholder="Name or phone" inputClassName={SQ} />
                <SelectPill ariaLabel="Job" className="sm:max-w-72" selectClassName={cx(SQ, 'truncate')} value={job} onChange={setJob}
                    options={[{ value: 'all', label: 'All jobs' }, ...(jobs?.data || []).filter((j) => j.applicants).map((j) => ({ value: j._id, label: j.title + (j.deleted ? ', deleted' : '') }))]} />
            </div>
            {isError && !d ? <Failed onRetry={refetch} what="the interviews" /> : !d ? <Bones rows={5} h="h-16" /> : !groups.length ? (
                <div className={PANEL}><Empty icon={<LuCalendarClock size={24} />} title={filtered ? 'No interview matches' : 'No interviews yet'}
                    action={filtered ? <Btn className={SQ} onClick={() => { setText(''); setJob('all'); }}>Clear</Btn> : <Btn className={SQ} variant="primary" href={`${J}/applications`}>Open applications</Btn>}>
                    {filtered ? 'Try another name or job.' : 'Open an applicant and press "Schedule interview".'}
                </Empty></div>
            ) : (
                <div className={cx('space-y-4 transition-opacity', isFetching && 'opacity-60')}>
                    {groups.map((g) => (
                        <section key={g.title} className={PANEL}>
                            <h2 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">{g.title} <span className="ml-1 text-xs font-normal text-gray-500">{num(g.total ?? g.rows.length)}{g.hint && ` ${g.hint}`}</span></h2>
                            <ul className="divide-y divide-gray-100">{g.rows.map((i) => <Item key={i._id} i={i} onOpen={() => setOpenId(i.application._id)} onEdit={() => setEdit(i)} />)}</ul>
                            {!!g.total && g.total > g.rows.length && <div className="border-t border-gray-100 p-2 text-center"><Btn variant="ghost" className={SQ} disabled={isFetching} onClick={() => setPastLimit((n) => n + 50)}>Show older</Btn></div>}
                        </section>
                    ))}
                </div>
            )}
            {openId && <ApplicantPanel id={openId} ids={ids} onOpen={setOpenId} onClose={close} />}
            {edit && <InterviewForm person={edit.application} interview={edit} onClose={() => setEdit(null)} />}
        </div>
    );
}
