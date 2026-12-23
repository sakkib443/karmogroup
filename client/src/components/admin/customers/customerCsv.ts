import type { CustomerRow } from '@/redux/api/customerApi';

const cell = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const day = (d?: string | null) => (d ? new Date(new Date(d).getTime() + 6 * 3600e3).toISOString().slice(0, 10) : '');

/** Customers → a CSV Excel opens (UTF-8 with BOM, so Bangla names stay readable). */
export function customersCsv(rows: CustomerRow[]) {
    const head = ['Name', 'Phone', 'Email', 'Type', 'Status', 'District', 'Thana', 'Orders placed', 'Sold orders', 'Delivered', 'Cancelled',
        'Returned', 'Sales (Tk)', 'Received (Tk)', 'Due (Tk)', 'First order', 'Last order', 'Joined'];
    const lines = rows.map((r) => [
        `${r.firstName || ''} ${r.lastName && r.lastName !== '.' ? r.lastName : ''}`.trim(), r.phone || '', r.guest ? '' : r.email || '',
        r.guest ? 'Guest (by phone)' : 'Account', r.status, r.city, r.area, r.placed, r.soldOrders, r.delivered, r.cancelled, r.returned,
        Math.round(r.sales || 0), Math.round(r.received || 0), Math.round(r.due || 0), day(r.firstOrderAt), day(r.lastOrderAt), day(r.createdAt),
    ].map(cell).join(','));
    return '\uFEFF' + [head.map(cell).join(','), ...lines].join('\r\n');
}

export function downloadText(text: string, name: string, type = 'text/csv;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const customerName = (u: { firstName?: string; lastName?: string } | null | undefined) =>
    `${u?.firstName || ''} ${u?.lastName && u.lastName !== '.' ? u.lastName : ''}`.trim() || '—';
