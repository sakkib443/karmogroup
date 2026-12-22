"use client";

/**
 * Roles — what each staff role may open and do, read straight from access.ts (the same
 * rules the menu, the pages and the buttons use; the server checks them again), with how
 * many people hold each role. A person's role is changed on the Staff list (Edit details &
 * role). Super admin only.
 */
import React, { useMemo } from 'react';
import { LuCheck, LuMinus } from 'react-icons/lu';
import AuthGuard from '@/components/shared/AuthGuard';
import { PageHeader, Card, Badge, cx } from '@/components/admin/ui';
import { ROLE_LABEL, ROLE_HINT, ROLE_ACCESS, STAFF_ROLES } from '@/components/admin/access';
import { ROLE_TONE } from '@/components/admin/users/UserForm';
import { useGetTeamQuery } from '@/redux/api/staffApi';
import { StaffTabs, PAGES, ACTIONS, opens, allowed } from '@/components/admin/staff/shared';

function Mark({ on }: { on: boolean }) {
    return on
        ? <LuCheck size={15} className="mx-auto text-emerald-600" aria-label="Yes" />
        : <LuMinus size={15} className="mx-auto text-gray-200" aria-label="No" />;
}

function Matrix({ title, description, rows }: { title: string; description: string; rows: { key: string; label: string; on: (role: string) => boolean }[] }) {
    return (
        <Card className="mb-4" title={title} description={description}>
            <div className="-mx-4 overflow-x-auto px-4">
                <table className="w-full min-w-[720px] text-sm">
                    <thead><tr className="border-b border-gray-100 text-xs font-semibold text-gray-600">
                        <th className="py-2 pr-3 text-left" />
                        {STAFF_ROLES.map((r) => <th key={r} className="px-2 py-2 text-center">{ROLE_LABEL[r]}</th>)}
                    </tr></thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr key={row.key} className="border-t border-gray-50 hover:bg-gray-50/70">
                                <td className="py-1.5 pr-3 text-gray-700">{row.label}</td>
                                {STAFF_ROLES.map((r) => <td key={r} className="px-2 py-1.5"><Mark on={row.on(r)} /></td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    );
}

function RolesInner() {
    const { data } = useGetTeamQuery();
    const counts = useMemo(() => {
        const c: Record<string, number> = {};
        for (const u of data?.data?.rows || []) c[u.role] = (c[u.role] || 0) + 1;
        return c;
    }, [data]);

    return (
        <div>
            <PageHeader title="Roles" subtitle="What each role may open and do. Change a person’s role on the Staff list → Edit details & role." />
            <StaffTabs />

            <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {STAFF_ROLES.map((r) => (
                    <section key={r} className="rounded-md border border-gray-200 bg-white p-4 shadow-sm">
                        <div className="mb-1 flex items-center gap-2">
                            <Badge tone={ROLE_TONE[r] || 'gray'}>{ROLE_LABEL[r]}</Badge>
                            <span className="text-xs text-gray-400">{counts[r] || 0} {(counts[r] || 0) === 1 ? 'person' : 'people'}</span>
                        </div>
                        <p className="mb-2 text-sm text-gray-600">{ROLE_HINT[r]}</p>
                        <ul className="space-y-1">
                            {ROLE_ACCESS[r].map((line) => (
                                <li key={line} className="flex gap-2 text-[13px] text-gray-600">
                                    <LuCheck size={14} className={cx('mt-0.5 shrink-0', line.startsWith('Not:') ? 'text-gray-300' : 'text-emerald-500')} />
                                    <span className={line.startsWith('Not:') ? 'text-gray-400' : ''}>{line}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>

            <Matrix title="Pages each role can open" description="The same check the menu and every page use."
                rows={PAGES.map((p) => ({ key: p.path || '/', label: p.label, on: (r) => opens(r, p.path) }))} />
            <Matrix title="What each role can do on orders" description="The same check the order buttons use; the server checks it again."
                rows={ACTIONS.map((a) => ({ key: a.key, label: a.label, on: (r) => allowed(r, a.key) }))} />
        </div>
    );
}

export default function StaffRolesPage() {
    return (
        <AuthGuard requiredRole="superadmin">
            <RolesInner />
        </AuthGuard>
    );
}
