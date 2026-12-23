"use client";

/**
 * Write or edit a job post. Only the title is required: the website hides whatever is empty.
 * The bar at the bottom always shows what state the post is in and saves it; a mistake is
 * written under its own box, and leaving with unsaved changes asks first.
 *
 * The long texts are HTML from the editor. Only staff can write them (jobs routes: R.hr).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { LuCheck, LuExternalLink, LuEye, LuLoaderCircle, LuUpload, LuX } from 'react-icons/lu';
import { useCreateJobMutation, useLazyGetJobQuery, useUpdateJobMutation } from '@/redux/api/jobApi';
import { DIVISIONS, EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORKPLACE_TYPES } from '@/components/karmo/career/careerConstants';
import { MAX_FILE_BYTES, uploadCareerFile, type UploadedFile } from '@/components/karmo/career/uploadFile';
import { Badge, Btn, cx } from '@/components/admin/ui';
import JobPreview from './JobPreview';
import { useUnsavedWarning } from './useUnsavedWarning';
import { AREA, BOX, Bones, Confirm, FOCUS, Failed, Head, J, SQ, Section, daysFromToday, errorText, ymdOf, type Ask } from './careerUi';

import 'react-quill-new/dist/quill.snow.css';

/* Quill touches `document` on import, so it cannot be server-rendered. */
const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false, loading: () => <div className="h-32 animate-pulse rounded-md bg-gray-100" /> });
const QUILL_MODULES = { toolbar: [[{ header: [2, 3, false] }], ['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link'], ['clean']] };

const EMPTY = {
    title: '', division: 'corporate', department: '', employmentType: 'full-time', workplaceType: 'on-site', location: '', experienceLevel: 'any',
    vacancies: '1', experienceMin: '', experienceMax: '', salaryMin: '', salaryMax: '', salaryCurrency: 'BDT', salaryPeriod: 'monthly', salaryNegotiable: false,
    summary: '', description: '', responsibilities: '', requirements: '', education: '', benefits: '', skills: '',
    bannerImage: '', jdFile: '', jdFileName: '', deadline: '', isUrgent: false, isFeatured: false, acceptingApplications: true,
    contactEmail: '', contactPhone: '', metaTitle: '', metaDescription: '',
};
type Form = typeof EMPTY;
type Key = keyof Form;
type Status = 'draft' | 'published' | 'closed';
type Saved = { _id: string; slug: string; status: Status; title: string };
type Errors = Partial<Record<Key, string>>;

/** A saved post as the form's text boxes. */
function toForm(job: Record<string, unknown>): Form {
    const f: Record<string, unknown> = { ...EMPTY };
    for (const k of Object.keys(EMPTY)) if (job[k] !== undefined && job[k] !== null) f[k] = typeof EMPTY[k as Key] === 'string' ? String(job[k]) : job[k];
    f.skills = ((job.skills as string[]) || []).join(', ');
    f.deadline = job.deadline ? ymdOf(job.deadline as string) : '';
    return f as Form;
}

const plain = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v));
const toPost = (f: Form) => ({
    ...f,
    title: f.title.trim(),
    skills: f.skills.split(',').map((s) => s.trim()).filter(Boolean),
    vacancies: f.vacancies.trim() === '' ? 1 : Number(f.vacancies),
    experienceMin: numOrNull(f.experienceMin), experienceMax: numOrNull(f.experienceMax),
    salaryMin: numOrNull(f.salaryMin), salaryMax: numOrNull(f.salaryMax),
    deadline: f.deadline || null,
    // An untouched editor holds "<p><br></p>": save it as empty.
    ...Object.fromEntries((['description', 'responsibilities', 'requirements', 'education', 'benefits'] as const).map((k) => [k, plain(f[k]) ? f[k] : ''])) as Pick<Form, 'description' | 'responsibilities' | 'requirements' | 'education' | 'benefits'>,
});

function problems(f: Form, publishing: boolean): Errors {
    const e: Errors = {};
    if (!f.title.trim()) e.title = 'Write the job title.';
    for (const k of ['vacancies', 'experienceMin', 'experienceMax', 'salaryMin', 'salaryMax'] as const) if (f[k].trim() !== '' && !(Number(f[k]) >= 0)) e[k] = 'Must be 0 or more.';
    if (!e.experienceMax && f.experienceMin && f.experienceMax && Number(f.experienceMin) > Number(f.experienceMax)) e.experienceMax = 'Less than the minimum.';
    if (!f.salaryNegotiable && !e.salaryMax && f.salaryMin && f.salaryMax && Number(f.salaryMin) > Number(f.salaryMax)) e.salaryMax = 'Less than "Salary from".';
    if (f.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.contactEmail.trim())) e.contactEmail = 'This email does not look right.';
    if (publishing && f.deadline && daysFromToday(f.deadline) < 0) e.deadline = 'This date has passed. Pick a later one, or clear it.';
    return e;
}

/* ─── Boxes ──────────────────────────────────────────────── */

function Row({ id, label, required, hint, error, count, children, className }: {
    id: string; label: string; required?: boolean; hint?: React.ReactNode; error?: string; count?: string; children: React.ReactNode; className?: string;
}) {
    return (
        <div className={cx('min-w-0', className)}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
                <label htmlFor={id} className="text-xs font-medium text-gray-600">{label}{required && <span className="text-red-500"> *</span>}</label>
                {count && <span className="text-[11px] tabular-nums text-gray-400">{count}</span>}
            </div>
            {children}
            {error ? <p id={`${id}-error`} className="mt-1 text-xs text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-gray-400">{hint}</p> : null}
        </div>
    );
}

function Tick({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
    return (
        <label className="flex cursor-pointer items-start gap-2.5">
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" />
            <span className="text-sm text-gray-700">{label}{hint && <span className="block text-xs text-gray-400">{hint}</span>}</span>
        </label>
    );
}

function Upload({ id, label, hint, accept, value, name, image, onDone, onClear }: {
    id: string; label: string; hint: string; accept: string; value: string; name: string; image?: boolean; onDone: (f: UploadedFile) => void; onClear: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const pick = async (file?: File) => {
        if (!file) return;
        setError('');
        if (file.size > MAX_FILE_BYTES) { setError('The file is larger than 20 MB.'); return; }
        setBusy(true);
        try { onDone(await uploadCareerFile(file)); } catch (e) { setError(e instanceof Error ? e.message : 'Upload failed. Try again.'); } finally { setBusy(false); }
    };
    return (
        <Row id={id} label={label} hint={hint} error={error}>
            {value ? (
                <div className="flex items-center gap-2.5 rounded-md border border-gray-200 bg-gray-50 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {image ? <img src={value} alt="" className="h-9 w-14 shrink-0 rounded object-cover" /> : <LuCheck size={15} className="ml-1 shrink-0 text-emerald-600" />}
                    <a href={value} target="_blank" rel="noopener noreferrer" className={cx('min-w-0 flex-1 truncate rounded text-sm text-gray-700 hover:underline', FOCUS)}>{name || 'Attached'}</a>
                    <button type="button" onClick={onClear} aria-label={`Remove ${label.toLowerCase()}`} className={cx('rounded p-1.5 text-gray-400 hover:bg-white hover:text-red-600', FOCUS)}><LuX size={15} /></button>
                </div>
            ) : (
                <div className="relative">
                    <input id={id} type="file" accept={accept} disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} className="peer absolute inset-0 z-10 cursor-pointer opacity-0 disabled:cursor-wait" />
                    <span className="flex h-9 items-center gap-2 rounded-md border border-dashed border-gray-300 px-3 text-sm text-gray-500 peer-hover:border-gray-400 peer-focus-visible:border-[var(--color-primary)]">
                        {busy ? <LuLoaderCircle size={14} className="animate-spin" /> : <LuUpload size={14} />}{busy ? 'Uploading…' : 'Choose a file'}
                    </span>
                </div>
            )}
        </Row>
    );
}

/* ─── The form ───────────────────────────────────────────── */

function Editor({ start, saved: first }: { start: Form; saved: Saved | null }) {
    const router = useRouter();
    const [create, { isLoading: creating }] = useCreateJobMutation();
    const [update, { isLoading: updating }] = useUpdateJobMutation();
    const [form, setForm] = useState<Form>(start);
    const [base, setBase] = useState<Form>(start);
    const [saved, setSaved] = useState<Saved | null>(first);
    const [errors, setErrors] = useState<Errors>({});
    const [failure, setFailure] = useState('');
    const [preview, setPreview] = useState(false);
    const [ask, setAsk] = useState<Ask | null>(null);
    const [leaving, setLeaving] = useState('');

    const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(base), [form, base]);
    useUnsavedWarning(dirty && !leaving);
    // A new post gets its own address, once the form no longer counts as unsaved.
    useEffect(() => { if (leaving) router.replace(leaving); }, [leaving, router]);

    const busy = creating || updating;
    const status: Status = saved?.status || 'draft';
    const set = (patch: Partial<Form>) => {
        setForm((f) => ({ ...f, ...patch }));
        setErrors((e) => { const n = { ...e }; for (const k of Object.keys(patch)) delete n[k as Key]; return n; });
    };
    const closePreview = useCallback(() => setPreview(false), []);

    const save = async (to: Status) => {
        if (busy) return;
        setFailure('');
        const found = problems(form, to === 'published' && status !== 'published');
        setErrors(found);
        const firstBad = Object.keys(found)[0];
        if (firstBad) { document.getElementById(`job-${firstBad}`)?.focus(); return; }
        const sent = form;
        try {
            const data = { ...toPost(sent), status: to };
            const r = saved ? await update({ id: saved._id, data }).unwrap() : await create(data).unwrap();
            const job = r.data;
            setBase(sent);
            setSaved({ _id: job._id, slug: job.slug, status: job.status, title: job.title });
            toast.success(to === status && saved ? 'Saved.' : to === 'published' ? 'Published. It is on the website now.' : to === 'closed' ? 'Closed. It is off the website.' : 'Saved as a draft.');
            if (!saved) setLeaving(`${J}/${job._id}`);
        } catch (e) { setFailure(errorText(e, 'Could not save this post. Check the connection and try again.')); }
    };
    const offSite = (to: Status) => setAsk({
        title: to === 'closed' ? 'Close this post?' : 'Take this post off the website?', yes: to === 'closed' ? 'Close the post' : 'Move to draft',
        text: <p>It leaves the website and nobody can apply. The applicants stay. {dirty ? 'Your changes are saved too.' : ''}</p>, run: () => save(to),
    });

    const field = (k: Key) => ({ id: `job-${k}`, 'aria-invalid': !!errors[k], 'aria-describedby': errors[k] ? `job-${k}-error` : undefined });
    const text = (k: Key, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <input {...field(k)} value={form[k] as string} onChange={(e) => set({ [k]: e.target.value })} className={cx(BOX, 'w-full', errors[k] && '!border-red-400')} {...extra} />
    );
    const pick = (k: Key, options: readonly { value: string; label: string }[], disabled = false) => (
        <select {...field(k)} value={form[k] as string} onChange={(e) => set({ [k]: e.target.value })} disabled={disabled} className={cx(BOX, 'w-full cursor-pointer')}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    );
    const rich = (k: 'description' | 'responsibilities' | 'requirements' | 'education' | 'benefits', label: string) => (
        <div key={k}>
            <p className="mb-1 text-xs font-medium text-gray-600">{label}</p>
            <div className="[&_.ql-container]:min-h-28 [&_.ql-container]:rounded-b-md [&_.ql-container]:!border-gray-200 [&_.ql-container]:text-sm [&_.ql-editor]:min-h-28 [&_.ql-toolbar]:rounded-t-md [&_.ql-toolbar]:!border-gray-200 [&_.ql-toolbar]:bg-gray-50">
                {/* Only the person's own typing counts as a change, not the editor tidying old HTML. */}
                <ReactQuill theme="snow" modules={QUILL_MODULES} value={form[k]} onChange={(html: string, _delta: unknown, source: string) => { if (source === 'user') set({ [k]: html }); }} />
            </div>
        </div>
    );
    const live = status === 'published';
    const googleTitle = form.metaTitle.trim() || form.title.trim() || 'Job title';
    const googleText = form.metaDescription.trim() || form.summary.trim() || 'The short summary shows here.';

    return (
        <div>
            <Head title={saved ? saved.title : 'New job post'} subtitle={saved ? 'Change the post and save. The website updates at once when it is live.' : 'Only the title is required. The website hides whatever you leave empty.'}
                actions={live && saved ? <a href={`/career/${saved.slug}`} target="_blank" rel="noopener noreferrer" className={cx('inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50', FOCUS)}><LuExternalLink size={14} /> View on site</a> : undefined} />

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
                <div className="min-w-0 space-y-4">
                    <Section title="Basics">
                        <div className="grid gap-3.5 sm:grid-cols-2">
                            <Row id="job-title" label="Job title" required error={errors.title} hint={saved ? 'A new title also changes the page address on the website.' : undefined} className="sm:col-span-2">{text('title', { maxLength: 160, placeholder: 'Production Manager, Foam' })}</Row>
                            <Row id="job-division" label="Division">{pick('division', DIVISIONS)}</Row>
                            <Row id="job-department" label="Department">{text('department', { maxLength: 120, placeholder: 'Production' })}</Row>
                            <Row id="job-employmentType" label="Job type">{pick('employmentType', EMPLOYMENT_TYPES)}</Row>
                            <Row id="job-workplaceType" label="Workplace">{pick('workplaceType', WORKPLACE_TYPES)}</Row>
                            <Row id="job-location" label="Location">{text('location', { maxLength: 160, placeholder: 'Dhaka, Bangladesh' })}</Row>
                            <Row id="job-vacancies" label="Vacancies" error={errors.vacancies}>{text('vacancies', { type: 'number', min: 0, inputMode: 'numeric' })}</Row>
                            <Row id="job-summary" label="Short summary" hint="One or two lines, shown in the list of jobs." count={`${form.summary.length} / 600`} className="sm:col-span-2">
                                <textarea {...field('summary')} rows={2} maxLength={600} value={form.summary} onChange={(e) => set({ summary: e.target.value })} className={AREA} />
                            </Row>
                        </div>
                    </Section>

                    <Section title="Pay and experience">
                        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                            <Row id="job-salaryMin" label="Salary from (৳)" error={errors.salaryMin}>{text('salaryMin', { type: 'number', min: 0, inputMode: 'numeric', disabled: form.salaryNegotiable })}</Row>
                            <Row id="job-salaryMax" label="Salary to (৳)" error={errors.salaryMax}>{text('salaryMax', { type: 'number', min: 0, inputMode: 'numeric', disabled: form.salaryNegotiable })}</Row>
                            <Row id="job-salaryPeriod" label="Paid" className="col-span-2 sm:col-span-1">{pick('salaryPeriod', [{ value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }, { value: 'hourly', label: 'Hourly' }], form.salaryNegotiable)}</Row>
                            <div className="col-span-2 sm:col-span-3"><Tick checked={form.salaryNegotiable} onChange={(salaryNegotiable) => set({ salaryNegotiable })} label="Salary is negotiable" hint={'The website says "Negotiable" and shows no amount.'} /></div>
                            <Row id="job-experienceMin" label="Experience from (years)" error={errors.experienceMin}>{text('experienceMin', { type: 'number', min: 0, inputMode: 'decimal' })}</Row>
                            <Row id="job-experienceMax" label="Experience to (years)" error={errors.experienceMax}>{text('experienceMax', { type: 'number', min: 0, inputMode: 'decimal' })}</Row>
                            <Row id="job-experienceLevel" label="Level" className="col-span-2 sm:col-span-1">{pick('experienceLevel', EXPERIENCE_LEVELS)}</Row>
                        </div>
                    </Section>

                    <Section title="Description"><div className="space-y-4">{rich('description', 'About the role')}{rich('responsibilities', 'Responsibilities')}</div></Section>
                    <Section title="Requirements and benefits">
                        <div className="space-y-4">
                            {rich('requirements', 'Requirements')}{rich('education', 'Educational qualifications')}
                            <Row id="job-skills" label="Skills" hint="Put a comma between them.">{text('skills', { placeholder: 'Production planning, QC, Excel' })}</Row>
                            {rich('benefits', 'Benefits')}
                        </div>
                    </Section>
                </div>

                <div className="min-w-0 space-y-4">
                    <Section title="Publishing">
                        <div className="space-y-3.5">
                            <Row id="job-deadline" label="Last day to apply" error={errors.deadline} hint="Open through the whole of this day. Empty means no deadline.">{text('deadline', { type: 'date' })}</Row>
                            <Tick checked={form.acceptingApplications} onChange={(acceptingApplications) => set({ acceptingApplications })} label="Taking applications" hint="Off: the post shows, but the form is closed." />
                            <Tick checked={form.isUrgent} onChange={(isUrgent) => set({ isUrgent })} label="Urgent hiring" />
                            <Tick checked={form.isFeatured} onChange={(isFeatured) => set({ isFeatured })} label="Keep at the top of the list" />
                        </div>
                    </Section>
                    <Section title="Files">
                        <div className="space-y-3.5">
                            <Upload id="job-banner" label="Banner image" hint="JPG, PNG or WebP." accept=".jpg,.jpeg,.png,.webp" image value={form.bannerImage} name="Banner image" onDone={(f) => set({ bannerImage: f.url })} onClear={() => set({ bannerImage: '' })} />
                            <Upload id="job-jd" label="Full job description" hint="PDF or Word. Candidates can download it." accept=".pdf,.doc,.docx" value={form.jdFile} name={form.jdFileName} onDone={(f) => set({ jdFile: f.url, jdFileName: f.fileName })} onClear={() => set({ jdFile: '', jdFileName: '' })} />
                        </div>
                    </Section>
                    <Section title="Contact for questions" hint="Shown on the post. Leave empty to show none.">
                        <div className="space-y-3.5">
                            <Row id="job-contactEmail" label="Email" error={errors.contactEmail}>{text('contactEmail', { type: 'email', maxLength: 160 })}</Row>
                            <Row id="job-contactPhone" label="Phone">{text('contactPhone', { type: 'tel', maxLength: 60 })}</Row>
                        </div>
                    </Section>
                    <Section title="Google text" hint="Empty: the title and the short summary are used.">
                        <div className="space-y-3.5">
                            <Row id="job-metaTitle" label="Title" count={`${form.metaTitle.length} / 60`}>{text('metaTitle', { maxLength: 200 })}</Row>
                            <Row id="job-metaDescription" label="Description" count={`${form.metaDescription.length} / 155`}><textarea {...field('metaDescription')} rows={3} maxLength={400} value={form.metaDescription} onChange={(e) => set({ metaDescription: e.target.value })} className={AREA} /></Row>
                            <div className="rounded-md border border-gray-200 bg-gray-50 p-3"><p className="truncate text-sm text-blue-800">{googleTitle}</p><p className="mt-0.5 line-clamp-2 text-xs text-gray-600">{googleText}</p></div>
                        </div>
                    </Section>
                </div>
            </div>

            {/* Always in reach, on a phone too. */}
            <div className="sticky bottom-0 z-30 -mx-4 mt-4 border-t border-gray-200 bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                {failure && <p role="alert" className="mb-2 text-sm text-red-600">{failure}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-xs text-gray-500" aria-live="polite">
                        <Badge tone={live ? 'green' : status === 'closed' ? 'red' : 'gray'}>{live ? 'Live' : status === 'closed' ? 'Closed' : saved ? 'Draft' : 'Not saved yet'}</Badge>
                        {Object.keys(errors).length ? <span className="text-red-600">Fix the boxes marked in red.</span> : dirty ? 'Unsaved changes' : saved ? 'All changes saved' : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <Btn className={SQ} variant="ghost" icon={<LuEye size={15} />} onClick={() => setPreview(true)}>Preview</Btn>
                        {live ? <>
                            <Btn className={SQ} onClick={() => offSite('draft')} disabled={busy}>Move to draft</Btn>
                            <Btn className={SQ} onClick={() => offSite('closed')} disabled={busy}>Close</Btn>
                            <Btn className={SQ} variant="primary" onClick={() => save('published')} disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save'}</Btn>
                        </> : <>
                            <Btn className={SQ} onClick={() => save(status)} disabled={busy || (!!saved && !dirty)}>{status === 'closed' ? 'Save' : 'Save draft'}</Btn>
                            <Btn className={SQ} variant="primary" onClick={() => save('published')} disabled={busy}>{busy ? 'Saving…' : 'Publish'}</Btn>
                        </>}
                    </div>
                </div>
            </div>
            {preview && <JobPreview job={toPost(form)} onClose={closePreview} />}
            <Confirm ask={ask} onClose={() => setAsk(null)} />
        </div>
    );
}

/** Always starts from the saved post on the server, never an old copy in memory. */
function EditJob({ id }: { id: string }) {
    const [load] = useLazyGetJobQuery();
    const [job, setJob] = useState<(Record<string, unknown> & Saved) | null>(null);
    const [error, setError] = useState<'' | 'gone' | 'failed'>('');
    const get = useCallback(() => load(id).unwrap().then((r: { data: Record<string, unknown> & Saved }) => { setJob(r.data); setError(''); }, (e: { status?: number }) => setError(e?.status === 404 || e?.status === 400 ? 'gone' : 'failed')), [id, load]);
    useEffect(() => { get(); }, [get]);
    if (job) return <Editor key={job._id} start={toForm(job)} saved={{ _id: job._id, slug: job.slug, status: job.status, title: job.title }} />;
    if (error === 'gone') return <div className="py-16 text-center"><p className="text-sm text-gray-600">This job post no longer exists.</p><Btn href={J} className={cx(SQ, 'mt-3')}>All job posts</Btn></div>;
    if (error) return <Failed onRetry={() => { setError(''); get(); }} what="this job post" />;
    return <Bones rows={3} h="h-48" />;
}

export default function JobForm({ jobId }: { jobId?: string }) {
    return jobId ? <EditJob key={jobId} id={jobId} /> : <Editor start={EMPTY} saved={null} />;
}
