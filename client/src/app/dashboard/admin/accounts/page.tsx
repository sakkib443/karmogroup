"use client";

/**
 * Accounts › Overview: the period's money from MRP down to profit, own sales against vendor
 * sales, and month by month. Worked out from the orders by themselves (/api/accounts/*).
 * No employee salary here, on purpose. Old links with ?tab= go to the page that replaced it.
 */
import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/admin/ui';
import { useAccountsFilters } from './_components/AccountsContext';
import OverviewTab from './_components/OverviewTab';

const OLD_TABS: Record<string, string> = { products: 'sales', vendors: 'vendors', cash: 'cash', settings: 'settings' };

function Overview() {
    const { f, set } = useAccountsFilters();
    const params = useSearchParams();
    const router = useRouter();
    const old = OLD_TABS[params.get('tab') || ''];
    useEffect(() => {
        if (!old) return;
        const q = new URLSearchParams(params.toString());
        q.delete('tab');
        router.replace(`/dashboard/admin/accounts/${old}${q.toString() ? `?${q}` : ''}`);
    }, [old, params, router]);

    return (
        <div>
            <PageHeader title="Accounts overview" subtitle="The period's money from MRP down to profit — own sales and vendor sales, worked out from the orders by themselves." />
            <OverviewTab f={f} set={set} />
        </div>
    );
}

// useSearchParams needs a Suspense boundary.
export default function Page() {
    return <Suspense fallback={null}><Overview /></Suspense>;
}
