"use client";

import React from 'react';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import { cx } from '@/components/admin/ui';
import { useGetAccountsSummaryQuery, type AccountsMoney, type AccountsSummary } from '@/redux/api/accountsApi';
import { fmtPeriod } from '../../analytics/_components/period';
import { AccountsFilterBar, Note, Panel, Tile, errorText, toQuery, useFilterWords, type AccountsFilters } from './shared';
import { count, fmtMonth, money, plural } from './format';
import MonthlyChart from './MonthlyChart';

type Step = { label: string; value: number; sign: '' | '+' | '−' | '='; off?: boolean; hint?: string };

function stepsOf(s: AccountsSummary, f: AccountsFilters): Step[] {
    const back = s.courierReturned;
    return [
        { label: 'MRP total', value: s.mrpTotal, sign: '' },
        { label: 'Discount from MRP', value: s.mrpDiscount, sign: '−', hint: 'our price cut, or the vendor\u2019s discount' },
        { label: 'Sale', value: s.saleTotal, sign: '=' },
        { label: 'Coupon discount', value: s.couponDiscount, sign: '−' },
        { label: 'Delivery charged', value: s.deliveryCharged, sign: '+', hint: 'paid by the customer' },
        { label: 'Courier cost', value: s.courier, sign: '−', off: !f.withCourier },
        { label: 'Payment gateway cost', value: s.gateway, sign: '−', off: !f.withGateway },
        { label: 'Vendor commission', value: s.commission, sign: '−' },
        { label: 'Profit', value: s.profit, sign: '=', hint: 'what the sales leave for Karmo' },
        // Parcels that are not sales still cost their courier charge (the cash book has it too).
        ...(back && back.amount > 0 ? [
            { label: 'Courier on returned parcels', value: back.amount, sign: '−' as const, off: !f.withCourier, hint: `${plural(back.count, 'parcel')} that ${back.count === 1 ? 'is' : 'are'} not a sale` },
            { label: 'After returned parcels', value: s.profitAfterReturned ?? s.profit, sign: '=' as const, hint: 'profit less that courier cost' },
        ] : []),
    ];
}

/** MRP → profit, one step a line. Steps whose checkbox is off are shown struck through. */
function Waterfall({ s, f }: { s: AccountsSummary; f: AccountsFilters }) {
    const steps = stepsOf(s, f);
    const top = Math.max(1, s.mrpTotal, s.saleTotal + s.deliveryCharged);
    return (
        <div className="space-y-1">
            {steps.map((st) => {
                const total = st.sign === '=' || st.sign === '';
                const w = `${Math.max(st.value ? 0.8 : 0, (Math.abs(st.value) / top) * 100)}%`;
                const bar = st.sign === '−' ? 'bg-rose-300' : st.sign === '+' ? 'bg-emerald-300' : st.label === 'Profit' || st.label === 'After returned parcels' ? (st.value < 0 ? 'bg-red-500' : 'bg-emerald-500') : 'bg-[var(--color-primary)]/70';
                return (
                    <div key={st.label} className={cx('grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_7.5rem] items-center gap-3 rounded px-2 py-1.5', total && 'bg-gray-50', st.off && 'opacity-45')}>
                        <div className="min-w-0">
                            <p className={cx('truncate text-sm', total ? 'font-semibold text-gray-900' : 'text-gray-700', st.off && 'line-through')}>
                                <span className="mr-1.5 inline-block w-3 text-center text-gray-400">{st.sign}</span>{st.label}
                            </p>
                            {st.hint && <p className="ml-[1.125rem] truncate text-[11px] text-gray-400">{st.hint}</p>}
                        </div>
                        <div className="h-2.5 rounded-sm bg-gray-100"><div className={cx('h-full rounded-sm', bar)} style={{ width: w }} /></div>
                        <p className={cx('text-right text-sm tabular-nums', total ? 'font-semibold text-gray-900' : 'text-gray-700', st.value < 0 && 'text-red-600')}>
                            {st.sign === '−' && st.value ? '−' : ''}{money(st.value)}
                        </p>
                    </div>
                );
            })}
            {(!f.withCourier || !f.withGateway) && (
                <p className="px-2 pt-1 text-[11px] text-gray-400">Struck-through steps are left out of the profit (their checkbox is off).</p>
            )}
        </div>
    );
}

const SPLIT: { key: keyof AccountsMoney; label: string }[] = [
    { key: 'orders', label: 'Orders' },
    { key: 'mrpTotal', label: 'MRP total' },
    { key: 'mrpDiscount', label: 'Discount from MRP' },
    { key: 'saleTotal', label: 'Sale' },
    { key: 'couponDiscount', label: 'Coupon discount' },
    { key: 'deliveryCharged', label: 'Delivery charged' },
    { key: 'courier', label: 'Courier cost' },
    { key: 'gateway', label: 'Gateway cost' },
    { key: 'commission', label: 'Vendor commission' },
    { key: 'profit', label: 'Profit' },
    { key: 'received', label: 'Received' },
    { key: 'due', label: 'Still to collect' },
];

function Split({ own, vendor, all }: { own: Partial<AccountsMoney>; vendor: Partial<AccountsMoney>; all: AccountsMoney }) {
    const cell = (k: keyof AccountsMoney, m: Partial<AccountsMoney>) => (k === 'orders' ? count(m[k]) : money(m[k]));
    const TH = 'border-b border-gray-200 pb-2 pl-3 text-right text-xs font-medium text-gray-500 first:pl-0 first:text-left';
    const TD = 'py-2 pl-3 text-right tabular-nums first:pl-0 first:text-left';
    return (
        <table className="w-full text-sm text-gray-700">
            <thead><tr><th className={TH}>&nbsp;</th><th className={TH}>Karmo own</th><th className={TH}>Vendors</th><th className={TH}>Total</th></tr></thead>
            <tbody>
                {SPLIT.map((r) => (
                    <tr key={r.key} className={cx('border-b border-gray-100 last:border-0', r.key === 'profit' && 'font-semibold text-gray-900')}>
                        <td className={TD}>{r.label}</td>
                        <td className={TD}>{cell(r.key, own)}</td>
                        <td className={TD}>{cell(r.key, vendor)}</td>
                        <td className={cx(TD, 'font-medium text-gray-900')}>{cell(r.key, all)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export default function OverviewTab({ f, set }: { f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void }) {
    const { data: s, isLoading, isFetching, isError, error, refetch } = useGetAccountsSummaryQuery(toQuery(f));
    const L = isLoading;
    const empty = s && !s.orders;
    const words = useFilterWords(f);

    const report = (): ReportSpec | null => {
        if (!s) return null;
        const tk = (label: string) => ({ label, type: 'money' as const });
        return {
            name: `karmo-accounts-overview-${s.from}-to-${s.to}`, title: 'Accounts overview', period: fmtPeriod(s.from, s.to), filters: words,
            cards: [
                { label: 'Sold orders', value: s.orders, type: 'num' }, { label: 'Pieces', value: s.pieces, type: 'num' }, { label: 'Sale', value: s.saleTotal, type: 'money' },
                { label: 'Profit', value: s.profit, type: 'money' }, { label: 'Received', value: s.received, type: 'money' }, { label: 'Still to collect', value: s.due, type: 'money' },
            ],
            sections: [
                { title: 'From MRP to profit', columns: [{ label: 'Step' }, tk('Amount')], rows: stepsOf(s, f).map((x) => [x.off ? `${x.label} (not taken off)` : x.label, x.sign === '−' && x.value ? -x.value : x.value]) },
                {
                    title: 'Karmo own and vendors', columns: [{ label: 'Figure' }, tk('Karmo own'), tk('Vendors'), tk('Total')],
                    rows: SPLIT.filter((x) => x.key !== 'orders').map((x) => [x.label, s.own?.[x.key] || 0, s.vendor?.[x.key] || 0, s[x.key] || 0]),
                    note: `Orders: Karmo own ${count(s.own?.orders)}, vendors ${count(s.vendor?.orders)}`,
                },
                {
                    title: 'Month by month', columns: [{ label: 'Month' }, tk('Net sale'), tk('Courier'), tk('Gateway'), tk('Commission'), tk('Profit')],
                    rows: s.monthly.map((m) => [fmtMonth(m.month, true), m.netSale, m.courier, m.gateway, m.commission, m.profit]),
                    total: ['Total', ...(['netSale', 'courier', 'gateway', 'commission', 'profit'] as const).map((k) => sumOf(s.monthly, (m) => m[k]))],
                },
            ],
            notes: [s.courierEstimatedCount > 0 && `${plural(s.courierEstimatedCount, 'order')} without the courier’s own charge yet: estimated from the rate card.`, f.withGateway && 'Gateway fees are worked out from the rates in Settings.'],
        };
    };

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <AccountsFilterBar f={f} set={set} />

            {isError && <Note tone="error" onRetry={refetch}>Could not load the accounts. {errorText(error, 'Try again in a moment.')}</Note>}
            {s && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-gray-500">{fmtPeriod(s.from, s.to)} · {plural(s.orders, 'sold order')} · {plural(s.pieces, 'piece')}</p>
                    <DownloadMenu report={report} />
                </div>
            )}
            {s && s.courierEstimatedCount > 0 && (
                <Note tone="warn">
                    Some figures are estimates:
                    {s.courierEstimatedCount > 0 && <> {plural(s.courierEstimatedCount, 'order')} without the courier&rsquo;s own charge yet (estimated from the rate card).</>}
                    {f.withGateway && <> Gateway fees are worked out from the rates in Settings.</>}
                </Note>
            )}
            {empty && <Note>No sold orders with these dates and filters.</Note>}

            <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                <Tile loading={L} label="MRP total" value={s?.mrpTotal} tone="gray" />
                <Tile loading={L} label="Discount from MRP" value={s?.mrpDiscount} tone="amber" />
                <Tile loading={L} label="Sale" value={s?.saleTotal} tone="blue" />
                <Tile loading={L} label="Coupon discount" value={s?.couponDiscount} tone="amber" />
                <Tile loading={L} label="Delivery charged" value={s?.deliveryCharged} tone="sky" />
                <Tile loading={L} label="Courier cost" value={s?.courier} tone="red" off={!f.withCourier}
                    hint={s?.courierEstimatedCount ? `${count(s.courierEstimatedCount)} estimated` : undefined} />
                <Tile loading={L} label="Gateway cost" value={s?.gateway} tone="red" off={!f.withGateway} hint="from Settings rates" />
                <Tile loading={L} label="Vendor commission" value={s?.commission} tone="violet" />
                <Tile loading={L} label="Profit" value={s?.profit} tone="green" strong hint="after the charges ticked above" />
                <Tile loading={L} label="Received" value={s?.received} tone="teal" />
                <Tile loading={L} label="Still to collect" value={s?.due} tone="amber" />
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <Panel title="From MRP to profit" description="Every taka of the sold orders, step by step">
                    {s ? <Waterfall s={s} f={f} /> : <div className="h-80 animate-pulse rounded bg-gray-50" />}
                </Panel>
                <Panel title="Karmo own and vendors" description="Website & phone orders against vendor orders">
                    {s ? <div className="overflow-x-auto"><Split own={s.own || {}} vendor={s.vendor || {}} all={s} /></div> : <div className="h-80 animate-pulse rounded bg-gray-50" />}
                </Panel>
            </div>

            <MonthlyChart months={s?.monthly || []} loading={L} />
        </div>
    );
}
