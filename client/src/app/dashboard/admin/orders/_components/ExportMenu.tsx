'use client';

import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { LuCalendarDays, LuChevronDown, LuDownload, LuFileSpreadsheet, LuLoaderCircle } from 'react-icons/lu';
import { Dropdown, MenuDivider, MenuItem, MenuLabel } from '@/components/admin/orders/OrderListUi';
import { cx } from '@/components/admin/ui';
import type { FileFormat } from '@/lib/reportFile';
import { downloadOrders, type OrdersExportParams } from '@/lib/downloadOrders';
import { dateRange } from './dateRange';

const QUICK = [
    { value: 'today', label: 'Today', file: 'Today' },
    { value: 'yesterday', label: 'Yesterday', file: 'Yesterday' },
    { value: '7d', label: 'Last 7 days', file: 'Last-7-days' },
    { value: '30d', label: 'Last 30 days', file: 'Last-30-days' },
    { value: 'this_month', label: 'This month', file: 'This-month' },
    { value: 'last_month', label: 'Last month', file: 'Last-month' },
] as const;

const SQ_BTN =
    'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-800 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60';

/**
 * "Export" on the Orders page → an Excel or PDF file of the orders for the day(s) you pick.
 * The quick choices swap only the dates; every other filter on screen (status, payment,
 * search…) is kept and listed in the menu, so what you download is what you expect.
 * "As on screen" downloads exactly the list you are looking at, dates included.
 * The server builds the file from ALL matching orders, not just the rows loaded so far.
 */
export default function ExportMenu({
    baseParams, screenRange, screenLabel, activeFilters, total,
}: {
    /** Every filter on screen except the dates. */
    baseParams: OrdersExportParams;
    /** The dates the list is showing now (undefined = all time). */
    screenRange: { from?: string; to?: string };
    screenLabel: string;
    /** Plain-language list of the other filters in use, e.g. ["Status: Pending"]. */
    activeFilters: string[];
    total: number;
}) {
    const [busy, setBusy] = useState<string | null>(null);
    const [format, setFormat] = useState<FileFormat>('xlsx');
    // "sheet" = the owner's SaRa columns (package, item breakdown, units, returns, tracking), 31 Dec 2026.
    const [layout, setLayout] = useState<'sheet' | 'list'>('sheet');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');

    const run = async (key: string, range: { from?: string; to?: string }, title: string, file: string, close: () => void) => {
        setBusy(key);
        try {
            const n = await downloadOrders(format, { ...baseParams, dateFrom: range.from, dateTo: range.to, layout: layout === 'sheet' ? 'sara' : undefined }, title, file, activeFilters);
            if (n === 0) toast.error(`No orders found for ${title.toLowerCase()}`);
            else { toast.success(n > 0 ? `${format === 'pdf' ? 'PDF' : 'Excel'} ready — ${n} order${n === 1 ? '' : 's'}` : 'Downloaded'); close(); }
        } catch (e) {
            toast.error((e as Error)?.message || 'Could not download the file');
        } finally {
            setBusy(null);
        }
    };

    return (
        <Dropdown
            align="right"
            width={288}
            ariaLabel="Export orders"
            buttonClassName={SQ_BTN}
            button={<><LuDownload size={15} /> Export <LuChevronDown size={14} className="text-gray-400" /></>}
        >
            {(close) => (
                <div>
                    <div className="flex items-center gap-2 px-2.5 pb-1 pt-2">
                        <p className="mr-auto text-sm font-semibold text-gray-900">Download as</p>
                        {([['xlsx', 'Excel'], ['pdf', 'PDF']] as const).map(([k, name]) => (
                            <button key={k} type="button" aria-pressed={format === k} onClick={() => setFormat(k)}
                                className={cx('h-7 rounded-md border px-3 text-xs font-semibold transition', format === k ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                                {name}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-2 px-2.5 pb-1 pt-1">
                        <p className="mr-auto text-xs font-medium text-gray-600">Columns</p>
                        {([['sheet', 'Order sheet'], ['list', 'Money list']] as const).map(([k, name]) => (
                            <button key={k} type="button" aria-pressed={layout === k} onClick={() => setLayout(k)}
                                title={k === 'sheet' ? 'SL, Order ID, Date, Status, Vendor, Customer, Package, Item breakdown, Units, Amount, Returns, Tracking' : 'The older list with received and due'}
                                className={cx('h-7 rounded-md border px-2.5 text-xs font-semibold transition', layout === k ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                                {name}
                            </button>
                        ))}
                    </div>
                    {activeFilters.length > 0 && (
                        <p className="px-2.5 pb-1 text-xs leading-snug text-gray-500">
                            Keeps your filters: <span className="text-gray-700">{activeFilters.join(' · ')}</span>
                        </p>
                    )}

                    <MenuLabel>Pick the day(s)</MenuLabel>
                    {QUICK.map((q) => (
                        <MenuItem
                            key={q.value}
                            icon={busy === q.value ? <LuLoaderCircle size={14} className="animate-spin" /> : <LuCalendarDays size={14} />}
                            onClick={() => !busy && run(q.value, dateRange(q.value, '', ''), q.label, q.file, close)}
                        >
                            {q.label}
                        </MenuItem>
                    ))}

                    <MenuDivider />
                    <MenuLabel>Any dates</MenuLabel>
                    <div className="grid grid-cols-2 gap-2 px-2.5 pb-2">
                        <label className="text-xs text-gray-500">
                            From
                            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)}
                                className="mt-0.5 h-9 w-full rounded-md border border-gray-200 px-2 text-sm text-gray-800 outline-none focus:border-gray-400" />
                        </label>
                        <label className="text-xs text-gray-500">
                            To
                            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)}
                                className="mt-0.5 h-9 w-full rounded-md border border-gray-200 px-2 text-sm text-gray-800 outline-none focus:border-gray-400" />
                        </label>
                        <button
                            type="button"
                            disabled={!!busy || (!from && !to)}
                            onClick={() => {
                                const title = from && to ? (from === to ? from : `${from} to ${to}`) : from ? `From ${from}` : `Up to ${to}`;
                                run('custom', dateRange('custom', from, to), title, title.replace(/\s+/g, '_'), close);
                            }}
                            className={cx(
                                'col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-gray-900 text-sm font-semibold text-white transition hover:bg-gray-800',
                                'disabled:cursor-not-allowed disabled:opacity-50',
                            )}
                        >
                            {busy === 'custom' ? <LuLoaderCircle size={14} className="animate-spin" /> : <LuDownload size={14} />} Download these dates
                        </button>
                    </div>

                    <MenuDivider />
                    <MenuItem
                        icon={busy === 'screen' ? <LuLoaderCircle size={14} className="animate-spin" /> : <LuFileSpreadsheet size={14} />}
                        hint={`${screenLabel}${total ? ` · ${total} order${total === 1 ? '' : 's'}` : ''}`}
                        onClick={() => !busy && run('screen', screenRange, screenLabel, 'On-screen', close)}
                    >
                        As on screen
                    </MenuItem>
                </div>
            )}
        </Dropdown>
    );
}
