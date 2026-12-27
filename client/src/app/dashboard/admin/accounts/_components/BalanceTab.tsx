"use client";

/**
 * Accounts › Full account: the two-sided check. Left, every taka earned (opening + money in −
 * charges, refunds, expenses, withdrawals). Right, where that money is now (bank, bKash, Nagad,
 * Rocket, cash, still with couriers / the gateway). The two totals are always equal in the
 * books; the real balances typed by staff show whether any taka is missing.
 * Backend: GET /accounts/balance, PUT /accounts/checks.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { LuCircleAlert, LuCircleCheck, LuChevronRight, LuPrinter, LuTriangleAlert } from 'react-icons/lu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import type { ReportSpec } from '@/lib/reportFile';
import { Btn, cx } from '@/components/admin/ui';
import { useGetVendorsQuery } from '@/redux/api/vendorApi';
import {
    useGetAccountsBalanceQuery, useGetAccountsSummaryQuery, useLazyGetAccountsSummaryQuery, useSaveBalanceChecksMutation,
    type AccountsBalance, type BalanceAccount, type BalanceLine, type MoneyAccount,
} from '@/redux/api/accountsApi';
import { dhakaToday } from '../../analytics/_components/period';
import { ACCOUNT_LABEL, Note, Panel, errorText } from './shared';
import { fmtDhakaDate, money } from './format';

const A = '/dashboard/admin/accounts';
const KINDS = [
    'opening', 'payout', 'cod', 'courier_charges', 'payout_difference', 'payout_missing', 'gateway', 'gateway_fee', 'settlement',
    'wallet', 'advance', 'cash', 'refund', 'vendor_in', 'vendor_out', 'expense', 'withdrawal', 'transfer_in', 'transfer_out', 'income',
];

/** The cash-book kind a left-side line is made of: "expense:rent" / "advance_bkash" → expense / advance. */
function kindOf(key: string): string | undefined {
    const head = key.split(/[:.]/)[0];
    if (KINDS.includes(head)) return head;
    return [...KINDS].sort((a, b) => b.length - a.length).find((k) => key.startsWith(`${k}_`));
}

const cashLink = (b: AccountsBalance, p: { kind?: string; account?: string }) => {
    const q = new URLSearchParams({ from: b.openingDate?.slice(0, 10) || 'all', to: b.date });
    if (p.account) q.set('account', p.account);
    if (p.kind) q.set('kind', p.kind);
    return `${A}/cash?${q}`;
};

/** A left-side line opens Cash & bank with its kind (and account) picked. */
const lineLink = (b: AccountsBalance, l: BalanceLine) => {
    const kind = l.kind && KINDS.includes(l.kind) ? l.kind : kindOf(l.key);
    return kind ? cashLink(b, { kind, account: l.account }) : undefined;
};

const ROW = 'group flex items-center justify-between gap-3 rounded px-2 py-1.5 text-sm hover:bg-gray-50';

function Line({ href, label, sub, amount, sign }: { href?: string; label: React.ReactNode; sub?: React.ReactNode; amount: number; sign: '+' | '−' | '' }) {
    const body = (
        <>
            <span className="min-w-0">
                <span className="text-gray-700"><span className="mr-1.5 inline-block w-3 text-center text-gray-400">{sign}</span>{label}</span>
                {sub && <span className="ml-[1.125rem] block text-[11px] text-gray-400">{sub}</span>}
            </span>
            <span className="flex items-center gap-1">
                <span className={cx('tabular-nums', sign === '−' ? 'text-rose-700' : 'text-gray-900')}>{sign === '−' && amount ? '−' : ''}{money(amount)}</span>
                {href && <LuChevronRight size={14} className="text-gray-300 group-hover:text-gray-500 print:hidden" />}
            </span>
        </>
    );
    return href ? <Link href={href} className={ROW}>{body}</Link> : <div className={ROW}>{body}</div>;
}

const Heading = ({ children }: { children: React.ReactNode }) => <p className="mt-3 px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">{children}</p>;

const Total = ({ label, value }: { label: string; value: number }) => (
    <div className="mt-auto flex items-center justify-between gap-3 border-t-2 border-gray-300 px-2 pt-3">
        <span className="text-sm font-semibold text-gray-900">= {label}</span>
        <span className={cx('text-xl font-semibold tabular-nums', value < 0 ? 'text-red-600' : 'text-gray-900')}>{money(value)}</span>
    </div>
);

const countSub = (l: BalanceLine) => (l.count ? `${l.count.toLocaleString('en-IN')} ${l.count === 1 ? 'entry' : 'entries'}` : undefined);

function Status({ b }: { b: AccountsBalance }) {
    const off = b.right.accounts.filter((a) => a.difference !== null && a.difference !== 0);
    const checked = b.right.accounts.filter((a) => a.actual !== null);
    if (!b.balanced) {
        const gap = b.left.total - b.right.total;
        return (
            <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4">
                <LuCircleAlert size={26} className="mt-0.5 shrink-0 text-red-600" />
                <div>
                    <p className="text-lg font-semibold text-red-700">The books do not add up — {money(Math.abs(gap))} {gap > 0 ? 'earned but not found in any account' : 'in the accounts but not explained'}</p>
                    <p className="text-sm text-red-700/80">This should never happen. Tell the developer.</p>
                </div>
            </div>
        );
    }
    if (off.length) {
        return (
            <div className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4">
                <LuCircleAlert size={26} className="mt-0.5 shrink-0 text-red-600" />
                <div>
                    <p className="text-lg font-semibold text-red-700">
                        Not balanced — {b.difference < 0 ? `${money(-b.difference)} missing` : b.difference > 0 ? `${money(b.difference)} more than recorded` : 'differences cancel out'}
                    </p>
                    <ul className="mt-1 space-y-0.5 text-sm text-red-700">
                        {off.map((a) => (
                            <li key={a.account}>
                                {a.label || ACCOUNT_LABEL[a.account]}: real {money(a.actual)} against {money(a.system)} in the book —{' '}
                                <span className="font-semibold">{(a.difference as number) < 0 ? `${money(-(a.difference as number))} missing` : `${money(a.difference)} unexplained`}</span>
                                {a.actualDate && <span className="text-red-700/70"> (checked {fmtDhakaDate(a.actualDate)})</span>}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        );
    }
    if (!checked.length) {
        return (
            <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-4">
                <LuTriangleAlert size={26} className="mt-0.5 shrink-0 text-amber-600" />
                <div>
                    <p className="text-lg font-semibold text-amber-800">Not checked yet</p>
                    <p className="text-sm text-amber-800/80">Type the real balance of each account below to see whether every taka is there.</p>
                </div>
            </div>
        );
    }
    return (
        <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4">
            <LuCircleCheck size={26} className="mt-0.5 shrink-0 text-emerald-600" />
            <div>
                <p className="text-lg font-semibold text-emerald-700">Balanced</p>
                <p className="text-sm text-emerald-800/80">Every checked account holds exactly what the book says.</p>
            </div>
        </div>
    );
}

function AccountRow({ a, href }: { a: BalanceAccount; href: string }) {
    const d = a.difference;
    return (
        <Link href={href} className={ROW}>
            <span className="min-w-0">
                <span className="text-gray-700"><span className="mr-1.5 inline-block w-3" />{a.label || ACCOUNT_LABEL[a.account]}</span>
                <span className="ml-[1.125rem] block text-[11px]">
                    {a.actual === null ? <span className="text-amber-600">not checked</span> : (
                        <span className={d ? 'text-red-600' : 'text-emerald-700'}>
                            real {money(a.actual)}{a.actualDate ? ` on ${fmtDhakaDate(a.actualDate)}` : ''} · {d ? `${d < 0 ? 'missing' : 'extra'} ${money(Math.abs(d))}` : 'matches'}
                        </span>
                    )}
                </span>
            </span>
            <span className="flex items-center gap-1">
                <span className="tabular-nums text-gray-900">{money(a.system)}</span>
                <LuChevronRight size={14} className="text-gray-300 group-hover:text-gray-500 print:hidden" />
            </span>
        </Link>
    );
}

function TAccount({ b }: { b: AccountsBalance }) {
    return (
        <section className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_16px_-10px_rgba(16,24,40,0.1)]">
            <div className="grid grid-cols-1 md:grid-cols-2">
                <div className="flex flex-col border-b-2 border-gray-300 p-4 md:border-b-0 md:border-r-2">
                    <h2 className="px-2 text-[15px] font-semibold text-gray-900">Money earned</h2>
                    <p className="px-2 text-xs text-gray-500">Where every taka came from, since {fmtDhakaDate(b.openingDate)}</p>
                    <div className="mt-2">
                        <Line label="Opening balance" sub="typed in Settings + courier / gateway at the start" amount={b.left.opening} sign="" href={cashLink(b, { kind: 'opening' })} />
                    </div>
                    {b.left.lines.length > 0 && <Heading>Money in</Heading>}
                    {b.left.lines.map((l) => <Line key={l.key} label={l.label} sub={countSub(l)} amount={l.amount} sign="+" href={lineLink(b, l)} />)}
                    {b.left.less.length > 0 && <Heading>Less</Heading>}
                    {b.left.less.map((l) => <Line key={l.key} label={l.label} sub={countSub(l)} amount={l.amount} sign="−" href={lineLink(b, l)} />)}
                    <div className="h-4" />
                    <Total label="Should be there now" value={b.left.total} />
                </div>
                <div className="flex flex-col p-4">
                    <h2 className="px-2 text-[15px] font-semibold text-gray-900">Where the money is</h2>
                    <p className="px-2 text-xs text-gray-500">The book&rsquo;s balance of each account on {fmtDhakaDate(b.date)}</p>
                    <Heading>Accounts</Heading>
                    {b.right.accounts.map((a) => <AccountRow key={a.account} a={a} href={cashLink(b, { account: a.account })} />)}
                    {b.right.pending.length > 0 && <Heading>Not in our hands yet</Heading>}
                    {b.right.pending.map((p) => <Line key={p.key} label={p.label} amount={p.amount} sign="" href={cashLink(b, { account: p.key })} />)}
                    <div className="h-4" />
                    <Total label="Total" value={b.right.total} />
                </div>
            </div>
        </section>
    );
}

const ACCOUNTS: MoneyAccount[] = ['bank', 'bkash', 'nagad', 'rocket', 'cash'];

function ChecksForm({ b }: { b: AccountsBalance }) {
    const [save, { isLoading }] = useSaveBalanceChecksMutation();
    const [typed, setTyped] = useState<Partial<Record<MoneyAccount, string>>>({});
    const rows = ACCOUNTS.map((k) => b.right.accounts.find((a) => a.account === k) || { account: k, label: ACCOUNT_LABEL[k], system: 0, actual: null, difference: null });
    const values = Object.fromEntries(Object.entries(typed).filter(([, v]) => v !== undefined && v.trim() !== '' && !Number.isNaN(Number(v))).map(([k, v]) => [k, Number(v)])) as Partial<Record<MoneyAccount, number>>;
    const n = Object.keys(values).length;
    const keep = async () => {
        try {
            await save({ date: b.date, balances: values }).unwrap();
            toast.success(n === 1 ? 'Balance saved.' : `${n} balances saved.`);
            setTyped({});
        } catch (e) { toast.error(errorText(e, 'Could not save the balances.')); }
    };
    const INPUT = 'h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-right text-sm tabular-nums text-gray-800 outline-none focus:border-[var(--color-primary)]';
    return (
        <Panel className="print:hidden" title={`Real balances on ${fmtDhakaDate(b.date)}`} description="Type what the bank statement, the wallet apps and the cash box really show — all at once"
            actions={<Btn variant="primary" className="!rounded-md" onClick={keep} disabled={!n || isLoading}>{isLoading ? 'Saving…' : n ? `Save ${n === 1 ? 'balance' : `${n} balances`}` : 'Save balances'}</Btn>}>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead><tr className="text-xs text-gray-500">
                        <th className="pb-2 text-left font-medium">Account</th>
                        <th className="pb-2 text-right font-medium">In the book</th>
                        <th className="w-44 pb-2 pl-3 text-right font-medium">Real balance (৳)</th>
                        <th className="pb-2 pl-3 text-right font-medium">Difference</th>
                    </tr></thead>
                    <tbody>
                        {rows.map((a) => {
                            const t = typed[a.account];
                            const v = t !== undefined && t.trim() !== '' && !Number.isNaN(Number(t)) ? Number(t) : null;
                            const diff = v !== null ? v - a.system : a.difference;
                            return (
                                <tr key={a.account} className="border-t border-gray-100">
                                    <td className="py-2 text-gray-800">{a.label || ACCOUNT_LABEL[a.account]}</td>
                                    <td className="py-2 text-right tabular-nums text-gray-700">{money(a.system)}</td>
                                    <td className="py-2 pl-3">
                                        <input type="number" inputMode="decimal" aria-label={`Real balance of ${a.label || ACCOUNT_LABEL[a.account]}`} className={INPUT}
                                            value={t ?? ''} placeholder={a.actual !== null ? String(a.actual) : 'not checked'} onChange={(e) => setTyped({ ...typed, [a.account]: e.target.value })} />
                                    </td>
                                    <td className={cx('py-2 pl-3 text-right font-semibold tabular-nums', diff === null ? 'text-gray-300' : diff === 0 ? 'text-emerald-700' : 'text-red-600')}>
                                        {diff === null ? '—' : diff === 0 ? '৳0 · matches' : `${diff > 0 ? '+' : ''}${money(diff)}`}
                                        {v === null && a.actual !== null && <span className="block text-[10px] font-normal text-gray-400">last saved{a.actualDate ? ` ${fmtDhakaDate(a.actualDate)}` : ''}</span>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </Panel>
    );
}

/** One row of "Earned by source": Karmo's own sales, or one vendor's, from the opening date to the day picked. */
function SourceRow({ label, color, from, to, source, vendor }: { label: string; color?: string; from?: string; to: string; source: 'own' | 'vendor'; vendor?: string }) {
    const { data: s, isLoading } = useGetAccountsSummaryQuery({ from, to, source, vendor, withCourier: true, withGateway: true, withCost: false });
    const TD = 'py-2 pl-3 text-right tabular-nums';
    const cell = (v?: number) => (isLoading ? <span className="inline-block h-4 w-16 animate-pulse rounded bg-gray-100" /> : money(v));
    const href = `${A}/sales?view=product`;
    return (
        <tr className="border-b border-gray-100 last:border-0">
            <td className="py-2 text-left">
                <Link href={href} className="inline-flex items-center gap-1.5 font-medium text-gray-900 hover:text-[var(--color-primary)]">
                    {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}{label}
                </Link>
            </td>
            <td className={TD}>{isLoading ? '' : (s?.orders ?? 0)}</td>
            <td className={TD}>{cell((s?.netSale || 0) + (s?.deliveryCharged || 0))}</td>
            <td className={TD}>{cell(s?.profit)}</td>
            <td className={cx(TD, 'text-teal-700')}>{cell(s?.received)}</td>
            <td className={cx(TD, 'text-amber-700')}>{cell(s?.due)}</td>
        </tr>
    );
}

/** Earned by source: Karmo's own sales and each vendor's, so it is clear where the left side's money came from. */
function BySource({ b }: { b: AccountsBalance }) {
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const from = b.openingDate || undefined;
    const TH = 'border-b border-gray-200 pb-2 pl-3 text-right text-xs font-medium text-gray-500 first:pl-0 first:text-left';
    return (
        <Panel title="Earned by source" description={`Karmo's own sales and each vendor's${from ? `, from ${fmtDhakaDate(from)}` : ''} up to ${fmtDhakaDate(b.date)}`}>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-gray-700">
                    <thead><tr>{['Sold by', 'Orders', 'Sale', 'Profit', 'Received', 'Still to collect'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
                    <tbody>
                        <SourceRow label="Karmo own (website & phone)" from={from} to={b.date} source="own" />
                        {vendors.map((v) => <SourceRow key={v._id} label={v.isDeleted ? `${v.name} (removed)` : v.name} color={v.color} from={from} to={b.date} source="vendor" vendor={v._id} />)}
                    </tbody>
                </table>
            </div>
            {!vendors.length && <p className="mt-2 text-xs text-gray-500">No vendors yet — every sale so far is Karmo&rsquo;s own.</p>}
        </Panel>
    );
}

/**
 * The real cross-check. The two sides above come from the same book, so they always agree; this
 * puts every order's own figures (money that came in, less money given back) next to the customer
 * money the cash book holds for that order, and names the orders that differ.
 */
function OrdersCheck({ b }: { b: AccountsBalance }) {
    const c = b.orders;
    if (!c) return null;
    const TD = 'py-2 pl-3 text-right tabular-nums';
    return (
        <Panel title="Orders against the cash book" description="Each order's own money (what came in, less what was given back) against what the cash book holds for it — every order, as of now">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-md border border-gray-200/80 bg-gray-50/80 p-3.5">
                    <p className="text-xs font-medium text-gray-600">The orders say Karmo holds</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-gray-900">{money(c.held)}</p>
                    <p className="text-[11px] text-gray-500">came in − given back</p>
                </div>
                <div className="rounded-md border border-gray-200/80 bg-gray-50/80 p-3.5">
                    <p className="text-xs font-medium text-gray-600">The cash book has for them</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-gray-900">{money(c.inBook)}</p>
                    <p className="text-[11px] text-gray-500">customer money in − refunds</p>
                </div>
                <div className={cx('rounded-md border border-gray-200/80 p-3.5', c.match ? 'bg-emerald-50/60' : 'bg-red-50/70')}>
                    <p className="text-xs font-medium text-gray-600">Difference</p>
                    <p className={cx('mt-1 text-lg font-semibold tabular-nums', c.match ? 'text-emerald-700' : 'text-red-600')}>{c.match ? '৳0' : `${c.difference > 0 ? '+' : ''}${money(c.difference)}`}</p>
                    <p className="text-[11px] text-gray-500">{c.match ? 'every order matches' : `${c.count} ${c.count === 1 ? 'order differs' : 'orders differ'} — listed below`}</p>
                </div>
            </div>
            {!c.match && (
                <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-sm text-gray-700">
                        <thead>
                            <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                                <th className="pb-2 text-left font-medium">Order</th>
                                <th className="pb-2 pl-3 text-right font-medium">The order says</th>
                                <th className="pb-2 pl-3 text-right font-medium">The cash book has</th>
                                <th className="pb-2 pl-3 text-right font-medium">Difference</th>
                            </tr>
                        </thead>
                        <tbody>
                            {c.rows.map((r) => (
                                <tr key={r.orderId} className="border-b border-gray-100 last:border-0">
                                    <td className="py-2 text-left"><Link href={`/dashboard/admin/orders/${r.orderId}`} className="font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.orderNo}</Link></td>
                                    <td className={TD}>{money(r.held)}</td>
                                    <td className={TD}>{money(r.inBook)}</td>
                                    <td className={cx(TD, 'font-semibold text-red-600')}>{r.inBook - r.held > 0 ? '+' : ''}{money(r.inBook - r.held)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {c.count > c.rows.length && <p className="pt-2 text-[11px] text-gray-400">The {c.rows.length} biggest of {c.count}.</p>}
                </div>
            )}
        </Panel>
    );
}

export default function BalanceTab() {
    const [date, setDate] = useState(dhakaToday());
    const { data: b, isLoading, isFetching, isError, error, refetch } = useGetAccountsBalanceQuery({ date });
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const [getSummary] = useLazyGetAccountsSummaryQuery();

    const report = async (): Promise<ReportSpec | null> => {
        if (!b) return null;
        const tk = (label: string) => ({ label, type: 'money' as const });
        const ask = { from: b.openingDate || undefined, to: b.date, withCourier: true, withGateway: true, withCost: false };
        const sources = await Promise.all([
            { name: 'Karmo own (website & phone)', q: { ...ask, source: 'own' as const } },
            ...vendors.map((v) => ({ name: v.isDeleted ? `${v.name} (removed)` : v.name, q: { ...ask, source: 'vendor' as const, vendor: v._id } })),
        ].map(async (x) => ({ name: x.name, s: await getSummary(x.q, true).unwrap() })));
        const bySource = sources.map(({ name, s }) => [name, s.orders || 0, (s.netSale || 0) + (s.deliveryCharged || 0), s.profit || 0, s.received || 0, s.due || 0]);
        const accounts = [...b.right.accounts.map((a) => [a.label || ACCOUNT_LABEL[a.account], a.system, a.actual, a.actualDate ? fmtDhakaDate(a.actualDate) : 'not checked', a.difference]), ...b.right.pending.map((x) => [x.label, x.amount, null, '', null])];
        return {
            name: `karmo-full-account-${b.date}`, title: 'Full account', period: `Up to ${fmtDhakaDate(b.date)}${b.openingDate ? `, since ${fmtDhakaDate(b.openingDate)}` : ''}`,
            cards: [
                { label: 'Should be there now', value: b.left.total, type: 'money' }, { label: 'Where the money is', value: b.right.total, type: 'money' },
                { label: 'Vendors owe Karmo', value: b.notInCash.vendorOwes, type: 'money' }, { label: 'Still to collect from customers', value: b.notInCash.stillToCollect, type: 'money' },
            ],
            sections: [
                {
                    title: 'Money earned', columns: [{ label: 'From' }, { label: 'Entries', type: 'num' }, tk('Amount')],
                    rows: [['Opening balance', null, b.left.opening], ...b.left.lines.map((l) => [l.label, l.count ?? null, l.amount]), ...b.left.less.map((l) => [`Less: ${l.label}`, l.count ?? null, -l.amount])],
                    total: ['Should be there now', null, b.left.total],
                },
                { title: 'Where the money is', columns: [{ label: 'Account' }, tk('In the book'), tk('Real balance'), { label: 'Checked on' }, tk('Difference')], rows: accounts, total: ['Total', b.right.total, null, '', null] },
                {
                    title: 'Earned by source', columns: [{ label: 'Sold by' }, { label: 'Orders', type: 'num' }, tk('Sale'), tk('Profit'), tk('Received'), tk('Still to collect')], rows: bySource,
                    total: ['Total', ...[1, 2, 3, 4, 5].map((i) => bySource.reduce((a, x) => a + Number(x[i]), 0))],
                },
                ...(b.orders && !b.orders.match ? [{
                    title: 'Orders that differ', note: `${b.orders.count} orders whose own money differs from the cash book`, columns: [{ label: 'Order' }, tk('The order says'), tk('The cash book has'), tk('Difference')],
                    rows: b.orders.rows.map((r) => [r.orderNo, r.held, r.inBook, r.inBook - r.held]),
                }] : []),
            ],
        };
    };

    return (
        <div className={cx('space-y-4 transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-gray-200 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] print:hidden">
                <label className="text-sm text-gray-600" htmlFor="balance-date">Up to the end of</label>
                <input id="balance-date" type="date" value={date} max={dhakaToday()} onChange={(e) => e.target.value && setDate(e.target.value)}
                    className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[var(--color-primary)]" />
                {date !== dhakaToday() && <button type="button" onClick={() => setDate(dhakaToday())} className="text-xs font-semibold text-[var(--color-primary)] hover:underline">Today</button>}
                <Btn className="!rounded-md sm:ml-auto" icon={<LuPrinter size={15} />} onClick={() => window.print()} disabled={!b}>Print</Btn>
                <DownloadMenu report={report} disabled={!b} />
            </div>

            {isError && <Note tone="error" onRetry={refetch}>Could not load the full account. {errorText(error, 'Try again in a moment.')}</Note>}
            {isLoading && <div className="h-96 animate-pulse rounded-md bg-gray-50" />}

            {b && (
                <>
                    <Status b={b} />
                    {b.unchecked.length > 0 && b.unchecked.length < ACCOUNTS.length && (
                        <p className="-mt-2 text-xs text-amber-700">Not checked yet: {b.unchecked.map((k) => ACCOUNT_LABEL[k] || k).join(', ')}.</p>
                    )}
                    <TAccount b={b} />
                    <OrdersCheck b={b} />
                    <BySource b={b} />
                    <ChecksForm key={b.date} b={b} />
                    <Panel title="Owed to Karmo, not yet in hand" description="Money Karmo will get but has not received — not counted on either side above">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <Link href={`${A}/vendors`} className="rounded-md border border-gray-200/80 bg-violet-50/60 p-3.5 hover:border-gray-300">
                                <p className="text-xs font-medium text-gray-600">Vendors owe Karmo</p>
                                <p className="mt-1 text-lg font-semibold tabular-nums text-gray-900">{money(b.notInCash.vendorOwes)}</p>
                                <p className="text-[11px] text-gray-500">see Vendor accounts</p>
                            </Link>
                            <Link href="/dashboard/admin/payments" className="rounded-md border border-gray-200/80 bg-amber-50/60 p-3.5 hover:border-gray-300">
                                <p className="text-xs font-medium text-gray-600">Still to collect from customers</p>
                                <p className="mt-1 text-lg font-semibold tabular-nums text-gray-900">{money(b.notInCash.stillToCollect)}</p>
                                <p className="text-[11px] text-gray-500">sold orders not paid yet</p>
                            </Link>
                        </div>
                    </Panel>
                </>
            )}
        </div>
    );
}
