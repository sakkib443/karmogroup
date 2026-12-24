"use client";

/** Dates on the first line, every other filter open under them. Used by Analytics and Compare. */
import React from 'react';
import { LuX } from 'react-icons/lu';
import { cx } from '@/components/admin/ui';
import { BD_DISTRICTS, BD_DIVISIONS, getDistrict } from '@/lib/bdGeo';
import { thanasOf } from '@/lib/bdThanas';
import { paymentMethodLabel } from '@/lib/orderStatus';
import { productOptions } from '@/lib/productTypes';
import type { Zone } from '@/lib/orderPlaces';
import { useGetVendorsQuery } from '@/redux/api/vendorApi';
import { EMPTY_FILTERS, SOURCE_NAME, VENDOR_ALL, VENDOR_GROUPS, type Filters } from './filters';
import { Pick } from './parts';
import { PRESETS } from './period';
import type { RangeState } from './RangeBar';

export default function FilterBar({ range, setRange, f, set, zones, sellable }: {
    range: RangeState; setRange: (v: RangeState) => void; f: Filters; set: (v: Partial<Filters>) => void; zones: Zone[]; sellable?: string[];
}) {
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const district = getDistrict(f.district)?.name;
    const thanas = thanasOf(district);
    const districts = f.geoDivision !== 'all' ? BD_DISTRICTS.filter((x) => x.division === f.geoDivision) : BD_DISTRICTS;
    const fields: { key: keyof Filters; label: string; all: string; options: { value: string; label: string }[]; also?: Partial<Filters> }[] = [
        { key: 'division', label: 'Product', all: 'All products', options: productOptions(sellable) },
        { key: 'vendor', label: 'Vendor', all: VENDOR_ALL, options: [...VENDOR_GROUPS, ...vendors.map((v) => ({ value: v._id, label: v.isDeleted ? `${v.name} (deleted)` : v.name }))] },
        { key: 'source', label: 'Source', all: 'All sources', options: Object.entries(SOURCE_NAME).map(([value, label]) => ({ value, label })) },
        { key: 'paymentMethod', label: 'Payment', all: 'All payments', options: ['cod', 'bkash', 'nagad', 'rocket', 'sslcommerz'].map((m) => ({ value: m, label: paymentMethodLabel(m) })) },
        { key: 'zone', label: 'Zone', all: 'All zones', options: zones.map((z) => ({ value: z._id, label: z.name })) },
        { key: 'geoDivision', label: 'Division', all: 'All divisions', options: BD_DIVISIONS.map((v) => ({ value: v.key, label: `${v.name} · ${v.bn}` })), also: { district: 'all', thana: 'all' } },
        { key: 'district', label: 'District', all: 'All districts', options: districts.map((x) => ({ value: x.key, label: `${x.name} · ${x.bn}` })), also: { thana: 'all' } },
        {
            key: 'thana', label: 'Thana', all: district ? `All of ${district}` : 'District first',
            options: [...(f.thana !== 'all' && !thanas.includes(f.thana) ? [f.thana] : []), ...thanas].map((x) => ({ value: x, label: x })),
        },
    ];
    const on = fields.filter((x) => f[x.key] !== 'all').length;
    const DATE = 'h-8 w-[128px] rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-700 outline-none focus:border-gray-500';
    return (
        <div className="mb-4 rounded-2xl border border-gray-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
                <div className="flex max-w-full gap-0.5 overflow-x-auto [scrollbar-width:none]">
                    {PRESETS.map((p) => (
                        <button key={p.key} type="button" aria-pressed={range.preset === p.key} onClick={() => setRange({ preset: p.key, ...p.range() })}
                            className={cx('h-8 shrink-0 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition', range.preset === p.key ? 'bg-[var(--color-primary)] text-white' : 'text-gray-600 hover:bg-gray-100')}>
                            {p.label}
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
            <div className="grid grid-cols-2 gap-2 border-t border-gray-100 px-4 pb-4 pt-3 lg:grid-cols-4">
                {fields.map((x) => <Pick key={x.key} label={x.label} value={f[x.key]} onChange={(v) => set({ [x.key]: v, ...x.also })} options={[{ value: 'all', label: x.all }, ...x.options]} />)}
            </div>
            {!!on && (
                <div className="flex items-center justify-between gap-4 border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500">
                    <p>{f.division !== 'all' ? 'The money is for the chosen product only. Other items in the same order, delivery and discounts are left out.' : 'Everything below follows these filters.'}</p>
                    <button type="button" onClick={() => set(EMPTY_FILTERS)} className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--color-primary)] hover:underline">
                        <LuX size={13} /> Clear {on} {on === 1 ? 'filter' : 'filters'}
                    </button>
                </div>
            )}
        </div>
    );
}
