/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * One vendor: what it sold for any dates, and its price list date by date — for each
 * product the MRP, Karmo's own price, the price the vendor sells at (its discount), its
 * commission and the profit per piece, from which day to which day. Adding a new
 * price for a product closes the one before it the day before; a price may start in the
 * future (upcoming).
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { LuPlus, LuChartColumn, LuPencil, LuTrash2, LuCalendarPlus, LuSearch, LuTag } from 'react-icons/lu';
import { PageHeader, LoadFailed, Btn, Modal, cx } from '@/components/admin/ui';
import {
    useGetVendorQuery, useGetVendorPerformanceQuery, useGetVendorPricesQuery, useAddVendorPriceMutation, useUpdateVendorPriceMutation, useDeleteVendorPriceMutation,
    type VendorPrice, type VendorPriceInput,
} from '@/redux/api/vendorApi';
import { useGetProductsQuery } from '@/redux/api/productApi';
import { karmoCatalogue } from '@/components/admin/orders/karmoCatalogue';
import VendorCampaigns from '@/components/admin/vendors/VendorCampaigns';
import { BOX, LABEL, MoneyTile, PERF_RANGES, RangePicker, VendorBadge, VendorTabs, fmtDay, rangeDays, taka, toDayInput, todayDhaka } from '@/components/admin/vendors/vendorUi';

const STATES = [
    { value: 'all', label: 'All prices' },
    { value: 'running', label: 'Running now' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'ended', label: 'Ended' },
];
const STATE_STYLE: Record<string, string> = {
    running: 'bg-emerald-50 text-emerald-700',
    upcoming: 'bg-blue-50 text-blue-700',
    ended: 'bg-gray-100 text-gray-500',
};
const STATE_LABEL: Record<string, string> = { running: 'Running', upcoming: 'Upcoming', ended: 'Ended' };

type Form = VendorPriceInput & { rowId?: string; discountPct?: string };
const blank = (): Form => ({
    productKey: '', productName: '', division: '', size: '', sku: '',
    mrp: undefined, regularPrice: undefined, salePrice: undefined,
    commissionType: 'percent', commissionValue: 0, validFrom: todayDhaka(), validTo: '', note: '', discountPct: '',
});

const errText = (e: any) => e?.data?.message || 'Could not save — try again';
const n = (v: unknown) => (v === '' || v === undefined || v === null ? NaN : Number(v));

/** The same sums as the server (vendor.model.ts → priceMath), for the live preview. */
function preview(f: Form) {
    const mrp = n(f.mrp), sale = n(f.salePrice);
    if (!(mrp > 0) || !(sale > 0)) return null;
    const discount = Math.max(0, Math.round(mrp - sale));
    const commission = f.commissionType === 'fixed' ? Math.round(n(f.commissionValue) || 0) : Math.round((sale * (n(f.commissionValue) || 0)) / 100);
    return { discount, pct: mrp ? Math.round((discount / mrp) * 1000) / 10 : 0, commission, karmo: Math.round(sale) - commission };
}

/** The products staff can pick: Karmo's catalogue (mattress, foam) and the other products. */
function useProductChoices() {
    const { data } = useGetProductsQuery({ status: 'active', includeDrafts: true, limit: 200, sort: 'name' });
    return useMemo(() => {
        const cat = karmoCatalogue().map((c) => ({ key: c.slug, name: c.name, division: c.division, price: c.price, mrp: c.mrp }));
        const db = ((data as any)?.data || []).map((p: any) => ({ key: String(p._id), name: p.name, division: p.division || '', price: p.price, mrp: p.compareAtPrice || p.price }));
        return [...cat, ...db];
    }, [data]);
}

export default function VendorDetailPage() {
    const { id } = useParams<{ id: string }>();
    const [preset, setPreset] = useState('this_month');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const range = rangeDays(preset, from, to);
    const { data: vendor, isLoading, isError, refetch } = useGetVendorQuery({ id, ...range });
    // The performance strip: the same figures as Vendors › Performance for this vendor.
    const waiting = preset === 'custom' && (!from || !to);
    const { data: perfData, isFetching: perfLoading } = useGetVendorPerformanceQuery({ ...range, vendor: id }, { skip: waiting });
    const perf = perfData?.vendors.find((v) => v.vendor === id);

    // The price list has its own dates: which prices were running between them.
    const [pPreset, setPPreset] = useState('all');
    const [pFrom, setPFrom] = useState('');
    const [pTo, setPTo] = useState('');
    const [state, setState] = useState('all');
    const [search, setSearch] = useState('');
    const pRange = rangeDays(pPreset, pFrom, pTo);
    const { data: rows = [], isFetching } = useGetVendorPricesQuery({ id, state, ...pRange });
    const shown = rows.filter((r) => !search.trim() || `${r.productName} ${r.size} ${r.sku}`.toLowerCase().includes(search.trim().toLowerCase()));

    // Rows of one product together, newest first.
    const groups = useMemo(() => {
        const m = new Map<string, VendorPrice[]>();
        for (const r of shown) {
            const k = `${r.productKey}|${r.productName}|${r.size}`;
            m.set(k, [...(m.get(k) || []), r]);
        }
        return [...m.values()];
    }, [shown]);

    const [form, setForm] = useState<Form | null>(null);
    const [toDelete, setToDelete] = useState<VendorPrice | null>(null);
    const [add, { isLoading: adding }] = useAddVendorPriceMutation();
    const [update, { isLoading: updating }] = useUpdateVendorPriceMutation();
    const [remove, { isLoading: removing }] = useDeleteVendorPriceMutation();
    const choices = useProductChoices();
    const [pickOpen, setPickOpen] = useState(false);

    const p = form ? preview(form) : null;

    const save = async () => {
        if (!form) return;
        const { rowId, discountPct: _d, ...body } = form;
        void _d;
        const payload: any = { ...body, mrp: n(body.mrp), salePrice: n(body.salePrice), regularPrice: n(body.regularPrice) || 0, commissionValue: n(body.commissionValue) || 0 };
        try {
            if (rowId) await update({ id, rowId, ...payload }).unwrap();
            else await add({ id, ...payload }).unwrap();
            toast.success(rowId ? 'Price saved' : 'Price added');
            setForm(null);
        } catch (e) { toast.error(errText(e)); }
    };

    const edit = (r: VendorPrice) => setForm({
        rowId: r._id, productKey: r.productKey, productName: r.productName, division: r.division, size: r.size, sku: r.sku,
        mrp: r.mrp, regularPrice: r.regularPrice, salePrice: r.salePrice, commissionType: r.commissionType, commissionValue: r.commissionValue,
        validFrom: toDayInput(r.validFrom), validTo: toDayInput(r.validTo), note: r.note,
        discountPct: r.mrp ? String(Math.round(((r.mrp - r.salePrice) / r.mrp) * 1000) / 10) : '',
    });
    /** A new price for the same product, from a day staff pick; the old one closes the day before. */
    const newFrom = (r: VendorPrice) => setForm({
        productKey: r.productKey, productName: r.productName, division: r.division, size: r.size, sku: r.sku,
        mrp: r.mrp, regularPrice: r.regularPrice, salePrice: r.salePrice, commissionType: r.commissionType, commissionValue: r.commissionValue,
        validFrom: todayDhaka(), validTo: '', note: '',
        discountPct: r.mrp ? String(Math.round(((r.mrp - r.salePrice) / r.mrp) * 1000) / 10) : '',
    });

    const doDelete = async () => {
        if (!toDelete) return;
        try { await remove({ id, rowId: toDelete._id }).unwrap(); toast.success('Price deleted'); setToDelete(null); }
        catch (e) { toast.error(errText(e)); }
    };

    const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));
    const onMrp = (v: string) => {
        const pct = n(form?.discountPct);
        set({ mrp: v as any, ...(pct >= 0 && n(v) > 0 ? { salePrice: Math.round(n(v) * (1 - pct / 100)) as any } : {}) });
    };
    const onPct = (v: string) => {
        const mrp = n(form?.mrp);
        set({ discountPct: v, ...(mrp > 0 && n(v) >= 0 ? { salePrice: Math.round(mrp * (1 - n(v) / 100)) as any } : {}) });
    };
    const onSale = (v: string) => {
        const mrp = n(form?.mrp);
        set({ salePrice: v as any, discountPct: mrp > 0 && n(v) >= 0 ? String(Math.round(((mrp - n(v)) / mrp) * 1000) / 10) : '' });
    };

    const matches = form ? choices.filter((c) => !form.productName || c.name.toLowerCase().includes(String(form.productName).toLowerCase())).slice(0, 12) : [];

    if (isError && !vendor) return <div className="py-16 text-center"><LoadFailed onRetry={refetch} /></div>;

    return (
        <div className="space-y-5">
            <VendorTabs />
            <PageHeader
                back={{ href: '/dashboard/admin/vendors', label: 'Vendors' }}
                title={isLoading ? 'Vendor' : <span className="inline-flex items-center gap-3">{vendor?.name}<VendorBadge name={vendor?.isActive === false ? 'Paused' : 'Active'} color={vendor?.isActive === false ? '#6B7280' : '#16A34A'} /></span>}
                subtitle={vendor ? [vendor.contactPerson, vendor.phone, vendor.email, `Default commission ${vendor.defaultCommission}%`].filter(Boolean).join(' · ') : undefined}
                actions={<div className="flex flex-wrap gap-2">
                    <Btn className="rounded-md!" icon={<LuChartColumn size={16} />} href={`/dashboard/admin/vendors/performance?vendor=${id}`}>Full report</Btn>
                    <Btn variant="primary" className="rounded-md!" icon={<LuPlus size={16} />} onClick={() => setForm(blank())}>Add price</Btn>
                </div>}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-gray-800">Performance</p>
                <RangePicker ranges={PERF_RANGES} preset={preset} from={from} to={to} onPreset={setPreset} onFrom={setFrom} onTo={setTo} />
            </div>
            <div className={cx('grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6', perfLoading && 'opacity-60')}>
                <MoneyTile label="Sold orders" value={perf?.orders ?? 0} hint={`${perf?.placed ?? 0} placed · ${perf?.pieces ?? 0} pieces`} tint="blue" />
                <MoneyTile label="Sale value" value={taka(perf?.saleTotal)} hint={`At the vendor's prices · MRP discount ${taka(perf?.mrpDiscount)}`} tint="violet" />
                <MoneyTile label="Commission" value={taka(perf?.commission)} hint={`${perf?.commissionRate ?? 0}% of sales, kept by the vendor`} tint="amber" />
                <MoneyTile label="Profit" value={taka(perf?.karmoGets)} hint={perf?.ledger ? `Vendor owes now ${taka(perf.ledger.closing)}` : 'What the vendor pays Karmo'} tint="green" />
                <MoneyTile label="Received" value={taka(perf?.received)} hint={`Still to come ${taka(perf?.due)}`} tint="gray" />
                <MoneyTile label="Cancelled / returned" value={(perf?.cancelled ?? 0) + (perf?.returned ?? 0)} hint={`${perf?.cancelRate ?? 0}% of placed · avg order ${taka(perf?.avgOrder)}`} tint="gray" />
            </div>
            {!!perf?.topProducts?.length && (
                <p className="text-xs text-gray-500">
                    <span className="font-medium text-gray-700">Top products: </span>
                    {perf.topProducts.map((p) => `${p.name} × ${p.pieces}`).join(' · ')}
                </p>
            )}
            {!!perfData && !perfLoading && (perf?.placed ?? 0) === 0 && (
                <p className="rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-500">No orders for this vendor in these days yet.</p>
            )}
            {!!vendor?.stats?.flagged && (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    <p className="font-semibold">⚠ {vendor.stats.flagged} order{vendor.stats.flagged > 1 ? 's' : ''} in these dates need a look before settling</p>
                    <ul className="mt-2 space-y-1 text-xs">
                        {(vendor.stats.flaggedOrders || []).map((o) => (
                            <li key={o._id}>
                                <Link href={`/dashboard/admin/orders/${o._id}`} className="font-mono font-semibold underline">{o.orderId}</Link>
                                {' — '}{o.notes.join(' · ')}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {!!vendor?.stats?.unsaved && (
                <p className="text-xs text-gray-500">{vendor.stats.unsaved} older order{vendor.stats.unsaved > 1 ? 's have' : ' has'} no saved vendor figures and {vendor.stats.unsaved > 1 ? 'are' : 'is'} worked out from the price list as it is today.</p>
            )}

            <VendorCampaigns vendorId={id} vendorName={vendor?.name} />

            <div className="rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 px-4 py-3.5">
                    <div>
                        <h2 className="text-[15px] font-semibold text-gray-900">Price list, date by date</h2>
                        <p className="mt-0.5 text-xs text-gray-500">One product&apos;s own terms for a stretch of days; they come before the campaign of the day. Pick dates to see the prices that were running then.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <LuSearch size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product, size or SKU" className={cx(BOX, 'w-52 pl-8')} />
                        </div>
                        <select value={state} onChange={(e) => setState(e.target.value)} className={cx(BOX, 'pr-8')} aria-label="Which prices">
                            {STATES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                        </select>
                        <RangePicker preset={pPreset} from={pFrom} to={pTo} onPreset={setPPreset} onFrom={setPFrom} onTo={setPTo} />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[1080px] text-sm">
                        <thead className="bg-gray-50/80 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Product</th>
                                <th className="px-4 py-3">From — To</th>
                                <th className="px-4 py-3 text-right">MRP</th>
                                <th className="px-4 py-3 text-right">Karmo price</th>
                                <th className="px-4 py-3 text-right">Vendor sells at</th>
                                <th className="px-4 py-3 text-right">Discount</th>
                                <th className="px-4 py-3 text-right">Vendor takes</th>
                                <th className="px-4 py-3 text-right">Profit</th>
                                <th className="px-4 py-3">State</th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody className={cx(isFetching && 'opacity-60')}>
                            {!groups.length && (
                                <tr><td colSpan={10} className="px-4 py-12 text-center text-gray-500">
                                    <LuTag size={24} className="mx-auto mb-2 text-gray-300" />
                                    {rows.length ? 'Nothing matches the search.' : 'No prices for these dates. Add the products this vendor sells, with their MRP, selling price and commission.'}
                                </td></tr>
                            )}
                            {groups.map((g) => g.map((r, i) => (
                                <tr key={r._id} className={cx('transition hover:bg-gray-50/60', i === 0 ? 'border-t border-gray-200' : 'border-t border-dashed border-gray-100')}>
                                    <td className="px-4 py-3">
                                        {i === 0 ? (
                                            <>
                                                <div className="font-medium text-gray-900">{r.productName}</div>
                                                <div className="text-xs text-gray-400">{[r.size || 'Every size', r.sku && `SKU ${r.sku}`].filter(Boolean).join(' · ')}</div>
                                            </>
                                        ) : <span className="pl-3 text-xs text-gray-400">earlier</span>}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                        {fmtDay(r.validFrom)} — {r.validTo ? fmtDay(r.validTo) : <span className="text-gray-400">until changed</span>}
                                    </td>
                                    <td className="px-4 py-3 text-right text-gray-700">{taka(r.mrp)}</td>
                                    <td className="px-4 py-3 text-right text-gray-500">{r.regularPrice ? taka(r.regularPrice) : '—'}</td>
                                    <td className="px-4 py-3 text-right font-medium text-gray-900">{taka(r.salePrice)}</td>
                                    <td className="px-4 py-3 text-right text-gray-700">{taka(r.discount)} <span className="text-xs text-gray-400">({r.discountPercent}%)</span></td>
                                    <td className="px-4 py-3 text-right text-amber-700">{taka(r.commission)} <span className="text-xs text-gray-400">({r.commissionType === 'fixed' ? 'fixed' : `${r.commissionValue}%`})</span></td>
                                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">{taka(r.karmoGets)}</td>
                                    <td className="px-4 py-3"><span className={cx('rounded px-2 py-0.5 text-xs font-medium', STATE_STYLE[r.state])}>{STATE_LABEL[r.state]}</span></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1">
                                            {i === 0 && <button type="button" title="New price from a date" onClick={() => newFrom(r)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-blue-50 hover:text-blue-700"><LuCalendarPlus size={15} /></button>}
                                            <button type="button" title="Edit" onClick={() => edit(r)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800"><LuPencil size={15} /></button>
                                            <button type="button" title="Delete" onClick={() => setToDelete(r)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-red-50 hover:text-red-600"><LuTrash2 size={15} /></button>
                                        </div>
                                    </td>
                                </tr>
                            )))}
                        </tbody>
                    </table>
                </div>
            </div>

            <Modal
                open={!!form}
                onClose={() => setForm(null)}
                width="max-w-2xl"
                title={form?.rowId ? 'Edit price' : 'Add price'}
                subtitle={form?.rowId ? 'Changes only this stretch of days. Orders already taken keep the figures saved on them.' :'A start date in the future makes it an upcoming price. The product’s price before it ends the day before.'}
                footer={<>
                    <Btn className="rounded-md!" onClick={() => setForm(null)}>Cancel</Btn>
                    <Btn variant="primary" className="rounded-md!" disabled={adding || updating} onClick={save}>{form?.rowId ? 'Save' : 'Add price'}</Btn>
                </>}
            >
                {form && (
                    <div className="grid gap-4 sm:grid-cols-6">
                        <div className="relative sm:col-span-4">
                            <span className={LABEL}>Product *</span>
                            <input
                                value={form.productName || ''}
                                onChange={(e) => { set({ productName: e.target.value, productKey: '' }); setPickOpen(true); }}
                                onFocus={() => setPickOpen(true)}
                                onBlur={() => setTimeout(() => setPickOpen(false), 150)}
                                placeholder="Search Karmo products or type a name"
                                className={cx(BOX, 'w-full')}
                            />
                            {pickOpen && matches.length > 0 && (
                                <div className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg">
                                    {matches.map((c) => (
                                        <button key={c.key} type="button" onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => { set({ productName: c.name, productKey: c.key, division: c.division, ...(form.mrp ? {} : { mrp: c.mrp as any, regularPrice: c.price as any }) }); setPickOpen(false); }}
                                            className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50">
                                            <span className="text-gray-800">{c.name}</span>
                                            <span className="text-xs text-gray-400">{taka(c.price)}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                            <span className="mt-1 block text-xs text-gray-400">{form.productKey ? 'Linked to the Karmo product — orders find this price by themselves.' : 'Typed by hand — orders find it by the same name.'}</span>
                        </div>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Size</span>
                            <input value={form.size || ''} onChange={(e) => set({ size: e.target.value })} placeholder="Blank = every size" className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Vendor SKU</span>
                            <input value={form.sku || ''} onChange={(e) => set({ sku: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>MRP *</span>
                            <input type="number" min={0} value={form.mrp ?? ''} onChange={(e) => onMrp(e.target.value)} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Karmo&apos;s own price</span>
                            <input type="number" min={0} value={form.regularPrice ?? ''} onChange={(e) => set({ regularPrice: e.target.value as any })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-3">
                            <span className={LABEL}>Discount on MRP (%)</span>
                            <input type="number" min={0} max={100} step="0.5" value={form.discountPct ?? ''} onChange={(e) => onPct(e.target.value)} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-3">
                            <span className={LABEL}>Vendor sells at *</span>
                            <input type="number" min={0} value={form.salePrice ?? ''} onChange={(e) => onSale(e.target.value)} className={cx(BOX, 'w-full')} />
                        </label>
                        <div className="sm:col-span-3">
                            <span className={LABEL}>Vendor&apos;s commission</span>
                            <div className="flex gap-2">
                                <select value={form.commissionType} onChange={(e) => set({ commissionType: e.target.value as any })} className={cx(BOX, 'w-32 pr-7')}>
                                    <option value="percent">Percent</option>
                                    <option value="fixed">Taka each</option>
                                </select>
                                <input type="number" min={0} step="0.5" value={form.commissionValue ?? ''} onChange={(e) => set({ commissionValue: e.target.value as any })} className={cx(BOX, 'min-w-0 flex-1')} />
                            </div>
                        </div>
                        <label className="sm:col-span-3">
                            <span className={LABEL}>Note</span>
                            <input value={form.note || ''} onChange={(e) => set({ note: e.target.value })} placeholder="e.g. 11.11 campaign" className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-3">
                            <span className={LABEL}>From *</span>
                            <input type="date" value={form.validFrom || ''} onChange={(e) => set({ validFrom: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-3">
                            <span className={LABEL}>To</span>
                            <input type="date" value={form.validTo || ''} onChange={(e) => set({ validTo: e.target.value })} className={cx(BOX, 'w-full')} />
                            <span className="mt-1 block text-xs text-gray-400">Blank = until a new price replaces it</span>
                        </label>

                        <div className="grid grid-cols-3 gap-2 rounded-md border border-gray-200 bg-gray-50 p-3 text-center sm:col-span-6">
                            <div><p className="text-xs text-gray-500">Discount</p><p className="mt-0.5 font-semibold text-gray-900">{p ? `${taka(p.discount)} (${p.pct}%)` : '—'}</p></div>
                            <div><p className="text-xs text-gray-500">Vendor takes per piece</p><p className="mt-0.5 font-semibold text-amber-700">{p ? taka(p.commission) : '—'}</p></div>
                            <div><p className="text-xs text-gray-500">Profit per piece</p><p className="mt-0.5 font-semibold text-emerald-700">{p ? taka(p.karmo) : '—'}</p></div>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal
                open={!!toDelete}
                onClose={() => setToDelete(null)}
                title="Delete this price?"
                footer={<>
                    <Btn className="rounded-md!" onClick={() => setToDelete(null)}>Keep</Btn>
                    <Btn variant="danger" className="rounded-md!" disabled={removing} onClick={doDelete}>Delete</Btn>
                </>}
            >
                <p className="text-sm text-gray-600">
                    {toDelete?.productName} from {fmtDay(toDelete?.validFrom)}{toDelete?.validTo ? ` to ${fmtDay(toDelete.validTo)}` : ''}. Orders already taken keep the price, commission and payable saved on them — deleting this row does not change them. Only orders without saved figures (very old ones) and new orders of those days lose this price, and are then flagged “no price row for this date”. This cannot be undone.
                </p>
            </Modal>
        </div>
    );
}
