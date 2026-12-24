"use client";

/**
 * How the post reads on the website, from what is typed in the form right now. Follows
 * components/karmo/career/JobDetail.tsx (which reads a saved, published post): keep the two in step.
 */
import React, { useEffect } from 'react';
import { LuX } from 'react-icons/lu';
import { DIVISIONS, EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORKPLACE_TYPES, formatExperience, formatSalary, labelOf } from '@/components/karmo/career/careerConstants';
import { FOCUS, SQ, daysFromToday, fmtDay } from './careerUi';
import { Btn, cx } from '@/components/admin/ui';

type Post = {
    title: string; division: string; department: string; employmentType: string; workplaceType: string; location: string; experienceLevel: string;
    vacancies: number; experienceMin: number | null; experienceMax: number | null; salaryMin: number | null; salaryMax: number | null;
    salaryCurrency: string; salaryPeriod: string; salaryNegotiable: boolean; summary: string; description: string; responsibilities: string;
    requirements: string; education: string; benefits: string; skills: string[]; jdFile: string; deadline: string | null; isUrgent: boolean;
    acceptingApplications: boolean; contactEmail: string; contactPhone: string;
};

const Prose = ({ title, html }: { title: string; html: string }) => (html ? (
    <div className="border-t border-ink/8 pt-5 first:border-0 first:pt-0">
        <h3 className="text-[13px] font-bold uppercase tracking-[0.12em] text-ink">{title}</h3>
        {/* Written by HR in the editor beside this preview, the same HTML the website shows. */}
        <div className="body-copy career-prose mt-2 text-[14px] leading-[1.75] text-ink/70" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
) : null);

const Row = ({ label, value }: { label: string; value: string }) => (value ? (
    <div className="flex items-start justify-between gap-3 border-b border-ink/8 py-2.5 text-[13px] last:border-0"><span className="text-ink/50">{label}</span><span className="text-right font-medium text-ink">{value}</span></div>
) : null);

export default function JobPreview({ job, onClose }: { job: Post; onClose: () => void }) {
    useEffect(() => {
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', key);
        const before = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.removeEventListener('keydown', key); document.body.style.overflow = before; };
    }, [onClose]);

    const left = job.deadline ? daysFromToday(job.deadline) : null;
    const closed = !job.acceptingApplications || (left !== null && left < 0);
    const apply = 'inline-flex h-11 items-center justify-center rounded-md bg-brand px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-white';
    return (
        <div role="dialog" aria-modal="true" aria-label="Preview" className="fixed inset-0 z-[130] flex flex-col bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-2.5 sm:px-6">
                <p className="text-sm text-gray-600"><b className="font-semibold text-gray-900">Preview</b><span className="hidden sm:inline"> · how the post reads on the website. Nothing is saved yet.</span></p>
                <Btn className={cx(SQ, FOCUS)} icon={<LuX size={15} />} onClick={onClose} autoFocus>Close preview</Btn>
            </div>
            <div className="flex-1 overflow-y-auto">
                <div className="border-b border-ink/8 bg-cream/40">
                    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em]">
                                <span className="text-brand">{labelOf(DIVISIONS, job.division)}</span>
                                {job.department && <span className="text-ink/35">· {job.department}</span>}
                                {job.isUrgent && <span className="rounded-sm bg-red-50 px-1.5 py-0.5 text-red-600">Urgent</span>}
                                {closed && <span className="rounded-sm bg-slate-100 px-1.5 py-0.5 text-slate-600">Closed</span>}
                            </div>
                            <h2 className="mt-1.5 text-[1.5rem] font-bold leading-tight text-ink lg:text-[1.85rem]">{job.title || 'Job title'}</h2>
                            <p className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink/55">
                                {[job.location, labelOf(EMPLOYMENT_TYPES, job.employmentType), formatExperience(job), left !== null && left >= 0 ? (left === 0 ? 'Closes today' : `${left} day${left > 1 ? 's' : ''} left`) : ''].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
                            </p>
                        </div>
                        {!closed && <span className={apply}>Apply now</span>}
                    </div>
                </div>
                <div className="mx-auto grid max-w-6xl gap-8 px-4 py-7 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:gap-10">
                    <div className="min-w-0 space-y-5">
                        {job.summary && <p className="body-copy text-[14.5px] leading-[1.75] text-ink/70">{job.summary}</p>}
                        <Prose title="About the role" html={job.description} />
                        <Prose title="Responsibilities" html={job.responsibilities} />
                        <Prose title="Requirements" html={job.requirements} />
                        <Prose title="Educational qualifications" html={job.education} />
                        <Prose title="Benefits" html={job.benefits} />
                        {job.skills.length > 0 && (
                            <div className="border-t border-ink/8 pt-5">
                                <h3 className="text-[13px] font-bold uppercase tracking-[0.12em] text-ink">Skills</h3>
                                <ul className="mt-2.5 flex flex-wrap gap-1.5">{job.skills.map((s) => <li key={s} className="rounded-md border border-ink/10 px-2.5 py-1 text-[12.5px] text-ink/70">{s}</li>)}</ul>
                            </div>
                        )}
                        <p className="border-t border-ink/8 pt-5 text-[13.5px] text-ink/55">{closed ? 'Applications are closed.' : 'The application form comes here.'}</p>
                    </div>
                    <aside className="self-start rounded-lg border border-ink/10 bg-white p-5">
                        <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink">Job summary</h3>
                        <div className="mt-2">
                            <Row label="Location" value={job.location} />
                            <Row label="Job type" value={labelOf(EMPLOYMENT_TYPES, job.employmentType)} />
                            <Row label="Workplace" value={labelOf(WORKPLACE_TYPES, job.workplaceType)} />
                            <Row label="Experience" value={formatExperience(job) || labelOf(EXPERIENCE_LEVELS, job.experienceLevel)} />
                            <Row label="Vacancies" value={job.vacancies ? String(job.vacancies) : ''} />
                            <Row label="Salary" value={formatSalary(job)} />
                            <Row label="Application deadline" value={fmtDay(job.deadline)} />
                        </div>
                        {!closed && <span className={cx(apply, 'mt-4 w-full')}>Apply now</span>}
                        {job.jdFile && <span className="mt-2 flex h-11 w-full items-center justify-center rounded-md border border-ink/15 text-[12px] font-bold uppercase tracking-[0.12em] text-ink">Job description</span>}
                        {(job.contactEmail || job.contactPhone) && (
                            <div className="mt-4 space-y-1.5 border-t border-ink/10 pt-3.5 text-[13px] text-ink/70">
                                <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink/40">Questions?</p>
                                {job.contactEmail && <p>{job.contactEmail}</p>}{job.contactPhone && <p>{job.contactPhone}</p>}
                            </div>
                        )}
                    </aside>
                </div>
            </div>
        </div>
    );
}
