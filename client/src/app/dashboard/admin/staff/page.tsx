/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * Staff list — everyone who works in this dashboard: picture, role, phone, status, when they
 * last did anything and how much work they did today. Add a person, change their details,
 * role or password, block or delete them (an admin manages the staff below admin, the super
 * admin everyone — access.ts → canManageUser). Click a name for their profile.
 * Data: GET /api/roles/team (staff.service.ts).
 */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { LuUserPlus, LuEye, LuPencil, LuKeyRound, LuBan, LuCircleCheck, LuTrash2, LuUsers } from 'react-icons/lu';
import { RootState } from '@/redux/store';
import { useGetTeamQuery } from '@/redux/api/staffApi';
import { assignableRoles, canManageUser, ROLE_LABEL, ROLE_HINT, STAFF_ROLES, type StaffRole } from '@/components/admin/access';
import { UserFormModal, useUserActions, ROLE_TONE, STATUS_TONE, DIVISIONS } from '@/components/admin/users/UserForm';
import PageGuide from '@/components/admin/PageGuide';
import { StaffTabs, Avatar, STAFF_ROOT, ago, dhakaDateTime, n } from '@/components/admin/staff/shared';
import { PageHeader, Btn, SearchInput, SelectPill, FilterBar, Badge, TableCard, TH, TD, TR, EmptyRow, SkeletonRows, RowMenu, cx, fmtDate } from '@/components/admin/ui';

const COLS = 7;

export default function StaffPage() {
    const me = useSelector((s: RootState) => s.auth.user);
    const canGive = assignableRoles(me?.role).filter((r) => r !== 'user');
    const [role, setRole] = useState<'all' | StaffRole>('all');
    const [search, setSearch] = useState('');
    // From the quick search: /staff?search=name opens the list already filtered.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { const q = new URLSearchParams(window.location.search).get('search'); if (q) setSearch(q); }, []);
    const [status, setStatus] = useState('all');
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<any>(null);
    const { data, isLoading, isError, refetch } = useGetTeamQuery();
    const { toggleBlock, remove } = useUserActions();
    const all = useMemo(() => data?.data?.rows || [], [data]);

    const counts = useMemo(() => {
        const c: Record<string, number> = { all: all.length };
        for (const u of all) c[u.role] = (c[u.role] || 0) + 1;
        return c;
    }, [all]);
    const rows = useMemo(() => {
        const q = search.trim().toLowerCase();
        return all.filter((u) => (role === 'all' || u.role === role) && (status === 'all' || u.status === status)
            && (!q || [u.name, u.email, u.phone].some((v) => String(v || '').toLowerCase().includes(q))));
    }, [all, role, status, search]);
    const todayTotal = all.reduce((a, u) => a + (u.today || 0), 0);
    const addRole = role !== 'all' && canGive.includes(role) ? role : canGive[canGive.length - 1] || 'agency';

    return (
        <div>
            <PageHeader title="Staff" subtitle="Everyone who works in this dashboard — who they are, when they were last active and today’s work."
                actions={<>
                    {canGive.length > 0 && <Btn variant="primary" icon={<LuUserPlus size={16} />} onClick={() => setAdding(true)}>Add staff</Btn>}
                    <PageGuide page="staff_accounts" />
                </>} />
            <StaffTabs />

            {/* Roles — count and filter */}
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
                {(['all', ...STAFF_ROLES] as const).map((r) => (
                    <button key={r} type="button" onClick={() => setRole(r)} title={r === 'all' ? 'Every staff account' : ROLE_HINT[r]}
                        className={cx('rounded-md border bg-white px-3 py-2.5 text-left shadow-sm transition', role === r ? 'border-[var(--color-primary)] ring-2 ring-[rgba(var(--color-primary-rgb),0.12)]' : 'border-gray-200 hover:border-gray-300')}>
                        <p className="truncate text-xs text-gray-500">{r === 'all' ? 'All staff' : ROLE_LABEL[r]}</p>
                        <p className="mt-0.5 text-xl font-semibold tabular-nums text-gray-900">{isLoading ? '…' : n(counts[r])}</p>
                    </button>
                ))}
                <div className="rounded-md border border-emerald-100 bg-emerald-50/60 px-3 py-2.5" title="Every piece of work staff did today (Dhaka day)">
                    <p className="truncate text-xs text-emerald-700">Work today</p>
                    <p className="mt-0.5 text-xl font-semibold tabular-nums text-emerald-800">{isLoading ? '…' : n(todayTotal)}</p>
                </div>
            </div>

            <FilterBar>
                <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, email…" />
                <SelectPill ariaLabel="Status" value={status} onChange={setStatus} className="sm:w-40"
                    options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'blocked', label: 'Blocked' }]} />
            </FilterBar>

            <TableCard footer={<p className="px-4 py-3 text-xs text-gray-500">{rows.length} of {all.length} staff · “Today” counts every action since midnight (Dhaka).</p>}>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px]">
                        <thead><tr>
                            <th className={TH}>Name</th><th className={TH}>Role</th><th className={TH}>Phone</th><th className={TH}>Status</th>
                            <th className={TH}>Last active</th><th className={`${TH} text-right`}>Today</th><th className={`${TH} w-12`} />
                        </tr></thead>
                        <tbody>
                            {isLoading ? <SkeletonRows cols={COLS} /> : isError ? (
                                <EmptyRow colSpan={COLS}>Could not load the staff. <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)]">Try again</button></EmptyRow>
                            ) : rows.length === 0 ? (
                                <EmptyRow colSpan={COLS}><LuUsers size={28} className="mx-auto mb-2 text-gray-300" />Nobody here.</EmptyRow>
                            ) : rows.map((u) => {
                                const isMe = u.id === me?.id;
                                const manage = canManageUser(me?.role, u.role);
                                const href = `${STAFF_ROOT}/${u.id}`;
                                return (
                                    <tr key={u.id} className={TR}>
                                        <td className={TD}>
                                            <Link href={href} className="flex items-center gap-3">
                                                <Avatar name={u.name} src={u.avatar} />
                                                <span className="min-w-0">
                                                    <span className="font-medium text-gray-900 hover:text-[var(--color-primary)]">{u.name}</span>
                                                    {isMe && <span className="ml-2 text-xs text-gray-400">(you)</span>}
                                                    <span className="block truncate text-xs text-gray-400">{u.email}</span>
                                                </span>
                                            </Link>
                                        </td>
                                        <td className={TD}>
                                            <span title={ROLE_HINT[u.role as StaffRole]}><Badge tone={ROLE_TONE[u.role] || 'gray'}>{ROLE_LABEL[u.role] || u.role}</Badge></span>
                                            {u.role === 'factory' && (
                                                <p className="mt-1 text-xs text-gray-500">{u.divisions?.length ? u.divisions.map((d) => DIVISIONS.find((x) => x.key === d)?.label || d).join(', ') : 'All divisions'}</p>
                                            )}
                                        </td>
                                        <td className={`${TD} text-gray-600`}>{u.phone || '—'}</td>
                                        <td className={TD}><Badge tone={STATUS_TONE[u.status] || 'gray'}><span className="capitalize">{u.status}</span></Badge></td>
                                        <td className={`${TD} whitespace-nowrap text-gray-500`} title={u.lastActive ? `${dhakaDateTime(u.lastActive)}${u.lastLoginAt ? ` · last sign-in ${dhakaDateTime(u.lastLoginAt)}` : ''}` : 'Nothing in the last 90 days'}>
                                            {u.lastActive ? ago(u.lastActive) : <span className="text-gray-300">—</span>}
                                            {u.lastLoginAt && <span className="block text-[11px] text-gray-400">Signed in {ago(u.lastLoginAt)}</span>}
                                            <span className="block text-[11px] text-gray-400">Joined {fmtDate(u.joined)}</span>
                                        </td>
                                        <td className={`${TD} text-right tabular-nums`}>
                                            {u.today ? <span className="font-semibold text-gray-900">{n(u.today)}</span> : <span className="text-gray-300">–</span>}
                                            {(u.todayConfirmed > 0 || u.todayCancelled > 0) && <span className="block text-[11px] text-gray-400">{u.todayConfirmed} conf · {u.todayCancelled} canc</span>}
                                        </td>
                                        <td className={`${TD} text-right`}>
                                            <RowMenu items={[
                                                { label: 'Profile & activity', icon: <LuEye size={15} />, href },
                                                { label: 'Edit details & role', icon: <LuPencil size={15} />, onClick: () => setEditing(u), hidden: !manage && !isMe },
                                                { label: 'Reset password', icon: <LuKeyRound size={15} />, onClick: () => setEditing(u), hidden: !manage || isMe },
                                                u.status === 'blocked'
                                                    ? { label: 'Unblock', icon: <LuCircleCheck size={15} />, onClick: () => toggleBlock(u), hidden: !manage || isMe }
                                                    : { label: 'Block', icon: <LuBan size={15} />, onClick: () => toggleBlock(u), danger: true, hidden: !manage || isMe },
                                                { label: 'Delete', icon: <LuTrash2 size={15} />, onClick: () => remove(u), danger: true, hidden: !manage || isMe },
                                            ]} />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </TableCard>

            {adding && <UserFormModal staffOnly defaultRole={addRole} onClose={() => setAdding(false)} />}
            {editing && <UserFormModal staffOnly user={editing} onClose={() => setEditing(null)} />}
        </div>
    );
}
