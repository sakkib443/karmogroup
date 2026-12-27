"use client";

/** The one Download button of the admin: Excel or PDF of what the page shows. */
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { LuChevronDown, LuDownload, LuFileSpreadsheet, LuFileText } from 'react-icons/lu';
import { Dropdown, MenuItem } from './orders/OrderListUi';
import { cx } from './ui';
import { downloadReport, type FileFormat, type ReportSpec } from '@/lib/reportFile';

export default function DownloadMenu({ report, run, disabled, label = 'Download', className }: {
    /** What the page shows, put into words and rows when a format is picked. Null = nothing to save. */
    report?: () => ReportSpec | null | Promise<ReportSpec | null>;
    /** Instead of `report`: a page whose file the server makes from the database. */
    run?: (format: FileFormat) => Promise<void>;
    disabled?: boolean;
    label?: string;
    className?: string;
}) {
    const [busy, setBusy] = useState(false);
    const go = async (format: FileFormat, close: () => void) => {
        close();
        setBusy(true);
        try {
            if (run) await run(format);
            else {
                const spec = await report?.();
                if (!spec) { toast('Nothing with these dates and filters.'); return; }
                await downloadReport(format, spec);
            }
            toast.success(`${format === 'pdf' ? 'PDF' : 'Excel'} downloaded.`);
        } catch (e) {
            toast.error((e as Error)?.message || 'Could not make the file. Try again in a moment.');
        } finally { setBusy(false); }
    };
    return (
        <Dropdown align="right" width={200} ariaLabel="Download" disabled={disabled || busy}
            buttonClassName={cx('inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--color-primary)] px-3.5 text-sm font-semibold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50', className)}
            button={<><LuDownload size={15} /> {busy ? 'Preparing…' : label} <LuChevronDown size={14} className="opacity-80" /></>}>
            {(close) => (
                <>
                    <MenuItem icon={<LuFileSpreadsheet size={16} className="text-emerald-600" />} onClick={() => go('xlsx', close)}>Excel</MenuItem>
                    <MenuItem icon={<LuFileText size={16} className="text-red-600" />} onClick={() => go('pdf', close)}>PDF</MenuItem>
                </>
            )}
        </Dropdown>
    );
}
