/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * On one order's page: which marketplace sold it (with its own order number, never used
 * twice), who took the customer's money (Accounts), the vendor challan; and the advance
 * taken before delivery, with how it came in.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { LuStore, LuPencil, LuFileText, LuCheck, LuX, LuWallet } from 'react-icons/lu';
import {
    useGetVendorsQuery, useLazyCheckVendorOrderIdQuery, useSetOrderVendorMutation, useLazyGetVendorChallanQuery, useSetOrderAdvanceMutation,
    useRecalculateOrderVendorMutation, ADVANCE_METHODS, type AdvanceMethod,
} from '@/redux/api/vendorApi';
import { openVendorChallan } from '@/components/admin/orders/orderPapers';
import { can } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';
import { BOX, VendorBadge, taka } from './vendorUi';
import { cx } from '@/components/admin/ui';

const errText = (e: any, fallback: string) => e?.data?.message || fallback;

export function OrderVendorCard({ order, canEdit }: { order: any; canEdit: boolean }) {
    // Removed vendors too: an old order keeps its vendor and its vendor order ID can still be corrected.
    const { data: allVendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const vendors = allVendors.filter((v) => !v.isDeleted || v._id === order.vendor);
    const { role } = useViewRole();
    const mayRecalc = can(role, 'payment');
    const [recalc, { isLoading: recalcing }] = useRecalculateOrderVendorMutation();
    const [editing, setEditing] = useState(false);
    const [vendor, setVendor] = useState('');
    const [ref, setRef] = useState('');
    const [idCheck, setIdCheck] = useState<{ key: string; order: { _id: string; orderId: string } | null }>({ key: '', order: null });
    const idKey = editing && vendor && ref.trim() ? `${vendor}|${ref.trim()}` : '';
    const usedOn = idKey && idCheck.key === idKey ? idCheck.order : null;
    const [check] = useLazyCheckVendorOrderIdQuery();
    const [save, { isLoading: saving }] = useSetOrderVendorMutation();
    const [loadChallan, { isFetching: loading }] = useLazyGetVendorChallanQuery();
    const color = vendors.find((v) => v._id === order.vendor)?.color;

    useEffect(() => {
        if (!idKey) return;
        const [v, id] = idKey.split('|');
        const t = setTimeout(() => {
            check({ vendor: v, vendorOrderId: id, except: order._id }).unwrap()
                .then((r) => setIdCheck({ key: idKey, order: r.used ? r.order : null }))
                .catch(() => setIdCheck({ key: idKey, order: null }));
        }, 350);
        return () => clearTimeout(t);
    }, [idKey, order._id, check]);

    const start = () => { setVendor(order.vendor || ''); setRef(order.vendorOrderId || ''); setEditing(true); };
    const submit = async () => {
        if (usedOn) { toast.error(`Already used on order ${usedOn.orderId}`); return; }
        try {
            await save({ id: order._id, vendor: vendor || 'website', vendorOrderId: vendor ? ref.trim() : '' }).unwrap();
            toast.success('Vendor saved');
            setEditing(false);
        } catch (e) { toast.error(errText(e, 'Could not save the vendor')); }
    };
    /** Who took the customer's money (Accounts): '' = the automatic rule, 'karmo' / 'vendor' = staff's choice. */
    const setCollects = async (v: string) => {
        try {
            await save({ id: order._id, vendor: order.vendor, vendorOrderId: order.vendorOrderId || '', vendorCollects: v === 'vendor' ? true : v === 'karmo' ? false : null }).unwrap();
            toast.success('Saved who collected the money');
        } catch (e) { toast.error(errText(e, 'Could not save')); }
    };
    const cb = order.collectedBy as { by: 'vendor' | 'karmo'; auto: boolean; rule: 'vendor' | 'karmo' } | null | undefined;
    const word = (b?: string) => (b === 'vendor' ? 'Vendor' : 'Karmo');
    const challan = async () => {
        try { openVendorChallan(await loadChallan(order._id).unwrap()); }
        catch (e) { toast.error(errText(e, 'Could not open the vendor challan')); }
    };
    /** Throws away the figures saved on the order and saves them again from today's price list. */
    const recalculate = async () => {
        if (!window.confirm('Re-calculate this order’s vendor price, commission and payable from the current price list? The figures saved on the order will be replaced.')) return;
        try { await recalc(order._id).unwrap(); toast.success('Vendor figures re-calculated'); }
        catch (e) { toast.error(errText(e, 'Could not re-calculate')); }
    };

    return (
        <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-6 py-4 text-gray-800">
                <span className="flex items-center gap-2"><LuStore className="text-[var(--color-primary)]" size={19} /><h2 className="font-bold">Sold through</h2></span>
                {canEdit && !editing && (
                    <button type="button" onClick={start} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-gray-600 hover:bg-gray-100"><LuPencil size={13} /> Change</button>
                )}
            </div>
            {!editing ? (
                <div className="space-y-3 px-6 py-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-gray-500">Vendor</span>
                        <VendorBadge name={order.vendorName} color={color} />
                    </div>
                    {order.vendorName && (
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-gray-500">Vendor order ID</span>
                            <span className="font-mono text-gray-800">{order.vendorOrderId || '—'}</span>
                        </div>
                    )}
                    {order.vendor && cb && (
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-gray-500" title="Vendor: marked paid with no courier booking, no online payment and no advance — the vendor owes Karmo the sale less its commission. Karmo: Karmo owes the vendor its commission on the money received.">
                                Money collected by
                            </span>
                            {canEdit ? (
                                <select value={cb.auto ? '' : cb.by} onChange={(e) => setCollects(e.target.value)} disabled={saving} aria-label="Money collected by"
                                    className={cx(BOX, 'h-8 w-auto py-0 text-xs font-semibold', cb.by === 'vendor' ? 'text-amber-700' : 'text-blue-700')}>
                                    <option value="">{word(cb.rule)} (auto)</option>
                                    <option value="karmo">Karmo</option>
                                    <option value="vendor">Vendor</option>
                                </select>
                            ) : (
                                <span className={cx('font-semibold', cb.by === 'vendor' ? 'text-amber-700' : 'text-blue-700')}>{word(cb.by)} {cb.auto ? '(auto)' : '(set)'}</span>
                            )}
                        </div>
                    )}
                    {order.vendor && canEdit && (
                        <button type="button" onClick={challan} disabled={loading}
                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-emerald-700 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60">
                            <LuFileText size={15} /> {loading ? 'Opening…' : 'Vendor challan'}
                        </button>
                    )}
                    {order.vendor && canEdit && mayRecalc && (
                        <button type="button" onClick={recalculate} disabled={recalcing}
                            title="Saved figures never change by themselves when the price list changes"
                            className="w-full text-center text-xs font-medium text-gray-500 hover:text-gray-800 hover:underline disabled:opacity-60">
                            {recalcing ? 'Re-calculating…' : 'Re-calculate from current prices'}
                        </button>
                    )}
                </div>
            ) : (
                <div className="space-y-3 px-6 py-4">
                    <select value={vendor} onChange={(e) => setVendor(e.target.value)} className={cx(BOX, 'w-full')} aria-label="Vendor">
                        <option value="">Karmo website</option>
                        {vendors.map((v) => <option key={v._id} value={v._id}>{v.isDeleted ? `${order.vendorName || v.name} (deleted)` : v.name}</option>)}
                    </select>
                    {vendor && (
                        <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Vendor order ID (if any)"
                            className={cx(BOX, 'w-full font-mono', usedOn && 'border-red-400 bg-red-50/40')} />
                    )}
                    {usedOn && (
                        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                            ⚠ এই Vendor Order ID ইতিমধ্যে ব্যবহৃত হয়েছে — order{' '}
                            <Link href={`/dashboard/admin/orders/${usedOn._id}`} className="font-semibold underline">{usedOn.orderId}</Link>
                        </p>
                    )}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setEditing(false)} className="inline-flex h-8 items-center gap-1 rounded-md border border-gray-200 px-3 text-xs font-medium text-gray-700 hover:bg-gray-50"><LuX size={13} /> Cancel</button>
                        <button type="button" onClick={submit} disabled={saving || !!usedOn} className="inline-flex h-8 items-center gap-1 rounded-md bg-gray-900 px-3 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"><LuCheck size={13} /> Save</button>
                    </div>
                </div>
            )}
        </div>
    );
}

/** Advance / due lines inside the payment card; admins can change the advance. */
export function AdvanceRows({ order, canEdit }: { order: any; canEdit: boolean }) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState('');
    const [method, setMethod] = useState<AdvanceMethod | ''>('');
    const [save, { isLoading }] = useSetOrderAdvanceMutation();
    const adv = Number(order.advancePaid) || 0;
    // Money in and still due come from the server (report/sales.ts receivedOf / dueOf).
    const collected = Number(order.courierCollected) || 0;
    const due = Number(order.due) || 0;
    const settled = ['paid', 'refunded'].includes(order.paymentStatus) || order.status === 'cancelled';
    if (settled && !adv) return null;

    const submit = async () => {
        const n = Number(value.replace(/[৳,\s]/g, ''));
        if (!(n >= 0)) { toast.error('Enter the amount in taka'); return; }
        if (n > 0 && !method) { toast.error('Choose how the advance came in'); return; }
        try { await save({ id: order._id, amount: n, ...(method ? { method } : {}) }).unwrap(); toast.success(n ? 'Advance saved' : 'Advance cleared'); setEditing(false); }
        catch (e) { toast.error(errText(e, 'Could not save the advance')); }
    };

    return (
        <div className="space-y-2 border-b border-gray-50 pb-3 text-sm">
            <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-gray-500"><LuWallet size={13} /> Advance received</span>
                {editing ? (
                    <span className="flex items-center gap-1.5">
                        <select value={method} onChange={(e) => setMethod(e.target.value as AdvanceMethod | '')} aria-label="Advance paid by"
                            className="h-8 rounded-md border border-gray-200 px-1.5 text-xs outline-none focus:border-[var(--color-primary)]">
                            <option value="">Paid by…</option>
                            {ADVANCE_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </select>
                        <input autoFocus inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} className="h-8 w-24 rounded-md border border-gray-200 px-2 text-right text-sm outline-none focus:border-[var(--color-primary)]" />
                        <button type="button" onClick={submit} disabled={isLoading} className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-gray-900 text-white"><LuCheck size={14} /></button>
                        <button type="button" onClick={() => setEditing(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 text-gray-600"><LuX size={14} /></button>
                    </span>
                ) : (
                    <span className="flex items-center gap-2">
                        <span className="font-semibold text-emerald-700">{taka(adv)}</span>
                        {adv > 0 && order.advanceMethod && <span className="text-xs text-gray-500">by {ADVANCE_METHODS.find((m) => m.value === order.advanceMethod)?.label || order.advanceMethod}</span>}
                        {canEdit && !settled && (
                            <button type="button" onClick={() => { setValue(String(adv || '')); setMethod(order.advanceMethod || ''); setEditing(true); }} className="text-xs font-medium text-[var(--color-primary)] hover:underline">
                                {adv ? 'Change' : 'Add'}
                            </button>
                        )}
                    </span>
                )}
            </div>
            {!settled && collected > 0 && (
                <div className="flex items-center justify-between gap-3">
                    <span className="text-gray-500">Collected by courier</span>
                    <span className="font-semibold text-emerald-700">{taka(collected)}</span>
                </div>
            )}
            {!settled && (
                <div className="flex items-center justify-between gap-3">
                    <span className="text-gray-500">{order.courierOutcome === 'partial' ? 'Due (part delivered — nothing more to collect)' : 'Due at delivery'}</span>
                    <span className="font-semibold text-amber-700">{taka(due)}</span>
                </div>
            )}
        </div>
    );
}
