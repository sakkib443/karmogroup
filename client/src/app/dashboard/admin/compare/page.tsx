"use client";

/**
 * Compare: one list at a time, highest first (districts, thanas, zones, products, customers,
 * vendors, channels), under the same filters as Analytics. Two more ways to compare sit on top of it:
 * tick up to four rows to see them side by side, or put the same list next to other dates.
 * Super admin, admin, manager. Data: GET /api/reports/breakdown.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { LuArrowRight, LuGlobe, LuLayers, LuMap, LuMapPin, LuPackage, LuStore, LuTrendingUp, LuTrophy, LuUsers, LuWallet, LuX } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import PageGuide from '@/components/admin/PageGuide';
import { Card, PageHeader, cx, taka } from '@/components/admin/ui';
import { groupPlaces, type Zone } from '@/lib/orderPlaces';
import { getDivision } from '@/lib/bdGeo';
import { paymentMethodLabel } from '@/lib/orderStatus';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import { partName, typeColor, typeName } from '@/lib/productTypes';
import { useGetBreakdownQuery, useGetSalesQuery, type IBreakdown } from '@/redux/api/reportApi';
import FilterBar from '../analytics/_components/FilterBar';
import { SOURCE_NAME, useFilterWords, useReportFilters, type Filters } from '../analytics/_components/filters';
import { Delta, Facts, Find, Pick, RankTable, Seg, num, ordersText, pct, sortRows, type Col, type Sort } from '../analytics/_components/parts';
import { fmtPeriod, periodBefore } from '../analytics/_components/period';

/* ─── What can be compared ───────────────────────────────── */

type Dim = 'district' | 'division' | 'thana' | 'zone' | 'product' | 'type' | 'customer' | 'vendor' | 'source' | 'payment';
const GROUPS: { label: string; icon: typeof LuMap; dims: { value: Dim; label: string }[] }[] = [
    { label: 'Districts', icon: LuMap, dims: [{ value: 'district', label: 'District' }, { value: 'division', label: 'Division' }] },
    { label: 'Thanas', icon: LuMapPin, dims: [{ value: 'thana', label: 'Thana' }] },
    { label: 'Zones', icon: LuLayers, dims: [{ value: 'zone', label: 'Zone' }] },
    { label: 'Products', icon: LuPackage, dims: [{ value: 'product', label: 'Product' }, { value: 'type', label: 'Product type' }] },
    { label: 'Customers', icon: LuUsers, dims: [{ value: 'customer', label: 'Customer' }] },
    { label: 'Vendors', icon: LuStore, dims: [{ value: 'vendor', label: 'Vendor' }] },
    { label: 'Sources', icon: LuGlobe, dims: [{ value: 'source', label: 'Source' }, { value: 'payment', label: 'Payment' }] },
];

/** One row of any list. Products have pieces, and only sold orders; the rest have every order. */
type Row = {
    key: string; label: string; sub?: string; color?: string;
    n: number; sold: number; delivered: number; cancelled: number; value: number; pieces: number;
    /** Opens the next list down, with this row as a filter. */
    next?: { label: string; dim: Dim; filter: Partial<Filters> };
    href?: string;
};

function rowsOf(dim: Dim, b: IBreakdown | undefined, zones: Zone[]): Row[] {
    if (!b) return [];
    const none = { delivered: 0, cancelled: 0, pieces: 0 };
    if (dim === 'product') {
        return b.products.map((x) => ({ ...none, key: `${x.division}|${x.name}`, label: x.name, sub: x.part ? `${typeName(x.division)} · ${partName(x.division, x.part)}` : typeName(x.division), color: typeColor(x.division), n: x.orders, sold: x.orders, value: x.value, pieces: x.pieces }));
    }
    if (dim === 'type') {
        return b.types.map((x) => ({ ...none, key: x.division, label: typeName(x.division), color: typeColor(x.division), n: x.orders, sold: x.orders, value: x.value, pieces: x.pieces, next: { label: 'Products', dim: 'product', filter: { division: x.division } } }));
    }
    if (dim === 'customer') {
        return b.customers.map((x) => ({ ...x, pieces: 0, n: x.orders, key: x.phone, label: x.name.replace(/\s\.$/, '') || x.phone, sub: x.phone, href: `/dashboard/admin/orders?search=${encodeURIComponent(x.phone)}` }));
    }
    if (dim === 'vendor') return b.sellers.map((x) => ({ ...x, pieces: 0, label: x.name, sub: x.key === 'website' ? 'Own orders' : undefined, next: { label: 'Products', dim: 'product', filter: { vendor: x.key } } }));
    if (dim === 'source') return b.sources.map((x) => ({ ...x, pieces: 0, label: SOURCE_NAME[x.key] || x.key }));
    if (dim === 'payment') return b.payments.map((x) => ({ ...x, pieces: 0, label: paymentMethodLabel(x.key) }));
    const geo = groupPlaces(b.places, zones);
    if (dim === 'zone') return geo.zones.map((x) => ({ ...x, pieces: 0, label: x.name, next: x.key === 'none' ? undefined : { label: 'Districts', dim: 'district', filter: { zone: x.key } } }));
    if (dim === 'division') return geo.divisions.map((x) => ({ ...x, pieces: 0, label: x.name, next: { label: 'Districts', dim: 'district', filter: { geoDivision: x.key, district: 'all', thana: 'all' } } }));
    if (dim === 'district') return geo.districts.map((x) => ({ ...x, pieces: 0, label: x.name, sub: getDivision(x.division)?.name, next: { label: 'Thanas', dim: 'thana', filter: { geoDivision: x.division, district: x.key, thana: 'all' } } }));
    return geo.areas.map((x) => ({ ...x, pieces: 0, key: `${x.area}|${x.district}`, label: x.area, sub: x.district }));
}

type Key = 'n' | 'delivered' | 'cancelled' | 'pieces' | 'value' | 'average';
const COL: Record<Key, Col<Row, Key>> = {
    n: { key: 'n', label: 'Orders', get: (x) => x.n },
    delivered: { key: 'delivered', label: 'Delivered', get: (x) => x.delivered },
    cancelled: { key: 'cancelled', label: 'Cancelled', get: (x) => x.cancelled },
    pieces: { key: 'pieces', label: 'Pieces', get: (x) => x.pieces },
    value: { key: 'value', label: 'Sales', money: true, get: (x) => x.value },
    average: { key: 'average', label: 'Average', money: true, get: (x) => (x.sold ? Math.round(x.value / x.sold) : 0) },
};

/* ─── Side by side ───────────────────────────────────────── */

function SideBySide({ rows, cols, clear, remove }: { rows: Row[]; cols: Col<Row, Key>[]; clear: () => void; remove: (key: string) => void }) {
    return (
        <Card className="mb-4" title="Side by side" description={rows.length < 2 ? 'Tick one more in the list below to compare it with this one.' : 'The highest of each is marked.'}
            actions={<button type="button" onClick={clear} className="shrink-0 text-xs font-semibold text-[var(--color-primary)] hover:underline">Clear</button>}>
            <div className="overflow-x-auto">
                <table className="w-full table-fixed text-sm" style={{ minWidth: 140 + rows.length * 150 }}>
                    <thead><tr>
                        <th className="w-28 border-b border-gray-200 pb-3" />
                        {rows.map((x) => (
                            <th key={x.key} className="border-b border-gray-200 pb-3 pl-5 text-left align-top">
                                <span className="flex items-start justify-between gap-2">
                                    <span><span className="block font-semibold text-gray-900">{x.label}</span>{x.sub && <span className="block text-xs font-normal text-gray-500">{x.sub}</span>}</span>
                                    <button type="button" onClick={() => remove(x.key)} aria-label={`Remove ${x.label}`} className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><LuX size={14} /></button>
                                </span>
                            </th>
                        ))}
                    </tr></thead>
                    <tbody>{cols.map((c) => {
                        const max = Math.max(...rows.map(c.get), 0);
                        return (
                            <tr key={c.key} className="border-b border-gray-100 last:border-0">
                                <th className="py-3 text-left text-xs font-medium text-gray-500">{c.label}</th>
                                {rows.map((x) => {
                                    const v = c.get(x);
                                    const best = rows.length > 1 && v === max && max > 0;
                                    return (
                                        <td key={x.key} className="py-3 pl-5">
                                            <span className={cx('tabular-nums', best ? 'font-semibold text-gray-900' : 'text-gray-600')}>{c.money ? taka(v) : num(v)}</span>
                                            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-gray-100"><span className={cx('block h-full rounded-sm', best || rows.length < 2 ? 'bg-[#d44348]' : 'bg-[#edb6b8]')} style={{ width: `${max && v ? Math.max(1.5, (v / max) * 100) : 0}%` }} /></span>
                                        </td>
                                    );
                                })}
                            </tr>
                        );
                    })}</tbody>
                </table>
            </div>
        </Card>
    );
}

/* ─── The page ───────────────────────────────────────────── */

const MAX_PICKED = 4;

export default function ComparePage() {
    const filters = useReportFilters();
    const { range, set, query, zones, ownZones } = filters;
    const words = useFilterWords(filters.f, zones);
    const [dim, setDim] = useState<Dim>('district');
    const [sort, setSort] = useState<Sort<Key>>({ key: 'n', dir: 'desc' });
    const [picked, setPicked] = useState<string[]>([]);
    const [find, setFind] = useState('');
    const [withDates, setWithDates] = useState<'all' | 'before' | 'other'>('all');
    const [other, setOther] = useState({ from: '', to: '' });

    const { data, isFetching, isLoading, isError } = useGetBreakdownQuery({ ...query, limit: 5000 });
    // Only for the list of products that can be filtered by, and the dates "All time" stands for.
    const { data: sales } = useGetSalesQuery(query);
    const r = sales?.data;

    const before = withDates === 'other' ? (other.from && other.to ? other : null) : withDates === 'before' ? periodBefore(range) : null;
    const old = useGetBreakdownQuery({ ...query, from: before?.from || '', to: before?.to || '', limit: 5000 }, { skip: !before });
    const comparing = !!before && !!old.data;

    const group = GROUPS.find((g) => g.dims.some((d) => d.value === dim))!;
    const dimLabel = group.dims.find((d) => d.value === dim)!.label;
    const isProduct = dim === 'product' || dim === 'type';
    const choose = (d: Dim) => { setDim(d); setPicked([]); setFind(''); setSort({ key: d === 'product' || d === 'type' || d === 'customer' || d === 'vendor' ? 'value' : 'n', dir: 'desc' }); };

    const rows = rowsOf(dim, data?.data, zones);
    const oldRows = new Map(comparing ? rowsOf(dim, old.data?.data, zones).map((x) => [x.key, x]) : []);
    // Sold only in the other dates: still in the list, at zero now.
    const all: Row[] = comparing ? [...rows, ...[...oldRows.values()].filter((o) => !rows.some((x) => x.key === o.key)).map((o) => ({ ...o, n: 0, sold: 0, delivered: 0, cancelled: 0, value: 0, pieces: 0 }))] : rows;

    const full = (isProduct ? ['pieces', 'n', 'value', 'average'] as Key[] : ['n', 'delivered', 'cancelled', 'value', 'average'] as Key[]).map((k) => COL[k]);
    const cols = comparing ? (isProduct ? ['pieces', 'n', 'value'] as Key[] : ['n', 'value'] as Key[]).map((k) => COL[k]) : full;
    const by = cols.find((c) => c.key === sort.key) || cols[0];
    const active: Sort<Key> = { ...sort, key: by.key };
    const term = find.trim().toLowerCase();
    const shown = sortRows(all.filter((x) => !term || `${x.label} ${x.sub || ''}`.toLowerCase().includes(term)), cols, active);

    const total = (c: Col<Row, Key>) => all.reduce((a, x) => a + c.get(x), 0);
    const byOrders = sortRows(rows, [COL.n, COL.value], { key: 'n', dir: 'desc' });
    const byValue = sortRows(rows, [COL.value], { key: 'value', dir: 'desc' });
    const grown = comparing ? [...rows].map((x) => ({ x, up: x.value - (oldRows.get(x.key)?.value || 0) })).sort((a, b) => b.up - a.up)[0] : undefined;
    const t = data?.data?.customerTotals;
    const written = dim === 'thana' ? rows.reduce((a, x) => a + x.n, 0) : 0;
    const came = data?.data?.byStatus.reduce((a, x) => a + x.n, 0) || 0;

    const chosen = picked.map((k) => all.find((x) => x.key === k)).filter((x): x is Row => !!x);
    const pick = (key: string) => setPicked((v) => (v.includes(key) ? v.filter((x) => x !== key) : v.length < MAX_PICKED ? [...v, key] : v));
    const dates = r ? fmtPeriod(r.from, r.to) : '';
    const beforeText = before ? fmtPeriod(before.from, before.to) : '';

    /** The list as it stands on screen (order, search, other dates), and the ticked rows side by side. */
    const report = (): ReportSpec | null => {
        if (!shown.length) return null;
        const more = shown.some((x) => x.sub);
        const as = (c: Col<Row, Key>) => (c.money ? 'money' as const : 'num' as const);
        const cell = (c: Col<Row, Key>, x?: Row) => (x ? c.get(x) : 0);
        // An order with two products stands in two rows, so those orders are not added up.
        const add = (c: Col<Row, Key>, list: Row[]) => (c.key === 'average' ? (sumOf(list, (x) => x.sold) && !isProduct ? Math.round(sumOf(list, (x) => x.value) / sumOf(list, (x) => x.sold)) : null) : isProduct && c.key === 'n' ? null : sumOf(list, c.get));
        const olds = shown.map((x) => oldRows.get(x.key)).filter((x): x is Row => !!x);
        return {
            name: `karmo-compare-${dimLabel.toLowerCase().replace(/ /g, '-')}-${r?.from || range.from}-to-${r?.to || range.to}`,
            title: `Compare — ${dimLabel}`, period: comparing ? `${dates}, next to ${beforeText}` : dates,
            filters: [...words, find.trim() && `Search: ${find.trim()}`],
            sections: [
                {
                    title: `By ${dimLabel.toLowerCase()}`, note: `Sorted by ${by.label.toLowerCase()}`,
                    columns: [{ label: 'SL', type: 'num' }, { label: dimLabel }, ...(more ? [{ label: dim === 'customer' ? 'Phone' : dim === 'thana' ? 'District' : dim === 'district' ? 'Division' : 'About' }] : []),
                        ...cols.map((c) => ({ label: c.label, type: as(c) })), ...(comparing ? cols.map((c) => ({ label: `${c.label} before`, type: as(c) })) : [])],
                    rows: shown.map((x, i) => [i + 1, x.label, ...(more ? [x.sub || ''] : []), ...cols.map((c) => cell(c, x)), ...(comparing ? cols.map((c) => cell(c, oldRows.get(x.key))) : [])]),
                    total: ['', 'Total', ...(more ? [''] : []), ...cols.map((c) => add(c, shown)), ...(comparing ? cols.map((c) => add(c, olds)) : [])],
                },
                ...(chosen.length > 1 ? [{
                    title: 'Side by side', columns: [{ label: dimLabel }, ...full.map((c) => ({ label: c.label, type: as(c) }))], rows: chosen.map((x) => [x.label, ...full.map((c) => c.get(x))]),
                }] : []),
            ],
            notes: [isProduct && 'Product money is after discount, without delivery. One order can hold several products, so its orders are not added up.', dim === 'thana' && came > written && `${num(written)} of ${ordersText(came)} have a thana written.`],
        };
    };

    const DATE = 'h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-sm text-gray-700 outline-none focus:border-gray-500';
    return (
        <div className={cx('transition-opacity', (isFetching || old.isFetching) && !isLoading && 'opacity-70')}>
            <PageHeader title="Compare" subtitle={`Where, what and who is ahead${dates ? ` · ${dates}` : ''}`}
                actions={<div className="flex flex-wrap gap-2 [&>button]:!h-9 [&>button]:!rounded-md"><PageGuide page="compare" /><DownloadMenu report={report} disabled={!shown.length || !r || (!!before && !comparing)} /></div>} />

            <FilterBar {...filters} sellable={r?.sellable} />

            <div role="group" aria-label="What to compare" className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {GROUPS.map((g) => (
                    <button key={g.label} type="button" aria-pressed={g === group} onClick={() => choose(g.dims[0].value)}
                        className={cx('flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-sm font-semibold transition sm:flex-row sm:justify-center sm:gap-2',
                            g === group ? 'border-[var(--color-primary)] bg-red-50 text-[var(--color-primary)]' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50')}>
                        <g.icon size={16} /> {g.label}
                    </button>
                ))}
            </div>

            {isError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load the numbers. Try again in a moment.</p>}

            <Facts items={[
                { label: 'Most orders', value: byOrders[0]?.label || '—', note: byOrders[0] && `${ordersText(byOrders[0].n)} · ${pct(byOrders[0].n, isProduct ? total(COL.n) : came)}%`, icon: <LuTrophy size={14} className="text-amber-500" /> },
                { label: 'Most sales', value: byValue[0]?.value ? byValue[0].label : '—', note: byValue[0]?.value ? `${taka(byValue[0].value)} · ${pct(byValue[0].value, total(COL.value))}%` : undefined, icon: <LuWallet size={14} className="text-gray-400" /> },
                { label: 'Fewest orders', value: byOrders.length > 1 ? byOrders[byOrders.length - 1].label : '—', note: byOrders.length > 1 && ordersText(byOrders[byOrders.length - 1].n), icon: <LuArrowRight size={14} className="rotate-45 text-gray-400" /> },
                grown && grown.up > 0
                    ? { label: 'Grew the most', value: grown.x.label, note: `${taka(grown.up)} more than ${beforeText}`, icon: <LuTrendingUp size={14} className="text-emerald-600" /> }
                    : dim === 'customer'
                        ? { label: 'Came back', value: `${pct(t?.repeat || 0, t?.customers || 0)}%`, note: `${num(t?.repeat)} of ${num(t?.customers)} customers ordered again`, icon: <LuUsers size={14} className="text-gray-400" /> }
                        : { label: 'Top 3 together', value: `${pct(byValue.slice(0, 3).reduce((a, x) => a + x.value, 0), total(COL.value))}%`, note: `of sales, out of ${num(rows.length)} in the list`, icon: <group.icon size={14} className="text-gray-400" /> },
            ]} />

            {dim === 'zone' && !ownZones && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Your own zones are not set up yet, so the courier&apos;s usual three are used here.</p>}
            {!!chosen.length && <SideBySide rows={chosen} cols={full} clear={() => setPicked([])} remove={pick} />}

            <Card title={group.label} description={dim === 'thana' && came > written
                ? `${num(written)} of ${ordersText(came)} have a thana written. New orders from the checkout carry one.`
                : `Press a heading to sort by it. Tick up to ${MAX_PICKED} to see them side by side.`}>
                <div className="mb-4 flex flex-wrap items-end gap-3">
                    {group.dims.length > 1 && <Seg label="List" value={dim} onChange={choose} options={group.dims} />}
                    <Find value={find} onChange={setFind} placeholder={`Find a ${dimLabel.toLowerCase()}`} />
                    <div className="w-full sm:ml-auto sm:w-52">
                        <Pick label="Put next to" value={withDates} onChange={(v) => setWithDates(v as typeof withDates)}
                            options={[{ value: 'all', label: 'No other dates' }, ...(range.from === 'all' ? [] : [{ value: 'before', label: 'The period before' }]), { value: 'other', label: 'Other dates' }]} />
                    </div>
                    {withDates === 'other' && (
                        <div className="flex w-full items-center gap-2 sm:w-auto">
                            <input type="date" aria-label="Other dates from" value={other.from} max={other.to || undefined} onChange={(e) => setOther({ ...other, from: e.target.value })} className={DATE} />
                            <span className="text-xs text-gray-400">to</span>
                            <input type="date" aria-label="Other dates to" value={other.to} min={other.from || undefined} onChange={(e) => setOther({ ...other, to: e.target.value })} className={DATE} />
                        </div>
                    )}
                </div>
                {comparing && <p className="mb-3 text-xs text-gray-500">{by.label} in {dates}, next to {beforeText}.</p>}
                <RankTable key={dim} rows={shown} all={all} cols={cols} sort={active} onSort={setSort} id={(x) => x.key} nameLabel={dimLabel}
                    total={!isProduct && by.key === 'n' && dim !== 'thana' ? came : undefined} showShare={by.key !== 'average'}
                    picked={picked} onPick={pick} pickFull={picked.length >= MAX_PICKED}
                    name={(x) => (
                        <span className="flex flex-wrap items-baseline gap-x-2">
                            <span className="font-medium">{x.label}</span>
                            <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">{x.color && <span className="h-2 w-2 rounded-sm" style={{ background: x.color }} />}{x.sub}</span>
                        </span>
                    )}
                    extra={[
                        ...(comparing ? [
                            { label: 'Before', cell: (x: Row) => { const o = oldRows.get(x.key); const v = o ? by.get(o) : 0; return by.money ? taka(v) : num(v); } },
                            { label: 'Change', cell: (x: Row) => { const o = oldRows.get(x.key); return <span className="text-xs"><Delta now={by.get(x)} before={o ? by.get(o) : 0} /></span>; } },
                        ] : []),
                        ...(all.some((x) => x.next || x.href) ? [{
                            label: '', cell: (x: Row) => {
                                const cls = 'inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline';
                                return x.href ? <Link href={x.href} className={cls}>Orders <LuArrowRight size={12} /></Link>
                                    : x.next ? <button type="button" className={cls} onClick={() => { set(x.next!.filter); choose(x.next!.dim); }}>{x.next.label} <LuArrowRight size={12} /></button> : null;
                            },
                        }] : []),
                    ]}
                    empty={isLoading ? 'Loading…' : term ? 'Nothing matches that.' : dim === 'thana' && came ? 'These orders have no thana written.' : 'No orders with these dates and filters.'} />
            </Card>
        </div>
    );
}
