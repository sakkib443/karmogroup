"use client";

import React from 'react';
import { LuStar } from 'react-icons/lu';
import type { Applicant, Stage } from '@/redux/api/jobApi';
import { BadgeSelect, cx, taka } from '@/components/admin/ui';
import { Avatar, FOCUS, PANEL, Rating, STAGE_OPTIONS, ago, fmtDay, stageOf, years } from './careerUi';

/** The list view: a table on a wide screen, cards on a phone. Tick people to move several at once. */
export default function ApplicationsTable({ rows, selected, onSelect, onOpen, onMove, busy }: {
    rows: Applicant[]; selected: string[]; onSelect: (ids: string[]) => void; onOpen: (id: string) => void; onMove: (id: string, to: Stage, name: string) => void; busy: boolean;
}) {
    const all = rows.length > 0 && rows.every((r) => selected.includes(r._id));
    const toggle = (id: string) => onSelect(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    const tick = (a: Applicant) => <input type="checkbox" aria-label={`Select ${a.fullName}`} checked={selected.includes(a._id)} onChange={() => toggle(a._id)} className="h-4 w-4 accent-[var(--color-primary)]" />;
    const stage = (a: Applicant) => <BadgeSelect ariaLabel={`Stage of ${a.fullName}`} value={a.status} tone={stageOf(a.status).tone} options={STAGE_OPTIONS} onChange={(v) => onMove(a._id, v as Stage, a.fullName)} className="!py-1" />;
    const name = (a: Applicant) => (
        <button type="button" onClick={() => onOpen(a._id)} className={cx('flex min-w-0 max-w-full items-center gap-2.5 rounded text-left', FOCUS)}>
            <Avatar name={a.fullName} src={a.photoUrl} />
            <span className="min-w-0">
                <span className={cx('flex items-center gap-1.5 text-sm text-gray-900', a.status === 'new' && !a.seenAt ? 'font-semibold' : 'font-medium')}>
                    {a.status === 'new' && !a.seenAt && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]"><span className="sr-only">Unread</span></span>}
                    <span className="truncate hover:underline">{a.fullName}</span>
                    {a.isStarred && <LuStar size={13} aria-label="Starred" className="shrink-0 fill-[var(--color-primary)] text-[var(--color-primary)]" />}
                </span>
                <span className="block truncate text-xs text-gray-500">{[a.currentDesignation, a.currentCompany].filter(Boolean).join(', ') || a.phone}</span>
            </span>
        </button>
    );
    const TH = 'whitespace-nowrap px-3 py-2.5 text-left text-xs font-medium text-gray-500';
    const TD = 'whitespace-nowrap px-3 py-2.5 text-sm text-gray-700';
    return (
        <div className={cx('transition-opacity', busy && 'opacity-60')}>
            <div className={cx('hidden overflow-x-auto md:block', PANEL)}>
                <table className="w-full">
                    <thead className="border-b border-gray-200 bg-gray-50/70"><tr>
                        <th className="w-10 px-3"><input type="checkbox" aria-label="Select everyone on this page" checked={all} onChange={() => onSelect(all ? [] : rows.map((r) => r._id))} className="h-4 w-4 accent-[var(--color-primary)]" /></th>
                        {['Person', 'Job', 'Experience', 'Expects', 'Rating', 'Applied', 'Stage'].map((h) => <th key={h} className={TH}>{h}</th>)}
                    </tr></thead>
                    <tbody>{rows.map((a) => (
                        <tr key={a._id} className={cx('border-t border-gray-100 first:border-0 hover:bg-gray-50/70', selected.includes(a._id) && 'bg-gray-50')}>
                            <td className="px-3">{tick(a)}</td><td className={cx(TD, 'max-w-60')}>{name(a)}</td><td className={cx(TD, 'max-w-48 truncate')}>{a.job?.title || a.jobTitle}</td>
                            <td className={TD}>{years(a.totalExperience) || '–'}</td><td className={cx(TD, 'tabular-nums')}>{a.expectedSalary ? taka(a.expectedSalary) : '–'}</td><td className={TD}>{a.rating ? <Rating value={a.rating} size={12} /> : '–'}</td>
                            <td className={TD} title={fmtDay(a.createdAt)}>{ago(a.createdAt)}</td><td className={TD}>{stage(a)}</td>
                        </tr>
                    ))}</tbody>
                </table>
            </div>
            <label className="mb-2 flex items-center gap-2 text-xs text-gray-600 md:hidden"><input type="checkbox" checked={all} onChange={() => onSelect(all ? [] : rows.map((r) => r._id))} className="h-4 w-4 accent-[var(--color-primary)]" /> Select everyone on this page</label>
            <ul className="space-y-2 md:hidden">{rows.map((a) => (
                <li key={a._id} className={cx('p-3', PANEL)}>
                    <div className="flex items-center gap-3">{tick(a)}<div className="min-w-0 flex-1">{name(a)}</div>{stage(a)}</div>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">{[a.job?.title || a.jobTitle, years(a.totalExperience), a.expectedSalary ? `expects ${taka(a.expectedSalary)}` : '', ago(a.createdAt)].filter(Boolean).join(' · ')}<Rating value={a.rating} size={11} /></p>
                </li>
            ))}</ul>
        </div>
    );
}
