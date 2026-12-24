"use client";

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Btn, Field, INPUT } from '@/components/admin/ui';
import { useGetAccountsSettingsQuery, useUpdateAccountsSettingsMutation, type AccountsSettings } from '@/redux/api/accountsApi';
import { Note, Panel, errorText } from './shared';

const DEFAULTS: AccountsSettings = {
    gatewayRates: { sslcommerz: 2.5, bkash: 1.5, nagad: 1.5, rocket: 1.5 },
    openingDate: '',
    openingBalances: { bank: 0, bkash: 0, nagad: 0, rocket: 0, cash: 0 },
    gatewaySettlesTo: 'bank',
    codChargePct: { pathao: 1, steadfast: 0 },
};
const COD: { key: 'pathao' | 'steadfast'; label: string }[] = [{ key: 'pathao', label: 'Pathao' }, { key: 'steadfast', label: 'Steadfast' }];
const RATES: { key: keyof AccountsSettings['gatewayRates']; label: string }[] = [
    { key: 'sslcommerz', label: 'SSLCommerz (card / online)' }, { key: 'bkash', label: 'bKash' }, { key: 'nagad', label: 'Nagad' }, { key: 'rocket', label: 'Rocket' },
];
const BALANCES: { key: keyof AccountsSettings['openingBalances']; label: string }[] = [
    { key: 'bank', label: 'Bank' }, { key: 'bkash', label: 'bKash' }, { key: 'nagad', label: 'Nagad' }, { key: 'rocket', label: 'Rocket' }, { key: 'cash', label: 'Cash' },
];

function Form({ start }: { start: AccountsSettings }) {
    const [s, setS] = useState<AccountsSettings>(start);
    const [save, { isLoading }] = useUpdateAccountsSettingsMutation();
    const num = (v: string) => (v === '' ? 0 : Number(v));
    const cod = s.codChargePct || DEFAULTS.codChargePct!;
    // An opening balance belongs to one day: without it the balance would sit on top of every old movement.
    const needsDate = !s.openingDate && BALANCES.some((b) => Number(s.openingBalances[b.key]) !== 0);
    const bad = RATES.some((r) => s.gatewayRates[r.key] < 0 || s.gatewayRates[r.key] > 20) || BALANCES.some((b) => Number.isNaN(s.openingBalances[b.key]))
        || COD.some((c) => cod[c.key] < 0 || cod[c.key] > 20) || needsDate;
    const submit = async () => {
        try { await save(s).unwrap(); toast.success('Settings saved. Every figure is worked out again.'); }
        catch (e) { toast.error(errorText(e, 'Could not save the settings.')); }
    };
    return (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Panel title="Payment gateway charges" description="Percent of the money received through each; used for the gateway cost until a real fee is stored">
                <div className="grid grid-cols-2 gap-3">
                    {RATES.map((r) => (
                        <Field key={r.key} label={`${r.label} (%)`}>
                            <input type="number" step="0.01" min={0} max={20} className={INPUT} value={s.gatewayRates[r.key]}
                                onChange={(e) => setS({ ...s, gatewayRates: { ...s.gatewayRates, [r.key]: num(e.target.value) } })} />
                        </Field>
                    ))}
                </div>
                <Field className="mt-3" label="Online payments settle to" hint="Where SSLCommerz money lands after the fee. If it stays in the gateway account, move it with Cash & bank → Add entry → Transfer (from Online gateway) when the gateway pays out">
                    <select className={INPUT} value={s.gatewaySettlesTo} onChange={(e) => setS({ ...s, gatewaySettlesTo: e.target.value as AccountsSettings['gatewaySettlesTo'] })}>
                        <option value="bank">Bank, straight away</option>
                        <option value="gateway">Stays in the gateway account</option>
                    </select>
                </Field>
            </Panel>
            <Panel title="Opening balances" description="What each account held on the opening date; movements before it are left out">
                <Field label="Opening date" required={needsDate} hint={needsDate ? 'Choose the day these balances were in the accounts' : undefined}>
                    <input type="date" className={INPUT} value={s.openingDate?.slice(0, 10) || ''} onChange={(e) => setS({ ...s, openingDate: e.target.value })} />
                </Field>
                <div className="mt-3 grid grid-cols-2 gap-3">
                    {BALANCES.map((b) => (
                        <Field key={b.key} label={`${b.label} (৳)`}>
                            <input type="number" className={INPUT} value={s.openingBalances[b.key]}
                                onChange={(e) => setS({ ...s, openingBalances: { ...s.openingBalances, [b.key]: num(e.target.value) } })} />
                        </Field>
                    ))}
                </div>
            </Panel>
            <Panel title="Courier cash-collection (COD) charge" description="Percent of the cash a courier collects; used until the courier reports its own charge on a parcel">
                <div className="grid grid-cols-2 gap-3">
                    {COD.map((c) => (
                        <Field key={c.key} label={`${c.label} (%)`}>
                            <input type="number" step="0.01" min={0} max={20} className={INPUT} value={cod[c.key]}
                                onChange={(e) => setS({ ...s, codChargePct: { ...cod, [c.key]: num(e.target.value) } })} />
                        </Field>
                    ))}
                </div>
            </Panel>
            <div className="flex justify-end xl:col-span-2">
                <Btn variant="primary" className="!rounded-md" onClick={submit} disabled={bad || isLoading}>{isLoading ? 'Saving…' : 'Save settings'}</Btn>
            </div>
        </div>
    );
}

export default function SettingsTab() {
    const { data, isLoading, isError, error, refetch } = useGetAccountsSettingsQuery();
    if (isLoading) return <div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><div className="h-72 animate-pulse rounded-md bg-gray-50" /><div className="h-72 animate-pulse rounded-md bg-gray-50" /></div>;
    if (isError) return <Note tone="error" onRetry={refetch}>Could not load the settings. {errorText(error, 'Try again in a moment.')}</Note>;
    const start: AccountsSettings = {
        ...DEFAULTS, ...data,
        gatewayRates: { ...DEFAULTS.gatewayRates, ...data?.gatewayRates },
        openingBalances: { ...DEFAULTS.openingBalances, ...data?.openingBalances },
        codChargePct: { ...DEFAULTS.codChargePct!, ...data?.codChargePct },
    };
    return <Form key={JSON.stringify(start)} start={start} />;
}
