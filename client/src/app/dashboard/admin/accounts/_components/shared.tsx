"use client";

/**
 * Pieces every Accounts tab shares: the filters (dates, source, vendors, the three
 * include/exclude checkboxes, division and product search), flat light tiles, notes and
 * the authorised file download.
 */
import React, { useEffect, useRef, useState } from 'react';
import { LuChevronDown, LuInfo, LuTriangleAlert } from 'react-icons/lu';
import { SearchInput, SelectPill, cx } from '@/components/admin/ui';
import { PRODUCT_TYPES } from '@/lib/productTypes';
import { fetchFile, saveBlob } from '@/lib/reportFile';
import { accountsParams, type AccountsQuery, type AccountsSource } from '@/redux/api/accountsApi';
import { useGetVendorsQuery } from '@/redux/api/vendorApi';
import RangeBar, { startRange, type RangeState } from '../../analytics/_components/RangeBar';
import { money } from './format';

export const RANGE_KEYS = ['today', '7d', '30d', 'month', 'lastMonth', 'all'];

export type AccountsFilters = {
    range: RangeState;
    source: AccountsSource;
    vendors: string[];
    withCourier: boolean;
    withGateway: boolean;
    withCost: boolean;
    division: string;
    q: string;
};

export const START_FILTERS: AccountsFilters = {
    range: startRange('month'),
    source: 'all',
    vendors: [],
    withCourier: true,
    withGateway: true,
    withCost: false,
    division: 'all',
    q: '',
};

/** The query the API takes. "All time" sends no `from`. */
export function toQuery(f: AccountsFilters, opts: { division?: boolean } = {}): AccountsQuery {
    return {
        from: f.range.from === 'all' ? undefined : f.range.from,
        to: f.range.to,
        source: f.source,
        vendor: f.source !== 'own' && f.vendors.length ? f.vendors.join(',') : undefined,
        withCourier: f.withCourier,
        withGateway: f.withGateway,
        withCost: f.withCost,
        ...(opts.division ? { division: f.division, q: f.q.trim() || undefined } : {}),
    };
}

/* ─── Filters ────────────────────────────────────────────── */

function VendorPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);
    const label = !value.length ? 'All vendors'
        : value.length === 1 ? (vendors.find((v) => v._id === value[0])?.name || '1 vendor') : `${value.length} vendors`;
    const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
    return (
        <div ref={ref} className="relative">
            <button type="button" onClick={() => setOpen((o) => !o)}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-gray-100 px-4 text-sm text-gray-800 hover:bg-gray-200/70">
                {label} <LuChevronDown size={14} className="text-gray-500" />
            </button>
            {open && (
                <div className="absolute left-0 top-10 z-30 max-h-72 w-60 overflow-auto rounded-md border border-gray-200 bg-white p-1 shadow-lg">
                    <button type="button" onClick={() => onChange([])} className="w-full rounded px-3 py-1.5 text-left text-xs font-semibold text-[var(--color-primary)] hover:bg-gray-50">All vendors</button>
                    {!vendors.length && <p className="px-3 py-2 text-xs text-gray-500">No vendors yet.</p>}
                    {vendors.map((v) => (
                        <label key={v._id} className="flex cursor-pointer items-center gap-2 rounded px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                            <input type="checkbox" checked={value.includes(v._id)} onChange={() => toggle(v._id)} className="accent-[var(--color-primary)]" />
                            <span className="truncate">{v.name}</span>
                            {v.isDeleted && <span className="ml-auto text-[10px] text-gray-400">removed</span>}
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
}

/**
 * Whose sales: All, Karmo's own (website and phone), or one vendor — one tab each, so the
 * accounts officer sees at a click what came from Karmo and what from each marketplace.
 */
export function SourceTabs({ f, set }: { f: AccountsFilters; set: (patch: Partial<AccountsFilters>) => void }) {
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const tabs = [
        { key: 'all', label: 'All', on: f.source === 'all' && !f.vendors.length, pick: { source: 'all' as AccountsSource, vendors: [] } },
        { key: 'own', label: 'Karmo own', on: f.source === 'own', pick: { source: 'own' as AccountsSource, vendors: [] } },
        { key: 'vendors', label: 'All vendors', on: f.source === 'vendor' && !f.vendors.length, pick: { source: 'vendor' as AccountsSource, vendors: [] } },
        ...vendors.map((v) => ({
            key: v._id, label: v.isDeleted ? `${v.name} (removed)` : v.name, color: v.color,
            on: f.source !== 'own' && f.vendors.length === 1 && f.vendors[0] === v._id,
            pick: { source: 'vendor' as AccountsSource, vendors: [v._id] },
        })),
    ];
    const several = f.source !== 'own' && f.vendors.length > 1;
    return (
        <div className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gray-200" role="tablist" aria-label="Sold by">
            {tabs.map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={t.on} onClick={() => set(t.pick)}
                    className={cx('-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2 text-sm font-medium transition',
                        t.on ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-gray-500 hover:text-gray-800')}>
                    {'color' in t && t.color && <span className="h-2 w-2 rounded-full" style={{ background: t.color }} />}
                    {t.label}
                </button>
            ))}
            {several && <span className="self-center px-2 text-xs text-gray-500">{f.vendors.length} vendors picked</span>}
        </div>
    );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
    return (
        <label className={cx('inline-flex h-9 cursor-pointer select-none items-center gap-2 rounded-md border px-3 text-sm transition',
            checked ? 'border-[rgba(var(--color-primary-rgb),0.35)] bg-[rgba(var(--color-primary-rgb),0.05)] text-gray-900' : 'border-gray-200 bg-white text-gray-500')}>
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[var(--color-primary)]" />
            {children}
        </label>
    );
}

const DIVISIONS = [{ value: 'all', label: 'All product types' }, ...PRODUCT_TYPES.map((t) => ({ value: t.key, label: t.name }))];

export function AccountsFilterBar({ f, set, products = false, checks = true, sourceFilter = true, rangeBar }: {
    f: AccountsFilters;
    set: (patch: Partial<AccountsFilters>) => void;
    /** division and product search (Products tab) */
    products?: boolean;
    checks?: boolean;
    sourceFilter?: boolean;
    /** replaces the usual date presets (Sales › Day by day has its own) */
    rangeBar?: React.ReactNode;
}) {
    return (
        <div className="mb-4 space-y-2.5 rounded-md border border-gray-200 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            {sourceFilter && <SourceTabs f={f} set={set} />}
            {rangeBar ?? <RangeBar value={f.range} onChange={(range) => set({ range })} keys={RANGE_KEYS} />}
            <div className="flex flex-wrap items-center gap-2">
                {sourceFilter && f.source !== 'own' && <VendorPicker value={f.vendors} onChange={(vendors) => set({ vendors })} />}
                {products && (
                    <>
                        <SelectPill ariaLabel="Product type" value={f.division} onChange={(division) => set({ division })} options={DIVISIONS} selectClassName="!rounded-md" />
                        <SearchInput value={f.q} onChange={(q) => set({ q })} placeholder="Search product…" className="sm:w-60" inputClassName="!rounded-md" />
                    </>
                )}
                {checks && (
                    <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                        <span className="text-xs text-gray-500">Take off the profit:</span>
                        <Check checked={f.withCourier} onChange={(withCourier) => set({ withCourier })}>Courier charge</Check>
                        <Check checked={f.withGateway} onChange={(withGateway) => set({ withGateway })}>Payment gateway charge</Check>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ─── Tiles and notes ────────────────────────────────────── */

export const TILE_TONES = {
    gray: 'bg-gray-50',
    blue: 'bg-blue-50/60',
    sky: 'bg-sky-50/60',
    green: 'bg-emerald-50/60',
    amber: 'bg-amber-50/60',
    red: 'bg-rose-50/60',
    violet: 'bg-violet-50/60',
    teal: 'bg-teal-50/60',
} as const;

export function Tile({ label, value, hint, tone = 'gray', strong, loading, off }: {
    label: React.ReactNode; value: number | null | undefined; hint?: React.ReactNode;
    tone?: keyof typeof TILE_TONES; strong?: boolean; loading?: boolean;
    /** left out of the profit (its checkbox is off) */
    off?: boolean;
}) {
    return (
        <div className={cx('rounded-md border border-gray-200/80 p-3.5', TILE_TONES[tone], off && 'opacity-55')}>
            <p className="text-xs font-medium text-gray-600">{label}</p>
            {loading ? <div className="mt-2 h-6 w-24 animate-pulse rounded bg-white/80" />
                : <p className={cx('mt-1 font-semibold tabular-nums tracking-tight', strong ? 'text-[22px]' : 'text-lg', (value || 0) < 0 ? 'text-red-600' : 'text-gray-900')}>{money(value)}</p>}
            {hint && <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>}
        </div>
    );
}

/** onRetry: shows a "Try again" button (for a failed load). */
export function Note({ tone = 'info', children, onRetry }: { tone?: 'info' | 'warn' | 'error'; children: React.ReactNode; onRetry?: () => void }) {
    const cls = tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-sky-200 bg-sky-50 text-sky-800';
    return (
        <div className={cx('mb-3 flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-sm', cls)}>
            {tone === 'info' ? <LuInfo size={15} className="mt-0.5 shrink-0" /> : <LuTriangleAlert size={15} className="mt-0.5 shrink-0" />}
            <div>
                {children}
                {onRetry && <> <button type="button" onClick={onRetry} className="font-medium text-[var(--color-primary)] underline">Try again</button></>}
            </div>
        </div>
    );
}

export const Panel = ({ title, description, actions, children, className }: {
    title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string;
}) => (
    <section className={cx('min-w-0 rounded-md border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_16px_-10px_rgba(16,24,40,0.1)]', className)}>
        {(title || actions) && (
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                    {title && <h2 className="text-[15px] font-semibold text-gray-900">{title}</h2>}
                    {description && <p className="mt-0.5 text-xs text-gray-500">{description}</p>}
                </div>
                {actions}
            </div>
        )}
        {children}
    </section>
);

export const errorText = (e: unknown, fallback = 'Something went wrong. Try again in a moment.') => {
    const d = (e as { data?: { message?: string } })?.data;
    return d?.message || fallback;
};

/* ─── File download (with the staff member's token) ──────── */

export async function downloadFile(path: string, params: Record<string, unknown>, filename: string) {
    const qs = new URLSearchParams(accountsParams(params));
    const res = await fetchFile(`${path}${qs.toString() ? `?${qs}` : ''}`);
    saveBlob(await res.blob(), filename);
}

/** The filters in use, in words, for the top of a downloaded file. */
export function useFilterWords(f: AccountsFilters, opts: { products?: boolean; checks?: boolean } = {}): string[] {
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const picked = f.source !== 'own' ? f.vendors.map((id) => vendors.find((v) => v._id === id)?.name || 'Vendor').join(', ') : '';
    return [
        f.source === 'own' ? 'Sold by: Karmo own' : picked ? `Vendor: ${picked}` : f.source === 'vendor' ? 'Sold by: all vendors' : '',
        opts.products && f.division !== 'all' ? `Product type: ${DIVISIONS.find((d) => d.value === f.division)?.label || f.division}` : '',
        opts.products && f.q.trim() ? `Product: ${f.q.trim()}` : '',
        opts.checks !== false && !f.withCourier ? 'Courier charge not taken off the profit' : '',
        opts.checks !== false && !f.withGateway ? 'Gateway charge not taken off the profit' : '',
    ].filter(Boolean);
}

export const ACCOUNT_LABEL: Record<string, string> = {
    bank: 'Bank', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', cash: 'Cash', courier: 'With couriers', gateway: 'Payment gateway',
};

/** Positive = the vendor owes Karmo. */
export const balanceText = (b: number) => (b > 0 ? 'vendor owes Karmo' : b < 0 ? 'Karmo owes the vendor' : 'settled');
