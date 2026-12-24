"use client";

/**
 * Pieces shared by the Staff section's pages (admin → Staff): the tabs across the top, the
 * jobs people are grouped by, a person's picture, tiles and panels, what each number means,
 * and what a role may open — read from access.ts so these screens never disagree with the
 * menu and the server.
 */
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { IconType } from 'react-icons';
import {
    LuBanknote, LuBookOpenCheck, LuBriefcase, LuCircleCheck, LuCirclePause, LuCircleX, LuCrown, LuFactory, LuFileText, LuKeyRound, LuMessageSquare,
    LuPencil, LuPhoneCall, LuScanLine, LuShieldCheck, LuShoppingCart, LuStar, LuStickyNote, LuTicketPercent, LuTruck, LuUndo2, LuUserCog, LuUserPlus, LuUsersRound, LuWallet,
} from 'react-icons/lu';
import { useViewRole } from '@/components/admin/viewRole';
import { ADMIN_ROOT, canOpen, can, type OrderAction, type StaffRole } from '@/components/admin/access';
import { cx } from '@/components/admin/ui';
import type { Scope, StaffCounts } from '@/redux/api/staffApi';
import RangeBar, { type RangeState } from '@/app/dashboard/admin/analytics/_components/RangeBar';

export const STAFF_ROOT = `${ADMIN_ROOT}/staff`;

const TABS = [
    { href: STAFF_ROOT, label: 'Staff list', exact: true },
    { href: `${STAFF_ROOT}/performance`, label: 'Performance' },
    { href: `${STAFF_ROOT}/activity`, label: 'Activity log' },
];

/**
 * The scope every Staff query is sent with. Online sales read their own team only; they, managers
 * and HR never see Accounts entries (`as` set = no money). The server decides by the real role too.
 */
export function useTeamScope(): Scope {
    const { role } = useViewRole();
    return role === 'online_sales' || role === 'manager' || role === 'hr' ? { as: role } : {};
}

/** The section's tabs; each shows only if the signed-in role may open it. */
export function StaffTabs() {
    const { role } = useViewRole();
    const path = (usePathname() || '').replace('/dashboard/super-admin', ADMIN_ROOT);
    const tabs = TABS.filter((t) => canOpen(role, t.href));
    const active = (t: (typeof TABS)[number]) => (t.exact ? path === t.href || /^\/dashboard\/admin\/staff\/[a-f0-9]{24}/.test(path) : path.startsWith(t.href));
    return (
        <nav className="mb-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gray-200">
            {tabs.map((t) => (
                <Link key={t.href} href={t.href}
                    className={cx('-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition',
                        active(t) ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-gray-500 hover:text-gray-800')}>
                    {t.label}
                </Link>
            ))}
        </nav>
    );
}

/* ─── The jobs ───────────────────────────────────────────── */

/** People are grouped by the job they do, in this order, on every Staff page. */
export const JOB_GROUPS: { key: string; label: string; text: string; icon: IconType; tint: string; roles: StaffRole[] }[] = [
    { key: 'management', label: 'Management', text: 'Run the shop', icon: LuShieldCheck, tint: 'bg-violet-50 text-violet-700', roles: ['superadmin', 'admin', 'manager'] },
    { key: 'orders', label: 'Orders & calls', text: 'Call customers, confirm and send orders', icon: LuPhoneCall, tint: 'bg-blue-50 text-blue-700', roles: ['online_sales', 'agency'] },
    { key: 'factory', label: 'Factory', text: 'Scan products out and issue challans', icon: LuFactory, tint: 'bg-teal-50 text-teal-700', roles: ['factory'] },
    { key: 'accounts', label: 'Accounts', text: 'Keep the books', icon: LuWallet, tint: 'bg-emerald-50 text-emerald-700', roles: ['accounts'] },
    { key: 'hr', label: 'HR', text: 'Job posts and applications', icon: LuUsersRound, tint: 'bg-amber-50 text-amber-700', roles: ['hr'] },
];

export const ROLE_ICON: Record<StaffRole, IconType> = {
    superadmin: LuCrown, admin: LuShieldCheck, manager: LuUserCog, online_sales: LuShoppingCart, agency: LuPhoneCall, factory: LuFactory, accounts: LuWallet, hr: LuUsersRound,
};

/** The numbers each job is judged by: people are compared only on the work their job does. */
export const JOB_WORK: { key: string; label: string; text: string; role: StaffRole[]; metrics: (keyof StaffCounts)[] }[] = [
    { key: 'agency', label: 'Call centre', text: 'Calls that ended in a confirmation or a cancellation, and SMS sent.', role: ['agency'], metrics: ['confirmed', 'cancelled', 'hold', 'sms'] },
    { key: 'online_sales', label: 'Online sales', text: 'Orders taken, confirmed, cancelled and edited, and parcels sent.', role: ['online_sales'], metrics: ['taken', 'confirmed', 'cancelled', 'edited', 'shipped', 'returns'] },
    { key: 'factory', label: 'Factory', text: 'Pieces scanned out and challans issued.', role: ['factory'], metrics: ['scans', 'challans'] },
    { key: 'accounts', label: 'Accounts', text: 'Cashbook, courier payouts and vendor payments entered.', role: ['accounts'], metrics: ['money', 'payments'] },
    { key: 'hr', label: 'HR', text: 'Job posts written and applications handled.', role: ['hr'], metrics: ['hiring'] },
    { key: 'management', label: 'Management', text: 'Order work done by managers and admins themselves.', role: ['superadmin', 'admin', 'manager'], metrics: ['taken', 'confirmed', 'cancelled', 'shipped', 'payments'] },
];
export const jobWorkOf = (role: string) => JOB_WORK.find((j) => (j.role as string[]).includes(role)) || JOB_WORK[0];

/* ─── Page pieces ────────────────────────────────────────── */

/** The admin's shared controls with this section's small rounding. */
export const FLAT = '!rounded-md';
const SHADOW = 'shadow-[0_1px_2px_rgba(16,24,40,0.04)]';

export const PageTitle = ({ children }: { children: React.ReactNode }) => <span className="block text-lg leading-7">{children}</span>;

export function Panel({ title, description, actions, children, className, flush }: {
    title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string;
    /** the content runs to the edges (lists, tables) */
    flush?: boolean;
}) {
    return (
        <section className={cx('min-w-0 rounded-md border border-gray-200 bg-white', SHADOW, className)}>
            {(title || actions) && (
                <div className={cx('flex flex-wrap items-start justify-between gap-2 px-4 pt-3.5', flush ? 'pb-3' : 'pb-0')}>
                    <div className="min-w-0">
                        {title && <h2 className="text-sm font-semibold text-gray-900">{title}</h2>}
                        {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
                    </div>
                    {actions}
                </div>
            )}
            <div className={flush ? '' : 'p-4 pt-3'}>{children}</div>
        </section>
    );
}

const TILE_TONE = { gray: 'bg-gray-50/80', green: 'bg-emerald-50/60', blue: 'bg-blue-50/60', red: 'bg-rose-50/60', amber: 'bg-amber-50/60', violet: 'bg-violet-50/60', teal: 'bg-teal-50/60' };

/** A headline number. With onClick it is a filter switch (`active` = on). */
export function Tile({ label, value, hint, tone = 'gray', loading, active, onClick, title }: {
    label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: keyof typeof TILE_TONE; loading?: boolean; active?: boolean; onClick?: () => void; title?: string;
}) {
    const cls = cx('min-w-0 rounded-md border p-3 text-left', TILE_TONE[tone],
        active ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]' : 'border-gray-200/80', onClick && 'transition hover:border-gray-300');
    const body = (
        <>
            <span className="block truncate text-xs font-medium text-gray-600">{label}</span>
            {loading ? <span className="mt-1.5 block h-6 w-14 animate-pulse rounded bg-white/90" /> : <span className="mt-0.5 block text-xl font-semibold tracking-tight text-gray-900">{value}</span>}
            {hint && <span className="mt-0.5 block truncate text-[11px] text-gray-500">{loading ? '\u00a0' : hint}</span>}
        </>
    );
    return onClick
        ? <button type="button" onClick={onClick} aria-pressed={!!active} title={title} className={cls}>{body}</button>
        : <div title={title} className={cls}>{body}</div>;
}

/** The period picker, squared off to match these pages. */
export function StaffRange({ value, onChange }: { value: RangeState; onChange: (v: RangeState) => void }) {
    return <div className="[&_button]:!rounded-md [&_input]:!rounded-md"><RangeBar value={value} onChange={onChange} /></div>;
}

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
    return (
        <div className="rounded-md border border-red-200 bg-red-50/60 px-4 py-8 text-center text-sm text-gray-700">
            <p>Could not load {what}. Check the connection and try again.</p>
            <button type="button" onClick={onRetry} className="mt-2.5 inline-flex h-8 items-center rounded-md border border-gray-200 bg-white px-3 text-sm font-medium text-gray-800 hover:bg-gray-50">Try again</button>
        </div>
    );
}

/** One horizontal bar: thin, one colour, starting from a pale track. */
export const Bar = ({ value, max, className }: { value: number; max: number; className?: string }) => (
    <span className={cx('block h-2 overflow-hidden rounded-r-sm bg-gray-100', className)}>
        {value > 0 && <span className="block h-full min-w-[3px] rounded-r-sm bg-[var(--color-primary)] opacity-80" style={{ width: `${(value / Math.max(1, max)) * 100}%` }} />}
    </span>
);

export function Avatar({ name, src, size = 36 }: { name: string; src?: string; size?: number }) {
    const letters = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
    if (src) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-full border border-gray-200 object-cover" style={{ width: size, height: size }} />;
    }
    return (
        <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600" style={{ width: size, height: size }}>
            {letters || '?'}
        </span>
    );
}

export const n = (v: unknown) => Number(v || 0).toLocaleString('en-IN');
export const tk = (v: unknown) => `৳${Number(v || 0).toLocaleString('en-IN')}`;

/** 29 Oct 2026, 3:57 pm — Dhaka time, the admin's usual date-time. */
export const dhakaDateTime = (d?: string | Date | null): string =>
    d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' }) : '—';

/** "3 h ago · 22 Dec 2026, 4:33 am" while recent, else just the date and time. */
export function lastSeen(d: string): string {
    const when = dhakaDateTime(d);
    return Date.now() - new Date(d).getTime() < 30 * 864e5 ? `${ago(d)} · ${when}` : when;
}

/** The Dhaka calendar day of a moment, YYYY-MM-DD. */
export const dhakaDayOf = (d: string | Date): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));

/** "5 min ago", "3 h ago", "2 days ago", else a date. */
export function ago(d?: string | null): string {
    if (!d) return '—';
    const s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400)} day${s < 86400 * 2 ? '' : 's'} ago`;
    return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
}

type MetricKey = keyof StaffCounts;
/** Every number, in the order the pages show them. `value` = the taka beside it; `words` = "5 …" for one and for many. */
export const METRICS: { key: MetricKey; label: string; hint: string; words: [string, string]; value?: MetricKey }[] = [
    { key: 'taken', words: ['order taken', 'orders taken'], label: 'Orders taken', hint: 'Orders taken by phone / walk-in (desk orders this person created)', value: 'takenValue' },
    { key: 'confirmed', words: ['confirmed', 'confirmed'], label: 'Confirmed', hint: 'Orders this person confirmed with the customer (the order’s “confirmed by”)', value: 'confirmedValue' },
    { key: 'cancelled', words: ['cancelled', 'cancelled'], label: 'Cancelled', hint: 'Orders this person cancelled (the order’s “cancelled by”)' },
    { key: 'edited', words: ['edited', 'edited'], label: 'Edited', hint: 'Times this person corrected an order: goods, prices, address, delivery' },
    { key: 'hold', words: ['put on hold', 'put on hold'], label: 'On hold', hint: 'Times this person put an order on hold' },
    { key: 'shipped', words: ['sent to courier', 'sent to courier'], label: 'To courier', hint: 'Parcels this person sent to the courier' },
    { key: 'delivered', words: ['delivered', 'delivered'], label: 'Delivered', hint: 'Orders this person marked delivered' },
    { key: 'returns', words: ['return', 'returns'], label: 'Returns', hint: 'Returns this person marked, and return requests they approved / rejected' },
    { key: 'scans', words: ['scan', 'scans'], label: 'Scans', hint: 'Pieces scanned out at the factory' },
    { key: 'challans', words: ['challan', 'challans'], label: 'Challans', hint: 'Challans issued' },
    { key: 'memos', words: ['memo', 'memos'], label: 'Memos', hint: 'Memos issued' },
    { key: 'sms', words: ['SMS', 'SMS'], label: 'SMS', hint: 'SMS sent to customers (sent ones only)' },
    { key: 'inquiries', words: ['inquiry', 'inquiries'], label: 'Inquiries', hint: 'Inquiries this person worked on (a note, status, assignment, SMS or email in its log), each counted once' },
    { key: 'reviews', words: ['review', 'reviews'], label: 'Reviews', hint: 'Reviews this person added, changed, approved, hid, replied to or deleted' },
    { key: 'discounts', words: ['discount given', 'discounts given'], label: 'Discounts given', hint: 'Desk orders this person took with a discount', value: 'discountValue' },
    { key: 'payments', words: ['payment recorded', 'payments recorded'], label: 'Money recorded', hint: 'Advances and “paid” this person recorded on orders', value: 'paymentValue' },
    { key: 'refunds', words: ['refund', 'refunds'], label: 'Refunds', hint: 'Payments this person marked refunded' },
    { key: 'money', words: ['accounts entry', 'accounts entries'], label: 'Accounts entries', hint: 'Courier payouts, cashbook and vendor payments this person entered', value: 'moneyValue' },
    { key: 'hiring', words: ['hiring step', 'hiring steps'], label: 'Hiring', hint: 'Job posts this person wrote, changed, published or closed, and applications they moved, noted, rated or invited (each person moved counts once)' },
    { key: 'notes', words: ['note', 'notes'], label: 'Notes', hint: 'Notes this person wrote on orders' },
];
export const metricOf = (key: MetricKey) => METRICS.find((m) => m.key === key)!;

/** "12 confirmed · 3 cancelled · 5 SMS" — the biggest numbers first, "" when there are none. */
export function workInWords(c: Partial<StaffCounts> | undefined, most = 3): string {
    // A discount is part of an order taken, so it is not a piece of work of its own.
    const did = METRICS.filter((m) => m.key !== 'discounts' && Number(c?.[m.key]) > 0).sort((a, b) => Number(c![b.key]) - Number(c![a.key]));
    const said = did.slice(0, most).map((m) => `${n(c![m.key])} ${m.words[Number(c![m.key]) === 1 ? 0 : 1]}`);
    const rest = did.slice(most).reduce((a, m) => a + Number(c![m.key]), 0);
    return [...said, rest ? `${n(rest)} more` : ''].filter(Boolean).join(' · ');
}

/** The kinds of work the Activity log can be filtered by (backend staff.service FEED_GROUPS). */
export const GROUPS: { value: string; label: string; tone: string; icon: IconType }[] = [
    { value: 'taken', icon: LuShoppingCart, label: 'Orders taken', tone: 'bg-sky-50 text-sky-700' },
    { value: 'confirm', icon: LuCircleCheck, label: 'Confirmed', tone: 'bg-emerald-50 text-emerald-700' },
    { value: 'cancel', icon: LuCircleX, label: 'Cancelled', tone: 'bg-rose-50 text-rose-700' },
    { value: 'edit', icon: LuPencil, label: 'Edited orders', tone: 'bg-fuchsia-50 text-fuchsia-700' },
    { value: 'status', icon: LuCirclePause, label: 'Hold / pending', tone: 'bg-amber-50 text-amber-700' },
    { value: 'factory', icon: LuFactory, label: 'Factory & challans', tone: 'bg-teal-50 text-teal-700' },
    { value: 'scan', icon: LuScanLine, label: 'Scans', tone: 'bg-teal-50 text-teal-700' },
    { value: 'courier', icon: LuTruck, label: 'Courier & delivery', tone: 'bg-indigo-50 text-indigo-700' },
    { value: 'returns', icon: LuUndo2, label: 'Returns & refunds', tone: 'bg-orange-50 text-orange-700' },
    { value: 'payment', icon: LuBanknote, label: 'Payments', tone: 'bg-violet-50 text-violet-700' },
    { value: 'papers', icon: LuFileText, label: 'Memos', tone: 'bg-gray-100 text-gray-700' },
    { value: 'sms', icon: LuMessageSquare, label: 'SMS', tone: 'bg-blue-50 text-blue-700' },
    { value: 'notes', icon: LuStickyNote, label: 'Notes', tone: 'bg-gray-100 text-gray-700' },
    { value: 'inquiry', icon: LuPhoneCall, label: 'Inquiries', tone: 'bg-cyan-50 text-cyan-700' },
    { value: 'review', icon: LuStar, label: 'Reviews', tone: 'bg-yellow-50 text-yellow-800' },
    { value: 'coupon', icon: LuTicketPercent, label: 'Coupons', tone: 'bg-orange-50 text-orange-700' },
    { value: 'staff', icon: LuUserPlus, label: 'Staff changes', tone: 'bg-purple-50 text-purple-700' },
    { value: 'money', icon: LuBookOpenCheck, label: 'Accounts entries', tone: 'bg-violet-50 text-violet-700' },
    { value: 'hiring', icon: LuBriefcase, label: 'Hiring', tone: 'bg-pink-50 text-pink-700' },
    { value: 'account', icon: LuKeyRound, label: 'Account actions', tone: 'bg-gray-100 text-gray-700' },
];
export const groupOf = (g: string) => GROUPS.find((x) => x.value === g) || { value: g, label: g, tone: 'bg-gray-100 text-gray-700', icon: LuKeyRound };

/** The admin pages, for "what this role can open". Whether each is open comes from canOpen(). */
export const PAGES: { path: string; label: string }[] = [
    { path: '', label: 'Dashboard' }, { path: '/orders', label: 'Orders' }, { path: '/orders/new', label: 'New order (by hand)' },
    { path: '/incomplete-orders', label: 'Incomplete orders' }, { path: '/returns', label: 'Returns' }, { path: '/courier', label: 'Courier' },
    { path: '/courier-payouts', label: 'Courier payouts' }, { path: '/fraud-check', label: 'Fraud check' }, { path: '/sms', label: 'SMS' },
    { path: '/factory', label: 'Factory scan' }, { path: '/products', label: 'Products' }, { path: '/products/moderation', label: 'Product approvals' },
    { path: '/reviews', label: 'Reviews' }, { path: '/coupons', label: 'Coupons' }, { path: '/offers', label: 'Offers' },
    { path: '/customers', label: 'Customers' }, { path: '/inquiries', label: 'Inquiries' }, { path: '/analytics', label: 'Sales reports' },
    { path: '/compare', label: 'Compare' }, { path: '/payments', label: 'Payments' }, { path: '/accounts', label: 'Accounts' },
    { path: '/vendors', label: 'Vendors' }, { path: '/staff', label: 'Staff' },
    { path: '/settings', label: 'Settings' }, { path: '/site-content', label: 'Site content' }, { path: '/jobs', label: 'Career' },
    { path: '/notifications', label: 'Notifications' }, { path: '/profile', label: 'My profile' },
];

/** The order actions, for "what this role can do". Whether each is allowed comes from can(). */
export const ACTIONS: { key: OrderAction; label: string }[] = [
    { key: 'confirm', label: 'Confirm / cancel orders' }, { key: 'createOrder', label: 'Take orders by hand' },
    { key: 'editOrder', label: 'Edit an order' }, { key: 'sms', label: 'Send SMS' }, { key: 'note', label: 'Write notes' },
    { key: 'scan', label: 'Factory scan' }, { key: 'issueChallan', label: 'Issue challans' }, { key: 'issueMemo', label: 'Issue memo' },
    { key: 'viewPapers', label: 'See challans & memos' }, { key: 'reprint', label: 'Duplicate challan / memo' },
    { key: 'courier', label: 'Book the courier' }, { key: 'payment', label: 'Mark paid / advance' }, { key: 'refund', label: 'Refunds' },
    { key: 'paymentAttempts', label: 'See payment attempts' }, { key: 'vendor', label: 'Marketplace / vendor' },
    { key: 'fraud', label: 'Fraud verdicts & blocks' }, { key: 'export', label: 'Export orders' },
    { key: 'bulkStatus', label: 'Change many orders at once' }, { key: 'seeMoney', label: 'See prices' }, { key: 'seeCost', label: 'See cost' },
];

export const opens = (role: string, path: string) => canOpen(role, `${ADMIN_ROOT}${path}`);
export const allowed = (role: string, a: OrderAction) => can(role, a);
