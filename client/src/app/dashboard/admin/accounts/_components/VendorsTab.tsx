"use client";

import React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LuChevronRight } from 'react-icons/lu';
import { Badge, cx } from '@/components/admin/ui';
import { useGetAccountsVendorsQuery, type AccountsVendor } from '@/redux/api/accountsApi';
import { AccountsFilterBar, Note, Panel, Tile, balanceText, errorText, toQuery, type AccountsFilters } from './shared';
import { count, money } from './format';
import VendorStatementView from './VendorStatement';

const SUMS: (keyof AccountsVendor)[] = ['orders', 'pieces', 'mrpTotal', 'vendorDiscount', 'saleTotal', 'commission', 'payableToKarmo', 'courier', 'gateway', 'karmoNet', 'karmoCollected', 'owedToVendor', 'owedByVendor', 'pendingCommission', 'paidToVendor', 'receivedFromVendor', 'opening', 'periodBalance', 'closing'];

const COLS: { key: keyof AccountsVendor; label: string; hint?: string; count?: boolean }[] = [
    { key: 'orders', label: 'Orders', count: true },
    { key: 'pieces', label: 'Pieces', count: true },
    { key: 'mrpTotal', label: 'MRP' },
    { key: 'vendorDiscount', label: 'Vendor discount' },
    { key: 'saleTotal', label: 'Sale' },
    { key: 'commission', label: 'Commission', hint: 'the vendor keeps' },
    { key: 'payableToKarmo', label: 'Karmo gets', hint: 'sale − commission' },
    { key: 'courier', label: 'Courier' },
    { key: 'gateway', label: 'Gateway' },
    { key: 'karmoNet', label: 'Karmo net' },
    { key: 'karmoCollected', label: 'Karmo collected' },
    { key: 'owedByVendor', label: 'Vendor owes' },
    { key: 'receivedFromVendor', label: 'Received' },
    { key: 'owedToVendor', label: 'Karmo owes' },
    { key: 'paidToVendor', label: 'Paid' },
    { key: 'pendingCommission', label: 'Pending', hint: 'commission on money Karmo has not received yet — owed neither way' },
];
/** Balance columns: before the period, its change in the period, and the closing (= the statement's closing). */
const BAL_COLS: { key: 'opening' | 'periodBalance' | 'closing'; label: string; hint: string }[] = [
    { key: 'opening', label: 'Opening', hint: 'balance from every order and payment before the period' },
    { key: 'periodBalance', label: 'This period', hint: 'vendor owes − received − (Karmo owes − paid), in the period' },
    { key: 'closing', label: 'Closing', hint: 'opening + this period — the same as the statement’s closing balance' },
];

export const BalanceCell = ({ b }: { b: number }) => (
    <span className={cx('font-semibold', b > 0 ? 'text-emerald-700' : b < 0 ? 'text-red-600' : 'text-gray-500')}>
        {money(Math.abs(b))}<span className="block text-[11px] font-normal text-gray-500">{balanceText(b)}</span>
    </span>
);

export default function VendorsTab({ f, set }: { f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void }) {
    const params = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const open = params.get('vendor');
    const q = toQuery({ ...f, source: 'vendor' });
    const { data = [], isLoading, isFetching, isError, error, refetch } = useGetAccountsVendorsQuery(q);

    const show = (id: string | null) => {
        const s = new URLSearchParams(params.toString());
        if (id) s.set('vendor', id); else s.delete('vendor');
        router.replace(`${pathname}?${s}`, { scroll: false });
    };

    if (open) return <VendorStatementView id={open} f={f} set={set} onBack={() => show(null)} name={data.find((v) => v.vendor === open)?.name} />;

    const total = SUMS.reduce((a, k) => ({ ...a, [k]: data.reduce((s, v) => s + (Number(v[k]) || 0), 0) }), {} as Record<string, number>);
    const TH = 'whitespace-nowrap px-3 py-2.5 text-right text-xs font-semibold text-gray-700 first:text-left';
    const TD = 'whitespace-nowrap px-3 py-2.5 text-right text-sm tabular-nums text-gray-700 first:text-left';

    return (
        <div>
            <AccountsFilterBar f={f} set={set} checks={false} sourceFilter={false} />
            {isError && <Note tone="error" onRetry={refetch}>Could not load the vendors. {errorText(error, 'Try again in a moment.')}</Note>}

            <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-5">
                <Tile loading={isLoading} label="Vendor sales" value={total.saleTotal} tone="blue" hint={`${count(total.orders)} orders`} />
                <Tile loading={isLoading} label="Commission (vendors keep)" value={total.commission} tone="violet" />
                <Tile loading={isLoading} label="Karmo net from vendors" value={total.karmoNet} tone="green" />
                <Tile loading={isLoading} label="Pending commission" value={total.pendingCommission} tone="gray" hint="money not received yet" />
                <Tile loading={isLoading} label={total.closing >= 0 ? 'Vendors owe Karmo (net)' : 'Karmo owes vendors (net)'} value={Math.abs(total.closing || 0)} tone={total.closing >= 0 ? 'teal' : 'red'} strong hint="closing balance, all time up to the end date" />
            </div>

            <Panel title="Each vendor" description="Click a vendor for its statement — the same figures as its challans, with payments and a running balance">
                <div className={cx('-mx-4 overflow-x-auto transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className={TH}>Vendor</th>
                                {COLS.map((c) => <th key={c.key} className={TH} title={c.hint}>{c.label}</th>)}
                                {BAL_COLS.map((c) => <th key={c.key} className={TH} title={c.hint}>{c.label}</th>)}
                                <th className={TH} />
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? Array.from({ length: 4 }).map((_, i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={COLS.length + BAL_COLS.length + 2} className="px-3 py-3"><div className="h-4 animate-pulse rounded bg-gray-100" /></td></tr>
                            )) : !data.length ? (
                                <tr><td colSpan={COLS.length + BAL_COLS.length + 2} className="px-4 py-14 text-center text-sm text-gray-500">{isError ? 'Nothing to show — the vendors did not load.' : 'No vendor orders with these dates.'}</td></tr>
                            ) : data.map((v) => (
                                <tr key={v.vendor} onClick={() => show(v.vendor)} className="cursor-pointer border-t border-gray-100 hover:bg-gray-50/70">
                                    <td className={cx(TD, 'font-semibold text-gray-900')}>
                                        {v.name} {v.isDeleted && <Badge tone="gray" className="ml-1">removed</Badge>}
                                    </td>
                                    {COLS.map((c) => <td key={c.key} className={TD}>{c.count ? count(v[c.key] as number) : money(v[c.key] as number)}</td>)}
                                    {BAL_COLS.map((c) => <td key={c.key} className={TD}><BalanceCell b={v[c.key]} /></td>)}
                                    <td className={cx(TD, 'text-gray-400')}><LuChevronRight size={16} /></td>
                                </tr>
                            ))}
                        </tbody>
                        {data.length > 1 && (
                            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold">
                                <tr>
                                    <td className={cx(TD, 'text-gray-900')}>Total</td>
                                    {COLS.map((c) => <td key={c.key} className={cx(TD, 'text-gray-900')}>{c.count ? count(total[c.key]) : money(total[c.key])}</td>)}
                                    {BAL_COLS.map((c) => <td key={c.key} className={TD}><BalanceCell b={total[c.key]} /></td>)}
                                    <td />
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </Panel>
            <p className="mt-2 text-xs text-gray-500">
                Vendor collected: the order was marked paid with no courier booking, no online payment and no advance — the vendor owes Karmo the sale less its commission.
                Otherwise Karmo collected (its courier, online or advance money) and owes the vendor its commission on the money received; the rest stays pending until it comes in.
                Staff can change who collected on the order page.
            </p>
        </div>
    );
}
