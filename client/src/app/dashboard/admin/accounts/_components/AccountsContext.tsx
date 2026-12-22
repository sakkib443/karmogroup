"use client";

/**
 * The Accounts pages' shared filters (dates, sold by, vendors, the charge checkboxes), kept
 * by the Accounts layout so they stay the same while the accounts officer moves between
 * Overview, Sales, Vendor accounts and Cash & bank.
 */
import React, { createContext, useCallback, useContext, useState } from 'react';
import { START_FILTERS, type AccountsFilters } from './shared';

type Ctx = { f: AccountsFilters; set: (patch: Partial<AccountsFilters>) => void };
const AccountsCtx = createContext<Ctx | null>(null);

export function AccountsProvider({ children }: { children: React.ReactNode }) {
    const [f, setF] = useState<AccountsFilters>(START_FILTERS);
    const set = useCallback((patch: Partial<AccountsFilters>) => setF((x) => ({ ...x, ...patch })), []);
    return <AccountsCtx.Provider value={{ f, set }}>{children}</AccountsCtx.Provider>;
}

export function useAccountsFilters(): Ctx {
    const c = useContext(AccountsCtx);
    if (!c) throw new Error('useAccountsFilters needs the Accounts layout');
    return c;
}
