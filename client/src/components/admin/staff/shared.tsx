"use client";

/**
 * Pieces shared by the Staff section's pages (admin → Staff): the tabs across the top, a
 * person's picture, what each number means, and what a role may open — read from
 * access.ts so these screens never disagree with the menu and the server.
 */
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { ADMIN_ROOT, canOpen, can, type OrderAction } from '@/components/admin/access';
import { cx } from '@/components/admin/ui';
import type { StaffCounts } from '@/redux/api/staffApi';

export const STAFF_ROOT = `${ADMIN_ROOT}/staff`;

const TABS = [
    { href: STAFF_ROOT, label: 'Staff list', exact: true },
    { href: `${STAFF_ROOT}/performance`, label: 'Performance' },
    { href: `${STAFF_ROOT}/activity`, label: 'Activity log' },
    { href: `${STAFF_ROOT}/roles`, label: 'Roles' },
];

/** The section's tabs; each shows only if the signed-in role may open it. */
export function StaffTabs() {
    const role = useSelector((s: RootState) => s.auth.user?.role);
    const path = (usePathname() || '').replace('/dashboard/super-admin', ADMIN_ROOT);
    const tabs = TABS.filter((t) => canOpen(role, t.href) && (t.label !== 'Roles' || role === 'superadmin'));
    const active = (t: (typeof TABS)[number]) => (t.exact ? path === t.href || /^\/dashboard\/admin\/staff\/[a-f0-9]{24}/.test(path) : path.startsWith(t.href));
    return (
        <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-gray-200">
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

/** "3 h ago · 22 Dec 2026, 4:33 am" while recent, else just the date and time. */
/** 29 Oct 2026, 3:57 pm — Dhaka time, the admin's usual date-time. */
export const dhakaDateTime = (d?: string | Date | null): string =>
    d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' }) : '—';

export function lastSeen(d: string): string {
    const when = dhakaDateTime(d);
    return Date.now() - new Date(d).getTime() < 30 * 864e5 ? `${ago(d)} · ${when}` : when;
}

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
/** Every number, in the order the pages show them. `value` = the taka beside it. */
export const METRICS: { key: MetricKey; label: string; hint: string; value?: MetricKey }[] = [
    { key: 'taken', label: 'Orders taken', hint: 'Orders taken by phone / walk-in (desk orders this person created)', value: 'takenValue' },
    { key: 'confirmed', label: 'Confirmed', hint: 'Orders this person confirmed with the customer (the order’s “confirmed by”)', value: 'confirmedValue' },
    { key: 'cancelled', label: 'Cancelled', hint: 'Orders this person cancelled (the order’s “cancelled by”)' },
    { key: 'hold', label: 'On hold', hint: 'Times this person put an order on hold' },
    { key: 'shipped', label: 'To courier', hint: 'Parcels this person sent to the courier' },
    { key: 'delivered', label: 'Delivered', hint: 'Orders this person marked delivered' },
    { key: 'returns', label: 'Returns', hint: 'Returns this person marked, and return requests they approved / rejected' },
    { key: 'scans', label: 'Scans', hint: 'Pieces scanned out at the factory' },
    { key: 'challans', label: 'Challans', hint: 'Challans issued' },
    { key: 'memos', label: 'Memos', hint: 'Memos issued' },
    { key: 'sms', label: 'SMS', hint: 'SMS sent to customers (sent ones only)' },
    { key: 'inquiries', label: 'Inquiries', hint: 'Inquiries this person worked on (a note, status, assignment, SMS or email in its log), each counted once' },
    { key: 'reviews', label: 'Reviews', hint: 'Reviews this person added, changed, approved, hid, replied to or deleted' },
    { key: 'discounts', label: 'Discounts given', hint: 'Desk orders this person took with a discount', value: 'discountValue' },
    { key: 'payments', label: 'Money recorded', hint: 'Advances and “paid” this person recorded on orders', value: 'paymentValue' },
    { key: 'refunds', label: 'Refunds', hint: 'Payments this person marked refunded' },
    { key: 'money', label: 'Accounts entries', hint: 'Courier payouts, cashbook and vendor payments this person entered', value: 'moneyValue' },
    { key: 'notes', label: 'Notes', hint: 'Notes this person wrote on orders' },
];

/** The kinds of work the Activity log can be filtered by (backend staff.service FEED_GROUPS). */
export const GROUPS: { value: string; label: string; tone: string }[] = [
    { value: 'taken', label: 'Orders taken', tone: 'bg-sky-50 text-sky-700' },
    { value: 'confirm', label: 'Confirmed', tone: 'bg-emerald-50 text-emerald-700' },
    { value: 'cancel', label: 'Cancelled', tone: 'bg-rose-50 text-rose-700' },
    { value: 'status', label: 'Hold / pending', tone: 'bg-amber-50 text-amber-700' },
    { value: 'factory', label: 'Factory & challans', tone: 'bg-teal-50 text-teal-700' },
    { value: 'scan', label: 'Scans', tone: 'bg-teal-50 text-teal-700' },
    { value: 'courier', label: 'Courier & delivery', tone: 'bg-indigo-50 text-indigo-700' },
    { value: 'returns', label: 'Returns & refunds', tone: 'bg-orange-50 text-orange-700' },
    { value: 'payment', label: 'Payments', tone: 'bg-violet-50 text-violet-700' },
    { value: 'papers', label: 'Memos', tone: 'bg-gray-100 text-gray-700' },
    { value: 'sms', label: 'SMS', tone: 'bg-blue-50 text-blue-700' },
    { value: 'notes', label: 'Notes', tone: 'bg-gray-100 text-gray-700' },
    { value: 'inquiry', label: 'Inquiries', tone: 'bg-cyan-50 text-cyan-700' },
    { value: 'review', label: 'Reviews', tone: 'bg-yellow-50 text-yellow-800' },
    { value: 'coupon', label: 'Coupons', tone: 'bg-orange-50 text-orange-700' },
    { value: 'staff', label: 'Staff changes', tone: 'bg-purple-50 text-purple-700' },
    { value: 'money', label: 'Accounts entries', tone: 'bg-violet-50 text-violet-700' },
    { value: 'account', label: 'Account actions', tone: 'bg-gray-100 text-gray-700' },
];
export const groupOf = (g: string) => GROUPS.find((x) => x.value === g) || { value: g, label: g, tone: 'bg-gray-100 text-gray-700' };

/** The admin pages, for "what this role can open". Whether each is open comes from canOpen(). */
export const PAGES: { path: string; label: string }[] = [
    { path: '', label: 'Dashboard' }, { path: '/orders', label: 'Orders' }, { path: '/orders/new', label: 'New order (by hand)' },
    { path: '/incomplete-orders', label: 'Incomplete orders' }, { path: '/returns', label: 'Returns' }, { path: '/courier', label: 'Courier' },
    { path: '/courier-payouts', label: 'Courier payouts' }, { path: '/fraud-check', label: 'Fraud check' }, { path: '/sms', label: 'SMS' },
    { path: '/factory', label: 'Factory scan' }, { path: '/products', label: 'Products' }, { path: '/products/moderation', label: 'Product approvals' },
    { path: '/reviews', label: 'Reviews' }, { path: '/coupons', label: 'Coupons' }, { path: '/offers', label: 'Offers' },
    { path: '/customers', label: 'Customers' }, { path: '/inquiries', label: 'Inquiries' }, { path: '/analytics', label: 'Sales reports' },
    { path: '/compare', label: 'Compare' }, { path: '/payments', label: 'Payments' }, { path: '/accounts', label: 'Accounts' },
    { path: '/vendors', label: 'Vendors' }, { path: '/staff', label: 'Staff' }, { path: '/staff/roles', label: 'Roles' },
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
