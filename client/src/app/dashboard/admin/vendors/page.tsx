"use client";

/**
 * Vendors — the marketplaces that sell Karmo products (Othoba, CartUp, SaRa, Tojo Global…).
 * Add, edit and delete them; see what each sold, its commission and what it owes Karmo
 * for any dates. Each vendor's product prices, date by date, are on its own page.
 * Super admin and admin (the server allows the same).
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { LuPlus, LuPencil, LuTrash2, LuArrowRight, LuStore, LuSearch } from 'react-icons/lu';
import { PageHeader, Btn, Modal, cx, LoadFailed } from '@/components/admin/ui';
import {
    useGetVendorsQuery, useCreateVendorMutation, useUpdateVendorMutation, useDeleteVendorMutation, type Vendor, type VendorInput,
} from '@/redux/api/vendorApi';
import { BOX, LABEL, MoneyTile, RangePicker, VendorBadge, VendorTabs, rangeDays, taka } from '@/components/admin/vendors/vendorUi';

const COLORS = ['#4F46E5', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#0891B2', '#2563EB', '#475569'];
const EMPTY: VendorInput = { name: '', color: COLORS[0], contactPerson: '', phone: '', email: '', address: '', defaultCommission: 0, note: '', isActive: true };

/** The extra details, in the order the form shows them. */
const DETAILS: { title: string; fields: { key: keyof VendorInput; label: string; wide?: boolean; type?: string; placeholder?: string }[] }[] = [
    { title: 'Company', fields: [
        { key: 'legalName', label: 'Registered company name' }, { key: 'website', label: 'Website / shop link' },
        { key: 'tradeLicense', label: 'Trade licence no.' }, { key: 'bin', label: 'BIN (VAT)' }, { key: 'tin', label: 'TIN' },
        { key: 'contactRole', label: 'Contact person’s post' }, { key: 'phone2', label: 'Second phone' },
    ] },
    { title: 'Accounts & settlement', fields: [
        { key: 'accountsPerson', label: 'Accounts contact' }, { key: 'accountsPhone', label: 'Accounts phone' }, { key: 'accountsEmail', label: 'Accounts email', type: 'email' },
        { key: 'settleCycle', label: 'When money is settled', placeholder: 'e.g. every 15 days' },
        { key: 'bankName', label: 'Bank' }, { key: 'bankBranch', label: 'Branch' }, { key: 'bankAccountName', label: 'Account name' }, { key: 'bankAccountNo', label: 'Account no.' },
        { key: 'walletNo', label: 'bKash / Nagad / Rocket no.' },
    ] },
    { title: 'Agreement', fields: [
        { key: 'agreementFrom', label: 'Agreement from', type: 'date' }, { key: 'agreementTo', label: 'Agreement to', type: 'date' },
        { key: 'returnTerms', label: 'Return & damage terms', wide: true },
    ] },
];
const SETTLE_BY: { value: NonNullable<VendorInput['settleBy']>; label: string }[] = [
    { value: '', label: 'Not set' }, { value: 'bank', label: 'Bank' }, { value: 'bkash', label: 'bKash' }, { value: 'nagad', label: 'Nagad' }, { value: 'rocket', label: 'Rocket' }, { value: 'cash', label: 'Cash' },
];
const dayOf = (d?: string | null) => (d ? new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10) : '');
/** A vendor as the form edits it (dates as Dhaka days). */
const formOf = (v: Vendor): VendorInput & { id: string } => {
    const out: Record<string, unknown> = { id: v._id, name: v.name, color: v.color, contactPerson: v.contactPerson, phone: v.phone, email: v.email, address: v.address, defaultCommission: v.defaultCommission, note: v.note, isActive: v.isActive, settleBy: v.settleBy || '' };
    for (const g of DETAILS) for (const f of g.fields) out[f.key] = f.type === 'date' ? dayOf(v[f.key] as string | null) : (v[f.key] ?? '');
    return out as VendorInput & { id: string };
};

const errText = (e: unknown) => (e as { data?: { message?: string } })?.data?.message || 'Could not save — try again';

export default function VendorsPage() {
    const [preset, setPreset] = useState('this_month');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [q, setQ] = useState('');
    const range = rangeDays(preset, from, to);
    const { data: vendors = [], isLoading, isFetching, isError, refetch } = useGetVendorsQuery(range);

    const [form, setForm] = useState<(VendorInput & { id?: string }) | null>(null);
    const [toDelete, setToDelete] = useState<Vendor | null>(null);
    const [create, { isLoading: creating }] = useCreateVendorMutation();
    const [update, { isLoading: updating }] = useUpdateVendorMutation();
    const [remove, { isLoading: removing }] = useDeleteVendorMutation();

    const shown = useMemo(() => vendors.filter((v) => !q.trim() || `${v.name} ${v.contactPerson} ${v.phone}`.toLowerCase().includes(q.trim().toLowerCase())), [vendors, q]);
    const sum = (k: 'orders' | 'sales' | 'commission' | 'karmoGets') => vendors.reduce((n, v) => n + (v.stats?.[k] || 0), 0);

    const save = async () => {
        if (!form) return;
        if (!form.name?.trim()) { toast.error('Give the vendor a name'); return; }
        try {
            const { id, ...body } = form;
            const r = (id ? await update({ id, ...body }).unwrap() : await create(body).unwrap()) as { message?: string };
            toast.success(r?.message || 'Saved');
            setForm(null);
        } catch (e) { toast.error(errText(e)); }
    };

    const doDelete = async () => {
        if (!toDelete) return;
        try {
            const r = await remove(toDelete._id).unwrap();
            toast.success(r?.message || 'Deleted');
            setToDelete(null);
        } catch (e) { toast.error(errText(e)); }
    };

    return (
        <div className="space-y-5">
            <VendorTabs />
            <PageHeader
                title="Vendors"
                subtitle="Marketplaces that sell Karmo products, what they sold, their commission and what they owe Karmo. A sale is an order confirmed onwards."
                actions={<Btn variant="primary" className="rounded-md!" icon={<LuPlus size={16} />} onClick={() => setForm({ ...EMPTY })}>Add vendor</Btn>}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
                <RangePicker preset={preset} from={from} to={to} onPreset={setPreset} onFrom={setFrom} onTo={setTo} />
                <div className="relative w-full sm:w-64">
                    <LuSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vendors" className={cx(BOX, 'w-full pl-9')} />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <MoneyTile label="Vendor orders" value={sum('orders').toLocaleString('en-IN')} tint="blue" />
                <MoneyTile label="Sales" value={taka(sum('sales'))} hint="At the vendors' selling prices" tint="violet" />
                <MoneyTile label="Commission" value={taka(sum('commission'))} hint="Kept by the vendors" tint="amber" />
                <MoneyTile label="Karmo gets" value={taka(sum('karmoGets'))} hint="Sales less commission" tint="green" />
            </div>

            <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[920px] text-sm">
                        <thead className="bg-gray-50/80 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">Vendor</th>
                                <th className="px-4 py-3">Contact</th>
                                <th className="px-4 py-3 text-right">Default commission</th>
                                <th className="px-4 py-3 text-right">Products</th>
                                <th className="px-4 py-3 text-right">Orders</th>
                                <th className="px-4 py-3 text-right">Sales</th>
                                <th className="px-4 py-3 text-right">Commission</th>
                                <th className="px-4 py-3 text-right">Karmo gets</th>
                                <th className="px-4 py-3" />
                            </tr>
                        </thead>
                        <tbody className={cx(isFetching && !isLoading && 'opacity-60')}>
                            {isLoading && [0, 1, 2].map((i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={9} className="px-4 py-4"><div className="h-4 w-full animate-pulse rounded bg-gray-100" /></td></tr>
                            ))}
                            {!isLoading && !shown.length && (
                                <tr className="border-t border-gray-100">
                                    <td colSpan={9} className="px-4 py-12 text-center text-gray-500">
                                        <LuStore size={26} className="mx-auto mb-2 text-gray-300" />
                                        {isError && !vendors.length ? <LoadFailed onRetry={refetch} /> : vendors.length ? 'No vendor matches the search.' : 'No vendors yet — add Othoba, CartUp, SaRa or any marketplace that sells Karmo products.'}
                                    </td>
                                </tr>
                            )}
                            {shown.map((v) => (
                                <tr key={v._id} className="border-t border-gray-100 transition hover:bg-gray-50/60">
                                    <td className="px-4 py-3">
                                        <Link href={`/dashboard/admin/vendors/${v._id}`} className="inline-flex items-center gap-2">
                                            <VendorBadge name={v.name} color={v.color} className="text-[13px]" />
                                        </Link>
                                        {!v.isActive && <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-500">Paused</span>}
                                    </td>
                                    <td className="px-4 py-3 text-gray-600">
                                        <div>{v.contactPerson || '—'}</div>
                                        {v.phone && <div className="text-xs text-gray-400">{v.phone}</div>}
                                    </td>
                                    <td className="px-4 py-3 text-right text-gray-700">{v.defaultCommission}%</td>
                                    <td className="px-4 py-3 text-right text-gray-700">{v.products || 0}</td>
                                    <td className="px-4 py-3 text-right text-gray-700">
                                        {v.stats?.orders || 0}
                                        {!!v.stats?.flagged && <Link href={`/dashboard/admin/vendors/${v._id}`} title="Orders with no price row for their date, or a commission cut down — see the vendor" className="ml-1.5 rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700">⚠ {v.stats.flagged}</Link>}
                                    </td>
                                    <td className="px-4 py-3 text-right font-medium text-gray-900">{taka(v.stats?.sales)}</td>
                                    <td className="px-4 py-3 text-right text-amber-700">{taka(v.stats?.commission)}</td>
                                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">{taka(v.stats?.karmoGets)}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1">
                                            <button type="button" title="Edit" onClick={() => setForm(formOf(v))} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800"><LuPencil size={15} /></button>
                                            <button type="button" title="Delete" onClick={() => setToDelete(v)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-red-50 hover:text-red-600"><LuTrash2 size={15} /></button>
                                            <Link href={`/dashboard/admin/vendors/${v._id}`} className="ml-1 inline-flex h-8 items-center gap-1 rounded-md border border-gray-200 px-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                                                Prices <LuArrowRight size={13} />
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <Modal
                open={!!form}
                onClose={() => setForm(null)}
                title={form?.id ? 'Edit vendor' : 'Add vendor'}
                subtitle="The default commission is used (and flagged) only on a day with no campaign, for a product that has no price of its own with this vendor. Changing it or the name never changes orders already taken — they keep the figures and the vendor name they were sold under."
                width="max-w-xl"
                footer={<>
                    <Btn className="rounded-md!" onClick={() => setForm(null)}>Cancel</Btn>
                    <Btn variant="primary" className="rounded-md!" disabled={creating || updating} onClick={save}>{form?.id ? 'Save' : 'Add vendor'}</Btn>
                </>}
            >
                {form && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Vendor name *</span>
                            <input autoFocus value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Othoba.com" className={cx(BOX, 'w-full')} />
                        </label>
                        <div className="sm:col-span-2">
                            <span className={LABEL}>Badge colour</span>
                            <div className="flex flex-wrap items-center gap-2">
                                {COLORS.map((c) => (
                                    <button key={c} type="button" aria-label={c} onClick={() => setForm({ ...form, color: c })}
                                        className={cx('h-7 w-7 rounded-md border-2 transition', form.color === c ? 'border-gray-900' : 'border-transparent')} style={{ background: c }} />
                                ))}
                                <span className="ml-2"><VendorBadge name={form.name || 'Preview'} color={form.color} /></span>
                            </div>
                        </div>
                        <label>
                            <span className={LABEL}>Contact person</span>
                            <input value={form.contactPerson || ''} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label>
                            <span className={LABEL}>Phone</span>
                            <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label>
                            <span className={LABEL}>Email</span>
                            <input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label>
                            <span className={LABEL}>Default commission (%)</span>
                            <input type="number" min={0} max={100} step="0.5" value={form.defaultCommission ?? 0} onChange={(e) => setForm({ ...form, defaultCommission: Number(e.target.value) })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Address</span>
                            <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className={cx(BOX, 'w-full')} />
                        </label>
                        <label className="sm:col-span-2">
                            <span className={LABEL}>Note</span>
                            <textarea rows={2} value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]" />
                        </label>
                        {DETAILS.map((g) => (
                            <React.Fragment key={g.title}>
                                <p className="mt-1 border-t border-gray-100 pt-3 text-xs font-semibold uppercase tracking-wide text-gray-500 sm:col-span-2">{g.title}</p>
                                {g.title === 'Accounts & settlement' && (
                                    <label>
                                        <span className={LABEL}>Money is settled by</span>
                                        <select value={form.settleBy || ''} onChange={(e) => setForm({ ...form, settleBy: e.target.value as VendorInput['settleBy'] })} className={cx(BOX, 'w-full')}>
                                            {SETTLE_BY.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                                        </select>
                                    </label>
                                )}
                                {g.fields.map((f) => (
                                    <label key={f.key} className={f.wide ? 'sm:col-span-2' : undefined}>
                                        <span className={LABEL}>{f.label}</span>
                                        <input type={f.type || 'text'} placeholder={f.placeholder} value={String(form[f.key] ?? '')} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} className={cx(BOX, 'w-full')} />
                                    </label>
                                ))}
                            </React.Fragment>
                        ))}
                        <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2">
                            <input type="checkbox" checked={form.isActive !== false} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                            Active — offered when adding an order
                        </label>
                    </div>
                )}
            </Modal>

            <Modal
                open={!!toDelete}
                onClose={() => setToDelete(null)}
                title={`Delete ${toDelete?.name || 'vendor'}?`}
                footer={<>
                    <Btn className="rounded-md!" onClick={() => setToDelete(null)}>Keep</Btn>
                    <Btn variant="danger" className="rounded-md!" disabled={removing} onClick={doDelete}>Delete</Btn>
                </>}
            >
                <p className="text-sm text-gray-600">
                    If {toDelete?.name || 'this vendor'} is on any order, it is only taken off the lists — those orders, their challans and figures stay as they are.
                    If it has no orders, the vendor and its price list are deleted for good.
                </p>
            </Modal>
        </div>
    );
}
