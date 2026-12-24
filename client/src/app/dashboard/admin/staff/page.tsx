"use client";

/**
 * Staff list — everyone who works in this dashboard (never customers), grouped by the job
 * they do: picture, job, phone, status, when they last did anything and today's work in
 * words. Add a person, change their details or job, set a new password, block or delete them
 * (an admin manages the staff below admin, the super admin everyone — access.ts →
 * canManageUser). Click a name for their profile.
 * Data: GET /api/roles/team (staff.service.ts).
 */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { LuUserPlus, LuEye, LuPencil, LuKeyRound, LuBan, LuCircleCheck, LuTrash2, LuUsers, LuPhone } from 'react-icons/lu';
import { RootState } from '@/redux/store';
import { useViewRole } from '@/components/admin/viewRole';
import { useGetTeamQuery } from '@/redux/api/staffApi';
import { assignableRoles, canManageUser, ROLE_LABEL, ROLE_HINT, STAFF_ROLES, type StaffRole } from '@/components/admin/access';
import { UserFormModal, useUserActions, divisionsText, ROLE_TONE, STATUS_TONE } from '@/components/admin/users/UserForm';
import PageGuide from '@/components/admin/PageGuide';
import PasswordDialog from '@/components/admin/staff/PasswordDialog';
import { StaffTabs, Avatar, PageTitle, Tile, LoadError, FLAT, JOB_GROUPS, STAFF_ROOT, ago, dhakaDateTime, dhakaDayOf, n, workInWords, useTeamScope } from '@/components/admin/staff/shared';
import { PageHeader, Btn, SearchInput, SelectPill, Badge, RowMenu, cx } from '@/components/admin/ui';

type Row = NonNullable<ReturnType<typeof useGetTeamQuery>['data']>['data']['rows'][number];
type Show = 'all' | 'active' | 'blocked' | 'today';

const ACT = 'inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 lg:flex-none';
/** Same columns for every person, so the page reads down as well as across. */
const COLS = 'lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1.05fr)_8.5rem_minmax(0,1.3fr)_13.5rem]';

export default function StaffPage() {
    const me = useSelector((s: RootState) => s.auth.user);
    /* The role on screen: your own, or the one you logged in as from the account menu. */
    const { role: myRole } = useViewRole();
    const canGive = assignableRoles(myRole).filter((r) => r !== 'user');
    const [role, setRole] = useState<'all' | StaffRole>('all');
    const [search, setSearch] = useState('');
    // From the quick search: /staff?search=name opens the list already filtered.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { const q = new URLSearchParams(window.location.search).get('search'); if (q) setSearch(q); }, []);
    const [show, setShow] = useState<Show>('all');
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<Row | null>(null);
    const [password, setPassword] = useState<Row | null>(null);
    const { data, isLoading, isError, refetch } = useGetTeamQuery(useTeamScope());
    const { toggleBlock, remove } = useUserActions();
    const all = useMemo(() => data?.data?.rows || [], [data]);
    const today = data?.data?.today;

    const activeToday = (u: Row) => !!u.lastActive && dhakaDayOf(u.lastActive) === today;
    const blocked = all.filter((u) => u.status === 'blocked').length;
    const seenToday = all.filter(activeToday).length;
    const workToday = all.reduce((a, u) => a + (u.today || 0), 0);
    const workedToday = all.filter((u) => u.today > 0).length;

    const q = search.trim().toLowerCase();
    const rows = all.filter((u) => (role === 'all' || u.role === role)
        && (show === 'all' || (show === 'today' ? activeToday(u) : u.status === show))
        && (!q || [u.name, u.email, u.phone].some((v) => String(v || '').toLowerCase().includes(q))));
    const filtered = role !== 'all' || show !== 'all' || !!q;
    const clear = () => { setRole('all'); setShow('all'); setSearch(''); };
    const flip = (s: Show) => setShow((v) => (v === s ? 'all' : s));

    const row = (u: Row) => {
        const isMe = u.id === me?.id;
        const manage = canManageUser(myRole, u.role);
        const href = `${STAFF_ROOT}/${u.id}`;
        const work = workInWords(u.todayCounts);
        return (
            <li key={u.id} className={cx('grid gap-x-4 gap-y-2.5 px-4 py-3 transition-colors hover:bg-gray-50/60 lg:items-center', COLS)}>
                <Link href={href} className="group flex min-w-0 items-center gap-3">
                    <span className={cx(u.status === 'blocked' && 'opacity-50')}><Avatar name={u.name} src={u.avatar} size={38} /></span>
                    <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-[var(--color-primary)]">{u.name}{isMe && <span className="ml-1.5 font-normal text-gray-500">(you)</span>}</span>
                        <span className="block truncate text-xs text-gray-500">{u.email}</span>
                    </span>
                </Link>

                <div className="min-w-0">
                    <span className="flex flex-wrap items-center gap-1.5">
                        <span title={ROLE_HINT[u.role as StaffRole]}><Badge tone={ROLE_TONE[u.role] || 'gray'}>{ROLE_LABEL[u.role] || u.role}</Badge></span>
                        <Badge tone={STATUS_TONE[u.status] || 'gray'}><span className="capitalize">{u.status}</span></Badge>
                    </span>
                    {u.role === 'factory' && <span className="mt-1 block truncate text-xs text-gray-500" title={divisionsText(u.divisions)}>{divisionsText(u.divisions)}</span>}
                </div>

                <div className="text-sm">
                    {u.phone
                        ? <a href={`tel:${u.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 tabular-nums text-gray-700 hover:text-[var(--color-primary)]"><LuPhone size={13} className="text-gray-400" />{u.phone}</a>
                        : <span className="text-xs text-gray-400">No phone</span>}
                </div>

                <div className="min-w-0">
                    <p className={cx('text-sm', work ? 'font-medium text-gray-900' : 'text-gray-500')}>{work || 'No work yet today'}</p>
                    <p className="text-xs text-gray-500"
                        title={u.lastActive ? `Last active ${dhakaDateTime(u.lastActive)}${u.lastLoginAt ? ` · last sign-in ${dhakaDateTime(u.lastLoginAt)}` : ''}` : 'No sign-in recorded and no work in the last 90 days'}>
                        {u.lastActive ? `Active ${ago(u.lastActive)}` : 'No sign-in yet'}
                    </p>
                </div>

                <div className="flex items-center gap-1.5 lg:justify-end">
                    {(manage || (isMe && myRole !== 'online_sales')) && <button type="button" onClick={() => setEditing(u)} className={ACT}><LuPencil size={13} /> Edit</button>}
                    {manage && !isMe && <button type="button" onClick={() => setPassword(u)} className={ACT}><LuKeyRound size={13} /> Password</button>}
                    {!manage && (!isMe || myRole === 'online_sales') && <Link href={href} className={ACT}><LuEye size={13} /> Profile</Link>}
                    {(manage || (isMe && myRole !== 'online_sales')) && <RowMenu label={`More for ${u.name}`} buttonClassName="!rounded-md" items={[
                        { label: 'Profile & activity', icon: <LuEye size={15} />, href },
                        u.status === 'blocked'
                            ? { label: 'Unblock', icon: <LuCircleCheck size={15} />, onClick: () => toggleBlock(u), hidden: !manage || isMe }
                            : { label: 'Block', icon: <LuBan size={15} />, onClick: () => toggleBlock(u), danger: true, hidden: !manage || isMe },
                        { label: 'Delete', icon: <LuTrash2 size={15} />, onClick: () => remove(u), danger: true, hidden: !manage || isMe },
                    ]} />}
                </div>
            </li>
        );
    };

    return (
        <div>
            <PageHeader title={<PageTitle>Staff</PageTitle>} subtitle="Everyone who works here, by the job they do."
                actions={<>
                    {canGive.length > 0 && <Btn variant="primary" className={FLAT} icon={<LuUserPlus size={16} />} onClick={() => setAdding(true)}>Add staff</Btn>}
                    <PageGuide page="staff_accounts" />
                </>} />
            <StaffTabs />

            {isError ? <LoadError what="the staff" onRetry={refetch} /> : (
                <>
                    <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        <Tile label="All staff" value={n(all.length)} hint={`${n(all.length - blocked)} can sign in`} loading={isLoading} active={!filtered} onClick={clear} title="Show everyone" />
                        <Tile label="Active today" value={n(seenToday)} hint={`of ${n(all.length)} people`} tone="green" loading={isLoading} active={show === 'today'} onClick={() => flip('today')} title="Signed in or did something today" />
                        <Tile label="Blocked" value={n(blocked)} hint="Cannot sign in" tone="red" loading={isLoading} active={show === 'blocked'} onClick={() => flip('blocked')} title="Show blocked people only" />
                        <Tile label="Work today" value={n(workToday)} hint={`by ${n(workedToday)} ${workedToday === 1 ? 'person' : 'people'}`} tone="blue" loading={isLoading} title="Every action since midnight, Dhaka time" />
                    </div>

                    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone or email" inputClassName={FLAT} />
                        <div className="grid grid-cols-2 gap-2 sm:flex">
                            {myRole !== 'online_sales' && <SelectPill ariaLabel="Job" value={role} onChange={(v) => setRole(v as typeof role)} className="sm:w-44" selectClassName={FLAT}
                                options={[{ value: 'all', label: 'Every job' }, ...STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))]} />}
                            <SelectPill ariaLabel="Status" value={show} onChange={(v) => setShow(v as Show)} className="sm:w-40" selectClassName={FLAT}
                                options={[{ value: 'all', label: 'Every status' }, { value: 'today', label: 'Active today' }, { value: 'active', label: 'Can sign in' }, { value: 'blocked', label: 'Blocked' }]} />
                        </div>
                        {filtered && !isLoading && <p className="text-xs text-gray-500">{n(rows.length)} of {n(all.length)} · <button type="button" onClick={clear} className="font-medium text-[var(--color-primary)] hover:underline">Show everyone</button></p>}
                    </div>

                    {isLoading ? (
                        <div className="divide-y divide-gray-100 rounded-md border border-gray-200 bg-white">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                                    <span className="h-9 w-9 animate-pulse rounded-full bg-gray-100" />
                                    <span className="space-y-1.5"><span className="block h-3.5 w-36 animate-pulse rounded bg-gray-100" /><span className="block h-3 w-48 animate-pulse rounded bg-gray-50" /></span>
                                </div>
                            ))}
                        </div>
                    ) : !rows.length ? (
                        <div className="rounded-md border border-gray-200 bg-white px-4 py-12 text-center">
                            <LuUsers size={26} className="mx-auto text-gray-300" />
                            <p className="mt-2 text-sm font-medium text-gray-900">{filtered ? 'Nobody matches this' : 'No staff yet'}</p>
                            <p className="mt-0.5 text-xs text-gray-500">{filtered ? 'Try another name, job or status.' : 'Add the first person who works here.'}</p>
                            {filtered && <Btn className={cx(FLAT, 'mt-3')} onClick={clear}>Show everyone</Btn>}
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {JOB_GROUPS.map((g) => {
                                const people = rows.filter((u) => (g.roles as string[]).includes(u.role));
                                if (!people.length) return null;
                                const Icon = g.icon;
                                return (
                                    <section key={g.key} aria-label={g.label}>
                                        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900">
                                            <span className={cx('flex h-6 w-6 items-center justify-center rounded-md', g.tint)}><Icon size={14} /></span>
                                            {g.label}
                                            <span className="font-normal text-gray-500">{people.length}</span>
                                            <span className="hidden text-xs font-normal text-gray-500 sm:inline">· {g.text}</span>
                                        </h2>
                                        <ul className="divide-y divide-gray-100 overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">{people.map(row)}</ul>
                                    </section>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {adding && <UserFormModal staffOnly defaultRole={role !== 'all' ? role : undefined} onClose={() => setAdding(false)} />}
            {editing && <UserFormModal staffOnly user={editing} onClose={() => setEditing(null)} />}
            {password && <PasswordDialog user={password} onClose={() => setPassword(null)} />}
        </div>
    );
}
