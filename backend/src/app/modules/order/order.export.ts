import { receivedOf, dueOf, saleOf } from '../report/sales';
import ExcelJS from 'exceljs';
import type { ReportSpec } from '../../utils/reportFile';
import { ORDER_STATUS_LABEL } from './order.model';
import { comboContents, physicalUnits } from '../../utils/comboContents';

/**
 * The order list as a report (Excel or PDF, utils/reportFile.ts): one row per order, the same
 * columns the admin's Orders table shows, plus the totals and a count by status. Built from the
 * orders the list endpoint already returned (so the filters, and what each role may see, are the same).
 */

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // Bangladesh is UTC+6, all year

const PAYMENT_LABEL: Record<string, string> = { pending: 'Unpaid', paid: 'Paid', failed: 'Failed', refunded: 'Refunded' };
const METHOD_LABEL: Record<string, string> = {
    cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', sslcommerz: 'SSLCommerz', bank: 'Bank transfer',
};

const label = (map: Record<string, string>, v?: string) =>
    (v && map[v]) || (v ? v.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '');

/** A moment as Bangladesh wall-clock time. Excel has no time zone, so shift, then read as UTC. */
const dhaka = (d: Date | string) => new Date(new Date(d).getTime() + DHAKA_OFFSET_MS);
const dayText = (d: Date) => dhaka(d).toLocaleDateString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });
const timeText = (d: Date | string) => dhaka(d).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true });

const customerName = (o: any) =>
    o.shippingAddress?.fullName || `${o.user?.firstName || ''} ${o.user?.lastName || ''}`.trim() || 'Guest';
const customerPhone = (o: any) => o.shippingAddress?.phone || o.user?.phone || '';
const consignment = (o: any) =>
    o.consignmentId || (o.packages || []).map((p: any) => p.consignmentId).filter(Boolean).join(', ');
const pieces = (o: any) => (o.items || []).reduce((n: number, it: any) => n + (Number(it.quantity) || 0), 0);


export interface OrdersExportInfo {
    /** What the person asked for, e.g. "Today", "Last 7 days". */
    title: string;
    from?: Date | null;
    to?: Date | null;
    /** Orders matched in all (may exceed what was exported if the safety cap was hit). */
    matched: number;
    /** Plain-language filters, e.g. ["Status: Pending"]. */
    filters: string[];
}

export function ordersReport(orders: any[], info: OrdersExportInfo): ReportSpec {
    const range =
        info.from && info.to ? (dayText(info.from) === dayText(info.to) ? dayText(info.from) : `${dayText(info.from)} – ${dayText(info.to)}`)
            : info.from ? `From ${dayText(info.from)}`
                : info.to ? `Up to ${dayText(info.to)}`
                    : 'All time';
    const sums = { pieces: 0, total: 0, sold: 0, received: 0, due: 0 };
    const byStatus = new Map<string, { count: number; total: number; received: number; due: number }>();
    const rows = orders.map((o, i) => {
        const a = o.shippingAddress || {};
        const total = Number(o.total || 0);
        const n = pieces(o);
        const received = receivedOf(o);
        const due = dueOf(o);
        sums.pieces += n; sums.total += total; sums.sold += saleOf(o); sums.received += received; sums.due += due;
        const s = byStatus.get(o.status) || { count: 0, total: 0, received: 0, due: 0 };
        s.count += 1; s.total += total; s.received += received; s.due += due;
        byStatus.set(o.status, s);
        return [
            i + 1, dhaka(o.createdAt).toISOString().slice(0, 10), timeText(o.createdAt), o.orderId || String(o._id),
            o.vendorName || 'Karmo', o.vendorOrderId || '', customerName(o), String(customerPhone(o)), // text, so a leading 0 stays
            [a.address, a.area, a.city].filter(Boolean).join(', '), a.city || '', a.area || '',
            (o.items || []).map((it: any) => `${it.quantity} × ${it.name}${[it.size, it.color].filter(Boolean).length ? ` (${[it.size, it.color].filter(Boolean).join(', ')})` : ''}`).join('\n'),
            n, total, received, due, label(METHOD_LABEL, o.paymentMethod), label(PAYMENT_LABEL, o.paymentStatus), label(ORDER_STATUS_LABEL, o.status), consignment(o),
        ];
    });
    return {
        title: info.title && info.title !== range ? `Orders — ${info.title}` : 'Orders',
        period: range,
        filters: info.filters,
        cards: [
            { label: 'Orders', value: orders.length, type: 'num' },
            { label: 'Pieces', value: sums.pieces, type: 'num' },
            { label: 'Total of these orders', value: sums.total, type: 'money' },
            { label: 'Sold (confirmed, not cancelled)', value: sums.sold, type: 'money' },
            { label: 'Received', value: sums.received, type: 'money' },
            { label: 'Due', value: sums.due, type: 'money' },
        ],
        sections: [
            {
                title: 'Orders',
                columns: [
                    { label: 'SL', type: 'num' }, { label: 'Date', type: 'date' }, { label: 'Time', excelOnly: true }, { label: 'Order' },
                    { label: 'Sold by' }, { label: 'Vendor order ID', excelOnly: true }, { label: 'Customer' }, { label: 'Phone' },
                    { label: 'Address' }, { label: 'District', excelOnly: true }, { label: 'Thana', excelOnly: true }, { label: 'Products' },
                    { label: 'Pieces', type: 'num', excelOnly: true }, { label: 'Total', type: 'money' }, { label: 'Received', type: 'money' }, { label: 'Due', type: 'money' },
                    { label: 'Payment method', excelOnly: true }, { label: 'Payment', excelOnly: true }, { label: 'Status' }, { label: 'Consignment', excelOnly: true },
                ],
                rows,
                total: ['', 'Total', '', '', '', '', '', '', '', '', '', '', sums.pieces, sums.total, sums.received, sums.due, '', '', '', ''],
            },
            {
                title: 'By status',
                columns: [{ label: 'Status' }, { label: 'Orders', type: 'num' }, { label: 'Total', type: 'money' }, { label: 'Received', type: 'money' }, { label: 'Due', type: 'money' }],
                rows: [...byStatus.entries()].sort((x, y) => y[1].count - x[1].count).map(([st, v]) => [label(ORDER_STATUS_LABEL, st), v.count, v.total, v.received, v.due]),
                total: ['Total', orders.length, sums.total, sums.received, sums.due],
            },
        ],
        notes: info.matched > orders.length ? [`Only the first ${orders.length} of ${info.matched} matching orders are here. Choose fewer days for the rest.`] : [],
    };
}

/* ─── The SaRa-style sheet (owner, 31 Dec 2026) ─────────────────────────── */

const trackingOf = (o: any) => {
    const code = String(o.consignmentId || o.trackingNumber || '').trim();
    if (!code) return '';
    if (/pathao/i.test(o.carrier || '')) return `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(code)}`;
    if (/steadfast/i.test(o.carrier || '')) return `https://steadfast.com.bd/tracking (${code})`;
    return code;
};

/** "Comforter Rose Royal (x1)" for the package; a combo's pieces, each "(xN)", for the breakdown. */
function linesOf(o: any) {
    const items: any[] = o.items || [];
    const pack = items.map((it) => `${it.name}${it.size ? ` (${it.size})` : ''} (x${Number(it.quantity) || 0})`).join('\n');
    const parts = items.flatMap((it) => {
        const q = Number(it.quantity) || 0;
        const c = comboContents(it);
        if (!c) return [`${it.name}${it.size ? ` (${it.size})` : ''} (x${q})`];
        return c.map((p) => `${p.name}${p.size ? ` (${p.size})` : ''} (x${p.qty * q})`);
    }).join('\n');
    const units = items.reduce((n, it) => n + physicalUnits(it), 0);
    const backUnits = items.reduce((n, it) => {
        const q = Number(it.quantity) || 0;
        const r = Math.min(q, Number(it.returnedQty) || 0);
        return n + (q > 0 ? Math.round((physicalUnits(it) * r) / q) : 0);
    }, 0);
    return { pack, parts, units, backUnits };
}

/** One row per order with the columns of the owner's SaRa sheet; a total row at the end. */
export function saraReport(orders: any[], filters: string[]): ReportSpec {
    const sums = { units: 0, total: 0, backUnits: 0, back: 0 };
    const rows = orders.map((o, i) => {
        const a = o.shippingAddress || {};
        const l = linesOf(o);
        const back = Number(o.returnedAmount) || 0;
        sums.units += l.units; sums.total += Number(o.total) || 0; sums.backUnits += l.backUnits; sums.back += back;
        return [
            i + 1, o.orderId || String(o._id), sheetDay(o.createdAt), paidOff(o) ? 'Payment Done' : label(ORDER_STATUS_LABEL, o.status),
            o.vendorName || 'Karmo', o.vendorOrderId || '', customerName(o), String(customerPhone(o)),
            [a.address, a.area, a.city].filter(Boolean).join(', '), l.pack, l.parts, l.units, Number(o.total) || 0,
            l.backUnits || '', back || '', trackingOf(o),
        ];
    });
    const days = orders.map((o) => new Date(o.createdAt).getTime());
    const period = days.length ? `${dayText(new Date(Math.min(...days)))} – ${dayText(new Date(Math.max(...days)))}` : 'No orders';
    return {
        title: 'Orders',
        period,
        filters,
        sections: [{
            title: 'Orders',
            columns: [
                { label: 'SL No', type: 'num' }, { label: 'Order ID' }, { label: 'Date' }, { label: 'Status' },
                { label: 'Vendor Name' }, { label: 'Vendor Order ID' }, { label: 'Customer Name' }, { label: 'Phone' }, { label: 'Address' },
                { label: 'Package Name' }, { label: 'Detailed Item Breakdown (Actual Units)' }, { label: 'Total Physical Units (Pcs)', type: 'num' },
                { label: 'Total Amount', type: 'money' }, { label: 'Return Physical Units (Pcs)', type: 'num' }, { label: 'Return Amount', type: 'money' },
                { label: 'Tracking Link' },
            ],
            rows,
            total: ['Total', '', '', '', '', '', '', '', '', '', '', sums.units, sums.total, sums.backUnits, sums.back, ''],
        }],
    };
}

/** Delivered and the money is in: from the customer (Karmo) or from the vendor. */
const paidOff = (o: any) => o.status === 'delivered' && (o.vendor ? !!o.vendorPaidAt : o.paymentStatus === 'paid');

/** "27-Dec-2026", the day in Dhaka, as the order sheet writes it. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function sheetDay(d: Date | string): string {
    const t = dhaka(d);
    return `${String(t.getUTCDate()).padStart(2, '0')}-${MONTHS[t.getUTCMonth()]}-${t.getUTCFullYear()}`;
}

/**
 * The order sheet as an Excel file laid out like the owner's own sheet ("SaRa All.xlsx"): the
 * headings on the first row in dark slate, every cell boxed, one order a row, a Total row last.
 */
export async function saraXlsx(spec: ReportSpec): Promise<Buffer> {
    const s = spec.sections[0];
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Karmo Group';
    const ws = wb.addWorksheet('Orders', { views: [{ state: 'frozen', ySplit: 1 }] });
    const WIDTHS = [7, 11, 12.5, 16, 14.7, 19.4, 24, 13, 36.5, 36.5, 36.5, 14, 14.4, 14, 16.3, 29];
    // Centred, left or right, per column (A…P), as the owner's sheet has them.
    const ALIGN: ('center' | 'left' | 'right')[] = ['center', 'center', 'center', 'center', 'center', 'center', 'left', 'center', 'left', 'left', 'left', 'center', 'right', 'center', 'right', 'left'];
    const MONEY = new Set([12, 14]);
    const TEXT = new Set([1, 2, 5, 7]);
    ws.columns = WIDTHS.map((width) => ({ width }));
    const thin = { style: 'thin' as const, color: { argb: 'FF000000' } };
    const box = { top: thin, left: thin, bottom: thin, right: thin };

    const head = ws.addRow(s.columns.map((c) => c.label));
    head.height = 20;
    head.eachCell((c) => {
        c.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
        c.alignment = { horizontal: 'center', vertical: 'middle' };
        c.border = { ...box, bottom: { style: 'medium', color: { argb: 'FF000000' } } };
    });
    const put = (values: (string | number | null)[], total = false) => {
        const row = ws.addRow(values.map((v) => (v === '' ? null : v)));
        for (let i = 0; i < WIDTHS.length; i++) {
            const c = row.getCell(i + 1);
            c.font = { size: 10, bold: total };
            c.alignment = { horizontal: ALIGN[i], vertical: 'middle', wrapText: i === 9 || i === 10 };
            c.border = box;
            if (MONEY.has(i)) c.numFmt = '#,##0';
            else if (TEXT.has(i) && !total) c.numFmt = '@';
            if (total) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        }
    };
    if (!s.rows.length) put(['', 'No orders with these dates and filters']);
    s.rows.forEach((r) => put(r));
    if (s.rows.length && s.total) put(s.total, true);
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: WIDTHS.length } };
    ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' };
    return Buffer.from(await wb.xlsx.writeBuffer());
}
