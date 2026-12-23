/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { IconType } from 'react-icons';
import {
    LuLayoutDashboard, LuPackage, LuPackageCheck, LuPackagePlus, LuBedDouble, LuLayers, LuCloud, LuShirt, LuFlaskConical,
    LuUsers, LuHistory, LuShoppingCart, LuShoppingBasket, LuScale, LuChartColumn, LuStar, LuTicketPercent, LuUndo2, LuShieldAlert,
    LuStore, LuTruck, LuWallet, LuCreditCard, LuLandmark, LuLayoutTemplate, LuUser, LuUserCog,
    LuMessageSquare, LuBriefcase, LuFileText, LuCalendarClock,
    LuScanBarcode, LuMessageSquareText, LuHouse, LuPalette, LuFiles, LuSlidersHorizontal, LuGlobe,
    LuPanelLeft, LuChevronRight, LuChevronDown, LuLogOut, LuX, LuEye, LuArrowLeft, LuGauge, LuBookOpen,
    LuTarget, LuActivity, LuRadar, LuChartLine, LuBookOpenCheck,
} from 'react-icons/lu';
import NotificationBell from '@/components/notifications/NotificationBell';
import { SiteMark } from '@/components/shared/SiteLogo';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { logout } from '@/redux/slices/authSlice';
import { useLogoutMutation } from '@/redux/api/authApi';
import { baseApi } from '@/redux/api/baseApi';
import { ADMIN_ROOT, ROLE_LABEL, canOpen, homeFor, panelPath, toAdminPath } from './access';
import AccountMenu from './AccountMenu';
import QuickSearch from './QuickSearch';
import { setViewAs, useViewRole } from './viewRole';

interface AdminLayoutProps { children: React.ReactNode; }

// Who sees an item follows the page rules in ./access (canOpen), so the menu and the
// pages never disagree. Sections with nothing visible to the role are dropped.
/** `todo`: not reworked yet — its icon shows red until the page is done (owner's list, 22 Dec 2026). */
type MenuItem = { name: string; href: string; icon: IconType; todo?: boolean };

// Ordered by how often Karmo actually needs them: the day's work first
// (orders, catalogue), then people, hiring, reports, money, and settings last.
//
// Taken out of the menu on purpose (pages still exist, just not listed):
// categories (the divisions are fixed), attributes and units (set while
// uploading a product), offers & flash sales (hidden until redesigned), stock,
// warehouses, transfers, suppliers, purchases, expenses, investors, the whole
// rest of the digital-marketing group (Tag Manager, Search Console, SEO), system health
// and the API scanner. Its ad-tracking pages are listed under "Ad tracking".
/**
 * Sections as plain headings. Courier, Accounts, Site content and Ad tracking (`dropdown`) are one menu row each that
 * folds open, by itself when one of its pages is open.
 */
const menuSections: { label: string; items: MenuItem[]; icon?: IconType; dropdown?: boolean }[] = [
    {
        label: '',
        items: [
            { name: 'Dashboard', href: '/dashboard/admin', icon: LuLayoutDashboard },
            // Order money for any dates and filters, with the change on the period before.
            { name: 'Analytics', href: '/dashboard/admin/analytics', icon: LuChartColumn },
            // Which district, thana, zone, product or customer is ahead.
            { name: 'Compare', href: '/dashboard/admin/compare', icon: LuScale },
        ],
    },
    {
        label: 'Orders',
        items: [
            { name: 'Orders', href: '/dashboard/admin/orders', icon: LuShoppingCart },
            // Came to the checkout or the payment page, but did not order.
            { name: 'Incomplete orders', href: '/dashboard/admin/incomplete-orders', icon: LuShoppingBasket },
            // Factory members scan products out here and issue each challan once.
            { name: 'Factory scan', href: '/dashboard/admin/factory', icon: LuScanBarcode },
            { name: 'Fraud check', href: '/dashboard/admin/fraud-check', icon: LuShieldAlert },
            { name: 'SMS log', href: '/dashboard/admin/sms', icon: LuMessageSquareText },
        ],
    },
    {
        // Marketplaces that sell Karmo products (Othoba, Daraz…): their prices date by date,
        // commission, orders and how each is doing. The money side is in Accounts › Vendor accounts.
        label: 'Vendors',
        icon: LuStore,
        dropdown: true,
        items: [
            { name: 'All vendors', href: '/dashboard/admin/vendors', icon: LuStore },
            { name: 'Performance', href: '/dashboard/admin/vendors/performance', icon: LuChartColumn },
            { name: 'Vendor orders', href: '/dashboard/admin/vendors/orders', icon: LuShoppingCart },
            { name: 'Vendor accounts', href: '/dashboard/admin/accounts/vendors', icon: LuWallet },
        ],
    },
    {
        // A parcel's path: ready, with the courier, paid for, or back again.
        label: 'Courier',
        icon: LuTruck,
        dropdown: true,
        items: [
            { name: 'Courier dashboard', href: '/dashboard/admin/courier/dashboard', icon: LuLayoutDashboard },
            { name: 'Courier parcels', href: '/dashboard/admin/courier', icon: LuPackage },
            // Courier money: super admin and admin only (access.ts hides it from the rest).
            { name: 'Courier payouts', href: '/dashboard/admin/courier-payouts', icon: LuWallet },
            { name: 'Returns', href: '/dashboard/admin/returns', icon: LuUndo2 },
            // Who sent, who took back, who refunded. No stock is counted.
            { name: 'Sent & returned', href: '/dashboard/admin/sent-returned', icon: LuHistory },
        ],
    },
    {
        // What the website sells, one page per category (app/dashboard/admin/products).
        label: 'Products',
        icon: LuPackage,
        dropdown: true,
        items: [
            { name: 'All products', href: '/dashboard/admin/products', icon: LuPackage },
            { name: 'Mattress', href: '/dashboard/admin/products/mattress', icon: LuBedDouble },
            { name: 'Foam', href: '/dashboard/admin/products/foam', icon: LuLayers },
            { name: 'Pillow', href: '/dashboard/admin/products/pillow', icon: LuCloud },
            { name: 'HomeTex', href: '/dashboard/admin/products/hometex', icon: LuShirt },
            { name: 'Chemicals', href: '/dashboard/admin/products/chemicals', icon: LuFlaskConical },
            { name: 'Uploaded products', href: '/dashboard/admin/products/uploaded', icon: LuPackagePlus },
            { name: 'Product approval', href: '/dashboard/admin/products/moderation', icon: LuPackageCheck },
        ],
    },
    {
        label: 'Catalog',
        items: [
            { name: 'Reviews', href: '/dashboard/admin/reviews', icon: LuStar },
            { name: 'Coupons', href: '/dashboard/admin/coupons', icon: LuTicketPercent },
        ],
    },
    {
        label: 'Customers',
        items: [
            { name: 'Customers', href: '/dashboard/admin/customers', icon: LuUsers },
            { name: 'Inquiries', href: '/dashboard/admin/inquiries', icon: LuMessageSquare },
        ],
    },
    {
        // The accounts officer's own section: money from MRP to profit, vendor balances, the cash
        // book and its settings (super admin only); Payments received also for managers.
        label: 'Accounts',
        icon: LuLandmark,
        dropdown: true,
        items: [
            { name: 'Overview', href: '/dashboard/admin/accounts', icon: LuLayoutDashboard },
            { name: 'Full account', href: '/dashboard/admin/accounts/balance', icon: LuBookOpenCheck },
            { name: 'Sales', href: '/dashboard/admin/accounts/sales', icon: LuChartColumn },
            { name: 'Vendor accounts', href: '/dashboard/admin/accounts/vendors', icon: LuStore },
            { name: 'Cash & bank', href: '/dashboard/admin/accounts/cash', icon: LuLandmark },
            { name: 'Payments received', href: '/dashboard/admin/payments', icon: LuCreditCard },
            { name: 'Accounts settings', href: '/dashboard/admin/accounts/settings', icon: LuSlidersHorizontal },
        ],
    },
    {
        // Everyone who works in the dashboard: who they are, what they did, how much
        // (app/dashboard/admin/staff).
        label: 'Staff',
        icon: LuUserCog,
        dropdown: true,
        items: [
            { name: 'Staff list', href: '/dashboard/admin/staff', icon: LuUsers },
            { name: 'Performance', href: '/dashboard/admin/staff/performance', icon: LuChartColumn },
            { name: 'Activity log', href: '/dashboard/admin/staff/activity', icon: LuHistory },
        ],
    },
    {
        // The website's own pages — text, pictures, overlays — with a live preview
        // (super admin and admins; see app/dashboard/admin/site-content).
        label: 'Site content',
        icon: LuGlobe,
        dropdown: true,
        items: [
            { name: 'All pages', href: '/dashboard/admin/site-content', icon: LuFiles },
            { name: 'Home page', href: '/dashboard/admin/site-content/home', icon: LuHouse },
            { name: 'Counters', href: '/dashboard/admin/counters', icon: LuGauge },
            { name: 'Brand & contact', href: '/dashboard/admin/site-content/global', icon: LuPalette },
            { name: 'More settings', href: '/dashboard/admin/site-content/settings', icon: LuSlidersHorizontal },
        ],
    },
    {
        // Facebook, TikTok and Google: the IDs and server keys, the report and the guide.
        // Super admin only (/marketing in access.ts).
        label: 'Ad tracking',
        icon: LuTarget,
        dropdown: true,
        items: [
            { name: 'Tracking report', href: '/dashboard/admin/marketing/tracking', icon: LuActivity },
            { name: 'Setup guide', href: '/dashboard/admin/marketing/tracking/guide', icon: LuBookOpen },
            { name: 'Facebook & TikTok', href: '/dashboard/admin/marketing/pixels', icon: LuRadar },
            { name: 'Google Analytics', href: '/dashboard/admin/marketing/analytics', icon: LuChartLine },
        ],
    },
    {
        // Hiring: job posts and the people who applied (admins and HR).
        label: 'Career',
        icon: LuBriefcase,
        dropdown: true,
        items: [
            { name: 'Hiring overview', href: '/dashboard/admin/jobs/overview', icon: LuLayoutDashboard },
            { name: 'Job posts', href: '/dashboard/admin/jobs', icon: LuBriefcase },
            { name: 'Applications', href: '/dashboard/admin/jobs/applications', icon: LuFileText },
            { name: 'Interviews', href: '/dashboard/admin/jobs/interviews', icon: LuCalendarClock },
        ],
    },
    {
        label: 'Settings',
        items: [
            // Delivery charges and the checkout's bKash / Nagad numbers.
            { name: 'Delivery & payment', href: '/dashboard/admin/delivery-payment', icon: LuTruck },
            { name: 'My profile', href: '/dashboard/admin/profile', icon: LuUser },
            // The client's handbook: every menu item and how to use it (manual.ts).
            { name: 'Documentation', href: '/dashboard/admin/guide', icon: LuBookOpen },
        ],
    },
];

const allMenuItems = menuSections.flatMap((s) => s.items);
const ROOT = ADMIN_ROOT;
/** Pages in the dashboard home's look: squarer corners, thin edges, a soft shadow (`.soft-admin` in globals.css). */
const SOFT = ['analytics', 'compare', 'incomplete-orders', 'sms', 'fraud-check', 'courier', 'courier-payouts', 'returns', 'accounts', 'marketing'];
/** A menu page's own icon, for the Documentation page. */
export const menuIcon = (href: string) => allMenuItems.find((i) => i.href === href)?.icon;

/** A menu item shows when the role may open the page behind it. */
const showItem = (role: string | undefined, item: MenuItem) => canOpen(role, item.href);

/** The menu item a path belongs to — the longest href that prefixes it. */
function matchItem(pathname: string): MenuItem | undefined {
    return allMenuItems
        .filter((i) => i.href !== ROOT && (pathname === i.href || pathname.startsWith(i.href + '/')))
        .sort((a, b) => b.href.length - a.href.length)[0];
}

const titleCase = (s: string) => s.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Dashboard › Orders › New — derived from the path and the menu above. */
function buildCrumbs(pathname: string): { label: string; href?: string }[] {
    const crumbs: { label: string; href?: string }[] = [{ label: 'Dashboard', href: ROOT }];
    if (pathname === ROOT) return [{ label: 'Dashboard' }];

    const item = matchItem(pathname);
    let rest: string[];
    if (item) {
        crumbs.push({ label: item.name, href: item.href });
        rest = pathname.slice(item.href.length).split('/').filter(Boolean);
    } else {
        rest = pathname.slice(ROOT.length).split('/').filter(Boolean);
    }
    rest.forEach((seg, i) => {
        const label = /^[a-f0-9]{24}$/i.test(seg) ? 'Details' : seg === 'new' ? 'New' : titleCase(seg);
        const href = (item ? item.href : ROOT) + '/' + rest.slice(0, i + 1).join('/');
        crumbs.push({ label, href });
    });
    // The current page is never a link.
    delete crumbs[crumbs.length - 1].href;
    return crumbs;
}

function Sidebar({ pathname, role, onClose, onLogout }: {
    pathname: string; role?: string; onClose?: () => void; onLogout: () => void;
}) {
    const active = matchItem(pathname);
    const isActive = (item: MenuItem) => (item.href === ROOT ? pathname === ROOT : active?.href === item.href);
    // A dropdown starts open only when one of its pages is open.
    const [opened, setOpened] = useState<Record<string, boolean>>({});
    const isOpen = (label: string, items: MenuItem[]) => opened[label] ?? items.some(isActive);

    return (
        <div className="flex h-full flex-col">
            {/* Brand */}
            <div className="flex h-16 shrink-0 items-center justify-between px-4">
                <Link href={homeFor(role)} className="flex items-center gap-2.5">
                    {/* The compact logo — "Since 1965" emblem + KARMO®, no "GROUP" — reads on
                        the light sidebar (logo.png has a white "GROUP" made for dark backgrounds). */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/logo-compact.png" alt="Karmo" className="block h-10 w-auto max-w-[200px]" />
                </Link>
                {onClose && (
                    <button type="button" aria-label="Close menu" onClick={onClose} className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden">
                        <LuX size={18} />
                    </button>
                )}
            </div>

            {/* Nav */}
            <nav className="scrollbar-hide flex-1 overflow-y-auto px-3 pb-3">
                {menuSections.map((section) => ({ section, items: section.items.filter((i) => showItem(role, i)) }))
                    .filter(({ items }) => items.length > 0)
                    .map(({ section, items }) => (
                    <div key={section.label || 'main'} className="mb-1">
                        {section.label && !section.dropdown && <p className="px-3 pb-1 pt-4 text-xs font-medium text-gray-500">{section.label}</p>}
                        {section.dropdown && (() => {
                            const open = isOpen(section.label, items);
                            const SectionIcon = section.icon;
                            return (
                                <button type="button" aria-expanded={open}
                                    onClick={() => setOpened((o) => ({ ...o, [section.label]: !open }))}
                                    className="group mt-3 flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900">
                                    {SectionIcon && <SectionIcon size={17} className="text-gray-500 group-hover:text-gray-700" />}
                                    <span className="min-w-0 flex-1 truncate text-left">{section.label}</span>
                                    <LuChevronDown size={15} className={`shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                                </button>
                            );
                        })()}
                        {(!section.dropdown || isOpen(section.label, items)) && items.map((item) => {
                            const on = isActive(item);
                            const Icon = item.icon;
                            return (
                                <Link key={item.name} href={item.href}
                                    className={`group flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${on ? 'bg-gray-200/60 font-medium text-gray-900' : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'}`}>
                                    <Icon size={17} className={item.todo ? 'text-red-500' : on ? 'text-[var(--color-primary)]' : 'text-gray-500 group-hover:text-gray-700'} />
                                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                                </Link>
                            );
                        })}
                    </div>
                ))}
            </nav>

            <div className="shrink-0 border-t border-gray-200 p-3">
                <button
                    type="button"
                    onClick={onLogout}
                    className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-gray-600 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                    <LuLogOut size={17} /> Logout
                </button>
            </div>
        </div>
    );
}

const COLLAPSE_KEY = 'sk-admin-sidebar-collapsed';

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const address = usePathname();
    const pathname = toAdminPath(address);
    const router = useRouter();
    const user = useSelector((s: RootState) => s.auth.user);
    // The role the screens act as: your own, or the one a super admin / admin switched to.
    const { role, realRole, viewing } = useViewRole();

    useEffect(() => { setMobileOpen(false); }, [pathname]);

    // Links all say /dashboard/admin; the bar shows the signed-in person's own address
    // (the super admin's is /dashboard/super-admin), without loading the page again.
    useEffect(() => {
        if (!realRole || window.location.pathname !== address) return;
        const own = panelPath(realRole, address);
        if (own !== address) window.history.replaceState(null, '', own + window.location.search + window.location.hash);
    }, [realRole, address]);

    // A page this role may not open (typed URL, old link) → the role's own start page.
    const allowed = canOpen(role, pathname);
    useEffect(() => {
        if (role && !allowed) router.replace(homeFor(role));
    }, [role, allowed, router]);

    // Desktop collapse is a per-browser preference only.
    useEffect(() => {
        try { setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1'); } catch { /* storage unavailable */ }
    }, []);

    const toggleSidebar = () => {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) { setMobileOpen(true); return; }
        setCollapsed((c) => {
            try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* storage unavailable */ }
            return !c;
        });
    };

    // A real sign-out: clear the signed-in user from the app (removing the saved
    // token alone left Redux still holding them, so nothing looked signed out),
    // drop cached admin data, and have the server clear its refresh cookie.
    const dispatch = useDispatch();
    const [serverLogout] = useLogoutMutation();
    const handleLogout = () => {
        setViewAs(null);
        serverLogout(undefined).unwrap().catch(() => {});
        dispatch(logout());
        dispatch(baseApi.util.resetApiState());
        router.replace('/');
    };

    const crumbs = buildCrumbs(pathname);
    const name = user?.name?.trim() || 'Admin';
    const initials = name.split(/\s+/).map((p: string) => p[0]).join('').slice(0, 2).toUpperCase();

    return (
        <div className="min-h-screen bg-white">
            {/* Mobile overlay */}
            {mobileOpen && (
                <div className="fixed inset-0 z-[99] bg-black/30 backdrop-blur-[2px] lg:hidden" onClick={() => setMobileOpen(false)} />
            )}

            {/* Desktop sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 hidden w-[248px] border-r border-gray-200 bg-gray-50 transition-transform duration-200 lg:block ${collapsed ? '-translate-x-full' : 'translate-x-0'}`}
            >
                <Sidebar pathname={pathname} role={role} onLogout={handleLogout} />
            </aside>

            {/* Mobile sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-[100] w-[272px] border-r border-gray-200 bg-gray-50 shadow-xl transition-transform duration-200 lg:hidden ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
            >
                <Sidebar pathname={pathname} role={role} onClose={() => setMobileOpen(false)} onLogout={handleLogout} />
            </aside>

            {/* Main */}
            <div className={`min-h-screen transition-[margin] duration-200 ${collapsed ? 'lg:ml-0' : 'lg:ml-[248px]'}`}>
                <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-gray-200 bg-white/90 px-4 backdrop-blur sm:px-6">
                    <div className="flex min-w-0 items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleSidebar}
                            aria-label="Toggle sidebar"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
                        >
                            <LuPanelLeft size={17} />
                        </button>
                        <span className="h-5 w-px shrink-0 bg-gray-200" />
                        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
                            {crumbs.map((c, i) => (
                                <React.Fragment key={i}>
                                    {i > 0 && <LuChevronRight size={14} className="shrink-0 text-gray-400" />}
                                    {c.href ? (
                                        <Link href={c.href} className={`truncate text-gray-500 hover:text-gray-900 ${i < crumbs.length - 2 ? 'hidden sm:inline' : ''}`}>{c.label}</Link>
                                    ) : (
                                        <span className="truncate font-medium text-gray-900">{c.label}</span>
                                    )}
                                </React.Fragment>
                            ))}
                        </nav>
                    </div>

                    {/* Always here: find any menu page, order, customer, staff member or vendor */}
                    <div className="flex min-w-0 flex-1 justify-center">
                        <QuickSearch menu={allMenuItems.filter((i, n, all) => showItem(role, i) && all.findIndex((x) => x.href === i.href) === n)} role={role} />
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <NotificationBell theme="indigo" seeAllHref="/dashboard/admin/notifications" />
                        <Link
                            href="/"
                            className="hidden h-8 items-center gap-1.5 rounded-full px-3 text-sm text-gray-600 hover:bg-gray-100 sm:inline-flex"
                        >
                            <LuStore size={15} /> Store
                        </Link>
                        <AccountMenu name={name} initials={initials} onLogout={handleLogout} />
                    </div>
                </header>

                {viewing && (
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900 sm:px-6 lg:px-8">
                        <p className="flex items-center gap-2">
                            <LuEye size={15} className="shrink-0" />
                            <span>
                                Viewing the <b className="font-semibold">{ROLE_LABEL[role || ''] || role}</b> dashboard
                                <span className="hidden text-amber-800/80 sm:inline"> — you are signed in as {ROLE_LABEL[realRole || ''] || realRole}, so anything you do still uses your own permissions.</span>
                            </span>
                        </p>
                        <button
                            type="button"
                            onClick={() => { setViewAs(null); router.push(ADMIN_ROOT); }}
                            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                        >
                            <LuArrowLeft size={13} /> Back to {ROLE_LABEL[realRole || ''] || realRole}
                        </button>
                    </div>
                )}

                <main className={`px-4 py-6 sm:px-6 lg:px-8 ${SOFT.includes(pathname.slice(ROOT.length + 1).split('/')[0]) ? 'soft-admin' : ''}`}>
                    {/* Nothing of a page this role may not open, even for a moment before the redirect. */}
                    {allowed ? children : null}
                </main>
            </div>
        </div>
    );
};

export default AdminLayout;
