"use client";

/**
 * Vendors › Report — all vendors together or any one of them, in the look of the dashboard home:
 * cards, the daily chart with its totals, then who / what / which campaign / where / which day.
 * Dates, vendor, product, campaign, division, district and thana all work together, and a press
 * on a row sets that filter. Every figure comes from GET /vendors/report (vendor.report.ts),
 * the same money as Vendor accounts and the challan; nothing is worked out here.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LuArrowDown, LuArrowUp, LuHandCoins, LuPercent, LuShoppingCart, LuWallet, LuX } from 'react-icons/lu';
import { Btn, PageHeader, cx, taka } from '@/components/admin/ui';
import { DailyChart, Panel, Row, SURFACE, TodayCard, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { VendorTabs } from '@/components/admin/vendors/vendorUi';
import { useGetVendorReportQuery, type VendorSum } from '@/redux/api/vendorApi';
import { BD_DISTRICTS, BD_DIVISIONS, districtTerms, divisionTerms, getDistrict, getDivision } from '@/lib/bdGeo';
import { thanasOf } from '@/lib/bdThanas';
import { DEFAULT_ZONES, groupPlaces } from '@/lib/orderPlaces';
import { typeName } from '@/lib/productTypes';
import type { ReportSpec } from '@/lib/reportFile';
import { Delta, Empty, Pick, num, ordersText, pct } from '../../analytics/_components/parts';
import { PRESETS, fmtDay, fmtPeriod, periodBefore } from '../../analytics/_components/period';
import { startRange } from '../../analytics/_components/RangeBar';

const ORDERS = '/dashboard/admin/orders';
/** The Orders page's names for the same dates. */
const ORDERS_DATE: Record<string, string> = { today: 'today', yesterday: 'yesterday', '7d': '7d', '30d': '30d', month: 'this_month', lastMonth: 'last_month', year: 'this_year' };
const MONTHS_FROM = 93;
const NONE = { vendor: 'all', product: 'all', campaign: 'all', division: 'all', district: 'all', thana: 'all' };
type F = typeof NONE;

/* ─── One list: name, bar and the same five numbers everywhere ─ */

type Line = VendorSum & { key: string; name: string; sub?: React.ReactNode; color?: string };
type Key = 'name' | 'orders' | 'pieces' | 'sale' | 'commission' | 'karmoGets';
const COLS: { key: Exclude<Key, 'name'>; label: string; money?: boolean }[] = [
    { key: 'orders', label: 'Orders' }, { key: 'pieces', label: 'Pieces' }, { key: 'sale', label: 'Sale value', money: true },
    { key: 'commission', label: 'Commission', money: true }, { key: 'karmoGets', label: 'Profit', money: true },
];

function Board({ rows, nameLabel, onPick, active, empty, extra, start = 8, first = 'sale' }: {
    rows: Line[]; nameLabel: string; onPick?: (key: string) => void; active?: string; empty: string; start?: number; first?: Key;
    extra?: { label: string; cell: (key: string) => React.ReactNode };
}) {
    const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: first, dir: -1 });
    const [open, setOpen] = useState(false);
    if (!rows.length) return <Empty>{empty}</Empty>;
    const bar = sort.key === 'name' ? 'sale' : sort.key;
    const max = Math.max(1, ...rows.map((r) => r[bar]));
    const sorted = [...rows].sort((a, b) => sort.dir * (sort.key === 'name' ? a.key.localeCompare(b.key) : a[sort.key] - b[sort.key]));
    const press = (key: Key) => setSort((s) => ({ key, dir: s.key === key && s.dir === -1 ? 1 : -1 }));
    const head = (key: Key, label: string) => {
        const on = sort.key === key;
        const Arrow = on && sort.dir === 1 ? LuArrowUp : LuArrowDown;
        return (
            <button type="button" onClick={() => press(key)} className={cx('inline-flex items-center gap-1 whitespace-nowrap hover:text-gray-900', on && 'font-semibold text-gray-900')}>
                {label}<Arrow size={12} className={on ? 'text-[var(--color-primary)]' : 'text-gray-300'} />
            </button>
        );
    };
    const TH = 'border-b border-gray-200 pb-2 pl-4 text-right text-xs font-medium text-gray-500';
    return (
        <>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead><tr>
                        <th className={cx(TH, 'pl-0! text-left!')}>{head('name', nameLabel)}</th>
                        {COLS.map((c) => <th key={c.key} className={TH}>{head(c.key, c.label)}</th>)}
                        {extra && <th className={cx(TH, 'whitespace-nowrap')}>{extra.label}</th>}
                    </tr></thead>
                    <tbody>{(open ? sorted : sorted.slice(0, start)).map((r) => (
                        <tr key={r.key} className={cx('border-b border-gray-100 last:border-0', active === r.key ? 'bg-red-50/60' : 'hover:bg-gray-50/70')}>
                            <td className="w-full min-w-[170px] py-2.5">
                                {onPick
                                    ? <button type="button" onClick={() => onPick(r.key)} aria-pressed={active === r.key} className="text-left font-medium text-gray-900 hover:text-[var(--color-primary)] hover:underline">{r.name}</button>
                                    : <span className="font-medium text-gray-900">{r.name}</span>}
                                {r.sub && <span className="block text-xs text-gray-500">{r.sub}</span>}
                                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-gray-100">
                                    <span className="block h-full rounded-sm" style={{ width: `${r[bar] ? Math.max(1.5, (r[bar] / max) * 100) : 0}%`, background: r.color || (r[bar] === max ? '#d44348' : '#edb6b8') }} />
                                </span>
                            </td>
                            {COLS.map((c) => (
                                <td key={c.key} className={cx('whitespace-nowrap py-2.5 pl-4 text-right tabular-nums', c.key === bar ? 'font-semibold text-gray-900' : c.key === 'karmoGets' ? 'text-emerald-700' : 'text-gray-600')}>
                                    {c.money ? taka(r[c.key]) : num(r[c.key])}
                                </td>
                            ))}
                            {extra && <td className="whitespace-nowrap py-2.5 pl-4 text-right tabular-nums text-gray-700">{extra.cell(r.key)}</td>}
                        </tr>
                    ))}</tbody>
                </table>
            </div>
            {rows.length > start && (
                <button type="button" onClick={() => setOpen(!open)} className="mt-3 w-full rounded-md border border-gray-200 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                    {open ? 'Show fewer' : `Show all ${num(rows.length)}`}
                </button>
            )}
        </>
    );
}

/* ─── The page ───────────────────────────────────────────── */

export default function VendorReportPage() {
    const params = useSearchParams();
    const [range, setRange] = useState(() => startRange('30d'));
    const [f, setF] = useState<F>(() => ({ ...NONE, vendor: params.get('vendor') || 'all' }));
    const [metric, setMetric] = useState<'orders' | 'sale' | 'karmoGets'>('sale');
    const set = (patch: Partial<F>) => setF((x) => ({ ...x, ...patch }));
    const flip = (key: keyof F, also?: Partial<F>) => (v: string) => set({ [key]: f[key] === v ? 'all' : v, ...also });

    const d = f.district !== 'all' ? getDistrict(f.district) : undefined;
    const dv = !d && f.division !== 'all' ? getDivision(f.division) : undefined;
    const before = periodBefore(range);
    const { data: r, isLoading, isFetching, isError, refetch } = useGetVendorReportQuery({
        from: range.from, to: range.to, beforeFrom: before?.from, beforeTo: before?.to,
        vendor: f.vendor, product: f.product, campaign: f.campaign, thana: f.thana,
        places: (d ? districtTerms(d) : dv ? divisionTerms(dv) : []).join('|') || undefined,
    });
    // The vendor list for the filter: this answer holds only the picked one.
    const { data: everyone } = useGetVendorReportQuery({ from: range.from, to: range.to });
    const t = r?.totals;
    const p = r?.previous;
    const v = (x: React.ReactNode) => (r ? x : '…');
    const change = (now?: number, old?: number) => (p ? <Delta now={now} before={old} /> : null);

    const vendorName = (id: string) => everyone?.vendors.find((x) => x.key === id)?.name || r?.vendors.find((x) => x.key === id)?.name || '';
    const { trend, monthly } = useMemo(() => {
        const long = (r?.daily.length || 0) > MONTHS_FROM;
        const by = new Map<string, VendorSum & { date: string }>();
        for (const x of r?.daily || []) {
            const date = long ? x.date.slice(0, 7) : x.date;
            const m = by.get(date) || { date, placed: 0, orders: 0, pieces: 0, sale: 0, commission: 0, karmoGets: 0 };
            m.placed += x.placed; m.orders += x.orders; m.pieces += x.pieces; m.sale += x.sale; m.commission += x.commission; m.karmoGets += x.karmoGets;
            by.set(date, m);
        }
        return { trend: [...by.values()], monthly: long };
    }, [r]);
    const geo = useMemo(() => groupPlaces((r?.places || []).map((x) => ({ ...x, n: x.placed, value: x.sale, sold: x.orders })), DEFAULT_ZONES), [r]);
    const place = (x: { n: number; sold: number; value: number; pieces: number; commission: number; karmoGets: number }): VendorSum => ({ placed: x.n, orders: x.sold, pieces: x.pieces, sale: x.value, commission: x.commission, karmoGets: x.karmoGets });

    const dayName = (x: string) => (monthly ? new Date(`${x}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : fmtDay(x));
    const vendors: Line[] = (r?.vendors || []).map((x) => ({ ...x, sub: `${num(x.placed)} placed${x.deleted ? ' · removed' : ''}` }));
    const products: Line[] = (r?.products || []).map((x) => ({ ...x, sub: x.division ? typeName(x.division) : undefined }));
    const campaigns: Line[] = (r?.campaigns || []).map((x) => ({
        ...x, sub: x.validFrom
            ? `${vendorName(x.vendor)} · ${x.discountPct}% off, commission ${x.commissionType === 'fixed' ? taka(x.commissionValue) : `${x.commissionValue}%`} · ${dhaka(x.validFrom)} to ${x.validTo ? dhaka(x.validTo) : 'no end'}`
            : x.key === 'price-list' ? "The product's own price for that vendor" : x.key === 'none' ? 'At the default commission' : vendorName(x.vendor),
    }));
    const districts: Line[] = geo.districts.map((x) => ({ key: x.key, name: x.name, sub: getDivision(x.division)?.name, ...place(x) }));
    const thanas: Line[] = geo.areas.map((x) => ({ key: `${x.area}|${x.districtKey}`, name: x.area, sub: x.district, ...place(x) }));
    const days: Line[] = trend.filter((x) => x.placed).map((x) => ({ ...x, key: x.date, name: dayName(x.date) }));

    const thanaNames = thanasOf(d?.name);
    const on = (Object.keys(NONE) as (keyof F)[]).filter((k) => f[k] !== 'all').length;
    const period = r ? fmtPeriod(r.from, r.to) : 'Loading…';
    const title = f.vendor === 'all' ? 'Vendor report' : `${vendorName(f.vendor) || 'Vendor'} report`;
    const orderLink = (status?: string) => `${ORDERS}?${[`vendor=${f.vendor === 'all' ? 'any' : f.vendor}`, status && `status=${status}`, ORDERS_DATE[range.preset] && `date=${ORDERS_DATE[range.preset]}`].filter(Boolean).join('&')}`;

    const report = (): ReportSpec | null => {
        if (!r || !t) return null;
        const block = (name: string, title: string, rows: Line[], about?: string, whole = true) => ({
            title, columns: [{ label: name }, ...(about ? [{ label: about }] : []), { label: 'Placed', type: 'num' as const, excelOnly: true }, ...COLS.map((c) => ({ label: c.label, type: c.money ? 'money' as const : 'num' as const }))],
            rows: rows.map((x) => [x.name, ...(about ? [typeof x.sub === 'string' ? x.sub : ''] : []), x.placed, ...COLS.map((c) => x[c.key])]),
            // An order with two products or campaigns stands in two rows: its orders are not added up there.
            total: ['Total', ...(about ? [''] : []), whole ? rows.reduce((a, x) => a + x.placed, 0) : null, ...COLS.map((c) => (!whole && c.key === 'orders' ? null : rows.reduce((a, x) => a + x[c.key], 0)))],
        });
        const picked = (label: string, key: keyof F, name?: string) => f[key] !== 'all' && `${label}: ${name || f[key]}`;
        return {
            name: `karmo-vendors-${r.from}-to-${r.to}`, title, period,
            filters: [
                picked('Vendor', 'vendor', vendorName(f.vendor)), picked('Product', 'product', r.options.products.find((x) => x.value === f.product)?.label),
                picked('Campaign', 'campaign', f.campaign === 'price-list' ? 'Own price list' : f.campaign === 'none' ? 'No campaign' : r.options.campaigns.find((x) => x.value === f.campaign)?.label),
                picked('Division', 'division', dv?.name), picked('District', 'district', d?.name), picked('Thana', 'thana'),
            ],
            cards: [
                { label: 'Sold orders', value: t.orders, type: 'num' }, { label: 'Pieces', value: t.pieces, type: 'num' }, { label: 'Sale value', value: t.sale, type: 'money' },
                { label: "Vendors' commission", value: t.commission, type: 'money' }, { label: 'Profit', value: t.karmoGets, type: 'money' }, { label: 'Average order', value: t.average, type: 'money' },
            ],
            sections: [
                block('Vendor', 'Vendors', vendors), block('Product', 'Products', products, 'Type', false), block('Campaign', 'Campaigns', campaigns, 'About', false),
                block('District', 'Districts', districts, 'Division'), block('Thana', 'Thanas', thanas, 'District'), block(monthly ? 'Month' : 'Day', monthly ? 'Months' : 'Days', days),
            ].filter((x) => x.rows.length),
            notes: ['Profit = sale value − the vendor’s commission.', 'Orders with no thana written are not in the list of thanas.'],
        };
    };

    const DATE = 'h-8 w-[128px] rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-700 outline-none focus:border-gray-500';
    const none = 'Nothing sold with these dates and filters.';
    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <VendorTabs />
            <PageHeader title={title} subtitle={`${period}${p && before ? ` · compared with ${fmtPeriod(before.from, before.to)}` : ''}`}
                actions={<div className="flex flex-wrap gap-2 [&>*]:h-9! [&>*]:rounded-md!">
                    {f.vendor !== 'all' && <Btn href={`/dashboard/admin/vendors/${f.vendor}`}>Prices &amp; campaigns</Btn>}
                    <DownloadMenu report={report} disabled={!t?.placed} />
                </div>} />

            <div className={cx('mb-4', SURFACE)}>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
                    <div className="flex max-w-full gap-0.5 overflow-x-auto [scrollbar-width:none]">
                        {PRESETS.map((x) => (
                            <button key={x.key} type="button" aria-pressed={range.preset === x.key} onClick={() => setRange({ preset: x.key, ...x.range() })}
                                className={cx('h-8 shrink-0 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition', range.preset === x.key ? 'bg-[var(--color-primary)] text-white' : 'text-gray-600 hover:bg-gray-100')}>
                                {x.label}
                            </button>
                        ))}
                    </div>
                    <span className="flex items-center gap-1.5">
                        <input type="date" aria-label="From" value={range.from === 'all' ? '' : range.from} max={range.to} className={DATE}
                            onChange={(e) => e.target.value && setRange({ preset: 'custom', from: e.target.value, to: range.to })} />
                        <span className="text-xs text-gray-400">to</span>
                        <input type="date" aria-label="To" value={range.to} min={range.from === 'all' ? undefined : range.from} className={DATE}
                            onChange={(e) => e.target.value && setRange({ preset: 'custom', from: range.from, to: e.target.value })} />
                    </span>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-gray-100 px-4 pb-4 pt-3 md:grid-cols-3 xl:grid-cols-6">
                    <Pick label="Vendor" value={f.vendor} onChange={(x) => set({ vendor: x, campaign: 'all' })}
                        options={[{ value: 'all', label: 'All vendors' }, ...(everyone?.vendors || []).map((x) => ({ value: x.key, label: x.name }))]} />
                    <Pick label="Product" value={f.product} onChange={(x) => set({ product: x })}
                        options={[{ value: 'all', label: 'All products' }, ...keepPicked(r?.options.products, f.product)]} />
                    <Pick label="Campaign" value={f.campaign} onChange={(x) => set({ campaign: x })}
                        options={[{ value: 'all', label: 'All campaigns' }, ...(r?.options.campaigns || []).map((x) => ({ value: x.value, label: f.vendor === 'all' ? `${x.label} · ${vendorName(x.vendor)}` : x.label })), { value: 'price-list', label: 'Own price list' }, { value: 'none', label: 'No campaign' }]} />
                    <Pick label="Division" value={f.division} onChange={(x) => set({ division: x, district: 'all', thana: 'all' })}
                        options={[{ value: 'all', label: 'All divisions' }, ...BD_DIVISIONS.map((x) => ({ value: x.key, label: `${x.name} · ${x.bn}` }))]} />
                    <Pick label="District" value={f.district} onChange={(x) => set({ district: x, thana: 'all' })}
                        options={[{ value: 'all', label: 'All districts' }, ...BD_DISTRICTS.filter((x) => f.division === 'all' || x.division === f.division).map((x) => ({ value: x.key, label: `${x.name} · ${x.bn}` }))]} />
                    <Pick label="Thana" value={f.thana} onChange={(x) => set({ thana: x })}
                        options={[{ value: 'all', label: d ? `All of ${d.name}` : 'District first' }, ...keepPicked(thanaNames.map((x) => ({ value: x, label: x })), f.thana)]} />
                </div>
                {!!on && (
                    <div className="flex items-center justify-between gap-4 border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500">
                        <p>{f.product !== 'all' || f.campaign !== 'all' ? 'Only the chosen product or campaign is counted. Other items in the same order are left out.' : 'Everything below follows these filters.'}</p>
                        <button type="button" onClick={() => setF(NONE)} className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--color-primary)] hover:underline">
                            <LuX size={13} /> Clear {on} {on === 1 ? 'filter' : 'filters'}
                        </button>
                    </div>
                )}
            </div>

            {isError && <p className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load the figures. <button type="button" onClick={() => refetch()} className="font-semibold underline">Try again</button></p>}

            <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <TodayCard label="Sold orders" value={v(num(t?.orders))} tone="bg-[#d44348]" icon={<LuShoppingCart size={18} />} href={orderLink()}
                    hint={<>{change(t?.orders, p?.orders)} {num(t?.pieces)} pieces · {num(t?.placed)} placed</>} />
                <TodayCard label="Sale value" value={v(taka(t?.sale))} tone="bg-violet-500" icon={<LuWallet size={18} />}
                    hint={<>{change(t?.sale, p?.sale)} Average {taka(t?.average)} an order</>} />
                <TodayCard label="Vendors' commission" value={v(taka(t?.commission))} tone="bg-amber-500" icon={<LuPercent size={18} />}
                    hint={<>{t?.commissionRate || 0}% of the sale value</>} />
                <TodayCard label="Profit" value={v(taka(t?.karmoGets))} tone="bg-emerald-500" icon={<LuHandCoins size={18} />}
                    hint={<>{change(t?.karmoGets, p?.karmoGets)} Sale value less commission</>} />
            </div>

            <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
                <Panel title={metric === 'orders' ? 'Orders' : metric === 'sale' ? 'Sale value' : 'Profit'} description={`${monthly ? 'Month by month' : 'Day by day'} · ${period}`}
                    actions={<Toggle value={metric} onChange={setMetric} options={[{ value: 'orders', label: 'Orders' }, { value: 'sale', label: 'Sales' }, { value: 'karmoGets', label: 'Profit' }]} />}>
                    {r ? <DailyChart daily={trend.map((x) => ({ date: x.date, orders: x.orders, revenue: metric === 'karmoGets' ? x.karmoGets : x.sale }))} metric={metric === 'orders' ? 'orders' : 'revenue'}
                        money={metric === 'karmoGets' ? 'Profit' : 'Sales'} by={monthly ? 'month' : 'day'} height={330} /> : <div className="h-[330px] animate-pulse rounded-md bg-gray-50" />}
                </Panel>
                <Panel title="Totals" description={period}>
                    <Row label="Sale value" value={taka(t?.sale)} dot="#8b5cf6" />
                    <Row label="Vendors' commission" value={`−${taka(t?.commission)}`} tone="text-amber-600" dot="#f59e0b" />
                    <Row label="Profit" value={taka(t?.karmoGets)} tone="text-emerald-600" dot="#10b981" />
                    {t?.received != null && <Row label="Customers have paid" value={taka(t.received)} dot="#0ea5e9" />}
                    {t?.due != null && <Row label="Customers still owe" value={taka(t.due)} dot="#0ea5e9" />}
                    <Row label="Discount from MRP" value={taka(t?.mrpOff)} dot="#475569" />
                    <Row label="Not confirmed / on hold" value={`${num(t?.pending)} / ${num(t?.hold)}`} tone="text-gray-500" dot="#475569" />
                    <Row label="Cancelled / returned" value={`${num(t?.cancelled)} / ${num(t?.returned)} · ${t?.cancelRate || 0}%`} tone="text-gray-500" dot="#475569" />
                </Panel>
            </div>

            <div className="space-y-4">
                <Panel title="By vendor" description="Press a vendor to see only that one">
                    <Board rows={vendors} nameLabel="Vendor" onPick={(x) => set({ vendor: f.vendor === x ? 'all' : x, campaign: 'all' })} active={f.vendor} empty={none}
                        extra={r?.vendors.some((x) => x.owes !== null) ? { label: 'Owes Karmo now', cell: (key) => { const o = r?.vendors.find((x) => x.key === key)?.owes || 0; return <span className={o < 0 ? 'text-red-600' : undefined}>{taka(o)}</span>; } } : undefined} />
                </Panel>
                <Panel title="By campaign" description="Which campaign sold more and which less. Campaigns of these dates with no sale are listed too">
                    <Board rows={campaigns} nameLabel="Campaign" onPick={flip('campaign')} active={f.campaign} empty="No campaigns in these dates." />
                </Panel>
                <Panel title="By product" description="Press a product to see where, when and through whom it sold">
                    <Board rows={products} nameLabel="Product" onPick={flip('product')} active={f.product} empty={none} />
                </Panel>
                <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
                    <Panel title="By district" description={geo.unmatched.n ? `${ordersText(geo.unmatched.n)} with no known district ${geo.unmatched.n === 1 ? 'is' : 'are'} left out` : 'Press a district to see its thanas'}>
                        <Board rows={districts} nameLabel="District" onPick={(x) => set({ district: f.district === x ? 'all' : x, thana: 'all' })} active={f.district} empty={none} />
                    </Panel>
                    <Panel title="By thana" description="Orders that have a thana written">
                        <Board rows={thanas} nameLabel="Thana" empty={none} active={f.thana === 'all' ? undefined : `${f.thana}|${f.district}`}
                            onPick={(x) => { const [area, district] = x.split('|'); set(f.thana === area ? { thana: 'all' } : { thana: area, ...(district ? { district } : {}) }); }} />
                    </Panel>
                </div>
                <Panel title={monthly ? 'Month by month' : 'Day by day'} description={t?.placed ? `${pct(t.orders, t.placed)}% of the orders placed were sold` : undefined}
                    actions={<Link href={orderLink()} className="text-xs font-semibold text-[var(--color-primary)] hover:underline">See the orders</Link>}>
                    <Board key={monthly ? 'm' : 'd'} rows={days} nameLabel={monthly ? 'Month' : 'Date'} first="name" start={10} empty={none} />
                </Panel>
            </div>
        </div>
    );
}

/** A stored moment as its Dhaka day. */
const dhaka = (iso: string) => fmtDay(new Date(new Date(iso).getTime() + 6 * 3600e3).toISOString().slice(0, 10));

/** A picked value stays in its list even when these dates have none of it. */
function keepPicked(list: { value: string; label: string }[] = [], picked: string) {
    return picked === 'all' || list.some((x) => x.value === picked) ? list : [{ value: picked, label: picked }, ...list];
}
