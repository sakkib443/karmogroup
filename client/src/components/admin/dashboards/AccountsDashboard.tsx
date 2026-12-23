"use client";

/**
 * The accounts officer's home: today's sales and money, whether the books match the real
 * balances, and the five Accounts pages. Same endpoints as Accounts, so the same numbers.
 */
import React from 'react';
import Link from 'next/link';
import { LuBookOpenCheck, LuChartColumn, LuCreditCard, LuLandmark, LuStore, LuCircleCheck, LuTriangleAlert } from 'react-icons/lu';
import { useGetAccountsBalanceQuery, useGetAccountsSummaryQuery } from '@/redux/api/accountsApi';
import { PageHeader, cx, taka } from '@/components/admin/ui';
import { dhakaToday } from '@/app/dashboard/admin/analytics/_components/period';

const A = '/dashboard/admin/accounts';
const PAGES = [
    { href: `${A}/balance`, icon: LuBookOpenCheck, label: 'Full account', note: 'Money earned against where it is now' },
    { href: `${A}/sales`, icon: LuChartColumn, label: 'Sales', note: 'What sold, day by day' },
    { href: `${A}/cash`, icon: LuLandmark, label: 'Cash & bank', note: 'Write expenses and transfers' },
    { href: `${A}/vendors`, icon: LuStore, label: 'Vendor accounts', note: 'What each vendor owes' },
    { href: '/dashboard/admin/payments', icon: LuCreditCard, label: 'Payments received', note: 'Every customer payment' },
];

export default function AccountsDashboard() {
    const today = dhakaToday();
    const { data: s, isError: salesFailed } = useGetAccountsSummaryQuery({ from: today, to: today, source: 'all', withCourier: true, withGateway: true, withCost: false });
    const { data: b, isError: balanceFailed } = useGetAccountsBalanceQuery({ date: today });
    const show = (v: number | undefined, failed: boolean) => (failed ? 'Not loaded' : v === undefined ? '…' : taka(v));
    const tiles = [
        { label: 'Sold today', value: show(s && s.netSale + s.deliveryCharged, salesFailed), tone: 'bg-sky-50/60' },
        { label: 'Received on today’s sales', value: show(s?.received, salesFailed), tone: 'bg-emerald-50/60' },
        { label: 'Money in hand (books)', value: show(b?.right.total, balanceFailed), tone: 'bg-gray-50' },
        { label: 'Still to collect', value: show(b?.notInCash.stillToCollect, balanceFailed), tone: 'bg-amber-50/60' },
    ];
    const unchecked = b?.unchecked.length || 0;
    const matches = !!b && b.difference === 0 && unchecked === 0;
    return (
        <div>
            <PageHeader title="Accounts Dashboard" subtitle="Today’s sales and money, and whether the books match the real balances." />
            <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {tiles.map((t) => (
                    <div key={t.label} className={cx('rounded-md border border-gray-200/80 p-3.5', t.tone)}>
                        <p className="text-xs font-medium text-gray-600">{t.label}</p>
                        <p className="mt-1 text-lg font-semibold tabular-nums text-gray-900">{t.value}</p>
                    </div>
                ))}
            </div>
            {b && (
                <Link href={`${A}/balance`} className={cx('mb-4 flex items-center gap-2.5 rounded-md border px-3.5 py-3 text-sm',
                    matches ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800' : 'border-amber-200 bg-amber-50/70 text-amber-900')}>
                    {matches ? <LuCircleCheck size={17} className="shrink-0" /> : <LuTriangleAlert size={17} className="shrink-0" />}
                    {matches ? 'Every real balance matches the books.'
                        : b.difference !== 0 ? `The real balances and the books differ by ${taka(Math.abs(b.difference))}. Open Full account to see where.`
                            : `${unchecked} account${unchecked === 1 ? ' has' : 's have'} no real balance typed yet. Open Full account to type them.`}
                </Link>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PAGES.map((p) => (
                    <Link key={p.href} href={p.href} className="flex items-center gap-3 rounded-md border border-gray-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-gray-300">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gray-50 text-[var(--color-primary)]"><p.icon size={17} /></span>
                        <span className="min-w-0"><span className="block text-sm font-semibold text-gray-900">{p.label}</span><span className="block truncate text-xs text-gray-500">{p.note}</span></span>
                    </Link>
                ))}
            </div>
        </div>
    );
}
