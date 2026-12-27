import { sumOf, type ReportSpec } from '@/lib/reportFile';
import type { CustomerRow } from '@/redux/api/customerApi';

const day = (d?: string | null) => (d ? new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10) : '');

/** The customers the page lists, as an Excel or PDF file. */
export function customersReport(rows: CustomerRow[], period: string, filters: string[]): ReportSpec {
    const money = (r: CustomerRow) => [Math.round(r.sales || 0), Math.round(r.received || 0), Math.round(r.due || 0)];
    const num = (label: string, excelOnly = false) => ({ label, type: 'num' as const, excelOnly });
    const tk = (label: string) => ({ label, type: 'money' as const });
    return {
        name: `Karmo-Customers-${day(new Date().toISOString())}`, title: 'Customers', period, filters,
        cards: [
            { label: 'Customers', value: rows.length, type: 'num' }, { label: 'Sales', value: sumOf(rows, (r) => money(r)[0]), type: 'money' },
            { label: 'Received', value: sumOf(rows, (r) => money(r)[1]), type: 'money' }, { label: 'Due', value: sumOf(rows, (r) => money(r)[2]), type: 'money' },
        ],
        sections: [{
            title: 'Customers',
            columns: [
                { label: 'Name' }, { label: 'Phone' }, { label: 'Email', excelOnly: true }, { label: 'Type', excelOnly: true }, { label: 'Status', excelOnly: true }, { label: 'District' }, { label: 'Thana', excelOnly: true },
                num('Orders placed', true), num('Sold orders'), num('Delivered'), num('Cancelled', true), num('Returned', true), tk('Sales'), tk('Received'), tk('Due'),
                { label: 'First order', type: 'date', excelOnly: true }, { label: 'Last order', type: 'date' }, { label: 'Joined', type: 'date', excelOnly: true },
            ],
            rows: rows.map((r) => [
                customerName(r), r.phone || '', r.guest ? '' : r.email || '', r.guest ? 'Guest (by phone)' : 'Account', String(r.status || '').replace(/^./, (x) => x.toUpperCase()), r.city, r.area,
                r.placed, r.soldOrders, r.delivered, r.cancelled, r.returned, ...money(r), day(r.firstOrderAt), day(r.lastOrderAt), day(r.createdAt),
            ]),
            total: ['Total', '', '', '', '', '', '', sumOf(rows, (r) => r.placed), sumOf(rows, (r) => r.soldOrders), sumOf(rows, (r) => r.delivered), sumOf(rows, (r) => r.cancelled), sumOf(rows, (r) => r.returned),
                sumOf(rows, (r) => money(r)[0]), sumOf(rows, (r) => money(r)[1]), sumOf(rows, (r) => money(r)[2]), '', '', ''],
        }],
    };
}

export const customerName = (u: { firstName?: string; lastName?: string } | null | undefined) =>
    `${u?.firstName || ''} ${u?.lastName && u.lastName !== '.' ? u.lastName : ''}`.trim() || '—';
