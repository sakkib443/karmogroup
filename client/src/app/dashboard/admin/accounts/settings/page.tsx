"use client";

/** Accounts › Settings: gateway charge rates, the opening date and opening balances. */
import React from 'react';
import { PageHeader } from '@/components/admin/ui';
import SettingsTab from '../_components/SettingsTab';

export default function Page() {
    return (
        <div>
            <PageHeader title="Accounts settings" subtitle="Set once: payment gateway charges, the date the books start, and the balances on that day." />
            <SettingsTab />
        </div>
    );
}
