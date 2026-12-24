"use client";

/**
 * Hand entries in the cash book: expenses, the owner's withdrawals, transfers between accounts
 * and other income (no salary — that stays out of Accounts). Backend: /accounts/entries.
 */
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useViewRole } from '@/components/admin/viewRole';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import { Btn, Field, INPUT, Modal, cx } from '@/components/admin/ui';
import {
    useAddMoneyEntryMutation, useDeleteMoneyEntryMutation, useGetAccountsSettingsQuery, useGetMoneyEntriesQuery,
    type EntryKind, type MoneyAccount, type MoneyEntry,
} from '@/redux/api/accountsApi';
import { dhakaToday } from '../../analytics/_components/period';
import { ACCOUNT_LABEL, Panel, errorText } from './shared';
import { fmtDhakaDate, money } from './format';

const ACCOUNTS: MoneyAccount[] = ['bank', 'bkash', 'nagad', 'rocket', 'cash'];

export const ENTRY_KINDS: { value: EntryKind; label: string; hint: string }[] = [
    { value: 'expense', label: 'Expense', hint: 'Money spent: rent, packaging, ads…' },
    { value: 'withdrawal', label: 'Owner withdrawal', hint: 'The owner takes money out' },
    { value: 'transfer', label: 'Transfer', hint: 'Between two accounts, e.g. bKash → bank' },
    { value: 'income', label: 'Other income', hint: 'Money in that is not from an order' },
];
const KIND_NAME: Record<EntryKind, string> = { expense: 'Expense', withdrawal: 'Owner withdrawal', transfer: 'Transfer', income: 'Other income' };

/** Salary is left out of Accounts on purpose. */
export const EXPENSE_CATEGORIES = ['Rent', 'Packaging', 'Advertising', 'Utilities', 'Transport', 'Office', 'Repairs', 'Bank charges', 'Other'];

const needsFrom = (k: EntryKind) => k !== 'income';
const needsTo = (k: EntryKind) => k === 'transfer' || k === 'income';

export function EntryForm({ onClose }: { onClose: () => void }) {
    const [add, { isLoading }] = useAddMoneyEntryMutation();
    // Only when Settings keep online money in the gateway's own account is there anything to move out of it.
    const { data: settings } = useGetAccountsSettingsQuery();
    const gatewayHolds = settings?.gatewaySettlesTo === 'gateway';
    const [form, setForm] = useState({ kind: 'expense' as EntryKind, amount: '', date: dhakaToday(), from: 'cash' as MoneyAccount | 'gateway', to: 'bank' as MoneyAccount, category: 'Packaging', note: '' });
    const amount = Number(form.amount);
    // Money kept with the online gateway can only be moved to an account (a transfer), never spent from there.
    const from: MoneyAccount | 'gateway' = (form.kind !== 'transfer' || !gatewayHolds) && form.from === 'gateway' ? 'cash' : form.from;
    const sameAccount = form.kind === 'transfer' && from === form.to;
    const noteOk = form.note.trim().length >= 3;
    const ok = amount > 0 && !!form.date && noteOk && !sameAccount;
    const submit = async () => {
        if (!ok) return;
        try {
            await add({
                kind: form.kind, amount, date: form.date,
                from: needsFrom(form.kind) ? from : undefined,
                to: needsTo(form.kind) ? form.to : undefined,
                category: form.kind === 'expense' ? form.category : undefined,
                note: form.note.trim(),
            }).unwrap();
            toast.success('Entry saved.');
            onClose();
        } catch (e) { toast.error(errorText(e, 'Could not save the entry.')); }
    };
    const pick = (label: string, key: 'from' | 'to') => (
        <Field label={label} required>
            <select className={INPUT} value={key === 'from' ? from : form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value as MoneyAccount })}>
                {ACCOUNTS.map((a) => <option key={a} value={a}>{ACCOUNT_LABEL[a]}</option>)}
                {key === 'from' && form.kind === 'transfer' && gatewayHolds && <option value="gateway">{ACCOUNT_LABEL.gateway || 'Online gateway'} (it paid out)</option>}
            </select>
        </Field>
    );
    return (
        <Modal open onClose={onClose} title="Add entry" subtitle="Money that moved without an order — it shows in the cash book and the Full account"
            footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" onClick={submit} disabled={!ok || isLoading}>{isLoading ? 'Saving…' : 'Save entry'}</Btn></>}>
            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                    {ENTRY_KINDS.map((k) => (
                        <button key={k.value} type="button" onClick={() => setForm({ ...form, kind: k.value })}
                            className={cx('rounded-md border px-3 py-2 text-left transition',
                                form.kind === k.value ? 'border-[var(--color-primary)] bg-[rgba(var(--color-primary-rgb),0.05)]' : 'border-gray-200 hover:bg-gray-50')}>
                            <span className="block text-sm font-semibold text-gray-900">{k.label}</span>
                            <span className="block text-[11px] text-gray-500">{k.hint}</span>
                        </button>
                    ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Amount (৳)" required><input type="number" min={1} inputMode="numeric" className={INPUT} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
                    <Field label="Date" required><input type="date" className={INPUT} value={form.date} max={dhakaToday()} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    {needsFrom(form.kind) && pick(form.kind === 'transfer' ? 'From account' : 'Paid from', 'from')}
                    {needsTo(form.kind) && pick(form.kind === 'transfer' ? 'To account' : 'Into account', 'to')}
                    {form.kind === 'expense' && (
                        <Field label="Category" required>
                            <select className={INPUT} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </Field>
                    )}
                </div>
                {sameAccount && <p className="text-xs text-red-600">Pick two different accounts for a transfer.</p>}
                <Field label="Note" required hint="What it was for — at least 3 letters" error={form.note && !noteOk ? 'Write a little more' : undefined}>
                    <input className={INPUT} value={form.note} placeholder="e.g. December shop rent, receipt no. 112" onChange={(e) => setForm({ ...form, note: e.target.value })} />
                </Field>
                <p className="text-[11px] text-gray-400">Staff salary is not entered here.</p>
            </div>
        </Modal>
    );
}

const byName = (b: MoneyEntry['by']) => (typeof b === 'string' ? b : b?.name || '');

export function EntriesList({ from, to, onAdd }: { from?: string; to?: string; onAdd: () => void }) {
    const { data: entries = [], isLoading, isError, error, refetch } = useGetMoneyEntriesQuery({ from, to });
    // Undoing a money record is the super admin's; the server refuses everyone else.
    const ownBooks = useViewRole().role === 'superadmin';
    const [remove, delState] = useDeleteMoneyEntryMutation();
    const [toDelete, setToDelete] = useState<MoneyEntry | null>(null);
    const del = async () => {
        if (!toDelete) return;
        try { await remove(toDelete._id).unwrap(); toast.success('Entry deleted.'); setToDelete(null); }
        catch (e) { toast.error(errorText(e, 'Could not delete the entry.')); }
    };
    const accounts = (e: MoneyEntry) => (e.kind === 'transfer' ? `${ACCOUNT_LABEL[e.from || ''] || e.from} → ${ACCOUNT_LABEL[e.to || ''] || e.to}`
        : e.kind === 'income' ? `into ${ACCOUNT_LABEL[e.to || ''] || e.to}` : `from ${ACCOUNT_LABEL[e.from || ''] || e.from}`);
    const sign = (k: EntryKind) => (k === 'income' ? 'text-emerald-700' : k === 'transfer' ? 'text-gray-900' : 'text-rose-700');

    return (
        <Panel title="Money entries" description="Expenses, owner withdrawals, transfers and other income typed by hand, in the dates picked"
            actions={<Btn className="!rounded-md" icon={<LuPlus size={15} />} onClick={onAdd}>Add entry</Btn>}>
            {isError ? <p className="text-sm text-red-600">Could not load the entries. {errorText(error, '')} <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)] underline">Try again</button></p>
                : isLoading ? <div className="h-16 animate-pulse rounded bg-gray-50" />
                    : !entries.length ? <p className="py-4 text-center text-sm text-gray-500">No entries in these dates.</p>
                        : (
                            <ul className="divide-y divide-gray-100">
                                {entries.map((e) => (
                                    <li key={e._id} className="flex items-center gap-3 py-2.5">
                                        <div className="w-24 shrink-0 text-xs text-gray-500">{fmtDhakaDate(e.date)}</div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm text-gray-900">
                                                <span className="font-semibold">{KIND_NAME[e.kind] || e.kind}</span>
                                                {e.category && <span className="text-gray-500"> · {e.category}</span>}
                                                <span className="text-gray-500"> · {accounts(e)}</span>
                                            </p>
                                            <p className="truncate text-xs text-gray-500">{e.note}{byName(e.by) && <> · by {byName(e.by)}</>}</p>
                                        </div>
                                        <p className={cx('whitespace-nowrap text-sm font-semibold tabular-nums', sign(e.kind))}>
                                            {e.kind === 'income' ? '+' : e.kind === 'transfer' ? '' : '−'}{money(e.amount)}
                                        </p>
                                        {ownBooks && <button type="button" aria-label="Delete entry" onClick={() => setToDelete(e)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"><LuTrash2 size={15} /></button>}
                                    </li>
                                ))}
                            </ul>
                        )}
            <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Delete this entry?"
                subtitle={toDelete ? `${KIND_NAME[toDelete.kind]} ${money(toDelete.amount)} on ${fmtDhakaDate(toDelete.date)}` : undefined}
                footer={<><Btn onClick={() => setToDelete(null)}>Keep it</Btn><Btn variant="danger" onClick={del} disabled={delState.isLoading}>{delState.isLoading ? 'Deleting…' : 'Delete entry'}</Btn></>}>
                <p className="text-sm text-gray-600">It leaves the cash book and the Full account at once. The record of who deleted it is kept.</p>
            </Modal>
        </Panel>
    );
}
