"use client";

/**
 * The accounts officer's home, in the look of the super admin's: today in four cards, whether
 * the books match, sales day by day beside the period's money, where the money is now, the
 * latest money in and out, and the vendors' balances. Same endpoints as the Accounts pages,
 * so the same numbers.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import {
    LuBookOpenCheck, LuChartColumn, LuCircleCheck, LuCreditCard, LuHandCoins, LuLandmark, LuShoppingCart, LuStore, LuTriangleAlert, LuWallet,
} from 'react-icons/lu';
import {
    useGetAccountsBalanceQuery, useGetAccountsDailyQuery, useGetAccountsSummaryQuery, useGetAccountsVendorsQuery, useGetCashbookQuery,
} from '@/redux/api/accountsApi';
import { Btn, cx } from '@/components/admin/ui';
import { DailyChart, Panel, Row, Shortcuts, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import { addDays, dhakaToday, fmtPeriod } from '@/app/dashboard/admin/analytics/_components/period';
import { count, fmtDhakaDate, money, plural } from '@/app/dashboard/admin/accounts/_components/format';
import { ACCOUNT_LABEL, balanceText } from '@/app/dashboard/admin/accounts/_components/shared';
import { kindName } from '@/app/dashboard/admin/accounts/_components/CashTab';

const A = '/dashboard/admin/accounts';
/** The Accounts pages' own starting choice: courier and gateway charges come off the profit. */
const COUNTED = { source: 'all', withCourier: true, withGateway: true, withCost: false } as const;
const DOT: Record<string, string> = {
    bank: '#0a7fd0', bkash: '#d6246e', nagad: '#ea7c0c', rocket: '#6d3fe0', cash: '#10b981', courier: '#9ca3af', gateway: '#64748b',
};
const LINE = 'flex items-center gap-3 border-t border-gray-100 py-3 text-sm first:border-t-0 first:pt-0 last:pb-0';

const Nothing = ({ children }: { children: React.ReactNode }) => (
    <p className="rounded-md border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500">{children}</p>
);
/** What a panel shows before its numbers: loading, or that they did not come. */
const Before = ({ failed }: { failed: boolean }) => (failed ? <Nothing>Could not load this. Refresh the page to try again.</Nothing> : <div className="h-44 animate-pulse rounded-md bg-gray-50" />);

export default function AccountsDashboard({ hello: Hello }: {
    /** The greeting every role's dashboard opens with. */
    hello: React.ComponentType<{ subtitle: React.ReactNode; actions?: React.ReactNode }>;
}) {
    const [days, setDays] = useState<7 | 30>(30);
    const [metric, setMetric] = useState<'orders' | 'revenue'>('revenue');
    const today = dhakaToday();
    const from = addDays(today, 1 - days);
    const month = addDays(today, -29);

    const { data: s, isError: salesFailed } = useGetAccountsSummaryQuery({ from: today, to: today, ...COUNTED });
    const { data: b, isError: balanceFailed } = useGetAccountsBalanceQuery({ date: today });
    const { data: d, isError: dailyFailed, isFetching } = useGetAccountsDailyQuery({ from, to: today, group: 'day', ...COUNTED });
    const { data: book, isError: bookFailed } = useGetCashbookQuery({ from: month, to: today, page: 1, limit: 6 });
    const { data: vendors, isError: vendorsFailed } = useGetAccountsVendorsQuery({ from: month, to: today, ...COUNTED });

    const val = (v: number | undefined, failed: boolean) => (failed && v === undefined ? '—' : v === undefined ? '…' : money(v));
    // Days with no sale are left out of the answer; the chart needs every day.
    const byDay = new Map((d?.periods || []).map((p) => [p.key, p]));
    const daily = Array.from({ length: days }, (_, i) => {
        const date = addDays(from, i);
        const p = byDay.get(date);
        return { date, orders: p?.orders || 0, revenue: p ? p.totals.netSale + p.totals.deliveryCharged : 0 };
    });
    const t = d?.totals;
    const orders = daily.reduce((a, x) => a + x.orders, 0);

    const unchecked = b?.unchecked.length || 0;
    const matches = !!b && b.balanced && b.difference === 0 && unchecked === 0;
    const owing = (vendors || []).filter((v) => v.balance !== 0).sort((x, y) => Math.abs(y.balance) - Math.abs(x.balance)).slice(0, 6);

    return (
        <div>
            <Hello subtitle="Sales, money and the books at a glance."
                actions={<>
                    <Btn icon={<LuLandmark size={15} />} href={`${A}/cash`}>Cash &amp; bank</Btn>
                    <Btn icon={<LuCreditCard size={15} />} href="/dashboard/admin/payments">Payments received</Btn>
                    <Btn variant="primary" icon={<LuBookOpenCheck size={15} />} href={`${A}/balance`}>Full account</Btn>
                </>} />

            <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Sold today" value={val(s && s.netSale + s.deliveryCharged, salesFailed)} tone="bg-[#d44348]" icon={<LuShoppingCart size={18} />}
                    hint={s ? `${plural(s.orders, 'sold order')} · ${plural(s.pieces, 'piece')}` : ' '} href={`${A}/sales`} />
                <TodayCard label="Received on today’s sales" value={val(s?.received, salesFailed)} tone="bg-emerald-500" icon={<LuHandCoins size={18} />}
                    hint={s ? `${money(s.due)} of today’s sales still to come` : ' '} href="/dashboard/admin/payments" />
                <TodayCard label="Money now (books)" value={val(b?.right.total, balanceFailed)} tone="bg-violet-500" icon={<LuWallet size={18} />}
                    hint="Every account, courier and gateway" href={`${A}/balance`} />
                <TodayCard label="Still to collect" value={val(b?.notInCash.stillToCollect, balanceFailed)} tone="bg-amber-500" icon={<LuBookOpenCheck size={18} />}
                    hint={b ? `Vendors owe ${money(b.notInCash.vendorOwes)}` : ' '} href={`${A}/balance`} />
            </div>

            {b && (
                <Link href={`${A}/balance`} className={cx('mb-5 flex items-center gap-2.5 rounded-md border px-4 py-3 text-sm',
                    matches ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800' : 'border-amber-200 bg-amber-50/70 text-amber-900')}>
                    {matches ? <LuCircleCheck size={17} className="shrink-0" /> : <LuTriangleAlert size={17} className="shrink-0" />}
                    {matches ? 'Every real balance matches the books.'
                        : !b.balanced ? 'The two sides of the books do not add up. Open Full account to see where.'
                            : b.difference !== 0 ? `The real balances and the books differ by ${money(Math.abs(b.difference))}. Open Full account to see where.`
                                : unchecked ? `${plural(unchecked, 'account')} ${unchecked === 1 ? 'has' : 'have'} no real balance typed yet. Open Full account to type ${unchecked === 1 ? 'it' : 'them'}.` : ''}
                </Link>
            )}

            <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title={metric === 'orders' ? 'Daily sold orders' : 'Daily sales'} description={fmtPeriod(from, today)}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Toggle value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }]} />
                            <Toggle value={metric} onChange={setMetric} options={[{ value: 'revenue', label: 'Sales' }, { value: 'orders', label: 'Orders' }]} />
                        </div>
                    }>
                    <div className={cx('transition-opacity', isFetching && 'opacity-60')}>
                        {d ? <DailyChart daily={daily} metric={metric} height={400} /> : <Before failed={dailyFailed} />}
                    </div>
                </Panel>
                <Panel title={`Last ${days} days`} description="Sales down to profit">
                    <p className="flex items-baseline gap-2">
                        <span className="text-[34px] font-semibold leading-none tracking-tight text-gray-900">{val(t && t.netSale + t.deliveryCharged, dailyFailed)}</span>
                        <span className="text-sm text-gray-500">sold{d ? ` · ${plural(orders, 'order')}` : ''}</span>
                    </p>
                    <div className="mt-4">
                        <Row label="Delivery charge (in sold)" value={val(t?.deliveryCharged, dailyFailed)} dot="#0ea5e9" />
                        <Row label="Courier cost" value={val(t && -t.courier, dailyFailed)} tone="text-gray-500" dot="#9ca3af" />
                        <Row label="Gateway cost" value={val(t && -t.gateway, dailyFailed)} tone="text-gray-500" dot="#9ca3af" />
                        <Row label="Vendor commission" value={val(t && -t.commission, dailyFailed)} tone="text-gray-500" dot="#6d3fe0" />
                        <Row label="Profit" value={val(t?.profit, dailyFailed)} tone="text-emerald-600" dot="#10b981" />
                        <Row label="Received" value={val(t?.received, dailyFailed)} dot="#0d9488" />
                        <Row label="Still to collect" value={val(t?.due, dailyFailed)} tone="text-amber-600" dot="#f59e0b" />
                    </div>
                </Panel>
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
                <Panel title="Where the money is" description="By the books, today" actions={<Btn variant="ghost" href={`${A}/balance`}>See all</Btn>}>
                    {!b ? <Before failed={balanceFailed} /> : (
                        <>
                            {b.right.accounts.map((a) => <Row key={a.account} label={a.label || ACCOUNT_LABEL[a.account]} value={money(a.system)} tone={a.system < 0 ? 'text-red-600' : undefined} dot={DOT[a.account]} />)}
                            {b.right.pending.map((p) => <Row key={p.key} label={p.label} value={money(p.amount)} tone="text-gray-500" dot={DOT[p.key]} />)}
                        </>
                    )}
                </Panel>
                <Panel title="Latest money in and out" description="Newest first, last 30 days" actions={<Btn variant="ghost" href={`${A}/cash`}>See all</Btn>}>
                    {!book ? <Before failed={bookFailed} /> : !book.movements.length ? <Nothing>No money moved in the last 30 days.</Nothing>
                        : book.movements.slice(0, 6).map((m, i) => (
                            <div key={`${m.date}-${m.kind}-${m.ref || ''}-${i}`} className={LINE}>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium text-gray-900">{kindName(m.kind)}{m.ref ? ` · ${m.ref}` : ''}</span>
                                    <span className="block truncate text-xs text-gray-500">{fmtDhakaDate(m.date)} · {ACCOUNT_LABEL[m.account] || m.account}{m.note ? ` · ${m.note}` : ''}</span>
                                </span>
                                <span className={cx('shrink-0 font-semibold tabular-nums', m.in ? 'text-emerald-600' : 'text-rose-700')}>{m.in ? `+${money(m.in)}` : `−${money(m.out)}`}</span>
                            </div>
                        ))}
                </Panel>
                <Panel title="Vendor balances" description="Who owes whom now" actions={<Btn variant="ghost" href={`${A}/vendors`}>See all</Btn>}>
                    {!vendors ? <Before failed={vendorsFailed} /> : !owing.length ? <Nothing>Every vendor is settled.</Nothing>
                        : owing.map((v) => (
                            <Link key={v.vendor} href={`${A}/vendors`} className={cx('group', LINE)}>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium text-gray-900 group-hover:text-[var(--color-primary)]">{v.name}</span>
                                    <span className="block truncate text-xs text-gray-500">{balanceText(v.balance)} · {count(v.orders)} {v.orders === 1 ? 'order' : 'orders'} in 30 days</span>
                                </span>
                                <span className={cx('shrink-0 font-semibold tabular-nums', v.balance > 0 ? 'text-amber-600' : 'text-gray-900')}>{money(Math.abs(v.balance))}</span>
                            </Link>
                        ))}
                </Panel>
            </div>

            <Shortcuts className="sm:grid-cols-3" links={[
                { href: `${A}/sales`, icon: <LuChartColumn size={18} />, label: 'Sales', note: 'What sold, day by day', color: '#d44348' },
                { href: `${A}/cash`, icon: <LuLandmark size={18} />, label: 'Cash & bank', note: 'Write expenses and transfers', color: '#0a7fd0' },
                { href: `${A}/vendors`, icon: <LuStore size={18} />, label: 'Vendor accounts', note: 'What each vendor owes', color: '#6d3fe0' },
            ]} />
        </div>
    );
}
