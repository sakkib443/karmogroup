/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

/**
 * Add order › the product lines: what a line is, how its price follows its size or the
 * vendor's price row, the product picker and one line's row.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LuPlus, LuMinus, LuX, LuSearch, LuPackagePlus, LuPenLine, LuChevronDown, LuPackageOpen } from 'react-icons/lu';
import { useGetProductsQuery } from '@/redux/api/productApi';
import type { VendorPriceLookup } from '@/redux/api/vendorApi';
import { taka, cx } from '@/components/admin/ui';
import { getDisplayPrice } from '@/utils/offerPrice';
import { karmoCatalogue, quoteItem, heightRule, referenceSize, type CatalogueItem, type Option } from '@/components/admin/orders/karmoCatalogue';

/** The fabric (or foam colour) list with a swatch before each name (owner, 31 Dec 2026). */
function OptionPicker({ title, options, value, onChange }: { title: string; options: Option[]; value: string; onChange: (id: string) => void }) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const now = options.find((o) => o.id === value) || options[0];
    useEffect(() => {
        if (!open) return undefined;
        const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', off);
        document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
    }, [open]);
    const swatch = (o?: Option, big = false) => (
        <span className={cx('shrink-0 overflow-hidden rounded border border-gray-200 bg-gray-100', big ? 'h-8 w-8' : 'h-6 w-6')}>
            {o?.image ? <img src={o.image} alt="" className="h-full w-full object-cover" /> : null}
        </span>
    );
    return (
        <div ref={box} className="relative">
            <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={title} onClick={() => setOpen((v) => !v)}
                className={cx(SMALL, 'flex min-w-[11rem] cursor-pointer items-center gap-2 pl-1.5 pr-2 text-left')}>
                {swatch(now)}
                <span className="min-w-0 flex-1 truncate">{now?.label || '—'}</span>
                <LuChevronDown size={14} className={cx('shrink-0 text-gray-400 transition', open && 'rotate-180')} />
            </button>
            {open && (
                <ul role="listbox" aria-label={title}
                    className="absolute left-0 z-30 mt-1 max-h-72 w-60 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg">
                    {options.map((o) => (
                        <li key={o.id}>
                            <button type="button" role="option" aria-selected={o.id === now?.id} onClick={() => { onChange(o.id); setOpen(false); }}
                                className={cx('flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition',
                                    o.id === now?.id ? 'bg-[rgba(var(--color-primary-rgb),0.08)] font-medium text-[var(--color-primary)]' : 'text-gray-700 hover:bg-gray-50')}>
                                {swatch(o, true)}
                                <span className="truncate">{o.label}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/* ─── Lines ──────────────────────────────────────────────── */

export type Line = {
    key: string;
    kind: 'catalogue' | 'product' | 'custom';
    item?: CatalogueItem;
    productId?: string;
    image: string;
    name: string;
    division: string;
    sizeId: string;
    w: string; l: string; h: string;
    option: string;
    sizeText: string;
    qty: number;
    price: string;
    mrp: number;
    priceEdited: boolean;
    /** Vendor + product + size whose vendor price was last looked up for this line. */
    vendorKey?: string;
    /** That vendor's price row for today (null = none), and the price the line had before it was filled in. */
    vendorRow?: { mrp: number; salePrice: number; discount: number; commission?: number; karmoGets?: number; exactSize: boolean; was: string; wasMrp: number; campaign?: string; pct?: number } | null;
    /** A typed product under a campaign: the campaign's percent off MRP and its name (the system has no MRP for it). */
    vendorPct?: number;
    vendorCampaign?: string;
};

export const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

/* ─── The vendor's own price on a line ───────────────────── */

/** What the server matches a line on: the catalogue slug or product id, else the typed name. */
export const productKeyOf = (l: Line) => (l.kind === 'catalogue' ? l.item?.slug || '' : l.kind === 'product' ? l.productId || '' : '');
export const vendorKeyOf = (vendor: string, l: Line) => `${vendor}|${productKeyOf(l)}|${l.name.trim().toLowerCase()}|${sizeOf(l)}`;

/** The line's own price and MRP, as they are without any vendor: what a campaign takes its percent off. */
export function ownPriceOf(l: Line): { price: string; mrp: number } {
    if (l.kind === 'catalogue') {
        const q = requote({ ...l, priceEdited: false });
        return { price: q.price, mrp: q.mrp };
    }
    return l.vendorRow ? { price: l.vendorRow.was, mrp: l.vendorRow.wasMrp } : { price: l.price, mrp: l.mrp };
}
/** The MRP sent with the vendor price lookup (0 for a typed product: it has none). */
export const lookupMrpOf = (l: Line) => {
    if (l.kind === 'custom') return 0;
    const own = ownPriceOf(l);
    return Math.round(own.mrp > 0 ? own.mrp : num(own.price) || 0);
};
/** A typed product under a campaign: the MRP that gives this price (price = MRP less the percent, in whole taka). */
export function mrpForPrice(price: number, pct: number) {
    if (!(pct > 0) || !(price > 0)) return 0;
    const at = (m: number) => Math.round((m * (100 - pct)) / 100);
    const guess = Math.round((price * 100) / (100 - pct));
    for (let d = 0; d <= 3; d += 1) for (const m of [guess + d, guess - d]) if (m > 0 && at(m) === Math.round(price)) return m;
    return 0;
}

/**
 * A vendor order line takes the vendor's price of today: from the product's own price row,
 * else from the vendor's campaign (the MRP less its percent). The order desk cannot change it
 * (the server refuses another price); an admin can. No terms today: the line goes back to the
 * price it had. A typed product has no MRP of its own, so under a campaign staff type the
 * vendor's price and the line only remembers the campaign.
 */
export function applyVendorPrice(l: Line, key: string, r: VendorPriceLookup | null): Line {
    const row = r?.row;
    const t = r?.terms || (row ? { source: 'row' as const, mrp: row.mrp, price: row.salePrice as number | null, discountPct: row.discountPercent, commissionType: row.commissionType, commissionValue: row.commissionValue } : null);
    const campaign = t?.source === 'campaign' ? r?.campaign?.name || 'Campaign' : '';
    if (l.kind === 'custom' && !row) {
        const back = l.vendorRow ? { ...l, price: l.vendorRow.was, mrp: l.vendorRow.wasMrp } : l;
        return { ...back, vendorKey: key, vendorRow: null, vendorPct: campaign ? t!.discountPct : 0, vendorCampaign: campaign };
    }
    if (t && t.price !== null) {
        const own = ownPriceOf(l);
        const commission = row ? row.commission : t.commissionType === 'fixed' ? Math.min(t.price, Math.round(t.commissionValue)) : Math.round((t.price * t.commissionValue) / 100);
        return { ...l, vendorKey: key, price: String(t.price), mrp: t.mrp, priceEdited: true, vendorPct: 0, vendorCampaign: campaign,
            vendorRow: { mrp: t.mrp, salePrice: t.price, discount: Math.max(0, t.mrp - t.price), commission, karmoGets: t.price - commission, exactSize: row ? !!r?.exactSize : true, was: own.price, wasMrp: own.mrp, campaign, pct: t.discountPct } };
    }
    if (l.vendorRow) {
        const back = { ...l, price: l.vendorRow.was, mrp: l.vendorRow.wasMrp, priceEdited: l.kind !== 'catalogue' };
        return { ...requote(back), vendorKey: key, vendorRow: null, vendorPct: 0, vendorCampaign: '' };
    }
    return { ...l, vendorKey: key, vendorRow: null, vendorPct: 0, vendorCampaign: '' };
}

export const DIVISIONS = [
    { value: 'mattress', label: 'Mattress' },
    { value: 'foam', label: 'Foam' },
    { value: 'fiber_pillow', label: 'Fiber Pillow' },
    { value: 'hometex', label: 'Hometex' },
    { value: 'chemicals', label: 'Chemicals' },
];
const divisionLabel = (d: string) => DIVISIONS.find((x) => x.value === d)?.label || d || 'General';

/** A catalogue line's price follows its size until staff type their own. */
export function requote(line: Line): Line {
    if (line.kind !== 'catalogue' || !line.item || line.priceEdited) return line;
    const q = quoteItem(line.item, num(line.w), num(line.l), num(line.h));
    return q.ok ? { ...line, price: String(q.unit), mrp: q.mrp } : { ...line, price: '', mrp: 0 };
}

function catalogueLine(item: CatalogueItem): Line {
    const ref = referenceSize(item);
    return requote({
        key: newKey(), kind: 'catalogue', item, image: item.image, name: item.name, division: item.division,
        sizeId: ref?.id || 'custom', w: String(ref?.w || ''), l: String(ref?.l || ''), h: String(ref?.h || item.defaultHeight),
        option: item.options[0]?.id || '', sizeText: '', qty: 1, price: '', mrp: 0, priceEdited: false,
    });
}

function productLine(p: any): Line {
    // The price of today, as the website and the order server have it: the offer price only inside the offer's dates.
    const price = getDisplayPrice(p).currentPrice;
    return {
        key: newKey(), kind: 'product', productId: p._id, image: p.thumbnail || '', name: p.name,
        division: String(p.division || p.category?.name || '').toLowerCase().replace(/[\s-]+/g, '_'),
        sizeId: '', w: '', l: '', h: '', option: '', sizeText: '', qty: 1,
        price: String(price), mrp: Number(p.originalPrice) > price ? Number(p.originalPrice) : 0, priceEdited: false,
    };
}

export const customLine = (): Line => ({
    key: newKey(), kind: 'custom', image: '', name: '', division: 'mattress', sizeId: '', w: '', l: '', h: '',
    option: '', sizeText: '', qty: 1, price: '', mrp: 0, priceEdited: true,
});

/** What goes on the order as the line's size, e.g. "Damask 1 · 69 × 81 × 12 inch". */
export function sizeOf(line: Line) {
    if (line.kind !== 'catalogue' || !line.item) return line.sizeText.trim();
    const opt = line.item.options.find((o) => o.id === line.option)?.label;
    return [opt, `${line.w} × ${line.l} × ${line.h} inch`].filter(Boolean).join(' · ');
}

/* ─── Shared small input ─────────────────────────────────── */

export const SMALL = 'h-9 rounded-md border border-gray-200 bg-white px-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.12)]';

/** A ৳ amount box. */
export function MoneyInput({ value, onChange, className, ...rest }: { value: string; onChange: (v: string) => void; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
    return (
        <label className="relative inline-block">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">৳</span>
            <input className={cx(SMALL, 'pl-6 tabular-nums', className)} inputMode="numeric" value={value}
                onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))} {...rest} />
        </label>
    );
}

/* ─── Product picker ─────────────────────────────────────── */

export function ProductPicker({ onPick, onCustom, empty }: { onPick: (l: Line) => void; onCustom: () => void; empty?: boolean }) {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const box = useRef<HTMLDivElement>(null);
    const catalogue = useMemo(() => karmoCatalogue(), []);
    const { data: productsRes } = useGetProductsQuery({ status: 'active', includeDrafts: true, limit: 100, sort: 'name' }, { skip: !open });
    const products: any[] = productsRes?.data || [];

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    const t = q.trim().toLowerCase();
    const match = (name: string) => !t || name.toLowerCase().includes(t);
    const groups = [
        { title: 'Mattress', rows: catalogue.filter((c) => c.division === 'mattress' && match(c.name)).map((c) => ({ id: c.key, name: c.name, image: c.image, hint: `from ${taka(c.price)}`, line: () => catalogueLine(c) })) },
        { title: 'Foam', rows: catalogue.filter((c) => c.division === 'foam' && match(c.name)).map((c) => ({ id: c.key, name: c.name, image: c.image, hint: `from ${taka(c.price)}`, line: () => catalogueLine(c) })) },
        { title: 'Other products', rows: products.filter((p) => match(p.name || '')).map((p) => ({ id: p._id, name: p.name, image: p.thumbnail, hint: taka(getDisplayPrice(p).currentPrice), line: () => productLine(p) })) },
    ].filter((g) => g.rows.length);

    const buttons = (
        <div className={cx('flex flex-wrap gap-2', empty && 'justify-center')}>
            <button type="button" onClick={() => setOpen((o) => !o)}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-[var(--color-primary)] bg-white px-3.5 text-sm font-semibold text-[var(--color-primary)] transition hover:bg-[rgba(var(--color-primary-rgb),0.05)]">
                <LuPackagePlus size={16} /> Add product <LuChevronDown size={14} className="opacity-60" />
            </button>
            <button type="button" onClick={onCustom}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-gray-200 bg-white px-3 text-sm font-medium text-gray-600 transition hover:bg-gray-50 hover:text-gray-900">
                <LuPenLine size={15} /> Custom item
            </button>
        </div>
    );

    return (
        <div ref={box} className="relative">
            {empty ? (
                <div className="rounded-md border border-dashed border-gray-300 bg-gray-50/60 px-4 py-6 text-center">
                    <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-md bg-white text-gray-400 shadow-sm">
                        <LuPackageOpen size={20} />
                    </span>
                    <p className="text-sm font-medium text-gray-700">No products yet</p>
                    <p className="mb-4 mt-0.5 text-xs text-gray-500">Pick from Karmo&apos;s mattresses, foam and other products, or type a custom item.</p>
                    {buttons}
                </div>
            ) : buttons}

            {open && (
                <div className={cx('absolute z-30 w-full max-w-md overflow-hidden rounded-md border border-gray-200 bg-white shadow-xl', empty ? 'left-1/2 top-[calc(100%-1.5rem)] -translate-x-1/2' : 'left-0 top-11')}>
                    <div className="flex items-center gap-2 border-b border-gray-100 px-3">
                        <LuSearch size={15} className="text-gray-400" />
                        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…"
                            className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-gray-400" />
                    </div>
                    <div className="max-h-80 overflow-y-auto py-1 text-left">
                        {groups.length === 0 && <p className="px-4 py-6 text-center text-sm text-gray-400">Nothing matches “{q}”.</p>}
                        {groups.map((g) => (
                            <div key={g.title}>
                                <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{g.title}</p>
                                {g.rows.map((r) => (
                                    <button key={r.id} type="button" onClick={() => { onPick(r.line()); setOpen(false); setQ(''); }}
                                        className="flex w-full items-center gap-3 px-4 py-2 text-left transition hover:bg-gray-50">
                                        <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-gray-100 bg-gray-50">
                                            {r.image && <img src={r.image} alt="" className="h-full w-full object-cover" />}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate text-sm text-gray-800">{r.name}</span>
                                        <span className="shrink-0 text-xs tabular-nums text-gray-400">{r.hint}</span>
                                    </button>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

/* ─── One line ───────────────────────────────────────────── */

const MINI_LABEL = 'mb-1 block text-[11px] font-medium uppercase tracking-wide text-gray-400';

/** "500 g", "7.7 kg". */
export const kgText = (kg: number) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${Math.round(kg * 10) / 10} kg`);

export function LineRow({ line, index, onChange, onRemove, vendor = '', lockVendorPrice = false, weight }: { line: Line; index: number; onChange: (l: Line) => void; onRemove: () => void; vendor?: string; lockVendorPrice?: boolean; weight?: { kg: number; mattress: boolean } }) {
    // The vendor's price is filled in by itself; only an admin can type another one.
    const locked = lockVendorPrice && !!vendor && !!line.vendorRow && !!line.vendorKey?.startsWith(`${vendor}|`);
    const set = (patch: Partial<Line>) => onChange(requote({ ...line, ...patch }));
    const price = num(line.price);
    const total = Number.isFinite(price) ? price * line.qty : 0;
    const item = line.item;
    const hr = item ? heightRule(item) : null;
    const priceBad = line.price !== '' && !Number.isFinite(price);

    return (
        <li className="rounded-md border border-gray-200 bg-white">
            {/* Name + remove */}
            <div className="flex items-start gap-3 p-3.5">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-gray-100 bg-gray-50">
                    {line.image
                        ? <img src={line.image} alt="" className="h-full w-full object-cover" />
                        : <span className="flex h-full w-full items-center justify-center text-sm font-semibold text-gray-300">{index + 1}</span>}
                </span>
                <div className="min-w-0 flex-1">
                    {line.kind === 'custom' ? (
                        <input className={cx(SMALL, 'w-full font-medium', !line.name.trim() && 'border-amber-300')} placeholder="Product name *" value={line.name} autoFocus
                            onChange={(e) => set({ name: e.target.value })} />
                    ) : <p className="truncate text-sm font-semibold text-gray-900">{line.name}</p>}
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 font-medium text-gray-600">{divisionLabel(line.division)}</span>
                        {line.kind === 'custom' && <span className="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700">Custom item</span>}
                        {line.kind === 'catalogue' && sizeOf(line) && <span className="truncate text-gray-400">{sizeOf(line)}</span>}
                    </p>
                </div>
                <button type="button" onClick={onRemove} aria-label="Remove line" title="Remove"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition hover:bg-red-50 hover:text-red-600">
                    <LuX size={16} />
                </button>
            </div>

            {/* Size */}
            <div className="border-t border-gray-100 px-3.5 py-3">
                {item ? (
                    <div className="space-y-2.5">
                        {/* A mattress is typed in inches; the Single / Double / Queen / King buttons are for foam only (owner, 31 Dec 2026). */}
                        {item.isFoam && <div>
                            <span className={MINI_LABEL}>Size</span>
                            <div className="flex flex-wrap gap-1.5">
                                {item.sizes.map((s) => (
                                    <button key={s.id} type="button"
                                        onClick={() => set(s.id === 'custom' ? { sizeId: 'custom' } : { sizeId: s.id, w: String(s.w), l: String(s.l), h: String(hr?.fixed ?? (line.h || s.h)) })}
                                        className={cx('rounded-md border px-2.5 py-1.5 text-xs transition',
                                            line.sizeId === s.id ? 'border-[var(--color-primary)] bg-[rgba(var(--color-primary-rgb),0.06)] font-medium text-[var(--color-primary)]' : 'border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50')}>
                                        {s.note}{s.id !== 'custom' && <span className="ml-1 opacity-60">{s.label}</span>}
                                    </button>
                                ))}
                            </div>
                        </div>}
                        <div className="flex flex-wrap items-end gap-3">
                            <div>
                                <span className={MINI_LABEL}>W × L × H (inch)</span>
                                <div className="flex items-center gap-1.5 text-sm text-gray-500">
                                    {line.sizeId === 'custom' || !item.isFoam ? (<>
                                        <input className={cx(SMALL, 'w-16 text-center')} inputMode="numeric" aria-label="Width (inch)" value={line.w} onChange={(e) => set({ w: e.target.value })} />
                                        ×
                                        <input className={cx(SMALL, 'w-16 text-center')} inputMode="numeric" aria-label="Length (inch)" value={line.l} onChange={(e) => set({ l: e.target.value })} />
                                        ×
                                    </>) : <span className="inline-flex h-9 items-center rounded-md bg-gray-50 px-2.5 tabular-nums text-gray-700">{line.w} × {line.l} ×</span>}
                                    {hr?.options ? (
                                        <select className={cx(SMALL, 'cursor-pointer')} aria-label="Height (inch)" value={line.h} onChange={(e) => set({ h: e.target.value })}>
                                            {hr.options.map((o) => <option key={o} value={o}>{o}</option>)}
                                        </select>
                                    ) : hr?.fixed != null ? <span className="inline-flex h-9 items-center rounded-md bg-gray-50 px-2.5 tabular-nums text-gray-700">{hr.fixed}</span> : (
                                        <input className={cx(SMALL, 'w-16 text-center')} inputMode="numeric" aria-label="Height (inch)"
                                            title={hr?.min != null ? `${hr.min}–${hr.max ?? ''} inch` : undefined}
                                            value={line.h} onChange={(e) => set({ h: e.target.value })} />
                                    )}
                                </div>
                            </div>
                            {item.options.length > 0 && (
                                <div>
                                    <span className={MINI_LABEL}>{item.optionTitle || 'Option'}</span>
                                    <OptionPicker title={item.optionTitle || 'Option'} options={item.options} value={line.option} onChange={(id) => set({ option: id })} />
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-wrap gap-3">
                        <div className="min-w-0 flex-1">
                            <span className={MINI_LABEL}>Size / details</span>
                            <input className={cx(SMALL, 'w-full')} placeholder="e.g. 72 × 80 × 6 inch, blue" value={line.sizeText}
                                onChange={(e) => set({ sizeText: e.target.value })} />
                        </div>
                        {line.kind === 'custom' && (
                            <div>
                                <span className={MINI_LABEL}>Division</span>
                                <select className={cx(SMALL, 'cursor-pointer')} aria-label="Division" value={line.division} onChange={(e) => set({ division: e.target.value })}>
                                    {DIVISIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                                </select>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Qty · price · total */}
            <div className="flex flex-wrap items-end gap-3 rounded-b-md border-t border-gray-100 bg-gray-50/70 px-3.5 py-3">
                <div>
                    <span className={MINI_LABEL}>Qty</span>
                    <div className="inline-flex h-9 items-center rounded-md border border-gray-200 bg-white">
                        <button type="button" aria-label="Less" onClick={() => set({ qty: Math.max(1, line.qty - 1) })}
                            className="flex h-full w-9 items-center justify-center text-gray-500 hover:text-gray-900"><LuMinus size={14} /></button>
                        <input className="h-full w-10 bg-transparent text-center text-sm tabular-nums outline-none" inputMode="numeric" aria-label="Quantity" value={line.qty}
                            onChange={(e) => set({ qty: Math.max(1, Math.min(999, Number(e.target.value.replace(/\D/g, '')) || 1)) })} />
                        <button type="button" aria-label="More" onClick={() => set({ qty: Math.min(999, line.qty + 1) })}
                            className="flex h-full w-9 items-center justify-center text-gray-500 hover:text-gray-900"><LuPlus size={14} /></button>
                    </div>
                </div>
                <div>
                    <span className={MINI_LABEL}>Unit price</span>
                    <div className="flex items-center gap-2">
                        <label className="relative">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">৳</span>
                            <input className={cx(SMALL, 'w-28 pl-6 tabular-nums', (priceBad || line.price === '') && 'border-red-300')} inputMode="numeric"
                                aria-label="Unit price" placeholder="Price" value={line.price} readOnly={locked}
                                title={locked ? 'The vendor’s price: only an admin can change it' : undefined}
                                onChange={(e) => { if (!locked) onChange({ ...line, price: e.target.value.replace(/[^\d.]/g, ''), priceEdited: true }); }} />
                        </label>
                        {line.mrp > price && Number.isFinite(price) && <span className="text-xs tabular-nums text-gray-400 line-through">{taka(line.mrp)}</span>}
                        {line.priceEdited && line.kind === 'catalogue' && !(vendor && line.vendorRow) && (
                            <button type="button" onClick={() => onChange(requote({ ...line, priceEdited: false }))}
                                className="text-xs font-medium text-[var(--color-primary)] hover:underline">Website price</button>
                        )}
                    </div>
                </div>
                <div className="ml-auto text-right">
                    <span className={MINI_LABEL}>Line total</span>
                    <span className="block text-base font-semibold tabular-nums text-gray-900">{taka(total)}</span>
                    {weight && (
                        <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">
                            {weight.mattress ? `Mattress · ৳1,000 delivery each` : `Weight ${kgText(weight.kg)}`}
                        </span>
                    )}
                </div>
                {vendor && line.vendorKey?.startsWith(`${vendor}|`) && (line.vendorRow ? (
                    <p className={cx('w-full rounded-md border px-2.5 py-1.5 text-xs',
                        Math.round(price) === line.vendorRow.salePrice ? 'border-gray-200 bg-white text-gray-600' : 'border-amber-200 bg-amber-50 font-medium text-amber-800')}>
                        Vendor price {taka(line.vendorRow.salePrice)} · MRP {taka(line.vendorRow.mrp)} · discount {taka(line.vendorRow.discount)}
                        {line.vendorRow.campaign ? ` (${line.vendorRow.campaign}: ${line.vendorRow.pct}% off MRP)` : !line.vendorRow.exactSize && ' (row for every size)'}
                        {Math.round(price) !== line.vendorRow.salePrice ? ' — this price differs' : locked && ' · set by the vendor’s terms'}
                    </p>
                ) : line.vendorCampaign ? (
                    <p className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-600">
                        {line.vendorCampaign}: {line.vendorPct}% off MRP. This product is typed by hand, so enter the vendor&apos;s price
                        {Number.isFinite(price) && price > 0 && !!line.vendorPct && ` (MRP taken as ${taka(mrpForPrice(price, line.vendorPct))})`}.
                    </p>
                ) : <p className="w-full rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700">No vendor price or campaign for this product{sizeOf(line) ? ' / size' : ''} today</p>)}
            </div>
        </li>
    );
}
