"use client";

/**
 * When a role opens a page it may not open (typed address, old link, bookmark), AdminLayout
 * sends it to the Dashboard. This says why: "You don't have access to Accounts".
 * Uses the same check as AdminLayout (access.ts → canOpen) with the role the screens act as.
 */
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import { ADMIN_ROOT, canOpen, toAdminPath } from './access';
import { useViewRole } from './viewRole';
import { PAGES } from './staff/shared';

/** /dashboard/admin/staff/roles → "Roles"; unknown pages by their address words. */
export function pageLabel(path: string): string {
    const rel = toAdminPath(path).slice(ADMIN_ROOT.length).split('?')[0].replace(/\/+$/, '');
    const best = PAGES.filter((p) => p.path && (rel === p.path || rel.startsWith(`${p.path}/`)))
        .sort((a, b) => b.path.length - a.path.length)[0];
    if (best) return best.label;
    const words = rel.split('/').filter((s) => s && !/^[a-f0-9]{24}$/i.test(s));
    if (!words.length) return 'this page';
    const w = words.map((s) => s.replace(/-/g, ' ')).join(' › ');
    return w.charAt(0).toUpperCase() + w.slice(1);
}

export default function BlockedPageNotice() {
    const pathname = usePathname();
    const { role } = useViewRole();
    const blocked = !!role && !canOpen(role, pathname);
    useEffect(() => {
        if (!blocked) return;
        toast.error(`You don't have access to ${pageLabel(pathname)}.`, { id: `no-access-${pathname}` });
    }, [blocked, pathname]);
    return null;
}
