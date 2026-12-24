"use client";

/**
 * A vendor's campaigns: its terms for a stretch of days under a name — how many percent
 * below MRP it sells, and the commission it keeps. A campaign covers every product that has
 * no price of its own in the price list on the day. An order keeps the terms it was sold
 * under, so changing a campaign is for orders from now on. Admins only (the server allows
 * the same); the order desk gets the price filled in and cannot change it.
 */
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { LuPlus, LuPencil, LuTrash2, LuCalendarRange } from 'react-icons/lu';
import { Btn, Modal, cx } from '@/components/admin/ui';
import {
    useGetVendorCampaignsQuery, useAddVendorCampaignMutation, useUpdateVendorCampaignMutation, useDeleteVendorCampaignMutation,
    type VendorCampaign, type VendorCampaignInput,
} from '@/redux/api/vendorApi';
import { BOX, LABEL, fmtDay, taka, toDayInput, todayDhaka } from './vendorUi';

const STATE_STYLE: Record<string, string> = {
    running: 'bg-emerald-50 text-emerald-700',
    upcoming: 'bg-blue-50 text-blue-700',
    ended: 'bg-gray-100 text-gray-500',
};
const STATE_LABEL: Record<string, string> = { running: 'Running', upcoming: 'Upcoming', ended: 'Ended' };

type Form = { campaignId?: string; name: string; validFrom: string; validTo: string; discountPct: string; commissionType: 'percent' | 'fixed'; commissionValue: string; note: string };
const blank = (): Form => ({ name: '', validFrom: todayDhaka(), validTo: '', discountPct: '', commissionType: 'percent', commissionValue: '', note: '' });
const errText = (e: unknown) => (e as { data?: { message?: string } })?.data?.message || 'Could not save — try again';
const commissionText = (c: Pick<VendorCampaign, 'commissionType' | 'commissionValue'>) => (c.commissionType === 'fixed' ? `${taka(c.commissionValue)} a piece` : `${c.commissionValue}%`);

/** The same sums as the server (vendor.model.ts campaignPrice, vendor.service lineFigures), on an example MRP. */
function example(f: Form) {
    const mrp = 10000;
    const pct = Number(f.discountPct) || 0;
    const price = Math.round((mrp * (100 - Math.min(100, Math.max(0, pct)))) / 100);
    const value = Number(f.commissionValue) || 0;
    const commission = Math.min(price, f.commissionType === 'fixed' ? Math.round(value) : Math.round((price * value) / 100));
    return { mrp, price, commission, karmo: price - commission };
}

export default function VendorCampaigns({ vendorId, vendorName }: { vendorId: string; vendorName?: string }) {
    const { data: campaigns = [], isFetching } = useGetVendorCampaignsQuery(vendorId);
    const [add, { isLoading: adding }] = useAddVendorCampaignMutation();
    const [update, { isLoading: updating }] = useUpdateVendorCampaignMutation();
    const [remove, { isLoading: removing }] = useDeleteVendorCampaignMutation();
    const [form, setForm] = useState<Form | null>(null);
    const [toDelete, setToDelete] = useState<VendorCampaign | null>(null);
    const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

    const save = async () => {
        if (!form) return;
        if (!form.name.trim()) { toast.error('Give the campaign a name'); return; }
        const body: VendorCampaignInput = {
            name: form.name.trim(), validFrom: form.validFrom, validTo: form.validTo, discountPct: Number(form.discountPct) || 0,
            commissionType: form.commissionType, commissionValue: Number(form.commissionValue) || 0, note: form.note,
        };
        try {
            if (form.campaignId) await update({ id: vendorId, campaignId: form.campaignId, ...body }).unwrap();
            else await add({ id: vendorId, ...body }).unwrap();
            toast.success(form.campaignId ? 'Campaign saved' : 'Campaign added');
            setForm(null);
        } catch (e) { toast.error(errText(e)); }
    };
    const edit = (c: VendorCampaign) => setForm({
        campaignId: c._id, name: c.name, validFrom: toDayInput(c.validFrom), validTo: toDayInput(c.validTo), discountPct: String(c.discountPct),
        commissionType: c.commissionType, commissionValue: String(c.commissionValue), note: c.note || '',
    });
    const doDelete = async () => {
        if (!toDelete) return;
        try { await remove({ id: vendorId, campaignId: toDelete._id }).unwrap(); toast.success('Campaign deleted'); setToDelete(null); }
        catch (e) { toast.error(errText(e)); }
    };

    const ex = form ? example(form) : null;

    return (
        <div className="rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 px-4 py-3.5">
                <div>
                    <h2 className="text-[15px] font-semibold text-gray-900">Campaigns</h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        {vendorName || 'The vendor'}&apos;s terms by date: the discount off MRP it sells at, and its commission. A new order takes the campaign of its day by itself; the order desk cannot change the price.
                    </p>
                </div>
                <Btn variant="primary" className="rounded-md!" icon={<LuPlus size={16} />} onClick={() => setForm(blank())}>Add campaign</Btn>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                    <thead className="bg-gray-50/80 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        <tr>
                            <th className="px-4 py-3">Campaign</th>
                            <th className="px-4 py-3">From — To</th>
                            <th className="px-4 py-3 text-right">Discount off MRP</th>
                            <th className="px-4 py-3 text-right">Vendor&apos;s commission</th>
                            <th className="px-4 py-3 text-right">Orders</th>
                            <th className="px-4 py-3">State</th>
                            <th className="px-4 py-3" />
                        </tr>
                    </thead>
                    <tbody className={cx(isFetching && 'opacity-60')}>
                        {!campaigns.length && (
                            <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                                <LuCalendarRange size={24} className="mx-auto mb-2 text-gray-300" />
                                No campaign yet. Without one, a product with no price of its own sells at the order&apos;s price with the default commission.
                            </td></tr>
                        )}
                        {campaigns.map((c) => (
                            <tr key={c._id} className="border-t border-gray-100 transition hover:bg-gray-50/60">
                                <td className="px-4 py-3">
                                    <div className="font-medium text-gray-900">{c.name}</div>
                                    {c.note && <div className="text-xs text-gray-400">{c.note}</div>}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                    {fmtDay(c.validFrom)} — {c.validTo ? fmtDay(c.validTo) : <span className="text-gray-400">until another starts</span>}
                                </td>
                                <td className="px-4 py-3 text-right text-gray-700">{c.discountPct}%</td>
                                <td className="px-4 py-3 text-right text-gray-700">{commissionText(c)}</td>
                                <td className="px-4 py-3 text-right text-gray-500">{c.orders || 0}</td>
                                <td className="px-4 py-3"><span className={cx('rounded-full px-2 py-0.5 text-xs font-medium', STATE_STYLE[c.state])}>{STATE_LABEL[c.state]}</span></td>
                                <td className="px-4 py-3">
                                    <div className="flex justify-end gap-1">
                                        <button type="button" title="Edit" onClick={() => edit(c)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"><LuPencil size={15} /></button>
                                        <button type="button" title="Delete" onClick={() => setToDelete(c)} className="rounded-md p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"><LuTrash2 size={15} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Modal
                open={!!form}
                onClose={() => setForm(null)}
                title={form?.campaignId ? 'Edit campaign' : 'Add campaign'}
                subtitle="Orders already taken keep the terms they were sold under. Two campaigns cannot run on the same day; a campaign with no end date stops the day before the next one starts."
                width="max-w-xl"
                footer={<>
                    <Btn className="rounded-md!" onClick={() => setForm(null)}>Cancel</Btn>
                    <Btn variant="primary" className="rounded-md!" disabled={adding || updating} onClick={save}>{form?.campaignId ? 'Save' : 'Add campaign'}</Btn>
                </>}
            >
                {form && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Campaign name *</span>
                            <input autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Eid sale 2027" className={cx(BOX, 'w-full')} />
                        </label>
                        <label>
                            <span className={LABEL}>From *</span>
                            <input type="date" value={form.validFrom} onChange={(e) => set({ validFrom: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label>
                            <span className={LABEL}>To (empty = until another starts)</span>
                            <input type="date" value={form.validTo} onChange={(e) => set({ validTo: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label>
                            <span className={LABEL}>Discount off MRP (%)</span>
                            <input type="number" min={0} max={99} step="0.5" value={form.discountPct} onChange={(e) => set({ discountPct: e.target.value })} placeholder="0" className={cx(BOX, 'w-full')} />
                        </label>
                        <div>
                            <span className={LABEL}>Vendor&apos;s commission</span>
                            <div className="flex gap-2">
                                <select value={form.commissionType} onChange={(e) => set({ commissionType: e.target.value as Form['commissionType'] })} className={cx(BOX, 'pr-8')} aria-label="Commission type">
                                    <option value="percent">% of the price</option>
                                    <option value="fixed">৳ a piece</option>
                                </select>
                                <input type="number" min={0} step={form.commissionType === 'fixed' ? '1' : '0.5'} value={form.commissionValue} onChange={(e) => set({ commissionValue: e.target.value })} placeholder="0" className={cx(BOX, 'w-full min-w-0')} />
                            </div>
                        </div>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Note</span>
                            <input value={form.note} onChange={(e) => set({ note: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        {ex && (
                            <p className="rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-600 sm:col-span-2">
                                Example: a product with MRP {taka(ex.mrp)} sells for <b>{taka(ex.price)}</b>; the vendor keeps {taka(ex.commission)}; the profit is <b>{taka(ex.karmo)}</b>.
                            </p>
                        )}
                    </div>
                )}
            </Modal>

            <Modal
                open={!!toDelete}
                onClose={() => setToDelete(null)}
                title={`Delete ${toDelete?.name || 'campaign'}?`}
                footer={<>
                    <Btn className="rounded-md!" onClick={() => setToDelete(null)}>Keep</Btn>
                    <Btn variant="danger" className="rounded-md!" disabled={removing} onClick={doDelete}>Delete</Btn>
                </>}
            >
                <p className="text-sm text-gray-600">
                    {toDelete?.orders ? `${toDelete.orders} order${toDelete.orders > 1 ? 's were' : ' was'} sold under it; they keep their figures. ` : ''}
                    New orders on its days will have no campaign.
                </p>
            </Modal>
        </div>
    );
}
