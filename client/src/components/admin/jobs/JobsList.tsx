"use client";

/**
 * Job posts: every vacancy with its deadline, applicants by stage and views. The buttons HR
 * presses most (edit, view, applicants, publish / close) are in the open; copy, move to
 * draft and delete are in the menu. Deleting a post keeps its applicants.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { LuBriefcase, LuCopy, LuExternalLink, LuEye, LuFilePen, LuPencil, LuPlus, LuTrash2, LuUsers } from 'react-icons/lu';
import { useDeleteJobMutation, useDuplicateJobMutation, useGetJobsQuery, useUpdateJobStatusMutation, type JobPost } from '@/redux/api/jobApi';
import { DIVISIONS, EMPLOYMENT_TYPES, labelOf } from '@/components/karmo/career/careerConstants';
import { Badge, Btn, Pager, RowMenu, SearchInput, SelectPill, cx } from '@/components/admin/ui';
import { Bones, Confirm, Empty, FOCUS, Failed, Head, J, PANEL, SQ, STAGES, deadlineText, errorText, fmtDay, num, plural, useDebounced, type Ask } from './careerUi';

type Tab = 'published' | 'draft' | 'closed' | 'all';
const TABS: { value: Tab; label: string }[] = [{ value: 'published', label: 'Live' }, { value: 'draft', label: 'Draft' }, { value: 'closed', label: 'Closed' }, { value: 'all', label: 'All' }];
const STATUS = { published: { label: 'Live', tone: 'green' }, draft: { label: 'Draft', tone: 'gray' }, closed: { label: 'Closed', tone: 'red' } } as const;
const SIZE = 20;

function Stages({ job }: { job: JobPost }) {
    const s = job.stages;
    const to = (q: string) => `${J}/applications?job=${job._id}${q}`;
    if (!s?.total) return <p className="text-xs text-gray-400">No applicants yet</p>;
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {STAGES.filter((x) => s[x.value]).map((x) => (
                <Link key={x.value} href={to(`&view=list&status=${x.value}`)}
                    className={cx('inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs hover:border-gray-300', FOCUS,
                        x.value === 'new' ? 'border-sky-200 bg-sky-50 font-semibold text-sky-800' : 'border-gray-200 bg-white text-gray-600')}>
                    <span className={cx('h-1.5 w-1.5 rounded-full', x.dot)} />{x.label} <b className="font-semibold tabular-nums">{num(s[x.value])}</b>
                </Link>
            ))}
            {s.unread > 0 && <span className="text-xs font-medium text-[var(--color-primary)]">{num(s.unread)} unread</span>}
        </div>
    );
}

export default function JobsList() {
    const router = useRouter();
    const params = useSearchParams();
    const [tab, setTab] = useState<Tab>('published');
    const [text, setText] = useState('');
    const [division, setDivision] = useState('all');
    const [sort, setSort] = useState(params.get('sort') || 'newest');
    const [page, setPage] = useState(1);
    const [ask, setAsk] = useState<Ask | null>(null);
    const [working, setWorking] = useState('');
    const search = useDebounced(text.trim());

    const { data, isLoading, isFetching, isError, refetch } = useGetJobsQuery({ status: tab, search, division, sort, page, limit: SIZE });
    const [setStatus] = useUpdateJobStatusMutation();
    const [duplicate] = useDuplicateJobMutation();
    const [remove] = useDeleteJobMutation();
    const jobs = data?.data || [];
    const counts = data?.meta?.counts;
    const filtered = !!search || division !== 'all';

    const move = async (job: JobPost, status: JobPost['status']) => {
        setWorking(job._id);
        try {
            await setStatus({ id: job._id, status }).unwrap();
            toast.success(status === 'published' ? 'Published. It is on the website now.' : status === 'closed' ? 'Closed. It is off the website.' : 'Moved to draft.');
        } catch (e) { toast.error(errorText(e, 'Could not change this post.')); } finally { setWorking(''); }
    };
    const copy = async (job: JobPost) => {
        try {
            const r = await duplicate(job._id).unwrap();
            toast.success('Copied as a draft.');
            router.push(`${J}/${r.data._id}`);
        } catch (e) { toast.error(errorText(e, 'Could not copy this post.')); }
    };
    const askClose = (job: JobPost) => setAsk({
        title: `Close "${job.title}"?`, yes: 'Close the post',
        text: <p>It leaves the website and nobody can apply. The applicants stay, and you can publish it again later.</p>,
        run: () => move(job, 'closed'),
    });
    const askDelete = (job: JobPost) => {
        const n = job.stages?.total || 0;
        setAsk({
            title: `Delete "${job.title}"?`, yes: 'Delete the post', danger: true,
            text: <>
                {n > 0 && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"><b className="font-semibold">{plural(n, 'person has', 'people have')} applied to this post.</b> Their applications, CVs and notes are kept under Applications.</p>}
                <p>The post itself is removed for good and cannot be brought back.{job.status !== 'closed' && ' To only take it off the website, close it instead.'}</p>
            </>,
            run: async () => {
                try { await remove(job._id).unwrap(); toast.success('Post deleted.'); } catch (e) { toast.error(errorText(e, 'Could not delete this post.')); }
            },
        });
    };

    return (
        <div>
            <Head title="Job posts" subtitle="Vacancies on the Career page of the website."
                actions={<>
                    <a href="/career" target="_blank" rel="noopener noreferrer" className={cx('inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50', FOCUS)}><LuExternalLink size={14} /> Career page</a>
                    <Btn href={`${J}/new`} variant="primary" className={SQ} icon={<LuPlus size={15} />}>New job post</Btn>
                </>} />

            <div role="group" aria-label="Status" className="mb-3 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gray-200">
                {TABS.map((t) => (
                    <button key={t.value} type="button" aria-pressed={tab === t.value} onClick={() => { setTab(t.value); setPage(1); }}
                        className={cx('-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition', FOCUS, tab === t.value ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-gray-500 hover:text-gray-800')}>
                        {t.label} <span className="ml-0.5 text-xs tabular-nums text-gray-400">{counts ? num(counts[t.value]) : ''}</span>
                    </button>
                ))}
            </div>
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                <SearchInput value={text} onChange={(v) => { setText(v); setPage(1); }} placeholder="Title, department, place, skill" inputClassName={SQ} />
                <div className="flex gap-2">
                    <SelectPill ariaLabel="Division" className="flex-1" selectClassName={SQ} value={division} onChange={(v) => { setDivision(v); setPage(1); }} options={[{ value: 'all', label: 'All divisions' }, ...DIVISIONS]} />
                    <SelectPill ariaLabel="Order" className="flex-1" selectClassName={SQ} value={sort} onChange={(v) => { setSort(v); setPage(1); }}
                        options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'deadline', label: 'By deadline' }, { value: 'title', label: 'By title' }]} />
                </div>
            </div>

            {isError ? <Failed onRetry={refetch} what="the job posts" /> : isLoading ? <Bones rows={4} h="h-28" /> : !jobs.length ? (
                <div className={PANEL}>
                    <Empty icon={<LuBriefcase size={24} />} title={filtered ? 'No post matches' : tab === 'published' ? 'No live posts' : tab === 'draft' ? 'No drafts' : tab === 'closed' ? 'No closed posts' : 'No job posts yet'}
                        action={filtered ? <Btn className={SQ} onClick={() => { setText(''); setDivision('all'); }}>Clear the search</Btn> : <Btn href={`${J}/new`} variant="primary" className={SQ}>Write a job post</Btn>}>
                        {filtered ? 'Try another word or division.' : 'A published post shows on the Career page at once.'}
                    </Empty>
                </div>
            ) : (
                <ul className={cx('space-y-3 transition-opacity', isFetching && 'opacity-60')}>
                    {jobs.map((job) => {
                        const left = deadlineText(job.deadline);
                        const st = STATUS[job.status];
                        return (
                            <li key={job._id} className={cx('p-4', PANEL)}>
                                <div className="flex items-start gap-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                            <h2 className="text-sm font-semibold text-gray-900"><Link href={`${J}/${job._id}`} className={cx('rounded hover:underline', FOCUS)}>{job.title}</Link></h2>
                                            <Badge tone={st.tone}>{st.label}</Badge>
                                            {job.isUrgent && <Badge tone="red">Urgent</Badge>}
                                            {job.isFeatured && <Badge tone="amber">Featured</Badge>}
                                            {job.status === 'published' && job.acceptingApplications === false && <Badge tone="orange">Not taking applications</Badge>}
                                        </div>
                                        <p className="mt-1 text-xs text-gray-500">
                                            {[labelOf(DIVISIONS, job.division), job.department, job.location, labelOf(EMPLOYMENT_TYPES, job.employmentType), plural(job.vacancies ?? 1, 'vacancy', 'vacancies')].filter(Boolean).join(' · ')}
                                        </p>
                                    </div>
                                    <RowMenu label={`More for ${job.title}`} buttonClassName={SQ} items={[
                                        { label: 'Copy to a new draft', icon: <LuCopy size={14} />, onClick: () => copy(job) },
                                        { label: 'Move to draft', icon: <LuFilePen size={14} />, onClick: () => move(job, 'draft'), hidden: job.status === 'draft' },
                                        { label: 'Delete', icon: <LuTrash2 size={14} />, danger: true, onClick: () => askDelete(job) },
                                    ]} />
                                </div>
                                <div className="mt-3 flex flex-col gap-3 border-t border-gray-100 pt-3 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="min-w-0 space-y-1.5">
                                        <Stages job={job} />
                                        <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500">
                                            <span>{left ? <>Deadline {fmtDay(job.deadline)} · <span className={cx('font-medium', job.status === 'published' ? left.cls : 'text-gray-500')}>{left.text}</span></> : 'No deadline'}</span>
                                            <span className="inline-flex items-center gap-1"><LuEye size={12} /> {plural(job.views || 0, 'view')}</span>
                                        </p>
                                    </div>
                                    <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
                                        <Btn href={`${J}/${job._id}`} className={cx(SQ, '!h-8 !px-3 !text-xs')} icon={<LuPencil size={13} />}>Edit</Btn>
                                        <Btn href={`${J}/applications?job=${job._id}`} className={cx(SQ, '!h-8 !px-3 !text-xs')} icon={<LuUsers size={13} />}>Applicants</Btn>
                                        {job.status === 'published' && <a href={`/career/${job.slug}`} target="_blank" rel="noopener noreferrer" className={cx('inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 hover:bg-gray-50', FOCUS)}><LuExternalLink size={13} /> View on site</a>}
                                        {job.status === 'published'
                                            ? <Btn className={cx(SQ, '!h-8 !px-3 !text-xs')} onClick={() => askClose(job)} disabled={working === job._id}>Close</Btn>
                                            : <Btn variant="primary" className={cx(SQ, '!h-8 !px-3 !text-xs')} onClick={() => move(job, 'published')} disabled={working === job._id}>Publish</Btn>}
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
            {data && data.meta.totalPages > 1 && <Pager page={page} totalPages={data.meta.totalPages} total={data.meta.total} pageSize={SIZE} count={jobs.length} onPage={setPage} noun="posts" />}
            <Confirm ask={ask} onClose={() => setAsk(null)} />
        </div>
    );
}
