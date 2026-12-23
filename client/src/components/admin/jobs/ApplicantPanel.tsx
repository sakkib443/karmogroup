"use client";

/**
 * One applicant, in a panel over the page: stage, stars, contact, everything they sent, the
 * CV, interviews, HR's notes and who moved them when. Opening it marks the application read.
 * Call, WhatsApp and email only open the staff member's own app; nothing is ever sent from here.
 */
import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { LuCalendarPlus, LuChevronLeft, LuChevronRight, LuExternalLink, LuMail, LuMessageCircle, LuPencil, LuPhone, LuStar, LuTrash2, LuX } from 'react-icons/lu';
import {
    useCancelInterviewMutation, useDeleteApplicationMutation, useGetApplicationQuery, useMarkApplicationSeenMutation, useSetInterviewOutcomeMutation,
    useUpdateApplicationMutation, useUpdateApplicationStatusMutation, type ApplicantFull, type Interview, type Outcome, type Stage,
} from '@/redux/api/jobApi';
import { Badge, Btn, RowMenu, cx, fmtDateTime, taka } from '@/components/admin/ui';
import CvViewer from './CvViewer';
import InterviewForm from './InterviewForm';
import { AREA, Avatar, Bones, Confirm, FOCUS, Failed, OUTCOMES, Rating, SQ, STAGES, daysFromToday, errorText, fmtDay, fmtTime, fmtWeekday, modeLabel, outcomeOf, stageOf, waNumber, webUrl, years, type Ask } from './careerUi';

const H = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 text-sm font-semibold text-gray-900">{children}</h3>;
const Fact = ({ label, value, wide }: { label: string; value?: React.ReactNode; wide?: boolean }) => (value || value === 0 ? (
    <div className={wide ? 'sm:col-span-2' : undefined}><dt className="text-xs text-gray-500">{label}</dt><dd className="mt-0.5 break-words text-sm text-gray-900">{value}</dd></div>
) : null);
const Facts = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section><H>{title}</H><dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{children}</dl></section>
);

/** One interview with its result buttons; also used on the Interviews page. */
export function OutcomeButtons({ id, interview }: { id: string; interview: Interview }) {
    const [save, { isLoading }] = useSetInterviewOutcomeMutation();
    const set = async (outcome: Outcome) => {
        try { await save({ id, interviewId: interview._id, outcome }).unwrap(); } catch (e) { toast.error(errorText(e, 'Could not save the result.')); }
    };
    const done = outcomeOf(interview.outcome);
    if (done) return <span className="inline-flex items-center gap-2"><Badge tone={done.tone}>{done.label}</Badge><button type="button" onClick={() => set('')} disabled={isLoading} className={cx('rounded text-xs text-gray-500 underline hover:text-gray-800', FOCUS)}>Change</button></span>;
    if (daysFromToday(interview.at) > 0) return null;
    return (
        <span className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Interview result">
            {OUTCOMES.map((o) => <Btn key={o.value} className={cx(SQ, '!h-8 !px-3 !text-xs')} disabled={isLoading} onClick={() => set(o.value)}>{o.label}</Btn>)}
        </span>
    );
}

function Interviews({ app, onEdit, onAsk }: { app: ApplicantFull; onEdit: (i?: Interview) => void; onAsk: (a: Ask) => void }) {
    const [cancel] = useCancelInterviewMutation();
    const list = [...(app.interviews || [])].sort((a, b) => b.at.localeCompare(a.at));
    return (
        <section>
            <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-gray-900">Interviews</h3>
                <Btn className={cx(SQ, '!h-8 !px-3 !text-xs')} icon={<LuCalendarPlus size={13} />} onClick={() => onEdit()}>{list.length ? 'Schedule another' : 'Schedule'}</Btn>
            </div>
            {!list.length && <p className="text-sm text-gray-500">None booked yet.</p>}
            <ul className="space-y-2">
                {list.map((i) => {
                    const link = i.mode === 'online' ? webUrl(i.place) : '';
                    return (
                        <li key={i._id} className="rounded-md border border-gray-200 p-3">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 text-sm">
                                    <p className="font-medium text-gray-900">{fmtWeekday(i.at)}, {fmtTime(i.at)}</p>
                                    <p className="mt-0.5 break-words text-xs text-gray-500">
                                        {modeLabel(i.mode)}{i.place && <> · {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] underline">{i.place}</a> : i.place}</>}{i.interviewer && ` · with ${i.interviewer}`}
                                    </p>
                                    {i.note && <p className="mt-1 whitespace-pre-wrap text-xs text-gray-600">{i.note}</p>}
                                </div>
                                <RowMenu label="Interview actions" buttonClassName={SQ} items={[
                                    { label: 'Change', icon: <LuPencil size={14} />, onClick: () => onEdit(i) },
                                    { label: 'Cancel interview', icon: <LuTrash2 size={14} />, danger: true, onClick: () => onAsk({
                                        title: 'Cancel this interview?', yes: 'Cancel interview', danger: true,
                                        text: <p>{fmtWeekday(i.at)}, {fmtTime(i.at)} with {app.fullName} is removed. They are not told: call them yourself. Their stage stays the same.</p>,
                                        run: async () => { try { await cancel({ id: app._id, interviewId: i._id }).unwrap(); toast.success('Interview cancelled.'); } catch (e) { toast.error(errorText(e)); } },
                                    }) },
                                ]} />
                            </div>
                            <div className="mt-2 empty:hidden"><OutcomeButtons id={app._id} interview={i} /></div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

/** Saved when you leave the box, or with the button. */
function Notes({ app }: { app: ApplicantFull }) {
    const [text, setText] = useState(app.adminNotes || '');
    const [kept, setKept] = useState(app.adminNotes || '');
    const [save, { isLoading }] = useUpdateApplicationMutation();
    const dirty = text.trim() !== kept.trim();
    const run = async () => {
        if (!dirty || isLoading) return;
        const sent = text;
        try { await save({ id: app._id, data: { adminNotes: sent } }).unwrap(); setKept(sent); } catch (e) { toast.error(errorText(e, 'Could not save the note.')); }
    };
    return (
        <section>
            <H>HR notes</H>
            <textarea rows={6} maxLength={4000} aria-label="HR notes" value={text} onChange={(e) => setText(e.target.value)} onBlur={run} placeholder="What you talked about, what to ask next time" className={AREA} />
            <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-xs text-gray-500" aria-live="polite">{isLoading ? 'Saving…' : dirty ? 'Not saved yet' : 'Only staff can see this.'}</p>
                <Btn className={cx(SQ, '!h-8 !px-3 !text-xs')} onClick={run} disabled={!dirty || isLoading}>Save note</Btn>
            </div>
        </section>
    );
}

function History({ app }: { app: ApplicantFull }) {
    const rows = [...(app.statusHistory || [])].reverse();
    return (
        <section>
            <H>History</H>
            <ol className="space-y-3 border-l border-gray-200 pl-4">
                {rows.map((h, i) => (
                    <li key={`${h.at}${i}`} className="relative text-sm">
                        <span className={cx('absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-4 ring-white', stageOf(h.status).dot)} />
                        <p className="text-gray-900">{h.from ? `${stageOf(h.from).label} to ` : 'Moved to '}<b className="font-semibold">{stageOf(h.status).label}</b></p>
                        <p className="text-xs text-gray-500">{h.by?.name || 'Staff'} · {fmtDay(h.at)}, {fmtTime(h.at)}</p>
                    </li>
                ))}
                <li className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-gray-300 ring-4 ring-white" />
                    <p className="text-gray-900">Applied on the website</p>
                    <p className="text-xs text-gray-500">{fmtDay(app.createdAt)}, {fmtTime(app.createdAt)}</p>
                </li>
            </ol>
            {!rows.length && app.status !== 'new' && <p className="mt-3 text-xs text-gray-500">Moves made before history was kept are not listed.</p>}
        </section>
    );
}

function Application({ app }: { app: ApplicantFull }) {
    const files = [
        ['Photo', app.photoUrl], ['Cover letter', app.coverLetterUrl], ['Portfolio file', app.portfolioFileUrl],
        ...(app.certificates || []).map((c, i) => [`Certificate ${i + 1}`, c]), ['LinkedIn', app.linkedinUrl], ['Portfolio website', app.portfolioUrl],
    ].filter(([, u]) => u) as [string, string][];
    const card = 'rounded-md border border-gray-200 bg-gray-50/60 p-3 text-sm';
    return (
        <div className="space-y-6">
            <Facts title="Work">
                <Fact label="Now" value={[app.currentDesignation, app.currentCompany].filter(Boolean).join(', ')} wide />
                <Fact label="Experience" value={years(app.totalExperience)} />
                <Fact label="Expected salary" value={app.expectedSalary ? taka(app.expectedSalary) : ''} />
                <Fact label="Current salary" value={app.currentSalary ? taka(app.currentSalary) : ''} />
                <Fact label="Notice period" value={app.noticePeriod} />
                <Fact label="Can start" value={fmtDay(app.availableFrom)} />
                <Fact label="Skills" value={(app.skills || []).join(', ')} wide />
            </Facts>
            {!!app.experiences?.length && (
                <section><H>Past jobs</H><ul className="space-y-2">{app.experiences.map((e, i) => (
                    <li key={i} className={card}><p className="font-medium text-gray-900">{[e.designation, e.company].filter(Boolean).join(', ') || 'Job'}</p>{e.duration && <p className="text-xs text-gray-500">{e.duration}</p>}{e.responsibilities && <p className="mt-1 whitespace-pre-wrap text-gray-700">{e.responsibilities}</p>}</li>
                ))}</ul></section>
            )}
            {!!app.educations?.length && (
                <section><H>Education</H><ul className="space-y-2">{app.educations.map((e, i) => (
                    <li key={i} className={card}><p className="font-medium text-gray-900">{[e.degree, e.field].filter(Boolean).join(', ') || 'Education'}</p><p className="text-xs text-gray-500">{[e.institution, e.passingYear, e.result].filter(Boolean).join(' · ')}</p></li>
                ))}</ul></section>
            )}
            {app.coverLetterText && <section><H>Cover letter</H><p className={cx(card, 'whitespace-pre-wrap break-words text-gray-700')}>{app.coverLetterText}</p></section>}
            {!!files.length && (
                <section><H>Files and links</H><div className="flex flex-wrap gap-2">{files.map(([label, u]) => (webUrl(u)
                    ? <a key={label} href={webUrl(u)} target="_blank" rel="noopener noreferrer" className={cx('inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 px-3 text-xs font-medium text-gray-700 hover:bg-gray-50', FOCUS)}><LuExternalLink size={12} /> {label}</a>
                    : <span key={label} className="inline-flex items-center rounded-md border border-gray-200 px-3 py-1.5 text-xs text-gray-600">{label}: {u}</span>))}</div></section>
            )}
            <Facts title="Personal">
                <Fact label="Email" value={app.email} /><Fact label="Phone" value={app.phone} />
                <Fact label="Date of birth" value={fmtDay(app.dateOfBirth)} /><Fact label="Gender" value={app.gender && app.gender[0].toUpperCase() + app.gender.slice(1)} />
                <Fact label="District" value={app.district} /><Fact label="National ID" value={app.nationalId} />
                <Fact label="Present address" value={app.presentAddress} wide /><Fact label="Permanent address" value={app.permanentAddress} wide />
                <Fact label="References" value={app.references && <span className="whitespace-pre-wrap">{app.references}</span>} wide />
            </Facts>
        </div>
    );
}

type TabKey = 'application' | 'cv' | 'notes';
const TABS: { value: TabKey; label: string }[] = [{ value: 'application', label: 'Application' }, { value: 'cv', label: 'CV' }, { value: 'notes', label: 'Notes and history' }];

export default function ApplicantPanel({ id, ids, onOpen, onClose }: { id: string; ids: string[]; onOpen: (id: string) => void; onClose: () => void }) {
    const { currentData, isError, error, refetch } = useGetApplicationQuery(id);
    const app = currentData?.data;
    const [tab, setTab] = useState<TabKey>('application');
    const [booking, setBooking] = useState<{ interview?: Interview } | null>(null);
    const [ask, setAsk] = useState<Ask | null>(null);
    const [seen] = useMarkApplicationSeenMutation();
    const [move, { isLoading: moving }] = useUpdateApplicationStatusMutation();
    const [update] = useUpdateApplicationMutation();
    const [remove] = useDeleteApplicationMutation();
    const box = useRef<HTMLDivElement>(null);

    const at = ids.indexOf(id);
    const covered = !!booking || !!ask;
    // Leaving the note box saves it, also when the panel closes from the keyboard.
    const leave = (then: () => void) => { (document.activeElement as HTMLElement | null)?.blur?.(); then(); };

    const unread = !!app && !app.seenAt;
    useEffect(() => { if (unread) seen(id); }, [unread, id, seen]);
    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        box.current?.focus();
        return () => { document.body.style.overflow = overflow; before?.focus?.(); };
    }, []);
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (covered) return;
            // Escape first closes an open menu.
            if (e.key === 'Escape') { if (!box.current?.querySelector('[role="menu"]')) leave(onClose); return; }
            if (e.key !== 'Tab' || !box.current) return;
            // Keep Tab inside the panel.
            const all = [...box.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,iframe')].filter((x) => x.offsetParent);
            const [first, last] = [all[0], all[all.length - 1]];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    }, [covered, onClose]);

    const to = async (status: Stage) => {
        try { await move({ id, status }).unwrap(); toast.success(`Moved to ${stageOf(status).label}.`); } catch (e) { toast.error(errorText(e, 'Could not move this person.')); }
    };
    const patch = async (data: object) => { try { await update({ id, data }).unwrap(); } catch (e) { toast.error(errorText(e)); } };
    const nav = (step: number, label: string, icon: React.ReactNode) => {
        const next = at < 0 ? undefined : ids[at + step];
        return <button type="button" aria-label={label} title={label} disabled={!next} onClick={() => next && leave(() => onOpen(next))} className={cx('inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40', FOCUS)}>{icon}</button>;
    };
    const contact = cx('inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 hover:bg-gray-50', FOCUS);
    const gone = (error as { status?: number } | undefined)?.status === 404;

    return (
        <div className="fixed inset-0 z-[120] flex justify-end">
            <div className="absolute inset-0 bg-black/30" onClick={() => leave(onClose)} />
            <div ref={box} role="dialog" aria-modal="true" aria-label={app ? `Application of ${app.fullName}` : 'Application'} tabIndex={-1} className="relative flex h-full w-full max-w-3xl flex-col bg-white shadow-xl outline-none">
                <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-2.5 sm:px-5">
                    <div className="flex items-center gap-1.5">
                        {nav(-1, 'Previous applicant', <LuChevronLeft size={16} />)}{nav(1, 'Next applicant', <LuChevronRight size={16} />)}
                        {at >= 0 && <span className="ml-1 text-xs tabular-nums text-gray-500">{at + 1} of {ids.length}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                        {app && <>
                            <button type="button" aria-pressed={!!app.isStarred} aria-label={app.isStarred ? 'Remove the star' : 'Star this person'} onClick={() => patch({ isStarred: !app.isStarred })} className={cx('inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-gray-600 hover:bg-gray-100', FOCUS)}><LuStar size={15} className={app.isStarred ? 'fill-[var(--color-primary)] text-[var(--color-primary)]' : ''} /> {app.isStarred ? 'Starred' : 'Star'}</button>
                            <RowMenu label="More" buttonClassName={SQ} items={[{ label: 'Delete application', icon: <LuTrash2 size={14} />, danger: true, onClick: () => setAsk({
                                title: `Delete ${app.fullName}'s application?`, yes: 'Delete for good', danger: true,
                                text: <p>The application, notes, rating, interviews and history are removed for good. To keep the record, move them to Rejected instead.</p>,
                                run: async () => { try { await remove(id).unwrap(); toast.success('Application deleted.'); onClose(); } catch (e) { toast.error(errorText(e, 'Could not delete it.')); } },
                            }) }]} />
                        </>}
                        <button type="button" aria-label="Close" onClick={() => leave(onClose)} className={cx('inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100', FOCUS)}><LuX size={17} /></button>
                    </div>
                </div>

                {!app ? <div className="p-5">{gone ? <p className="py-16 text-center text-sm text-gray-600">This application no longer exists.</p> : isError ? <Failed onRetry={refetch} what="this application" /> : <Bones rows={4} h="h-24" />}</div> : <>
                    <div className="space-y-3 border-b border-gray-200 px-4 pt-4 sm:px-5">
                        <div className="flex items-start gap-3">
                            <Avatar name={app.fullName} src={app.photoUrl} size={44} />
                            <div className="min-w-0 flex-1">
                                <h2 className="break-words text-lg font-semibold leading-tight text-gray-900">{app.fullName}</h2>
                                <p className="mt-0.5 text-sm text-gray-500">{app.job?.title || app.jobTitle}{!app.job && ' (post deleted)'}</p>
                                <p className="mt-0.5 text-xs text-gray-400">{app.trackingId} · applied {fmtDateTime(app.createdAt)}</p>
                            </div>
                            <Rating value={app.rating} onChange={(rating) => patch({ rating })} size={16} />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <a href={`tel:${app.phone.replace(/[^\d+]/g, '')}`} className={contact}><LuPhone size={13} /> Call</a>
                            <a href={`https://wa.me/${waNumber(app.phone)}`} target="_blank" rel="noopener noreferrer" className={contact}><LuMessageCircle size={13} /> WhatsApp</a>
                            <a href={`mailto:${app.email}`} className={contact}><LuMail size={13} /> Email</a>
                            <Btn className={cx(SQ, '!h-8 !px-3 !text-xs')} icon={<LuCalendarPlus size={13} />} onClick={() => setBooking({})}>Schedule interview</Btn>
                        </div>
                        <div>
                            <div role="group" aria-label="Stage" className="grid grid-cols-3 gap-1 rounded-md bg-gray-100 p-1 sm:grid-cols-6">
                                {STAGES.map((s) => (
                                    <button key={s.value} type="button" aria-pressed={app.status === s.value} disabled={moving} onClick={() => { if (app.status !== s.value) to(s.value); }}
                                        className={cx('flex h-8 items-center justify-center gap-1.5 rounded px-1 text-xs font-medium transition', FOCUS, app.status === s.value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900')}>
                                        <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', app.status === s.value ? s.dot : 'bg-gray-300')} />{s.label}
                                    </button>
                                ))}
                            </div>
                            <p className="mt-1 text-[11px] text-gray-400">The candidate sees this stage when they track their application.</p>
                        </div>
                        <div className="flex gap-1" role="tablist">
                            {TABS.map((t) => <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)} className={cx('-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium', FOCUS, tab === t.value ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-gray-500 hover:text-gray-800')}>{t.label}</button>)}
                        </div>
                    </div>
                    <div key={`${id}${tab}`} role="tabpanel" className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                        {tab === 'cv' ? <CvViewer url={app.cvUrl} fileName={app.cvFileName} person={app.fullName} />
                            : tab === 'notes' ? <div className="space-y-6"><Notes app={app} /><History app={app} /></div>
                                : <div className="space-y-6"><Interviews app={app} onEdit={(interview) => setBooking({ interview })} onAsk={setAsk} /><Application app={app} /></div>}
                    </div>
                </>}
            </div>
            {booking && app && <InterviewForm person={app} interview={booking.interview} onClose={() => setBooking(null)} />}
            <Confirm ask={ask} onClose={() => setAsk(null)} />
        </div>
    );
}
