"use client";

/**
 * Accounts › Sales: Day by day (opens on today — each day or month a card with the products
 * sold in it and the money in / out), By product (one row per product for the period) and
 * Every line (each sold order line from MRP to profit, with Excel).
 */
import React, { Suspense, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PageHeader, Segmented } from '@/components/admin/ui';
import { useAccountsFilters } from '../_components/AccountsContext';
import ProductsTab from '../_components/ProductsTab';
import SalesDaily, { todayRange } from '../_components/SalesDaily';
import SalesByProduct from '../_components/SalesByProduct';
import OrderSheet from '../_components/OrderSheet';

type View = 'day' | 'order' | 'product' | 'lines';
const VIEWS: { value: View; label: string }[] = [
    { value: 'day', label: 'Day by day' },
    { value: 'order', label: 'By order' },
    { value: 'product', label: 'By product' },
    { value: 'lines', label: 'Every line' },
];

function Sales() {
    const { f, set } = useAccountsFilters();
    const params = useSearchParams();
    const router = useRouter();
    const path = usePathname();
    const v = params.get('view');
    const view: View = v === 'product' || v === 'lines' || v === 'order' ? v : 'day';
    // One period for all three views (opens on today), so switching view keeps it.
    const [range, setRange] = useState(todayRange);
    const setView = (next: View) => {
        const q = new URLSearchParams(params.toString());
        if (next === 'day') q.delete('view'); else q.set('view', next);
        router.replace(`${path}${q.toString() ? `?${q}` : ''}`, { scroll: false });
    };

    return (
        <div>
            <PageHeader title="Sales" subtitle="What sold, for how much, and what money came in and went out — day by day, by product or line by line."
                actions={<Segmented value={view} onChange={setView} options={VIEWS} />} />
            {view === 'day' && <SalesDaily f={f} set={set} range={range} setRange={setRange} />}
            {view === 'order' && <OrderSheet f={f} set={set} range={range} setRange={setRange} />}
            {view === 'product' && <SalesByProduct f={f} set={set} range={range} setRange={setRange} />}
            {view === 'lines' && <ProductsTab f={f} set={set} range={range} setRange={setRange} />}
        </div>
    );
}

// useSearchParams needs a Suspense boundary.
export default function Page() {
    return <Suspense fallback={null}><Sales /></Suspense>;
}
