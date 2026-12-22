"use client";

/**
 * Accounts › Cash & bank: every account's opening, money in and out, the check against the
 * bank, and the hand entries (expenses, withdrawals, transfers, other income).
 * ?account=&kind= opens the movements already filtered, ?from=&to= sets the dates (links from the
 * Full account page).
 */
import React, { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/admin/ui';
import { useAccountsFilters } from '../_components/AccountsContext';
import CashTab from '../_components/CashTab';

function Cash() {
    const { f, set } = useAccountsFilters();
    const params = useSearchParams();
    const account = params.get('account') || undefined;
    const kind = params.get('kind') || undefined;
    const from = params.get('from');
    const to = params.get('to');
    useEffect(() => {
        const day = /^\d{4}-\d{2}-\d{2}$/;
        if (to && day.test(to) && from && (from === 'all' || day.test(from))) set({ range: { preset: 'custom', from, to } });
    }, [from, to, set]);
    return (
        <div>
            <PageHeader title="Cash & bank" subtitle="Bank, bKash, Nagad, Rocket, cash, and the money still with couriers and the gateway — and how it compares with the real bank balance." />
            <CashTab key={`${account || ''}-${kind || ''}`} f={f} set={set} initialAccount={account} initialKind={kind} />
        </div>
    );
}

// useSearchParams needs a Suspense boundary.
export default function Page() {
    return <Suspense fallback={null}><Cash /></Suspense>;
}
