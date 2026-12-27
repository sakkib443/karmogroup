"use client";

/**
 * Compare: one list at a time, highest first (districts, thanas, zones, products, customers,
 * vendors, channels), under the same filters as Analytics.
 * Super admin, admin, manager. Data: GET /api/reports/breakdown.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { LuArrowRight, LuGlobe, LuLayers, LuMap, LuMapPin, LuPackage, LuStore, LuUsers } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import PageGuide from '@/components/admin/PageGuide';
import { Card, PageHeader, cx } from '@/components/admin/ui';
import { groupPlaces, type Zone } from '@/lib/orderPlaces';
import { getDivision } from '@/lib/bdGeo';
import { paymentMethodLabel } from '@/lib/orderStatus';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import { partName, typeColor, typeName } from '@/lib/productTypes';
import { useGetBreakdownQuery, useGetSalesQuery, type IBreakdown } from '@/redux/api/reportApi';
import FilterBar from '../analytics/_components/FilterBar';
import { SOURCE_NAME, useFilterWords, useReportFilters, type Filters } from '../analytics/_components/filters';
import { Find, RankTable, Seg, num, ordersText, sortRows, type Col, type Sort } from '../analytics/_components/parts';
import { fmtPeriod } from '../analytics/_components/period';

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

/* ─── The page ───────────────────────────────────────────── */

export default function ComparePage() {
    const filters = useReportFilters();
    const { range, set, query, zones, ownZones } = filters;
    const words = useFilterWords(filters.f, zones);
    const [dim, setDim] = useState<Dim>('district');
    const [sort, setSort] = useState<Sort<Key>>({ key: 'n', dir: 'desc' });
    const [find, setFind] = useState('');

    const { data, isFetching, isLoading, isError } = useGetBreakdownQuery({ ...query, limit: 5000 });
    // Only for the list of products that can be filtered by, and the dates "All time" stands for.
    const { data: sales } = useGetSalesQuery(query);
    const r = sales?.data;

    const group = GROUPS.find((g) => g.dims.some((d) => d.value === dim))!;
    const dimLabel = group.dims.find((d) => d.value === dim)!.label;
    const isProduct = dim === 'product' || dim === 'type';
    const choose = (d: Dim) => { setDim(d); setFind(''); setSort({ key: d === 'product' || d === 'type' || d === 'customer' || d === 'vendor' ? 'value' : 'n', dir: 'desc' }); };

    const all = rowsOf(dim, data?.data, zones);
    const cols = (isProduct ? ['pieces', 'n', 'value', 'average'] as Key[] : ['n', 'delivered', 'cancelled', 'value', 'average'] as Key[]).map((k) => COL[k]);
    const by = cols.find((c) => c.key === sort.key) || cols[0];
    const active: Sort<Key> = { ...sort, key: by.key };
    const term = find.trim().toLowerCase();
    const shown = sortRows(all.filter((x) => !term || `${x.label} ${x.sub || ''}`.toLowerCase().includes(term)), cols, active);

    const written = dim === 'thana' ? all.reduce((a, x) => a + x.n, 0) : 0;
    const came = data?.data?.byStatus.reduce((a, x) => a + x.n, 0) || 0;

    const dates = r ? fmtPeriod(r.from, r.to) : '';

    /** The list as it stands on screen (order and search). */
    const report = (): ReportSpec | null => {
        if (!shown.length) return null;
        const more = shown.some((x) => x.sub);
        const as = (c: Col<Row, Key>) => (c.money ? 'money' as const : 'num' as const);
        // An order with two products stands in two rows, so those orders are not added up.
        const add = (c: Col<Row, Key>, list: Row[]) => (c.key === 'average' ? (sumOf(list, (x) => x.sold) && !isProduct ? Math.round(sumOf(list, (x) => x.value) / sumOf(list, (x) => x.sold)) : null) : isProduct && c.key === 'n' ? null : sumOf(list, c.get));
        return {
            name: `karmo-compare-${dimLabel.toLowerCase().replace(/ /g, '-')}-${r?.from || range.from}-to-${r?.to || range.to}`,
            title: `Compare — ${dimLabel}`, period: dates,
            filters: [...words, find.trim() && `Search: ${find.trim()}`],
            sections: [
                {
                    title: `By ${dimLabel.toLowerCase()}`, note: `Sorted by ${by.label.toLowerCase()}`,
                    columns: [{ label: 'SL', type: 'num' }, { label: dimLabel }, ...(more ? [{ label: dim === 'customer' ? 'Phone' : dim === 'thana' ? 'District' : dim === 'district' ? 'Division' : 'About' }] : []),
                        ...cols.map((c) => ({ label: c.label, type: as(c) }))],
                    rows: shown.map((x, i) => [i + 1, x.label, ...(more ? [x.sub || ''] : []), ...cols.map((c) => c.get(x))]),
                    total: ['', 'Total', ...(more ? [''] : []), ...cols.map((c) => add(c, shown))],
                },
            ],
            notes: [isProduct && 'Product money is after discount, without delivery. One order can hold several products, so its orders are not added up.', dim === 'thana' && came > written && `${num(written)} of ${ordersText(came)} have a thana written.`],
        };
    };

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <PageHeader title="Compare" subtitle={`Where, what and who is ahead${dates ? ` · ${dates}` : ''}`}
                actions={<div className="flex flex-wrap gap-2 [&>button]:!h-9 [&>button]:!rounded-md"><PageGuide page="compare" /><DownloadMenu report={report} disabled={!shown.length || !r} /></div>} />

            <FilterBar {...filters} sellable={r?.sellable} />

            <div role="group" aria-label="What to compare" className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4 2xl:grid-cols-7">
                {GROUPS.map((g) => (
                    <button key={g.label} type="button" aria-pressed={g === group} onClick={() => choose(g.dims[0].value)}
                        className={cx('flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-sm font-semibold transition sm:flex-row sm:justify-center sm:gap-2',
                            g === group ? 'border-[var(--color-primary)] bg-red-50 text-[var(--color-primary)]' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50')}>
                        <g.icon size={16} className="shrink-0" /> {g.label}
                    </button>
                ))}
            </div>

            {isError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load the numbers. Try again in a moment.</p>}

            {dim === 'zone' && !ownZones && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Your own zones are not set up yet, so the courier&apos;s usual three are used here.</p>}

            <Card title={group.label} description={dim === 'thana' && came > written
                ? `${num(written)} of ${ordersText(came)} have a thana written. New orders from the checkout carry one.`
                : 'The highest is on top. Press a heading to sort by it.'}>
                <div className="mb-4 flex flex-wrap items-end gap-3">
                    {group.dims.length > 1 && <Seg label="List" value={dim} onChange={choose} options={group.dims} />}
                    <Find value={find} onChange={setFind} placeholder={`Find a ${dimLabel.toLowerCase()}`} />
                </div>
                <RankTable key={dim} rows={shown} all={all} cols={cols} sort={active} onSort={setSort} id={(x) => x.key} nameLabel={dimLabel}
                    total={!isProduct && by.key === 'n' && dim !== 'thana' ? came : undefined} showShare={by.key !== 'average'}
                    name={(x) => (
                        <span className="flex flex-wrap items-baseline gap-x-2">
                            <span className="font-medium">{x.label}</span>
                            <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">{x.color && <span className="h-2 w-2 rounded-sm" style={{ background: x.color }} />}{x.sub}</span>
                        </span>
                    )}
                    extra={[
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
