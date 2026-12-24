"use client";

/**
 * The quick search box, always in the admin panel's top bar. Type a few letters and it
 * suggests menu pages, orders (number, customer, phone, vendor order ID, consignment),
 * customers, staff and vendors; Enter or a click goes there. Ctrl+K (or /) jumps to it.
 * Each kind shows only for the roles that may open it — the server checks the same.
 * What was opened from here is remembered on this computer (last 8) and listed when the
 * empty box is clicked, so the same order or page is one click away.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { IconType } from 'react-icons';
import { LuSearch, LuShoppingCart, LuUser, LuUserCog, LuStore, LuCornerDownLeft, LuPlus, LuHistory, LuX } from 'react-icons/lu';
import { baseApi } from '@/redux/api/baseApi';
import { getStatusConfig, statusColor } from '@/lib/orderStatus';
import { canOpen } from './access';

type Found = {
    orders: { _id: string; orderId: string; status: string; total?: number; customer: string; phone: string; vendorName: string; vendorOrderId: string }[];
    customers: { _id: string; name: string; phone: string; email: string; orders: number }[];
    staff: { _id: string; name: string; phone: string; email: string; role: string }[];
    vendors: { _id: string; name: string; color: string; phone: string }[];
};

const searchApi = baseApi.injectEndpoints({
    endpoints: (b) => ({
        quickSearch: b.query<Found, string>({
            query: (q) => ({ url: '/search', params: { q } }),
            transformResponse: (r: { data: Found }) => r.data,
            keepUnusedDataFor: 30,
        }),
    }),
});

type Row = { key: string; group: string; title: string; sub?: string; href: string; icon: IconType; dot?: string };

/** Opened from the search before, newest first; kept in this browser only. */
type Recent = { group: string; title: string; sub?: string; href: string; dot?: string };
const RECENT_KEY = 'karmo.admin.recentSearch';
const RECENT_MAX = 8;
const GROUP_ICON: Record<string, IconType> = { Orders: LuShoppingCart, Customers: LuUser, Staff: LuUserCog, Vendors: LuStore };
const readRecent = (): Recent[] => {
    try {
        const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        return Array.isArray(v) ? v.filter((r) => r && typeof r.href === 'string' && typeof r.title === 'string').slice(0, RECENT_MAX) : [];
    } catch { return []; }
};
const writeRecent = (list: Recent[]) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX))); } catch { /* storage full or off */ } };

const ROLE_NAME: Record<string, string> = { superadmin: 'Super Admin', admin: 'Admin', manager: 'Manager', online_sales: 'Online Sales', agency: 'Agency', factory: 'Factory', accounts: 'Accounts', hr: 'HR' };
const taka = (n?: number) => (n === undefined ? '' : `৳${Math.round(n).toLocaleString('en-IN')}`);

/** Things to do, found by their words too. */
const ACTIONS = [
    { name: 'Add order', href: '/dashboard/admin/orders/new', words: 'new order create manual phone' },
    { name: 'Add vendor', href: '/dashboard/admin/vendors', words: 'new vendor marketplace othoba cartup' },
];

export default function QuickSearch({ menu, role }: { menu: { name: string; href: string; icon: IconType }[]; role?: string }) {
    const router = useRouter();
    const [q, setQ] = useState('');
    const [debounced, setDebounced] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [recent, setRecent] = useState<Recent[]>([]);
    const inputRef = useRef<HTMLInputElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);

    useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 220); return () => clearTimeout(t); }, [q]);
    // HR and accounts have no orders or customers to look up: for them the box finds pages only.
    const { data, isFetching } = searchApi.useQuickSearchQuery(debounced, { skip: debounced.length < 2 || role === 'hr' || role === 'accounts' });

    // Ctrl+K / ⌘K anywhere, or "/" when not typing in a field.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
            if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
                e.preventDefault();
                inputRef.current?.focus();
                setOpen(true);
            }
        };
        const onDown = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('keydown', onKey);
        document.addEventListener('mousedown', onDown);
        return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
    }, []);

    const rows: Row[] = useMemo(() => {
        const term = q.trim().toLowerCase();
        if (!term) {
            // Empty box: what was opened before, still allowed for this role.
            return recent.filter((r) => canOpen(role, r.href)).map((r) => {
                const menuIcon = menu.find((m) => m.href === r.href)?.icon;
                return { key: `r${r.href}`, group: 'Recent', title: r.title, sub: r.sub, href: r.href, dot: r.dot, icon: GROUP_ICON[r.group] || menuIcon || LuHistory, recentOf: r.group };
            });
        }
        const pages: Row[] = [
            ...menu.filter((m) => m.name.toLowerCase().includes(term))
                .map((m) => ({ key: `m${m.href}`, group: 'Menu', title: m.name, href: m.href, icon: m.icon })),
            ...ACTIONS.filter((a) => canOpen(role, a.href) && `${a.name} ${a.words}`.toLowerCase().includes(term))
                .map((a) => ({ key: `a${a.href}${a.name}`, group: 'Menu', title: a.name, href: a.href, icon: LuPlus })),
        ].slice(0, 6);
        const found = debounced.length >= 2 && data ? data : null;
        return [
            ...pages,
            ...(found?.orders || []).map((o) => ({
                key: `o${o._id}`, group: 'Orders', icon: LuShoppingCart, href: `/dashboard/admin/orders/${o._id}`,
                title: `${o.orderId} · ${o.customer}`,
                sub: [o.phone, getStatusConfig(o.status).label, taka(o.total), o.vendorName && `${o.vendorName}${o.vendorOrderId ? ` ${o.vendorOrderId}` : ''}`].filter(Boolean).join(' · '),
                dot: statusColor(o.status),
            })),
            ...(found?.customers || []).map((c) => ({
                key: `c${c._id}`, group: 'Customers', icon: LuUser, href: `/dashboard/admin/customers/${c._id}`,
                title: c.name || c.phone, sub: [c.phone, c.email, `${c.orders} order${c.orders === 1 ? '' : 's'}`].filter(Boolean).join(' · '),
            })),
            ...(found?.staff || []).map((s) => ({
                key: `s${s._id}`, group: 'Staff', icon: LuUserCog, href: `/dashboard/admin/staff?search=${encodeURIComponent(s.email || s.name)}`,
                title: s.name, sub: [ROLE_NAME[s.role] || s.role, s.phone, s.email].filter(Boolean).join(' · '),
            })),
            ...(found?.vendors || []).map((v) => ({
                key: `v${v._id}`, group: 'Vendors', icon: LuStore, href: `/dashboard/admin/vendors/${v._id}`, title: v.name, sub: v.phone, dot: v.color,
            })),
        ];
    }, [q, debounced, data, menu, role, recent]);

    const remember = (r: Row) => {
        const item: Recent = { group: (r as Row & { recentOf?: string }).recentOf || r.group, title: r.title, sub: r.sub, href: r.href, dot: r.dot };
        const next = [item, ...readRecent().filter((x) => x.href !== r.href)].slice(0, RECENT_MAX);
        writeRecent(next);
        setRecent(next);
    };
    const forget = (href?: string) => {
        const next = href ? readRecent().filter((x) => x.href !== href) : [];
        writeRecent(next);
        setRecent(next);
        setActive(0);
    };

    const go = (r?: Row) => {
        if (!r) return;
        remember(r);
        setOpen(false);
        setQ('');
        inputRef.current?.blur();
        router.push(r.href);
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(rows.length - 1, i + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); go(rows[active]); }
        else if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur(); }
    };

    const waiting = q.trim().length >= 2 && (isFetching || debounced !== q.trim());

    return (
        <div ref={boxRef} className="relative w-full max-w-md">
            <LuSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
                ref={inputRef}
                value={q}
                onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
                onFocus={() => { setRecent(readRecent()); setActive(0); setOpen(true); }}
                onKeyDown={onKeyDown}
                placeholder="Search menu, orders, customers, vendors…"
                aria-label="Quick search"
                className="h-9 w-full rounded-md border border-gray-200 bg-gray-50 pl-9 pr-14 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:bg-white"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-gray-200 bg-white px-1.5 text-[10px] font-medium text-gray-400 sm:block">Ctrl K</kbd>

            {open && (q.trim() || rows.length > 0) && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[70vh] overflow-y-auto rounded-md border border-gray-200 bg-white py-1.5 shadow-lg">
                    {rows.map((r, i) => {
                        const head = i === 0 || rows[i - 1].group !== r.group ? r.group : '';
                        const Icon = r.icon;
                        return (
                            <React.Fragment key={r.key}>
                                {head && (
                                    <p className="flex items-center justify-between px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                                        {head === 'Recent' ? 'Recently opened' : head}
                                        {head === 'Recent' && (
                                            <button type="button" onClick={() => forget()} className="normal-case tracking-normal text-gray-400 hover:text-gray-700">Clear all</button>
                                        )}
                                    </p>
                                )}
                                <button
                                    type="button"
                                    onMouseEnter={() => setActive(i)}
                                    onClick={() => go(r)}
                                    className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? 'bg-gray-100' : ''}`}
                                >
                                    <span className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500">
                                        <Icon size={14} />
                                        {r.dot && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full" style={{ background: r.dot }} />}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-medium text-gray-900">{r.title}</span>
                                        {r.sub && <span className="block truncate text-xs text-gray-500">{r.sub}</span>}
                                    </span>
                                    {r.group === 'Recent' ? (
                                        <span
                                            role="button"
                                            tabIndex={-1}
                                            aria-label="Remove from recent"
                                            onClick={(e) => { e.stopPropagation(); forget(r.href); }}
                                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                                        >
                                            <LuX size={13} />
                                        </span>
                                    ) : i === active && <LuCornerDownLeft size={13} className="shrink-0 text-gray-400" />}
                                </button>
                            </React.Fragment>
                        );
                    })}
                    {!rows.length && (
                        <p className="px-3 py-4 text-center text-sm text-gray-500">
                            {waiting ? 'Searching…' : q.trim().length < 2 ? 'Keep typing…' : 'Nothing found'}
                        </p>
                    )}
                    {rows.length > 0 && waiting && <p className="px-3 pt-1 text-xs text-gray-400">Searching orders and people…</p>}
                </div>
            )}
        </div>
    );
}
