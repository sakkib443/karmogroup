"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from '@/components/karmo/HoverLink'; /* a link that fetches its page ahead on hover or touch, not on sight */
import { LuChevronDown, LuLayoutDashboard, LuLogIn, LuLogOut, LuShoppingBag, LuUserRound } from '@/components/karmo/icons/lu'; /* a local copy, so public pages do not load the admin panel's icons */
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { logout } from '@/redux/slices/authSlice';
import { useLogoutMutation } from '@/redux/api/authApi';
import { ROLE_LABEL, isStaffRole, panelPath } from '@/components/admin/access';

const item = 'flex h-10 w-full items-center gap-3 rounded-sm px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-ink/[0.05]';

/** Who is signed in, on the red strip at the top of every page: name and role, with a small menu. */
export default function TopAccount() {
    const user = useAppSelector((s) => s.auth.user);
    const dispatch = useAppDispatch();
    const [serverLogout] = useLogoutMutation();
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    if (!user) {
        return (
            <Link href="/login" className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] transition-opacity duration-300 hover:opacity-75">
                <LuLogIn className="text-[14px]" /> Sign in
            </Link>
        );
    }

    const staff = isStaffRole(user.role);
    const name = user.name?.trim() || user.email || 'Account';
    const role = ROLE_LABEL[user.role] || 'Customer';
    const initials = name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
    const close = () => setOpen(false);

    const signOut = () => {
        close();
        serverLogout(undefined).unwrap().catch(() => {});
        dispatch(logout());
    };

    return (
        <div ref={box} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`Signed in as ${name}, ${role}`}
                className="flex h-6 items-center gap-2 rounded-full bg-white/15 pl-0.5 pr-2 transition-colors hover:bg-white/25"
            >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[9px] font-bold text-brand">{initials}</span>
                <span className="max-w-[84px] truncate text-[12px] font-semibold sm:max-w-[150px]">{name}</span>
                {staff && <span className="hidden rounded-full bg-white px-2 py-px text-[10px] font-bold text-brand md:inline">{role}</span>}
                <LuChevronDown className={`shrink-0 text-[13px] transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-50 w-[250px] overflow-hidden rounded-sm border border-ink/10 bg-white text-ink shadow-[0_16px_40px_-12px_rgba(34,34,34,0.35)]">
                    <div className="flex items-center gap-3 border-b border-ink/8 px-4 py-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{initials}</span>
                        <span className="min-w-0">
                            <span className="block truncate text-[15px] font-semibold">{name}</span>
                            <span className="block text-[13px] text-ink/60">{role}</span>
                        </span>
                    </div>
                    <div className="p-1.5">
                        {staff ? (
                            <>
                                <Link href={panelPath(user.role, '/dashboard/admin')} onClick={close} role="menuitem" className={item}><LuLayoutDashboard size={17} className="text-ink/50" /> {role} dashboard</Link>
                                <Link href={panelPath(user.role, '/dashboard/admin/profile')} onClick={close} role="menuitem" className={item}><LuUserRound size={17} className="text-ink/50" /> My profile</Link>
                            </>
                        ) : (
                            <>
                                <Link href="/dashboard/user" onClick={close} role="menuitem" className={item}><LuUserRound size={17} className="text-ink/50" /> My account</Link>
                                <Link href="/dashboard/user/orders" onClick={close} role="menuitem" className={item}><LuShoppingBag size={17} className="text-ink/50" /> My orders</Link>
                            </>
                        )}
                        <button type="button" onClick={signOut} role="menuitem" className={`${item} hover:!bg-brand/10 hover:text-brand`}><LuLogOut size={17} className="opacity-60" /> Sign out</button>
                    </div>
                </div>
            )}
        </div>
    );
}
