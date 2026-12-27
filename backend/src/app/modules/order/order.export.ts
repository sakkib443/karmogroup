import { receivedOf, dueOf, saleOf } from '../report/sales';
import type { ReportSpec } from '../../utils/reportFile';
import { ORDER_STATUS_LABEL } from './order.model';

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
