"use client";

/** Accounts › Full account: money earned on one side, where it is now on the other — they must match. */
import React from 'react';
import { PageHeader } from '@/components/admin/ui';
import BalanceTab from '../_components/BalanceTab';

export default function Page() {
    return (
        <div>
            <PageHeader title="Full account" subtitle="Every taka earned on the left, where it is now on the right — the two sides must be equal, and the real balances must match the book." />
            <BalanceTab />
        </div>
    );
}
