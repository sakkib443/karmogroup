"use client";

/**
 * One staff member: their details, their role and what it may open (from access.ts), their
 * numbers for a chosen period, day by day, why they cancelled, and every action they took.
 * Data: GET /api/roles/team/:id (staff.service.ts → profile).
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { LuPencil, LuKeyRound, LuBan, LuCircleCheck, LuCheck, LuX } from 'react-icons/lu';
import { RootState } from '@/redux/store';
import { useGetStaffProfileQuery } from '@/redux/api/staffApi';
import { canManageUser, ROLE_LABEL, ROLE_HINT, ROLE_ACCESS, type StaffRole } from '@/components/admin/access';
import { UserFormModal, useUserActions, ROLE_TONE, STATUS_TONE, DIVISIONS } from '@/components/admin/users/UserForm';
import { PageHeader, Card, Badge, Btn, cx, fmtDate } from '@/components/admin/ui';
import { StaffTabs, Avatar, METRICS, PAGES, ACTIONS, STAFF_ROOT, opens, allowed, lastSeen, dhakaDateTime, n, tk } from '@/components/admin/staff/shared';
import FeedList from '@/components/admin/staff/FeedList';
import RangeBar, { startRange } from '../../analytics/_components/RangeBar';
import { fmtPeriod, fmtDay } from '../../analytics/_components/period';

export default function StaffProfilePage() {
    const { id } = useParams<{ id: string }>();
    const me = useSelector((s: RootState) => s.auth.user);
    const [range, setRange] = useState(startRange('30d'));
    const [editing, setEditing] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const { data, isLoading, isFetching, isError, error, refetch } = useGetStaffProfileQuery({ id, from: range.from, to: range.to }, { skip: !id });
    const { toggleBlock } = useUserActions();
    const p = data?.data;
    const s = p?.staff;
    const c = p?.counts;
    const isMe = s?.id === me?.id;
    const manage = !!s && canManageUser(me?.role, s.role) && !isMe;
    const role = (s?.role || 'agency') as StaffRole;
    const maxDay = Math.max(1, ...(p?.daily || []).map((d) => d.n));

    if (isError) {
        const status = (error as { status?: number })?.status;
        return (
            <div>
                <PageHeader title="Staff member" back={{ href: STAFF_ROOT, label: 'Staff' }} />
                <Card><p className="py-8 text-center text-sm text-gray-500">{status === 404 ? 'No staff member with this id.' : 'Could not load this profile.'} <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)]">Try again</button></p></Card>
            </div>
        );
    }

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <PageHeader back={{ href: STAFF_ROOT, label: 'Staff' }}
                title={s ? <span className="flex items-center gap-3"><Avatar name={s.name} src={s.avatar} size={40} />{s.name}{isMe && <span className="text-sm font-normal text-gray-400">(you)</span>}</span> : 'Staff member'}
                subtitle={p ? `Work in ${fmtPeriod(p.from, p.to)}` : undefined}
                actions={s && <>
                    {(manage || isMe) && <Btn icon={<LuPencil size={15} />} onClick={() => setEditing(true)}>Edit details & role</Btn>}
                    {manage && <Btn icon={<LuKeyRound size={15} />} onClick={() => setEditing(true)}>Reset password</Btn>}
                    {manage && (s.status === 'blocked'
                        ? <Btn icon={<LuCircleCheck size={15} />} onClick={() => toggleBlock(s)}>Unblock</Btn>
                        : <Btn icon={<LuBan size={15} />} onClick={() => toggleBlock(s)}>Block</Btn>)}
                </>} />
            <StaffTabs />

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Details */}
                <Card title="Details">
                    {!s ? <div className="h-32 animate-pulse rounded bg-gray-50" /> : (
                        <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
                            <dt className="text-gray-500">Role</dt><dd><Badge tone={ROLE_TONE[s.role] || 'gray'}>{ROLE_LABEL[s.role] || s.role}</Badge></dd>
                            <dt className="text-gray-500">Status</dt><dd><Badge tone={STATUS_TONE[s.status] || 'gray'}><span className="capitalize">{s.status}</span></Badge></dd>
                            <dt className="text-gray-500">Email</dt><dd className="break-all text-gray-800">{s.email}</dd>
                            <dt className="text-gray-500">Phone</dt><dd className="text-gray-800">{s.phone || '—'}</dd>
                            {s.role === 'factory' && <><dt className="text-gray-500">Divisions</dt><dd className="text-gray-800">{s.divisions?.length ? s.divisions.map((d) => DIVISIONS.find((x) => x.key === d)?.label || d).join(', ') : 'All divisions'}</dd></>}
                            <dt className="text-gray-500">Joined</dt><dd className="text-gray-800">{fmtDate(s.joined)}</dd>
                            <dt className="text-gray-500">Last active</dt><dd className="text-gray-800">{s.lastActive ? lastSeen(s.lastActive) : 'Not signed in or worked yet'}</dd>
                            <dt className="text-gray-500">Last sign-in</dt><dd className="text-gray-800">{s.lastLoginAt ? dhakaDateTime(s.lastLoginAt) : <span className="text-gray-400">Not recorded yet</span>}</dd>
                            <dt className="text-gray-500">Last action</dt><dd className="text-gray-800">{s.lastAction ? dhakaDateTime(s.lastAction) : <span className="text-gray-400">No recorded work yet</span>}</dd>
                        </dl>
                    )}
                </Card>

                {/* Role */}
                <Card className="lg:col-span-2" title="What this role can do" description={s ? ROLE_HINT[role] : undefined}>
                    {!s ? <div className="h-32 animate-pulse rounded bg-gray-50" /> : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <ul className="space-y-1">
                                {ROLE_ACCESS[role]?.map((line) => (
                                    <li key={line} className="flex gap-2 text-[13px] text-gray-600">
                                        <LuCheck size={14} className={cx('mt-0.5 shrink-0', line.startsWith('Not:') ? 'text-gray-300' : 'text-emerald-500')} />
                                        <span className={line.startsWith('Not:') ? 'text-gray-400' : ''}>{line}</span>
                                    </li>
                                ))}
                            </ul>
                            <div>
                                <p className="mb-1.5 text-xs font-semibold text-gray-500">Pages they can open</p>
                                <div className="flex flex-wrap gap-1">
                                    {PAGES.filter((pg) => opens(role, pg.path)).map((pg) => <span key={pg.path} className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[11px] text-gray-700">{pg.label}</span>)}
                                </div>
                                <p className="mb-1.5 mt-3 text-xs font-semibold text-gray-500">Order actions</p>
                                <div className="flex flex-wrap gap-1">
                                    {ACTIONS.filter((a) => allowed(role, a.key)).map((a) => <span key={a.key} className="rounded-md border border-emerald-100 bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-800">{a.label}</span>)}
                                </div>
                            </div>
                        </div>
                    )}
                </Card>
            </div>

            <div className="mb-4 rounded-md border border-gray-200 bg-white p-3 shadow-sm"><RangeBar value={range} onChange={(v) => { setRange(v); setShowAll(false); }} /></div>

            {/* Numbers for the period */}
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
                {METRICS.map((m) => {
                    const v = c?.[m.key] || 0;
                    return (
                        <div key={m.key} title={m.hint} className={cx('rounded-md border px-3 py-2.5 shadow-sm', v ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50/60')}>
                            <p className="truncate text-xs text-gray-500">{m.label}</p>
                            <p className={cx('mt-0.5 text-xl font-semibold tabular-nums', v ? 'text-gray-900' : 'text-gray-300')}>{isLoading ? '…' : n(v)}</p>
                            {m.value && v > 0 && <p className="text-[11px] text-gray-400">{tk(c?.[m.value])}</p>}
                        </div>
                    );
                })}
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2" title="Day by day" description="Every action, per Dhaka day.">
                    {isLoading ? <div className="h-32 animate-pulse rounded bg-gray-50" /> : (
                        <div className="overflow-x-auto">
                            <div className="flex h-32 min-w-full items-end gap-px" style={{ minWidth: `${Math.max(1, p?.daily.length || 0) * 6}px` }}>
                                {(p?.daily || []).map((d) => (
                                    <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${fmtDay(d.date)}: ${d.n}`}>
                                        <div className={cx('w-full rounded-t-sm', d.n ? 'bg-[var(--color-primary)] opacity-70 group-hover:opacity-100' : 'bg-gray-100')} style={{ height: d.n ? `${Math.max(4, (d.n / maxDay) * 100)}%` : '2px' }} />
                                    </div>
                                ))}
                            </div>
                            {p && <div className="mt-1 flex justify-between text-[11px] text-gray-400"><span>{fmtDay(p.from)}</span><span>{fmtDay(p.to)}</span></div>}
                        </div>
                    )}
                </Card>
                <Card title="Why they cancelled" description={c?.cancelled ? `${n(c.cancelled)} orders` : undefined}>
                    {isLoading ? <div className="h-32 animate-pulse rounded bg-gray-50" /> : !p?.cancelReasons.length ? <p className="py-6 text-center text-sm text-gray-400">No cancellations in this period.</p> : (
                        <ul className="space-y-1.5 text-sm">
                            {p.cancelReasons.map((r) => (
                                <li key={r.reason} className="flex items-start justify-between gap-2">
                                    <span className="text-gray-700">{r.reason}</span><span className="shrink-0 tabular-nums font-semibold text-gray-900">{r.n}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            <Card title="Activity" description={p ? `${n(p.feedTotal)} actions in this period${p.feedTotal > (showAll ? 50 : 15) ? ', newest first' : ''}` : undefined}
                actions={s && <Link href={`${STAFF_ROOT}/activity?actor=${s.id}`} className="text-sm font-medium text-[var(--color-primary)]">Open in Activity log</Link>}>
                <FeedList rows={(p?.recent || []).slice(0, showAll ? 50 : 15)} showWho={false} loading={isLoading} />
                {(p?.recent.length || 0) > 15 && (
                    <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-[var(--color-primary)]">
                        {showAll ? <><LuX size={14} /> Show fewer</> : `Show ${Math.min(50, p!.recent.length)} latest`}
                    </button>
                )}
            </Card>

            {editing && s && <UserFormModal staffOnly user={s} onClose={() => setEditing(false)} />}
        </div>
    );
}
