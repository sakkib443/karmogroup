// Who may open which admin page, and which order actions each role gets. The server
// enforces the same rules (backend constants/roles.ts + modules/order/order.desk.ts);
// this keeps the menu, the pages and the buttons in step with it.
// The plain-language version is docs/USER-ROLES.md.
//
//   superadmin    owner — everything
//   admin         runs the shop; no money pages (Accounts, Courier payouts), no Roles
//   manager       operations lead: orders, products (no delete), customers, reports
//   online_sales  after confirmation: challans, memo, courier, returns
//   agency        call centre: confirms / cancels pending orders, sends the SMS
//   factory       sees confirmed orders and downloads their challans, no prices
//   accounts      accounts officer: the Accounts pages and payments received
//   hr            job posts and applications (Career), and the staff below admin (Staff)

export type StaffRole = 'superadmin' | 'admin' | 'manager' | 'online_sales' | 'agency' | 'factory' | 'accounts' | 'hr';

export const STAFF_ROLES: StaffRole[] = ['superadmin', 'admin', 'manager', 'online_sales', 'agency', 'factory', 'accounts', 'hr'];

export const ADMIN_ROOT = '/dashboard/admin';
/** The same panel at the super admin's own address (rewritten in next.config). */
export const SUPER_ADMIN_ROOT = '/dashboard/super-admin';

const isUnder = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

/** Is this address inside the admin panel, under either name? */
export const isPanelPath = (path: string): boolean => isUnder(path, ADMIN_ROOT) || isUnder(path, SUPER_ADMIN_ROOT);

/** /dashboard/super-admin/orders → /dashboard/admin/orders: the form the menu and the rules use. */
export const toAdminPath = (path: string): string =>
    (isUnder(path, SUPER_ADMIN_ROOT) ? ADMIN_ROOT + path.slice(SUPER_ADMIN_ROOT.length) : path);

/** The address this role sees for a panel page: super-admin for the super admin, admin for the rest. */
export const panelPath = (role: string | undefined, path: string): string => {
    const plain = toAdminPath(path);
    return role === 'superadmin' && isUnder(plain, ADMIN_ROOT) ? SUPER_ADMIN_ROOT + plain.slice(ADMIN_ROOT.length) : plain;
};

export const ROLE_LABEL: Record<string, string> = {
    superadmin: 'Super Admin',
    admin: 'Admin',
    manager: 'Manager',
    online_sales: 'Online Sales',
    agency: 'Agency',
    factory: 'Factory',
    accounts: 'Accounts',
    hr: 'HR',
    user: 'Customer',
};

/** One line per role, for staff screens. */
export const ROLE_HINT: Record<StaffRole, string> = {
    superadmin: 'The owner: everything, including money, every staff account and deleting users.',
    admin: 'Runs the shop; adds, edits, blocks and deletes customers and staff below admin. No money pages.',
    manager: 'Operations lead: the whole order flow, products (no delete), customers, reviews and reports.',
    online_sales: 'Takes phone and walk-in orders, then challans and memo, courier booking and returns.',
    agency: 'Calls new customers: confirms or cancels pending orders and sends the SMS. Nothing else.',
    factory: 'Sees confirmed orders of their divisions and downloads the challans. Sees no prices.',
    accounts: 'Keeps the books: every Accounts page and payments received. Cannot delete a record or change opening balances.',
    hr: 'Runs hiring and looks after the staff: job posts, applications, staff accounts and what each person did.',
};

/** What each role can do, as a short list for the Roles page. */
export const ROLE_ACCESS: Record<StaffRole, string[]> = {
    superadmin: [
        'Everything in the admin panel',
        'Money: Accounts overview, Courier payouts',
        'Users: add, edit, reset the password of, block and delete anyone (other super admins too)',
        'Every staff account, including who may see the money pages',
        'Duplicate memos',
    ],
    admin: [
        'The whole order flow, products (with delete), approvals, coupons, customers',
        'Payments, payment setup and refunds; store and shipping settings, site content, career',
        'Fraud check: mark orders fake or genuine, block a phone or IP',
        'Users: add, edit, reset the password of, block and delete customers, managers, online sales, agency, factory and HR members',
        'Duplicate memos, with a reason',
        'Not: Accounts, Courier payouts; cannot touch other admins or super admins',
    ],
    manager: [
        'Orders: add by hand (phone / walk-in), confirm, cancel, the whole flow to delivery, returns, courier, SMS',
        'Products: add and edit (no delete), reviews, inquiries',
        'Fraud check: mark orders fake or genuine, block a phone or IP',
        'Payments: mark an order paid, take an advance, see the report and each try to pay (no refunds)',
        'Download challans, issue the memo; print a duplicate memo with a reason',
        'Customers, sales reports, staff activity',
        'Not: settings, coupons, refunds, changing staff, money pages or accounts entries',
    ],
    online_sales: [
        'Every order, start to finish: add by hand, confirm, cancel, edit, move to any step, export',
        'Discounts and prices on an order; mark it paid or take an advance',
        'Download challans, issue the memo; print a duplicate memo with a reason',
        'Courier: book with Pathao / Steadfast, follow parcels, receive returns',
        'Inquiries, SMS',
        'Fraud check: mark orders fake or genuine, block a phone or IP',
        'Staff: their own team only — who did how much, every change and when',
        'Not: deleting an order (nobody can), refunds, products, customers list, money pages, settings',
    ],
    agency: [
        'Pending orders only: call the customer, then Confirm or Cancel (with a reason)',
        'Send SMS to the customer in one click',
        'Their own confirmations and cancellations for today',
        'Nothing else — no other menu, no exports',
    ],
    factory: [
        'Confirmed orders of their divisions — names, sizes and quantities, no prices',
        'Download the challans of those orders',
        'Not: pending orders, money, courier, any other menu, duplicates',
    ],
    accounts: [
        'Accounts: overview, full account, sales, vendor accounts, cash & bank',
        'Write expenses, transfers, vendor payments and the real balances',
        'Payments received from customers (see only, no refunds)',
        'Not: deleting a money record, opening balances and rates (super admin only), orders, products, staff',
    ],
    hr: [
        'Job posts: write, publish, close, copy and delete',
        'Applications: read CVs, rate, note, move from new to hired, export',
        'Staff: everyone, their performance, history and the activity log',
        'Add, edit, reset the password of, block and delete managers, online sales, agency and factory members',
        'Not: accounts of admins, accounts officers or other HR members; orders, products, customers, money pages, settings',
    ],
};

/* ─── Pages ──────────────────────────────────────────────── */

/** Pages only the super admin opens. */
const SUPERADMIN_ONLY = ['/accounts', '/investors', '/suppliers', '/purchases', '/marketing', '/roles', '/staff/roles'];

/** Everything each role below admin may open (and nothing else). '/' is the Dashboard. */
const ROLE_PAGES: Record<string, string[]> = {
    manager: ['/', '/counters', '/orders', '/incomplete-orders', '/returns', '/sent-returned', '/courier', '/fraud-check', '/sms', '/products', '/reviews', '/customers', '/inquiries', '/analytics', '/compare', '/staff', '/payments', '/notifications', '/profile'],
    online_sales: ['/', '/orders', '/incomplete-orders', '/returns', '/sent-returned', '/courier', '/fraud-check', '/sms', '/inquiries', '/staff', '/notifications', '/profile'],
    agency: ['/', '/orders', '/sms', '/notifications', '/profile'],
    factory: ['/', '/orders', '/notifications', '/profile'],
    accounts: ['/', '/accounts', '/payments', '/notifications', '/profile'],
    hr: ['/', '/jobs', '/staff', '/notifications', '/profile'],
};
/** …except these, inside their pages. */
const ROLE_BLOCKED: Record<string, string[]> = {
    manager: ['/products/moderation', '/staff/roles'],
    online_sales: ['/staff/roles'],
    agency: ['/orders/new'],
    factory: ['/orders/new'],
    accounts: ['/accounts/settings'],
    hr: ['/staff/roles'],
};

/** Works in the admin panel (as opposed to a shopper). */
export const isStaffRole = (role?: string): boolean => STAFF_ROLES.includes(role as StaffRole);

/** Where each role lands in the admin panel: the Dashboard, which differs by role. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const homeFor = (_role?: string): string => ADMIN_ROOT;

const under = (path: string, prefixes: string[]) =>
    prefixes.some((p) => (p === '/' ? path === '/' : path === p || path.startsWith(`${p}/`)));

/** May this role open this admin path? (path = full pathname, e.g. /dashboard/admin/orders/123) */
export function canOpen(role: string | undefined, address: string): boolean {
    const pathname = toAdminPath(address);
    if (role === 'superadmin') return true;
    if (!pathname.startsWith(ADMIN_ROOT)) return true;
    const rel = pathname.slice(ADMIN_ROOT.length) || '/';
    if (role === 'admin') return !under(rel, SUPERADMIN_ONLY);
    const pages = role ? ROLE_PAGES[role] : undefined;
    if (!pages) return false;
    return under(rel, pages) && !under(rel, ROLE_BLOCKED[role!] || []);
}

/* ─── Managing accounts ──────────────────────────────────── */

/** Every role an account can have, staff first, then the customer. */
export const ALL_ROLES = [...STAFF_ROLES, 'user'] as const;

/**
 * Roles `me` may give — and so the accounts `me` may manage (edit, reset the password,
 * block, delete). The super admin: everyone. An admin: customers and the staff below
 * admin, except Accounts (it opens money pages an admin does not have). HR: the working staff. Mirrors backend constants/roles.ts (canAssignRole / canManageUser).
 */
export const assignableRoles = (me?: string): string[] =>
    me === 'superadmin' ? [...ALL_ROLES]
        : me === 'admin' ? ['manager', 'online_sales', 'agency', 'factory', 'hr', 'user']
            : me === 'hr' ? ['manager', 'online_sales', 'agency', 'factory']
                : [];

export const canManageUser = (me: string | undefined, targetRole?: string): boolean =>
    !!targetRole && assignableRoles(me).includes(targetRole);

/* ─── Order actions ──────────────────────────────────────── */

const ACTIONS = {
    confirm: ['superadmin', 'admin', 'manager', 'online_sales', 'agency'],
    sms: ['superadmin', 'admin', 'manager', 'online_sales', 'agency'],
    note: ['superadmin', 'admin', 'manager', 'online_sales', 'agency', 'factory'],
    editOrder: ['superadmin', 'admin', 'manager', 'online_sales'],
    createOrder: ['superadmin', 'admin', 'manager', 'online_sales'],
    issueMemo: ['superadmin', 'admin', 'manager', 'online_sales'],
    viewPapers: ['superadmin', 'admin', 'manager', 'online_sales', 'factory'],
    reprint: ['superadmin', 'admin', 'manager', 'online_sales'],
    courier: ['superadmin', 'admin', 'manager', 'online_sales'],
    /** Mark an order paid, record an advance. */
    payment: ['superadmin', 'admin', 'manager', 'online_sales'],
    /** Which marketplace sold an order, and its vendor challan. */
    vendor: ['superadmin', 'admin', 'manager', 'online_sales'],
    /** Ask the gateway again, and send a customer's money back. */
    refund: ['superadmin', 'admin'],
    /** Cut a price or give a discount by hand. */
    discount: ['superadmin', 'admin', 'manager', 'online_sales'],
    /** Work a vendor's figures out again. */
    vendorTerms: ['superadmin', 'admin'],
    /** Read every attempt to pay an order. */
    paymentAttempts: ['superadmin', 'admin', 'manager', 'online_sales'],
    /** Judge an order fake or genuine; block a phone or IP. */
    fraud: ['superadmin', 'admin', 'manager', 'online_sales'],
    export: ['superadmin', 'admin', 'manager', 'online_sales'],
    seeMoney: ['superadmin', 'admin', 'manager', 'online_sales', 'agency'],
    seeCost: ['superadmin', 'admin'],
    bulkStatus: ['superadmin', 'admin', 'manager', 'online_sales'],
} as const;

export type OrderAction = keyof typeof ACTIONS;

/** May this role do this to orders? Mirrors the server. */
export const can = (role: string | undefined, action: OrderAction): boolean =>
    !!role && (ACTIONS[action] as readonly string[]).includes(role);

const STEPS: Record<string, Record<string, string[]>> = {
    agency: { pending: ['confirmed', 'cancelled', 'hold'], hold: ['pending', 'confirmed', 'cancelled'] },
};

/** Before the goods leave the factory: a manager or online sales may still cancel. */
const STILL_HERE = ['pending', 'hold', 'confirmed', 'factory'];

/** The statuses this role may move an order to from `from` (the server checks again). */
/**
 * The owner's flow (31 Dec 2026), one step at a time: the next step shows only once the one before
 * it is done. Pending → Order Confirmed → Order Placed → Book a Courier → Shipped → Delivered;
 * Payment Done comes by itself (the money is in); Cancelled before the goods leave, Returned after.
 * Shipped and Delivered usually come by themselves from the courier; they stay here for a courier
 * that does not report.
 */
const FLOW: Record<string, string[]> = {
    pending: ['confirmed', 'hold', 'cancelled'],
    hold: ['pending', 'confirmed', 'cancelled'],
    confirmed: ['factory', 'hold', 'cancelled'],
    factory: ['courier_entry', 'hold', 'cancelled'],
    challan_ready: ['shipped', 'delivered', 'cancelled'],
    courier_entry: ['shipped', 'delivered', 'cancelled'],
    shipped: ['delivered', 'returned'],
    delivered: ['returned', 'refunded'],
    returned: ['refunded'],
    cancelled: ['pending'],
    refunded: [],
};

export function nextStatuses(role: string | undefined, from: string, all: string[]): string[] {
    if (!role) return [];
    const flow = (s: string) => s !== from && (FLOW[from] ?? all).includes(s);
    if (role === 'superadmin' || role === 'admin') return all.filter(flow);
    if (role === 'manager' || role === 'online_sales') return all.filter((s) => flow(s) && s !== 'refunded' && (s !== 'cancelled' || STILL_HERE.includes(from)));
    return STEPS[role]?.[from] || [];
}
