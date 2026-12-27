"use client";

import React, { useState } from 'react';
import OrderLink from '@/components/admin/OrderLink';
import toast from 'react-hot-toast';
import { useViewRole } from '@/components/admin/viewRole';
import { LuArrowLeft, LuChevronDown, LuChevronRight, LuPlus, LuPrinter, LuTrash2 } from 'react-icons/lu';
import { Badge, Btn, Field, INPUT, Modal, cx } from '@/components/admin/ui';
import {
    useAddVendorPaymentMutation, useDeleteVendorPaymentMutation, useGetVendorPaymentsQuery, useGetVendorStatementQuery,
    type PaymentAccount, type StatementRow, type VendorPayment, type VendorStatement,
} from '@/redux/api/accountsApi';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { sumOf, type ReportSpec } from '@/lib/reportFile';
import RangeBar from '../../analytics/_components/RangeBar';
import { dhakaToday, fmtPeriod } from '../../analytics/_components/period';
import { ACCOUNT_LABEL, Note, Panel, RANGE_KEYS, Tile, balanceText, errorText, type AccountsFilters } from './shared';
import { fmtDhakaDate, money } from './format';

const ACCOUNTS: PaymentAccount[] = ['bank', 'bkash', 'nagad', 'cash'];
const vendorName = (s?: VendorStatement, fallback?: string) => (typeof s?.vendor === 'string' ? fallback : s?.vendor?.name) || fallback || 'Vendor';
const n = (v?: number) => (v ? money(v) : '');

function PaymentForm({ vendor, onClose }: { vendor: string; onClose: () => void }) {
    const [add, { isLoading }] = useAddVendorPaymentMutation();
    const [form, setForm] = useState({ direction: 'in' as 'in' | 'out', amount: '', date: dhakaToday(), account: 'bank' as PaymentAccount, note: '' });
    const amount = Number(form.amount);
    const ok = amount > 0 && !!form.date;
    const submit = async () => {
        if (!ok) return;
        try {
            await add({ vendor, direction: form.direction, amount, date: form.date, account: form.account, note: form.note.trim() || undefined }).unwrap();
            toast.success('Payment recorded.');
            onClose();
        } catch (e) { toast.error(errorText(e, 'Could not record the payment.')); }
    };
    return (
        <Modal open onClose={onClose} title="Record payment" subtitle="Money that moved between Karmo and this vendor"
            footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" onClick={submit} disabled={!ok || isLoading}>{isLoading ? 'Saving…' : 'Save payment'}</Btn></>}>
            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                    {([['in', 'Received from vendor'], ['out', 'Paid to vendor']] as const).map(([k, label]) => (
                        <button key={k} type="button" onClick={() => setForm({ ...form, direction: k })}
                            className={cx('rounded-md border px-3 py-2.5 text-sm font-semibold transition',
                                form.direction === k ? (k === 'in' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-rose-300 bg-rose-50 text-rose-700') : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                            {label}
                        </button>
                    ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Amount (৳)" required><input type="number" min={1} inputMode="numeric" className={INPUT} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
                    <Field label="Date" required><input type="date" className={INPUT} value={form.date} max={dhakaToday()} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
                </div>
                <Field label="Account">
                    <select className={INPUT} value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value as PaymentAccount })}>
                        {ACCOUNTS.map((a) => <option key={a} value={a}>{ACCOUNT_LABEL[a]}</option>)}
                    </select>
                </Field>
                <Field label="Note"><input className={INPUT} value={form.note} placeholder="Transaction id, cheque no…" onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            </div>
        </Modal>
    );
}

/** "Vendor" / "Karmo", with "(auto)" when the rule decided and "(set)" when staff chose it on the order. */
const collectedText = (r: StatementRow) => `${r.collectedBy === 'vendor' ? 'Vendor' : 'Karmo'} ${r.collectedAuto === false ? '(set)' : '(auto)'}`;

function printStatement(s: VendorStatement, name: string) {
    const w = window.open('', '_blank', 'width=1000,height=800');
    if (!w) { toast.error('Allow pop-ups to print the statement.'); return; }
    const esc = (x: unknown) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
    const rows = s.rows.map((r) => `<tr>
        <td>${esc(fmtDhakaDate(r.date))}</td>
        <td>${r.type === 'order' ? `${esc(r.orderNo)}${r.vendorOrderId ? `<br><small>${esc(r.vendorOrderId)}</small>` : ''}` : `Payment ${r.paymentIn ? 'received' : 'paid'}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}`}</td>
        <td>${(r.lines || []).map((l) => `${esc(l.quantity)} × ${esc(l.name)}${l.size ? ` (${esc(l.size)})` : ''}`).join('<br>')}</td>
        <td class="n">${esc(n(r.saleTotal))}</td><td class="n">${esc(n(r.commission))}</td><td class="n">${esc(n(r.payable))}</td>
        <td>${r.type === 'order' ? esc(collectedText(r)) : ''}</td>
        <td class="n">${esc(n(r.owedByVendor))}</td><td class="n">${esc(n(r.owedToVendor))}</td><td class="n">${esc(n(r.pendingCommission))}</td>
        <td class="n">${esc(n(r.paymentIn))}</td><td class="n">${esc(n(r.paymentOut))}</td><td class="n"><b>${esc(money(r.balance))}</b></td></tr>`).join('');
    w.document.write(`<!DOCTYPE html><html><head><title>${esc(name)} statement</title><style>
        body{font:12px system-ui,sans-serif;color:#111;margin:24px} h1{font-size:18px;margin:0} p{margin:4px 0 12px;color:#555}
        table{width:100%;border-collapse:collapse} th,td{border:1px solid #ddd;padding:5px 6px;vertical-align:top;text-align:left} th{background:#f5f5f5}
        .n{text-align:right;white-space:nowrap} small{color:#666}
    </style></head><body>
        <h1>Karmo Group — statement for ${esc(name)}</h1>
        <p>${esc(fmtPeriod(s.from, s.to))} · Opening ${esc(money(s.opening))} · Closing ${esc(money(s.closing))} (${esc(balanceText(s.closing))})</p>
        <table><thead><tr><th>Date</th><th>Order / payment</th><th>Products</th><th class="n">Sale</th><th class="n">Commission</th><th class="n">Karmo gets</th><th>Collected by</th><th class="n">Vendor owes</th><th class="n">Karmo owes</th><th class="n">Pending</th><th class="n">Received</th><th class="n">Paid</th><th class="n">Balance</th></tr></thead>
        <tbody><tr><td colspan="12">Opening balance</td><td class="n"><b>${esc(money(s.opening))}</b></td></tr>${rows}
        <tr><td colspan="12"><b>Closing balance</b></td><td class="n"><b>${esc(money(s.closing))}</b></td></tr></tbody></table>
        <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
}

function statementReport(s: VendorStatement, name: string): ReportSpec {
    const tk = (label: string, excelOnly = false) => ({ label, type: 'money' as const, excelOnly });
    const day = (d: string) => new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10);
    const add = (k: 'saleTotal' | 'commission' | 'payable' | 'karmoCollected' | 'owedByVendor' | 'owedToVendor' | 'pendingCommission' | 'paymentIn' | 'paymentOut') => sumOf(s.rows, (r) => r[k]);
    const v = (x?: number) => x || null;
    return {
        name: `${name}-statement-${s.from}-to-${s.to}`, title: `Statement — ${name}`, period: fmtPeriod(s.from, s.to),
        cards: [
            { label: 'Opening balance', value: s.opening, type: 'money' }, { label: 'Vendor owes (orders)', value: add('owedByVendor'), type: 'money' }, { label: 'Karmo owes (orders)', value: add('owedToVendor'), type: 'money' },
            { label: 'Received', value: add('paymentIn'), type: 'money' }, { label: 'Paid', value: add('paymentOut'), type: 'money' }, { label: `Closing (${balanceText(s.closing)})`, value: Math.abs(s.closing), type: 'money' },
        ],
        sections: [{
            title: 'Orders and payments', note: 'Balance above zero: the vendor owes Karmo. Below zero: Karmo owes the vendor.',
            columns: [
                { label: 'Date', type: 'date' }, { label: 'Order / payment' }, { label: 'Vendor order ID', excelOnly: true }, { label: 'Products' }, tk('Sale'), tk('Commission'), tk('Karmo gets'), { label: 'Collected by', excelOnly: true },
                tk('Karmo collected', true), tk('Vendor owes'), tk('Karmo owes'), tk('Pending', true), tk('Received'), tk('Paid'), tk('Balance'), { label: 'Note', excelOnly: true },
            ],
            rows: [
                [s.from, 'Opening balance', '', '', null, null, null, '', null, null, null, null, null, null, s.opening, ''],
                ...s.rows.map((r) => [
                    day(r.date), r.type === 'order' ? r.orderNo || '' : `Payment ${r.paymentIn ? 'received' : 'paid'}`, r.vendorOrderId || '', (r.lines || []).map((l) => `${l.quantity} × ${l.name}${l.size ? ` (${l.size})` : ''}`).join('\n'),
                    v(r.saleTotal), v(r.commission), v(r.payable), r.type === 'order' ? collectedText(r) : '', v(r.karmoCollected), v(r.owedByVendor), v(r.owedToVendor), v(r.pendingCommission), v(r.paymentIn), v(r.paymentOut), r.balance, r.note || '',
                ]),
            ],
            total: ['Total', '', '', '', add('saleTotal'), add('commission'), add('payable'), '', add('karmoCollected'), add('owedByVendor'), add('owedToVendor'), add('pendingCommission'), add('paymentIn'), add('paymentOut'), s.closing, ''],
        }],
    };
}

function Row({ r }: { r: StatementRow }) {
    const [open, setOpen] = useState(false);
    const TD = 'whitespace-nowrap px-3 py-2.5 text-right text-sm tabular-nums text-gray-700';
    const lines = r.lines || [];
    return (
        <>
            <tr className={cx('border-t border-gray-100', r.type === 'payment' ? 'bg-sky-50/40' : 'hover:bg-gray-50/70')}>
                <td className={cx(TD, 'text-left')}>{fmtDhakaDate(r.date)}</td>
                <td className={cx(TD, 'text-left')}>
                    {r.type === 'order' ? (
                        <div className="flex items-center gap-1.5">
                            {lines.length > 0 && (
                                <button type="button" aria-label="Show products" onClick={() => setOpen((o) => !o)} className="text-gray-400 hover:text-gray-700">
                                    {open ? <LuChevronDown size={14} /> : <LuChevronRight size={14} />}
                                </button>
                            )}
                            {r.orderId ? <OrderLink id={r.orderId} className="font-semibold text-gray-800 hover:text-[var(--color-primary)]">{r.orderNo}</OrderLink> : <span className="font-semibold text-gray-800">{r.orderNo}</span>}
                            {r.vendorOrderId && <span className="text-xs text-gray-500">· {r.vendorOrderId}</span>}
                            <Badge tone={r.collectedBy === 'vendor' ? 'amber' : 'blue'} className="!px-1.5 !py-0 !text-[11px]">
                                <span title={r.collectedAuto === false ? 'Set by staff on the order' : 'By the automatic rule'}>Collected: {collectedText(r)}</span>
                            </Badge>
                        </div>
                    ) : (
                        <span className="font-medium text-sky-800">
                            Payment {r.paymentIn ? 'received' : 'paid'}{r.account ? ` · ${ACCOUNT_LABEL[r.account]}` : ''}
                            {r.note && <span className="block text-xs font-normal text-gray-500">{r.note}</span>}
                        </span>
                    )}
                </td>
                <td className={TD}>{n(r.saleTotal)}</td>
                <td className={TD}>{n(r.commission)}</td>
                <td className={TD}>{n(r.payable)}</td>
                <td className={TD}>{r.type === 'order' ? (r.collectedBy === 'vendor' ? <span className="text-gray-400">vendor</span> : money(r.karmoCollected || 0)) : ''}</td>
                <td className={TD}>{n(r.owedByVendor)}</td>
                <td className={TD}>{n(r.owedToVendor)}</td>
                <td className={cx(TD, 'text-gray-500')}>{n(r.pendingCommission)}</td>
                <td className={cx(TD, 'text-emerald-700')}>{n(r.paymentIn)}</td>
                <td className={cx(TD, 'text-rose-700')}>{n(r.paymentOut)}</td>
                <td className={cx(TD, 'font-semibold', r.balance < 0 ? 'text-red-600' : 'text-gray-900')}>{money(r.balance)}</td>
            </tr>
            {open && lines.map((l, i) => (
                <tr key={i} className="bg-gray-50/60 text-xs text-gray-600">
                    <td />
                    <td className="px-3 py-1.5 pl-9">{l.quantity} × {l.name}{l.size ? ` · ${l.size}` : ''}{l.mrp ? <span className="text-gray-400"> · MRP {money(l.mrp)}{l.salePrice ? ` → ${money(l.salePrice)}` : ''}</span> : null}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{n(l.saleTotal)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{n(l.commission)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{n(l.payable)}</td>
                    <td colSpan={7} />
                </tr>
            ))}
        </>
    );
}

export default function VendorStatementView({ id, f, set, onBack, name: listName }: {
    id: string; f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void; onBack: () => void; name?: string;
}) {
    const range = { from: f.range.from === 'all' ? undefined : f.range.from, to: f.range.to };
    const { data: s, isLoading, isFetching, isError, error, refetch } = useGetVendorStatementQuery({ id, ...range });
    const pays = useGetVendorPaymentsQuery({ vendor: id, ...range });
    // Undoing a money record is the super admin's; the server refuses everyone else.
    const ownBooks = useViewRole().role === 'superadmin';
    const [del, delState] = useDeleteVendorPaymentMutation();
    const [adding, setAdding] = useState(false);
    const [toDelete, setToDelete] = useState<VendorPayment | null>(null);
    const name = vendorName(s, listName);
    const TH = 'whitespace-nowrap px-3 py-2.5 text-right text-xs font-semibold text-gray-700';

    const sum = (k: keyof StatementRow) => (s?.rows || []).reduce((a, r) => a + (Number(r[k]) || 0), 0);
    const remove = async () => {
        if (!toDelete) return;
        try { await del(toDelete._id).unwrap(); toast.success('Payment deleted.'); setToDelete(null); }
        catch (e) { toast.error(errorText(e, 'Could not delete the payment.')); }
    };

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                    <button type="button" onClick={onBack} className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50" aria-label="Back to vendors"><LuArrowLeft size={16} /></button>
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">{name}</h2>
                        <p className="text-xs text-gray-500">Statement · {s ? fmtPeriod(s.from, s.to) : '…'}</p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Btn className="!rounded-md" icon={<LuPrinter size={15} />} disabled={!s} onClick={() => s && printStatement(s, name)}>Print</Btn>
                    <DownloadMenu report={() => (s ? statementReport(s, name) : null)} disabled={!s} className="!bg-white !text-gray-800 border border-gray-200 hover:!bg-gray-50" />
                    <Btn variant="primary" className="!rounded-md" icon={<LuPlus size={15} />} onClick={() => setAdding(true)}>Record payment</Btn>
                </div>
            </div>

            <div className="mb-4 rounded-md border border-gray-200 bg-white p-3"><RangeBar value={f.range} onChange={(r) => set({ range: r })} keys={RANGE_KEYS} /></div>
            {isError && <Note tone="error" onRetry={refetch}>Could not load the statement. {errorText(error, 'Try again in a moment.')}</Note>}

            <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-6">
                <Tile loading={isLoading} label="Opening balance" value={s?.opening} tone="gray" hint={s ? balanceText(s.opening) : undefined} />
                <Tile loading={isLoading} label="Vendor owes (orders)" value={sum('owedByVendor')} tone="teal" />
                <Tile loading={isLoading} label="Karmo owes (orders)" value={sum('owedToVendor')} tone="red" />
                <Tile loading={isLoading} label="Pending commission" value={s?.pendingCommission ?? sum('pendingCommission')} tone="gray" hint="money not received yet" />
                <Tile loading={isLoading} label="Payments in / out" value={sum('paymentIn') - sum('paymentOut')} tone="sky" hint={`in ${money(sum('paymentIn'))} · out ${money(sum('paymentOut'))}`} />
                <Tile loading={isLoading} label="Closing balance" value={s ? Math.abs(s.closing) : undefined} tone={s && s.closing < 0 ? 'red' : 'green'} strong hint={s ? balanceText(s.closing) : undefined} />
            </div>

            <Panel title="Statement" description="Order figures are the challan's own, to the taka. Balance: positive = the vendor owes Karmo.">
                <div className={cx('-mx-4 overflow-x-auto transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50"><tr>
                            <th className={cx(TH, 'text-left')}>Date</th><th className={cx(TH, 'text-left')}>Order / payment</th>
                            <th className={TH}>Sale</th><th className={TH}>Commission</th><th className={TH}>Karmo gets</th><th className={TH}>Karmo collected</th>
                            <th className={TH}>Vendor owes</th><th className={TH}>Karmo owes</th><th className={TH} title="Commission on money Karmo has not received yet — owed neither way">Pending</th><th className={TH}>Received</th><th className={TH}>Paid</th><th className={TH}>Balance</th>
                        </tr></thead>
                        <tbody>
                            {isLoading ? Array.from({ length: 5 }).map((_, i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={12} className="px-3 py-3"><div className="h-4 animate-pulse rounded bg-gray-100" /></td></tr>
                            )) : s && (
                                <>
                                    <tr className="border-t border-gray-100 bg-gray-50/60 font-medium"><td className="px-3 py-2.5 text-sm" colSpan={11}>Opening balance</td><td className="px-3 py-2.5 text-right text-sm font-semibold tabular-nums">{money(s.opening)}</td></tr>
                                    {!s.rows.length && <tr><td colSpan={12} className="px-4 py-10 text-center text-sm text-gray-500">No orders or payments in these dates.</td></tr>}
                                    {s.rows.map((r, i) => <Row key={`${r.type}-${r.orderNo || r.paymentId || ''}-${i}`} r={r} />)}
                                    <tr className="border-t-2 border-gray-200 bg-gray-50 font-semibold text-gray-900"><td className="px-3 py-2.5 text-sm" colSpan={11}>Closing balance <span className="font-normal text-gray-500">· {balanceText(s.closing)}</span></td><td className="px-3 py-2.5 text-right text-sm tabular-nums">{money(s.closing)}</td></tr>
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </Panel>

            <Panel className="mt-4" title="Payments" description="Recorded by staff; each also moves money in the cash book">
                {pays.isLoading ? <div className="h-16 animate-pulse rounded bg-gray-50" />
                    : !pays.data?.length ? <p className="py-6 text-center text-sm text-gray-500">No payments in these dates.</p> : (
                        <ul className="divide-y divide-gray-100">
                            {pays.data.map((p) => (
                                <li key={p._id} className="flex items-center gap-3 py-2 text-sm">
                                    <span className="w-24 text-gray-500">{fmtDhakaDate(p.date)}</span>
                                    <span className={cx('w-36 font-medium', p.direction === 'in' ? 'text-emerald-700' : 'text-rose-700')}>{p.direction === 'in' ? 'Received' : 'Paid'} {money(p.amount)}</span>
                                    <span className="w-20 text-gray-600">{ACCOUNT_LABEL[p.account] || p.account}</span>
                                    <span className="min-w-0 flex-1 truncate text-gray-500">{p.note}{typeof p.by === 'object' && p.by?.name ? ` · by ${p.by.name}` : ''}</span>
                                    {ownBooks && <button type="button" aria-label="Delete payment" onClick={() => setToDelete(p)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600"><LuTrash2 size={15} /></button>}
                                </li>
                            ))}
                        </ul>
                    )}
            </Panel>

            {adding && <PaymentForm vendor={id} onClose={() => setAdding(false)} />}
            <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Delete this payment?"
                subtitle={toDelete ? `${toDelete.direction === 'in' ? 'Received' : 'Paid'} ${money(toDelete.amount)} on ${fmtDhakaDate(toDelete.date)}` : undefined}
                footer={<><Btn onClick={() => setToDelete(null)}>Keep it</Btn><Btn variant="danger" onClick={remove} disabled={delState.isLoading}>{delState.isLoading ? 'Deleting…' : 'Delete payment'}</Btn></>}>
                <p className="text-sm text-gray-600">It leaves the vendor&rsquo;s balance and the cash book at once. The record of who deleted it is kept.</p>
            </Modal>
        </div>
    );
}
