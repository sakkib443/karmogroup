/**
 * Karmo's roles. Staff roles open the admin panel; `user` is a shopper.
 * What each one may do is written up in docs/USER-ROLES.md — keep the two in step.
 *
 *   superadmin    owner — everything
 *   admin         runs the shop; no staff/roles, no money pages
 *   manager       operations lead; orders, products (no delete), customers, reports
 *   online_sales  after confirmation: challans, memo, courier, returns
 *   agency        call centre: confirms or cancels pending orders, sends the SMS
 *   factory       scans the products out and issues each challan once
 *   accounts      accounts officer: the Accounts pages and payments received
 *   hr            job posts and applications (Career), and the staff below admin (Staff)
 *   user          customer
 */
export const ROLES = ['superadmin', 'admin', 'manager', 'online_sales', 'agency', 'factory', 'accounts', 'hr', 'user'] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: Role[] = ['superadmin', 'admin', 'manager', 'online_sales', 'agency', 'factory', 'accounts', 'hr'];

export const ROLE_LABEL: Record<Role, string> = {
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

export const isStaffRole = (role?: string): boolean => STAFF_ROLES.includes(role as Role);

/**
 * Staff roles an admin may hand out. A super admin may hand out every staff role.
 * Not `accounts`: it opens the money pages an admin does not have, so only the super admin gives it.
 */
export const ADMIN_ASSIGNABLE: Role[] = ['manager', 'online_sales', 'agency', 'factory', 'hr'];

/**
 * Staff roles HR may add and manage: the working staff. Not admins, accounts (money pages),
 * customers, or another HR member.
 */
export const HR_ASSIGNABLE: Role[] = ['manager', 'online_sales', 'agency', 'factory'];

/** May `actor` give (or take away) `role`? */
export const canAssignRole = (actor: string | undefined, role: string): boolean => {
    if (actor === 'superadmin') return ROLES.includes(role as Role);
    if (actor === 'admin') return ADMIN_ASSIGNABLE.includes(role as Role) || role === 'user';
    if (actor === 'hr') return HR_ASSIGNABLE.includes(role as Role);
    return false;
};

/**
 * May `actor` manage (edit, reset the password of, block, delete) someone who has
 * `targetRole`? The super admin manages everyone; an admin manages customers and the
 * staff below admin — never another admin or a super admin; HR the working staff (HR_ASSIGNABLE).
 */
export const canManageUser = (actor: string | undefined, targetRole: string): boolean =>
    canAssignRole(actor, targetRole);

/**
 * Route groups for authorizeRoles(). The super admin always passes, so it is never listed.
 */
export const R = {
    admin: ['admin'] as Role[],
    ops: ['admin', 'manager'] as Role[],
    orderDesk: ['admin', 'manager', 'online_sales'] as Role[],
    /** Record money that came in on an order, and print a duplicate challan or memo. Never a refund. */
    orderMoney: ['admin', 'manager', 'online_sales'] as Role[],
    confirmers: ['admin', 'manager', 'online_sales', 'agency'] as Role[],
    orderViewers: ['admin', 'manager', 'online_sales', 'agency', 'factory'] as Role[],
    scanners: ['admin', 'factory'] as Role[],
    challanIssuers: ['admin', 'manager', 'online_sales', 'factory'] as Role[],
    /** Job posts and applications. */
    hr: ['admin', 'hr'] as Role[],
    /** Add, block and delete staff accounts. Whose is checked per account (canManageUser). */
    people: ['admin', 'hr'] as Role[],
    /** Read the Staff section: list, performance, profiles, activity log. Online sales: their own team only. */
    staffViewers: ['admin', 'manager', 'hr', 'online_sales'] as Role[],
    /** The Accounts pages. An admin is not here on purpose. */
    money: ['accounts'] as Role[],
};

/**
 * The factory divisions and their challan prefixes (M1000, H1000…). Product lines carry
 * a division key; a factory member may be limited to some of them.
 */
export const DIVISIONS: { key: string; label: string; prefix: string }[] = [
    { key: 'foam', label: 'FOAM', prefix: 'F' },
    { key: 'mattress', label: 'MATTRESS', prefix: 'M' },
    { key: 'fiber_pillow', label: 'FIBER PILLOW', prefix: 'P' },
    { key: 'hometex', label: 'HOMETEX', prefix: 'H' },
    { key: 'chemicals', label: 'CHEMICALS', prefix: 'C' },
];
export const GENERAL_DIVISION = { key: 'general', label: 'GENERAL', prefix: 'G' };

/** "Fiber Pillow" / "pillow" → "fiber_pillow"; blank → "general". */
export const divisionOf = (v: unknown): string => {
    const k = String(v || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (k === 'pillow') return 'fiber_pillow';
    return k || GENERAL_DIVISION.key;
};

export const divisionMeta = (key: string) =>
    DIVISIONS.find((d) => d.key === key) || { ...GENERAL_DIVISION, key };
