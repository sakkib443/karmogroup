"use client";

/** Accounts › Vendor accounts: each vendor's balance; one vendor's statement opens with ?vendor=. */
import React, { Suspense } from 'react';
import { PageHeader } from '@/components/admin/ui';
import { useAccountsFilters } from '../_components/AccountsContext';
import VendorsTab from '../_components/VendorsTab';

function Vendors() {
    const { f, set } = useAccountsFilters();
    return (
        <div>
            <PageHeader title="Vendor accounts" subtitle="What each vendor sold, its commission, who owes whom, and the payments between you — the same figures as the vendor challans." />
            <VendorsTab f={f} set={set} />
        </div>
    );
}

// useSearchParams (inside) needs a Suspense boundary.
export default function Page() {
    return <Suspense fallback={null}><Vendors /></Suspense>;
}
