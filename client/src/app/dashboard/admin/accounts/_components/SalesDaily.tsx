"use client";

/**
 * Accounts › Sales › Day by day: each day (or month) as a card — orders, pieces, sale, total
 * value, received, still to collect and the money that came in / went out that day — with the
 * products sold inside it. Opens on today. Backend: GET /accounts/daily.
 */
import React, { useMemo, useState } from 'react';
import { LuChevronDown, LuChevronRight } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import { Badge, Segmented, cx } from '@/components/admin/ui';
import { useGetAccountsDailyQuery, type AccountsPeriod, type AccountsProductRow } from '@/redux/api/accountsApi';
import { addDays, bucketLabel, dhakaToday, fmtPeriod } from '../../analytics/_components/period';
import type { RangeState } from '../../analytics/_components/RangeBar';
import { ACCOUNT_LABEL, AccountsFilterBar, Note, Tile, errorText, toQuery, useFilterWords, type AccountsFilters } from './shared';
import { count, money, plural } from './format';

type Group = 'day' | 'month';

/** Bangladesh weeks start on Saturday. */
const weekStart = (t: string) => addDays(t, -((new Date(`${t}T00:00:00Z`).getUTCDay() + 1) % 7));
const monthStart = (t: string) => `${t.slice(0, 8)}01`;

/** Sales' one set of periods, the same on Day by day, By product and Every line. */
const DAY_PRESETS: { key: string; label: string; range: () => { from: string; to: string } }[] = [
    { key: 'today', label: 'Today', range: () => { const t = dhakaToday(); return { from: t, to: t }; } },
    { key: 'yesterday', label: 'Yesterday', range: () => { const y = addDays(dhakaToday(), -1); return { from: y, to: y }; } },
    { key: 'week', label: 'This week', range: () => { const t = dhakaToday(); return { from: weekStart(t), to: t }; } },
    { key: 'month', label: 'This month', range: () => { const t = dhakaToday(); return { from: monthStart(t), to: t }; } },
    {
        key: 'lastMonth', label: 'Last month', range: () => {
            const end = addDays(monthStart(dhakaToday()), -1);
            return { from: monthStart(end), to: end };
        },
    },
    { key: 'custom', label: 'Custom', range: () => { const t = dhakaToday(); return { from: monthStart(t), to: t }; } },
    { key: 'all', label: 'All time', range: () => ({ from: 'all', to: dhakaToday() }) },
];

export const todayRange = (): RangeState => ({ preset: 'today', ...DAY_PRESETS[0].range() });

/** Today, Yesterday, This week, This month, Last month, Custom (the two dates), All time. */
export function SalesRangeBar({ value, onChange, extra }: { value: RangeState; onChange: (v: RangeState) => void; extra?: React.ReactNode }) {
    const DATE = 'h-8 min-w-0 flex-1 rounded-md border border-gray-200 bg-white px-3 text-xs text-gray-700 outline-none focus:border-[var(--color-primary)] sm:w-36 sm:flex-none';
    const from = value.from === 'all' ? '' : value.from;
    const pick = (key: string) => {
        const p = DAY_PRESETS.find((x) => x.key === key)!;
        // Custom keeps the dates on screen and lets them be changed.
        if (key === 'custom') onChange({ preset: 'custom', from: from || p.range().from, to: value.to || p.range().to });
        else onChange({ preset: key, ...p.range() });
    };
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {DAY_PRESETS.map((p) => (
                <button key={p.key} type="button" onClick={() => pick(p.key)}
                    className={cx('h-8 rounded-md px-3 text-xs font-semibold transition',
                        value.preset === p.key ? 'bg-[var(--color-primary)] text-white' : 'text-gray-600 hover:bg-gray-100')}>
                    {p.label}
                </button>
            ))}
            <span className="flex w-full min-w-0 items-center gap-1.5 sm:ml-1 sm:w-auto">
                <input type="date" aria-label="From" value={from} max={value.to} className={DATE}
                    onChange={(e) => e.target.value && onChange({ preset: 'custom', from: e.target.value, to: value.to })} />
                <span className="text-gray-300">–</span>
                <input type="date" aria-label="To" value={value.to} min={from || undefined} max={dhakaToday()} className={DATE}
                    onChange={(e) => e.target.value && onChange({ preset: 'custom', from: value.from === 'all' ? e.target.value : value.from, to: e.target.value })} />
            </span>
            {extra && <div className="ml-auto">{extra}</div>}
        </div>
    );
}

const TH = 'whitespace-nowrap px-3 py-2 text-xs font-semibold text-gray-600';
const TD = 'px-3 py-2 text-sm text-gray-700';
const NUM = 'whitespace-nowrap text-right tabular-nums';

export const soldBy = (r: Pick<AccountsProductRow, 'source' | 'vendorName'>) => (r.source === 'vendor'
    ? <Badge tone="purple">{r.vendorName || 'Vendor'}</Badge> : <Badge tone="blue">Karmo</Badge>);

function ProductTable({ p, offCourier, offGateway }: { p: AccountsPeriod; offCourier: boolean; offGateway: boolean }) {
    const t = p.totals;
    const grey = (off: boolean) => (off ? 'text-gray-400' : '');
    if (!p.products.length) return <p className="px-4 py-5 text-sm text-gray-500">No product sold — only money moved this {p.key.length === 7 ? 'month' : 'day'}.</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead className="bg-gray-50/80"><tr>
                    <th className={cx(TH, 'text-left')}>Product · size</th>
                    <th className={cx(TH, 'text-left')}>Sold by</th>
                    <th className={cx(TH, 'text-right')}>Qty</th>
                    <th className={cx(TH, 'text-right')}>MRP</th>
                    <th className={cx(TH, 'text-right')}>Discount</th>
                    <th className={cx(TH, 'text-right')}>Sale</th>
                    <th className={cx(TH, 'text-right')}>Coupon</th>
                    <th className={cx(TH, 'text-right')}>Courier</th>
                    <th className={cx(TH, 'text-right')}>Gateway</th>
                    <th className={cx(TH, 'text-right')}>Commission</th>
                    <th className={cx(TH, 'text-right')}>Profit</th>
                </tr></thead>
                <tbody>
                    {p.products.map((r, i) => (
                        <tr key={`${r.product}-${r.size || ''}-${r.vendorName || r.source}-${i}`} className="border-t border-gray-100">
                            <td className={TD}>
                                <span className="text-gray-900">{r.product}</span>
                                {r.size && <span className="text-gray-500"> · {r.size}</span>}
                            </td>
                            <td className={TD}>{soldBy(r)}</td>
                            <td className={cx(TD, NUM)}>{count(r.qty)}</td>
                            <td className={cx(TD, NUM)}>{money(r.mrpTotal)}</td>
                            <td className={cx(TD, NUM)}>{money(r.mrpDiscount)}</td>
                            <td className={cx(TD, NUM)}>{money(r.saleTotal)}</td>
                            <td className={cx(TD, NUM)}>{money(r.couponShare)}</td>
                            <td className={cx(TD, NUM, grey(offCourier))}>{money(r.courierShare)}</td>
                            <td className={cx(TD, NUM, grey(offGateway))}>{money(r.gatewayShare)}</td>
                            <td className={cx(TD, NUM)}>{money(r.commission)}</td>
                            <td className={cx(TD, NUM, 'font-semibold', r.profit < 0 ? 'text-red-600' : 'text-gray-900')}>{money(r.profit)}</td>
                        </tr>
                    ))}
                </tbody>
                <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900">
                    <tr>
                        <td className={TD} colSpan={2}>Total{t.deliveryCharged ? <span className="ml-1 text-xs font-normal text-gray-500">(profit includes {money(t.deliveryCharged)} delivery charged)</span> : null}</td>
                        <td className={cx(TD, NUM)}>{count(p.pieces)}</td>
                        <td className={cx(TD, NUM)}>{money(t.mrpTotal)}</td>
                        <td className={cx(TD, NUM)}>{money(t.mrpDiscount)}</td>
                        <td className={cx(TD, NUM)}>{money(t.saleTotal)}</td>
                        <td className={cx(TD, NUM)}>{money(t.couponDiscount)}</td>
                        <td className={cx(TD, NUM, offCourier && 'font-normal text-gray-400')}>{money(t.courier)}</td>
                        <td className={cx(TD, NUM, offGateway && 'font-normal text-gray-400')}>{money(t.gateway)}</td>
                        <td className={cx(TD, NUM)}>{money(t.commission)}</td>
                        <td className={cx(TD, NUM, t.profit < 0 && 'text-red-600')}>{money(t.profit)}</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}

function Fig({ label, value, tone }: { label: string; value: number; tone?: 'green' | 'red' | 'amber' | 'strong' }) {
    return (
        <div className="min-w-[6.5rem]">
            <p className="text-[11px] text-gray-500">{label}</p>
            <p className={cx('text-sm font-semibold tabular-nums',
                tone === 'green' ? 'text-emerald-700' : tone === 'red' ? 'text-rose-700' : tone === 'amber' ? 'text-amber-700' : 'text-gray-900',
                tone === 'strong' && 'text-[15px]', value < 0 && 'text-red-600')}>{money(value)}</p>
        </div>
    );
}

function PeriodCard({ p, group, open, toggle, offCourier, offGateway }: {
    p: AccountsPeriod; group: Group; open: boolean; toggle: () => void; offCourier: boolean; offGateway: boolean;
}) {
    const title = p.label || bucketLabel(p.key, group, true);
    const byAccount = (p.money?.byAccount || []).filter((a) => a.in || a.out);
    return (
        <section className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <button type="button" onClick={toggle} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-left hover:bg-gray-50/60">
                <div className="flex min-w-[12rem] items-center gap-2">
                    {open ? <LuChevronDown size={16} className="text-gray-400" /> : <LuChevronRight size={16} className="text-gray-400" />}
                    <div>
                        <p className="text-[15px] font-semibold text-gray-900">{title}</p>
                        <p className="text-xs text-gray-500">{plural(p.orders, 'order')} · {plural(p.pieces, 'piece')}</p>
                    </div>
                </div>
                <div className="flex flex-1 flex-wrap gap-x-5 gap-y-2">
                    <Fig label="Sale" value={p.totals.saleTotal} />
                    <Fig label="Profit" value={p.totals.profit} tone="strong" />
                    <Fig label="Received" value={p.totals.received} tone="green" />
                    <Fig label="Still to collect" value={p.totals.due} tone="amber" />
                    <Fig label="Money in" value={p.money?.in || 0} tone="green" />
                    <Fig label="Money out" value={p.money?.out || 0} tone="red" />
                </div>
            </button>
            {open && (
                <div className="border-t border-gray-100">
                    <ProductTable p={p} offCourier={offCourier} offGateway={offGateway} />
                    {byAccount.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-2.5 text-xs text-gray-600">
                            <span className="font-medium text-gray-700">Money by account:</span>
                            {byAccount.map((a) => (
                                <span key={a.account} className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 tabular-nums">
                                    {ACCOUNT_LABEL[a.account] || a.account}
                                    {a.in ? <span className="ml-1.5 text-emerald-700">+{money(a.in)}</span> : null}
                                    {a.out ? <span className="ml-1.5 text-rose-700">−{money(a.out)}</span> : null}
                                </span>
                            ))}
                            {p.money?.moved ? <span className="text-gray-500">· {money(p.money.moved)} only moved between your own accounts (courier payout, gateway, transfer), so it is not in Money in / out</span> : null}
                        </div>
                    )}
                    {p.courierReturned ? (
                        <p className="border-t border-gray-100 px-4 py-2.5 text-xs text-gray-600">
                            Courier charge on this {group === 'day' ? 'day' : 'month'}&rsquo;s parcels that came back (not sales): <span className="font-medium tabular-nums text-rose-700">−{money(p.courierReturned)}</span>
                        </p>
                    ) : null}
                </div>
            )}
        </section>
    );
}

export default function SalesDaily({ f, set, range, setRange }: {
    f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void; range: RangeState; setRange: (r: RangeState) => void;
}) {
    const [group, setGroup] = useState<Group>('day');
    const [open, setOpen] = useState<Record<string, boolean>>({});
    const query = useMemo(() => ({ ...toQuery({ ...f, range }, { division: true }), group, ...(range.from === 'all' ? { allTime: 1 as const } : {}) }), [f, range, group]);
    const { data, isLoading, isFetching, isError, error, refetch } = useGetAccountsDailyQuery(query);
    const periods = data?.periods || [];
    const t = data?.totals;
    const isOpen = (key: string, i: number) => open[key] ?? (i === 0 || periods.length <= 3);
    const allOpen = periods.length > 0 && periods.every((p, i) => isOpen(p.key, i));
    const setAll = (v: boolean) => setOpen(Object.fromEntries(periods.map((p) => [p.key, v])));
    const L = isLoading;
    const words = useFilterWords(f, { products: true });

    const report = (): ReportSpec | null => {
        if (!data || !t || !periods.length) return null;
        const days = [...periods].reverse(); // a paper reads from the first day on
        const name = (x: AccountsPeriod) => (group === 'day' ? x.key : x.label || bucketLabel(x.key, group, true));
        const when = { label: group === 'day' ? 'Date' : 'Month', type: group === 'day' ? 'date' as const : 'text' as const };
        const tk = (label: string, excelOnly = false) => ({ label, type: 'money' as const, excelOnly });
        const n = (label: string) => ({ label, type: 'num' as const });
        const accounts = days.flatMap((x) => (x.money?.byAccount || []).filter((a) => a.in || a.out).map((a) => [name(x), ACCOUNT_LABEL[a.account] || a.account, a.in, a.out]));
        return {
            name: `karmo-sales-${group === 'day' ? 'daily' : 'monthly'}-${data.from}-to-${data.to}`, title: group === 'day' ? 'Sales day by day' : 'Sales month by month', period: fmtPeriod(data.from, data.to), filters: words,
            cards: [
                { label: 'Sale', value: t.saleTotal, type: 'money' }, { label: 'Profit', value: t.profit, type: 'money' }, { label: 'Received', value: t.received, type: 'money' },
                { label: 'Still to collect', value: t.due, type: 'money' }, { label: 'Money in', value: data.money.in, type: 'money' }, { label: 'Money out', value: data.money.out, type: 'money' },
            ],
            sections: [
                {
                    title: group === 'day' ? 'Day by day' : 'Month by month',
                    columns: [when, n('Orders'), n('Pieces'), tk('MRP', true), tk('Discount', true), tk('Sale'), tk('Coupon'), tk('Delivery'), tk('Courier'), tk('Gateway'), tk('Commission'), tk('Profit'), tk('Received'), tk('Still to collect'), tk('Money in', true), tk('Money out', true)],
                    rows: days.map((x) => { const p = x.totals; return [name(x), x.orders, x.pieces, p.mrpTotal, p.mrpDiscount, p.saleTotal, p.couponDiscount, p.deliveryCharged, p.courier, p.gateway, p.commission, p.profit, p.received, p.due, x.money?.in || 0, x.money?.out || 0]; }),
                    total: ['Total', sumOf(days, (x) => x.orders), sumOf(days, (x) => x.pieces), t.mrpTotal, t.mrpDiscount, t.saleTotal, t.couponDiscount, t.deliveryCharged, t.courier, t.gateway, t.commission, t.profit, t.received, t.due, data.money.in, data.money.out],
                },
                {
                    title: 'Products sold',
                    columns: [when, { label: 'Product' }, { label: 'Size' }, { label: 'Sold by' }, n('Qty'), tk('MRP'), tk('Discount'), tk('Sale'), tk('Coupon'), tk('Delivery'), tk('Courier'), tk('Gateway'), tk('Commission'), tk('Profit')],
                    rows: days.flatMap((x) => x.products.map((p) => [name(x), p.product, p.size || '', p.source === 'vendor' ? p.vendorName || 'Vendor' : 'Karmo', p.qty, p.mrpTotal, p.mrpDiscount, p.saleTotal, p.couponShare, p.deliveryShare, p.courierShare, p.gatewayShare, p.commission, p.profit])),
                    total: ['Total', '', '', '', sumOf(days, (x) => x.pieces), t.mrpTotal, t.mrpDiscount, t.saleTotal, t.couponDiscount, t.deliveryCharged, t.courier, t.gateway, t.commission, t.profit],
                },
                ...(accounts.length ? [{ title: 'Money by account', note: 'Moves between your own accounts are in these lines, but not in Money in / out above', columns: [when, { label: 'Account' }, tk('In'), tk('Out')], rows: accounts, total: ['Total', '', sumOf(accounts, (x) => Number(x[2])), sumOf(accounts, (x) => Number(x[3]))] }] : []),
            ],
            notes: ['Money in / out = what really moved on that day, from the cash book.', !!data.courierReturned && `Courier charge on parcels that came back (not in the profit): ${money(data.courierReturned)}`, data.deliveryLeftOut && 'With a product filter on, delivery charges are left out.'],
        };
    };

    return (
        <div>
            <AccountsFilterBar f={f} set={set} products
                rangeBar={<SalesRangeBar value={range} onChange={(r) => { setRange(r); setOpen({}); }}
                    extra={<Segmented value={group} onChange={(g: Group) => { setGroup(g); setOpen({}); }} options={[{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }]} />} />} />

            {isError && <Note tone="error" onRetry={refetch}>Could not load the day-by-day sales. {errorText(error, 'Try again in a moment.')}</Note>}
            {data?.deliveryLeftOut && <Note>With a product type or product search picked, delivery charges are left out — the same as Analytics.</Note>}

            <div className={cx('mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6 transition-opacity', isFetching && !L && 'opacity-70')}>
                <Tile loading={L} label="Sale" value={t?.saleTotal} tone="blue" />
                <Tile loading={L} label="Profit" value={t?.profit} tone="green" strong />
                <Tile loading={L} label="Received" value={t?.received} tone="teal" />
                <Tile loading={L} label="Still to collect" value={t?.due} tone="amber" />
                <Tile loading={L} label="Money in" value={data?.money?.in} tone="sky" hint="new money only, from the cash book" />
                <Tile loading={L} label="Money out" value={data?.money?.out} tone="red" hint="charges, refunds, expenses…" />
            </div>

            <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm text-gray-500">{data ? `${fmtPeriod(data.from, data.to)} · ${plural(periods.length, group === 'day' ? 'day' : 'month')} with sales or money` : L ? 'Loading…' : ''}</p>
                <span className="ml-auto flex items-center gap-3">
                {periods.length > 1 && (
                    <button type="button" onClick={() => setAll(!allOpen)} className="text-xs font-semibold text-[var(--color-primary)] hover:underline">
                        {allOpen ? 'Collapse all' : 'Expand all'}
                    </button>
                )}
                <DownloadMenu report={report} disabled={!periods.length} />
                </span>
            </div>

            <div className={cx('space-y-2.5 transition-opacity', isFetching && !L && 'opacity-70')}>
                {L ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 animate-pulse rounded-md bg-gray-50" />)
                    : !periods.length ? (
                        <div className="rounded-md border border-gray-200 bg-white px-4 py-12 text-center text-sm text-gray-500">{isError ? 'Nothing to show — the sales did not load.' : 'No sale and no money moved on these dates.'}</div>
                    ) : periods.map((p, i) => (
                        <PeriodCard key={p.key} p={p} group={group} open={isOpen(p.key, i)} toggle={() => setOpen((o) => ({ ...o, [p.key]: !isOpen(p.key, i) }))}
                            offCourier={!f.withCourier} offGateway={!f.withGateway} />
                    ))}
            </div>
            {(!f.withCourier || !f.withGateway) && periods.length > 0 && (
                <p className="mt-2 text-[11px] text-gray-400">Grey charges are not taken off the profit (their checkbox is off).</p>
            )}
        </div>
    );
}
