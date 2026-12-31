/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The order as the owner copies it to the team (31 Dec 2026):
 *
 *   Online Order
 *   Date: 31-December-2026
 *   Order number : #6225
 *   Vendor: Karmo
 *   Name / Address / Mobile
 *
 *   Product Name: …            one block per product, in order
 *   Size / Selected Fabric      when the line has them (a combo lists its pieces instead)
 *   Qty : 1Pcs
 *   Price: 10,000 (Discount= 15%)
 *
 *   Total Price: 27,260.00৳
 *
 * A combo keeps Qty 1 for the combo, with each piece inside on its own line, its size and count.
 */
import { comboContents } from './comboContents';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 31-December-2026, Bangladesh time. */
const dayText = (d?: string | Date) => {
    const t = new Date(new Date(d || Date.now()).getTime() + 6 * 3600e3);
    return `${String(t.getUTCDate()).padStart(2, '0')}-${MONTHS[t.getUTCMonth()]}-${t.getUTCFullYear()}`;
};
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const pct = (n: number) => `${Number(n.toFixed(2))}%`;
const mobile = (p: string) => {
    const d = String(p || '').replace(/\D/g, '');
    if (/^01\d{9}$/.test(d)) return `+88${d}`;
    if (/^8801\d{9}$/.test(d)) return `+${d}`;
    return p || '';
};
const inch = (s: string) => String(s || '').replace(/[″”]/g, '"').replace(/\s*×\s*/g, ' x ');
/** "1 Set · Sit …" → the part before the pieces, for a combo's own size line. */
const comboHead = (size: string) => String(size || '').split(/\s*·\s*/)[0];

export function orderSheetText(o: any): string {
    const a = o.shippingAddress || {};
    const name = a.fullName || `${o.user?.firstName || ''} ${o.user?.lastName || ''}`.trim();
    const out: string[] = [
        o.source === 'manual' ? 'Phone Order' : 'Online Order',
        `Date: ${dayText(o.createdAt)}`,
        `Order number : #${String(o.orderId || '').replace(/^#/, '')}`,
        `Vendor: ${o.vendorName || 'Karmo'}${o.vendorOrderId ? ` (${o.vendorOrderId})` : ''}`,
        `Name: ${name}`,
        `Address: ${[a.address, a.area, a.city].filter(Boolean).join(', ')}`,
        `Mobile: ${mobile(a.phone || o.user?.phone || '')}`,
    ];
    for (const it of o.items || []) {
        const q = Number(it.quantity) || 0;
        const unit = Number(it.price) || 0;
        const mrp = Number(it.originalPrice) || 0;
        const off = mrp > unit && mrp > 0 ? ((mrp - unit) / mrp) * 100 : 0;
        const parts = comboContents(it);
        out.push('', `Product Name: ${it.name}`);
        if (parts) {
            const head = comboHead(it.size);
            if (head && !/sit|back/i.test(head)) out.push(`Size: ${inch(head)}`);
            for (const p of parts) out.push(`${p.name}${p.size ? ` (${p.size})` : ''} = ${p.qty}Pcs`);
        } else if (it.size) {
            out.push(`Size: ${inch(it.size)}`);
        }
        if (it.color) out.push(`Selected ${/mattress/i.test(`${it.division} ${it.name}`) ? 'Fabric' : 'Colour'}: ${String(it.color).toUpperCase()}`);
        out.push(`Qty : ${q}Pcs`);
        out.push(`Price: ${num(unit * q)}${off > 0 ? ` (Discount= ${pct(off)})` : ''}`);
    }
    const delivery = Number(o.shippingCost) || 0;
    const discount = Number(o.discount) || 0;
    out.push('');
    if (discount > 0) out.push(`Discount: -${num(discount)}৳`);
    out.push(`Delivery Charge: ${delivery > 0 ? `${num(delivery)}৳` : 'Free'}`);
    if (Number(o.advancePaid) > 0) out.push(`Advance Paid: ${num(Number(o.advancePaid))}৳`);
    out.push(`Total Price: ${(Number(o.total) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}৳`);
    return out.join('\n');
}
