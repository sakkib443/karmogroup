"use client";

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { LuCircleCheck, LuCircleAlert, LuPlus } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import type { ReportSpec } from '@/lib/reportFile';
import { Btn, Field, INPUT, Pager, SelectPill, cx } from '@/components/admin/ui';
import { useGetCashbookQuery, useLazyGetCashbookQuery, useSaveBankCheckMutation, type CashAccountKey, type CashMovement, type Cashbook } from '@/redux/api/accountsApi';
import RangeBar from '../../analytics/_components/RangeBar';
import { dhakaToday, fmtPeriod } from '../../analytics/_components/period';
import { EntriesList, EntryForm } from './MoneyEntries';
import { ACCOUNT_LABEL, Note, Panel, RANGE_KEYS, errorText, type AccountsFilters } from './shared';
import { count, fmtDhakaDate, money } from './format';

const PAGE = 100;
const KIND_LABEL: Record<string, string> = {
    opening: 'Opening balance', payout: 'Courier payout', cod: 'COD collected', gateway: 'Online payment', gateway_fee: 'Gateway fee',
    settlement: 'Gateway settlement', wallet: 'bKash / Nagad / Rocket', advance: 'Advance', refund: 'Refund', vendor_in: 'From vendor', vendor_out: 'To vendor',
    courier_charges: 'Courier charges', payout_difference: 'Payout difference', payout_missing: 'Payout missing', cash: 'Cash sale',
    expense: 'Expense', withdrawal: 'Owner withdrawal', transfer_in: 'Transfer in', transfer_out: 'Transfer out', income: 'Other income',
};
export const kindName = (k: string) => KIND_LABEL[k] || k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

function CheckBox({ cb }: { cb: Cashbook }) {
    const real = cb.accounts.filter((a) => !['courier', 'gateway'].includes(a.key));
    const [account, setAccount] = useState<CashAccountKey>(cb.check?.account || 'bank');
    const [actual, setActual] = useState(cb.check && cb.check.account === account ? String(cb.check.actual) : '');
    const [date, setDate] = useState(cb.check?.actualDate?.slice(0, 10) || dhakaToday());
    const [save, { isLoading }] = useSaveBankCheckMutation();
    const typed = actual.trim() !== '' && !Number.isNaN(Number(actual));
    // The server works the balance out: the account's opening and every movement up to the end
    // of that Dhaka day, whatever page or dates the table shows.
    const { data: at, isFetching: working } = useGetCashbookQuery({ checkAccount: account, checkDate: date, limit: 1 });
    const expected = at?.expectedAt && at.expectedAt.account === account && at.expectedAt.date === date ? at.expectedAt.expected : null;
    const ready = typed && expected !== null && !working;
    const diff = ready ? Number(actual) - (expected as number) : 0;
    const saved = cb.check;

    const keep = async () => {
        try { await save({ account, actual: Number(actual), date }).unwrap(); toast.success('Balance saved.'); }
        catch (e) { toast.error(errorText(e, 'Could not save the balance.')); }
    };

    return (
        <Panel title="Check against bank" description="Type the real balance from the bank statement or the wallet app">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Account">
                    <select className={INPUT} value={account} onChange={(e) => setAccount(e.target.value as CashAccountKey)}>
                        {(real.length ? real.map((a) => a.key) : (['bank', 'bkash', 'nagad', 'rocket', 'cash'] as CashAccountKey[])).map((k) => <option key={k} value={k}>{ACCOUNT_LABEL[k] || k}</option>)}
                    </select>
                </Field>
                <Field label="Real balance (৳)"><input type="number" inputMode="decimal" className={INPUT} value={actual} onChange={(e) => setActual(e.target.value)} placeholder="0" /></Field>
                <Field label="On date"><input type="date" className={INPUT} value={date} max={dhakaToday()} onChange={(e) => setDate(e.target.value)} /></Field>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-md border border-gray-200/80 bg-gray-50 p-3"><p className="text-xs text-gray-600">Expected here</p><p className="mt-1 text-lg font-semibold tabular-nums">{expected === null || working ? '…' : money(expected)}</p></div>
                <div className="rounded-md border border-gray-200/80 bg-gray-50 p-3"><p className="text-xs text-gray-600">Real balance</p><p className="mt-1 text-lg font-semibold tabular-nums">{typed ? money(Number(actual)) : '—'}</p></div>
                <div className={cx('rounded-md border p-3', !ready ? 'border-gray-200/80 bg-gray-50' : diff === 0 ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50')}>
                    <p className="flex items-center gap-1 text-xs text-gray-600">
                        {ready && (diff === 0 ? <LuCircleCheck size={13} className="text-emerald-600" /> : <LuCircleAlert size={13} className="text-red-600" />)} Difference
                    </p>
                    <p className={cx('mt-1 text-lg font-semibold tabular-nums', !ready ? 'text-gray-400' : diff === 0 ? 'text-emerald-700' : 'text-red-600')}>
                        {!ready ? (typed ? '…' : '—') : diff === 0 ? '৳0 · matches' : `${diff > 0 ? '+' : ''}${money(diff)}`}
                    </p>
                    {ready && diff !== 0 && <p className="text-[11px] text-red-700">{diff > 0 ? 'More in the bank than recorded here' : 'Less in the bank than recorded here'}</p>}
                </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-500">
                    {saved ? <>Last saved: {ACCOUNT_LABEL[saved.account] || saved.account} {money(saved.actual)} on {fmtDhakaDate(saved.actualDate)} · difference then {saved.difference === 0 ? '৳0' : money(saved.difference)}</> : 'No balance saved yet.'}
                </p>
                <Btn variant="primary" className="!rounded-md" onClick={keep} disabled={!typed || isLoading}>{isLoading ? 'Saving…' : 'Save this balance'}</Btn>
            </div>
        </Panel>
    );
}

export default function CashTab({ f, set, initialAccount, initialKind }: {
    f: AccountsFilters; set: (p: Partial<AccountsFilters>) => void;
    /** from the URL (?account=&kind=), e.g. a line of the Full account page */
    initialAccount?: string; initialKind?: string;
}) {
    const [account, setAccount] = useState(initialAccount || 'all');
    const [kind, setKind] = useState(initialKind || 'all');
    const [adding, setAdding] = useState(false);
    const [page, setPage] = useState(1);
    // The server filters and pages the movements; the count and in / out are its totals over
    // every movement the filters match, not only the page shown.
    const { data: cb, isLoading, isFetching, isError, error, refetch } = useGetCashbookQuery({
        from: f.range.from === 'all' ? undefined : f.range.from, to: f.range.to, account, kind, page, limit: PAGE,
    });
    const kinds = cb?.kinds || [];
    const [getPage] = useLazyGetCashbookQuery();

    /** Every movement the filters match, oldest first, not only the page on screen. */
    const report = async (): Promise<ReportSpec | null> => {
        const q = { from: f.range.from === 'all' ? undefined : f.range.from, to: f.range.to, account, kind, limit: 1000 };
        const first = await getPage({ ...q, page: 1 }).unwrap();
        const all = [...first.movements];
        for (let n = 2; n <= first.pages; n++) all.push(...(await getPage({ ...q, page: n }).unwrap()).movements);
        const tk = (label: string) => ({ label, type: 'money' as const });
        const add = (k: 'opening' | 'in' | 'out' | 'closing') => first.accounts.reduce((a, x) => a + x[k], 0);
        return {
            name: `karmo-cash-bank-${first.from}-to-${first.to}`, title: 'Cash & bank', period: fmtPeriod(first.from, first.to),
            filters: [account !== 'all' && `Account: ${ACCOUNT_LABEL[account] || account}`, kind !== 'all' && `Kind: ${kindName(kind)}`],
            sections: [
                { title: 'Accounts', columns: [{ label: 'Account' }, tk('Opening'), tk('In'), tk('Out'), tk('Closing')], rows: first.accounts.map((a) => [a.label || ACCOUNT_LABEL[a.key], a.opening, a.in, a.out, a.closing]), total: ['Total', add('opening'), add('in'), add('out'), add('closing')] },
                {
                    title: 'Money in and out', note: 'The balance is that of the account on the line, after it',
                    columns: [{ label: 'Date', type: 'date' }, { label: 'Account' }, { label: 'Kind' }, { label: 'Ref' }, { label: 'Note' }, tk('In'), tk('Out'), tk('Balance')],
                    rows: all.reverse().map((m) => [new Date(new Date(m.date).getTime() + 6 * 3600e3).toISOString().slice(0, 10), ACCOUNT_LABEL[m.account] || m.account, kindName(m.kind), m.ref || '', m.note || '', m.in || null, m.out || null, m.balance]),
                    total: ['Total', '', '', '', '', first.sums.in, first.sums.out, null],
                },
            ],
            notes: ['“With couriers” is COD money collected but not paid out yet.'],
        };
    };
    const shown: CashMovement[] = cb?.movements || [];
    const sums = cb?.sums || { count: 0, in: 0, out: 0 };
    const TH = 'whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-gray-700';
    const TD = 'px-3 py-2.5 text-sm text-gray-700';

    return (
        <div>
            <div className="mb-4 rounded-md border border-gray-200 bg-white p-3"><RangeBar value={f.range} onChange={(r) => { set({ range: r }); setPage(1); }} keys={RANGE_KEYS} /></div>
            {isError && <Note tone="error" onRetry={refetch}>Could not load the cash book. {errorText(error, 'Try again in a moment.')}</Note>}

            <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
                {isLoading ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-md bg-gray-50" />)
                    : (cb?.accounts || []).map((a) => (
                        <button key={a.key} type="button" onClick={() => { setAccount(account === a.key ? 'all' : a.key); setKind('all'); setPage(1); }}
                            className={cx('rounded-md border p-3.5 text-left transition', account === a.key ? 'border-[var(--color-primary)] bg-[rgba(var(--color-primary-rgb),0.04)]' : 'border-gray-200/80 bg-white hover:border-gray-300')}>
                            <p className="text-xs font-semibold text-gray-700">{a.label || ACCOUNT_LABEL[a.key]}</p>
                            <p className={cx('mt-1 text-xl font-semibold tabular-nums', a.closing < 0 ? 'text-red-600' : 'text-gray-900')}>{money(a.closing)}</p>
                            <dl className="mt-2 space-y-0.5 text-[11px] text-gray-500">
                                <div className="flex justify-between"><dt>Opening</dt><dd className="tabular-nums">{money(a.opening)}</dd></div>
                                <div className="flex justify-between"><dt>In</dt><dd className="tabular-nums text-emerald-700">{money(a.in)}</dd></div>
                                <div className="flex justify-between"><dt>Out</dt><dd className="tabular-nums text-rose-700">{money(a.out)}</dd></div>
                            </dl>
                        </button>
                    ))}
            </div>
            {cb && <p className="-mt-2 mb-4 text-xs text-gray-500">&ldquo;With couriers&rdquo; is COD money collected but not paid out yet. Every line is made from the orders, payouts, refunds and vendor payments by itself.</p>}

            {cb && <div className="mb-4"><CheckBox key={cb.check?.actualDate || 'none'} cb={cb} /></div>}

            <Panel title="Money in and out" description={`${count(sums.count)} movements · in ${money(sums.in)} · out ${money(sums.out)}`}
                actions={<div className="flex flex-wrap gap-2">
                    <SelectPill ariaLabel="Account" value={account} onChange={(v) => { setAccount(v); setKind('all'); setPage(1); }} selectClassName="!rounded-md"
                        options={[{ value: 'all', label: 'All accounts' }, ...(cb?.accounts || []).map((a) => ({ value: a.key, label: a.label || ACCOUNT_LABEL[a.key] }))]} />
                    <SelectPill ariaLabel="Kind" value={kind} onChange={(v) => { setKind(v); setPage(1); }} selectClassName="!rounded-md"
                        options={[{ value: 'all', label: 'All kinds' }, ...[...kinds, ...(kind !== 'all' && !kinds.includes(kind) ? [kind] : [])].map((k) => ({ value: k, label: kindName(k) }))]} />
                    <DownloadMenu report={report} disabled={!cb} className="!bg-white !text-gray-800 border border-gray-200 hover:!bg-gray-50" />
                    <Btn variant="primary" className="!rounded-md" icon={<LuPlus size={15} />} onClick={() => setAdding(true)}>Add entry</Btn>
                </div>}>
                <div className={cx('-mx-4 overflow-x-auto transition-opacity', isFetching && !isLoading && 'opacity-70')}>
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50"><tr>
                            <th className={cx(TH, 'text-left')}>Date</th><th className={cx(TH, 'text-left')}>Account</th><th className={cx(TH, 'text-left')}>Kind</th>
                            <th className={cx(TH, 'text-left')}>Ref / note</th><th className={cx(TH, 'text-right')}>In</th><th className={cx(TH, 'text-right')}>Out</th><th className={cx(TH, 'text-right')}>Balance</th>
                        </tr></thead>
                        <tbody>
                            {isLoading ? Array.from({ length: 6 }).map((_, i) => (
                                <tr key={i} className="border-t border-gray-100"><td colSpan={7} className="px-3 py-3"><div className="h-4 animate-pulse rounded bg-gray-100" /></td></tr>
                            )) : !shown.length ? (
                                <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-500">{isError ? 'Nothing to show — the cash book did not load.' : 'No money moved with these dates and filters.'}</td></tr>
                            ) : shown.map((m, i) => (
                                <tr key={`${m.date}-${m.ref || ''}-${i}`} className="border-t border-gray-100 hover:bg-gray-50/70">
                                    <td className={cx(TD, 'whitespace-nowrap')}>{fmtDhakaDate(m.date)}</td>
                                    <td className={TD}>{ACCOUNT_LABEL[m.account] || m.account}</td>
                                    <td className={TD}>{kindName(m.kind)}</td>
                                    <td className={cx(TD, 'max-w-[22rem]')}><span className="font-medium text-gray-800">{m.ref}</span>{m.note && <span className="block truncate text-xs text-gray-500">{m.note}</span>}</td>
                                    <td className={cx(TD, 'whitespace-nowrap text-right tabular-nums text-emerald-700')}>{m.in ? money(m.in) : ''}</td>
                                    <td className={cx(TD, 'whitespace-nowrap text-right tabular-nums text-rose-700')}>{m.out ? money(m.out) : ''}</td>
                                    <td className={cx(TD, 'whitespace-nowrap text-right font-semibold tabular-nums', m.balance < 0 ? 'text-red-600' : 'text-gray-900')}>{money(m.balance)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!!cb && cb.total > PAGE && <Pager page={cb.page} totalPages={cb.pages} total={cb.total} pageSize={PAGE} count={shown.length} onPage={setPage} noun="movements" />}
            </Panel>

            <div className="mt-4"><EntriesList from={f.range.from === 'all' ? undefined : f.range.from} to={f.range.to} onAdd={() => setAdding(true)} /></div>
            {adding && <EntryForm onClose={() => setAdding(false)} />}
        </div>
    );
}
