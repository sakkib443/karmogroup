"use client";

/** Accounts (super admin; Payments received also for managers): one filter set for every page. */
import React from 'react';
import { AccountsProvider } from './_components/AccountsContext';

export default function AccountsLayout({ children }: { children: React.ReactNode }) {
    return <AccountsProvider>{children}</AccountsProvider>;
}
