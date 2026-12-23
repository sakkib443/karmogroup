"use client";

import React, { useState } from 'react';
import { LuCalendarClock, LuGripVertical, LuStar } from 'react-icons/lu';
import type { Applicant, BoardColumn, Stage } from '@/redux/api/jobApi';
import { cx, taka } from '@/components/admin/ui';
import { FOCUS, Rating, STAGES, ago, fmtTime, fmtWeekday, mainInterview, num, outcomeOf, stageOf, years } from './careerUi';

function Card({ a, showJob, onOpen, onMove, dragging, onDrag }: {
    a: Applicant; showJob: boolean; onOpen: () => void; onMove: (s: Stage) => void; dragging: boolean; onDrag: (id: string | null) => void;
}) {
    const iv = a.status === 'interview' ? mainInterview(a.interviews) : undefined;
    const unread = a.status === 'new' && !a.seenAt;
    return (
        <li draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', a._id); onDrag(a._id); }} onDragEnd={() => onDrag(null)}
            className={cx('group rounded-md border border-gray-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:border-gray-300 md:cursor-grab', dragging && 'opacity-40')}>
            <div className="flex items-start gap-1.5">
                <button type="button" onClick={onOpen} className={cx('min-w-0 flex-1 rounded text-left', FOCUS)}>
                    <span className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
                        {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]" title="Not opened yet"><span className="sr-only">Unread</span></span>}
                        <span className="truncate">{a.fullName}</span>
                        {a.isStarred && <LuStar size={13} aria-label="Starred" className="shrink-0 fill-[var(--color-primary)] text-[var(--color-primary)]" />}
                    </span>
                    {showJob && <span className="mt-0.5 block truncate text-xs text-gray-600">{a.job?.title || a.jobTitle}</span>}
                    <span className="mt-0.5 block truncate text-xs text-gray-500">{[a.currentDesignation, years(a.totalExperience)].filter(Boolean).join(' · ') || a.phone}</span>
                    {!!a.expectedSalary && <span className="mt-0.5 block text-xs tabular-nums text-gray-500">Wants {taka(a.expectedSalary)}</span>}
                    <span className="mt-0.5 block text-xs text-gray-400">Applied {ago(a.createdAt).replace(/^Today$/, 'today')}</span>
                    {a.status === 'interview' && (
                        <span className={cx('mt-1.5 flex items-center gap-1 text-xs', iv ? 'text-amber-800' : 'text-gray-400')}>
                            <LuCalendarClock size={12} className="shrink-0" />{iv ? `${fmtWeekday(iv.at)}, ${fmtTime(iv.at)}${iv.outcome ? ` · ${outcomeOf(iv.outcome)?.label}` : ''}` : 'No interview booked'}
                        </span>
                    )}
                </button>
                <LuGripVertical size={14} aria-hidden className="mt-0.5 hidden shrink-0 text-gray-300 group-hover:text-gray-500 md:block" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                <Rating value={a.rating} size={12} />
                <select aria-label={`Move ${a.fullName}`} value="" onChange={(e) => onMove(e.target.value as Stage)}
                    className={cx('ml-auto h-7 w-[74px] shrink-0 cursor-pointer rounded-md border border-gray-200 bg-white px-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50', FOCUS)}>
                    <option value="" disabled>Move…</option>
                    {STAGES.filter((s) => s.value !== a.status).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
            </div>
        </li>
    );
}

/** One column per stage. Drag a card with a mouse, or use its Move box on a phone or keyboard. */
export default function ApplicationsBoard({ columns, showJob, onOpen, onMove, onMore, busy }: {
    columns: BoardColumn[]; showJob: boolean; onOpen: (id: string) => void; onMove: (id: string, to: Stage, name: string) => void; onMore?: () => void; busy: boolean;
}) {
    const [drag, setDrag] = useState<string | null>(null);
    const [over, setOver] = useState<Stage | null>(null);
    const dragged = columns.flatMap((c) => c.items).find((a) => a._id === drag);
    const end = () => { setDrag(null); setOver(null); };
    return (
        <div className={cx('-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 transition-opacity sm:-mx-6 sm:px-6 md:snap-none lg:-mx-8 lg:px-8', busy && 'opacity-70')}>
            {columns.map((c) => {
                const s = stageOf(c.status);
                const target = !!dragged && over === c.status && dragged.status !== c.status;
                return (
                    <section key={c.status} aria-label={`${s.label}, ${c.total}`}
                        onDragOver={(e) => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== c.status) setOver(c.status); }}
                        onDrop={(e) => { e.preventDefault(); if (dragged && dragged.status !== c.status) onMove(dragged._id, c.status, dragged.fullName); end(); }}
                        className={cx('flex max-h-[calc(100vh-15rem)] min-h-[20rem] w-[80vw] shrink-0 snap-center flex-col rounded-md border transition-colors sm:w-64 xl:w-auto xl:min-w-[13.5rem] xl:flex-1', target ? 'border-[var(--color-primary)]' : 'border-gray-200', s.tint)}>
                        <h2 className="flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-gray-900"><span className={cx('h-2 w-2 rounded-full', s.dot)} />{s.label}<span className="ml-auto text-xs font-medium tabular-nums text-gray-500">{num(c.total)}</span></h2>
                        <ul className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                            {c.items.map((a) => <Card key={a._id} a={a} showJob={showJob} dragging={drag === a._id} onDrag={(id) => (id ? setDrag(id) : end())} onOpen={() => onOpen(a._id)} onMove={(to) => onMove(a._id, to, a.fullName)} />)}
                            {!c.items.length && <li className="rounded-md border border-dashed border-gray-200 px-3 py-6 text-center text-xs text-gray-400">{drag ? 'Drop here' : 'Nobody here'}</li>}
                            {onMore && c.total > c.items.length && <li><button type="button" onClick={onMore} disabled={busy} className={cx('w-full rounded-md border border-gray-200 bg-white py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50', FOCUS)}>Show more ({num(c.total - c.items.length)})</button></li>}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
