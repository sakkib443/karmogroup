import { Order, ORDER_STATUS_LABEL } from '../order/order.model';
import AppError from '../../utils/AppError';
import { isEmailConfigured, sendEmail } from '../../utils/email';
import { R } from '../../constants/roles';
import { LOGO } from '../../assets/brand';
import { BRAND_RED, COMPANY, newPdf, pdfBuffer, pdfFooter } from '../../utils/reportFile';
import { dueOf, receivedOf } from '../report/sales';

// Staff who may open any customer's invoice (the order desk); everyone else only their own.
const INVOICE_STAFF: string[] = ['superadmin', ...R.orderDesk];

// ── Invoice data shapes (the contract the frontend consumes) ────────
export interface IInvoiceItem {
    name: string;
    sku: string;
    price: number;
    quantity: number;
    total: number;
    /** size and colour, e.g. "78x72, White" */
    detail?: string;
}

export interface IInvoiceData {
    invoiceNumber: string;
    orderId: string;
    date: string;
    status: string;
    paymentMethod: string;
    paymentStatus: string;
    brand: 'Karmo Group';
    billTo: { name: string; phone: string; email: string };
    shipTo: {
        name: string;
        phone: string;
        address: string;
        area: string;
        city: string;
        postalCode: string;
    };
    items: IInvoiceItem[];
    subtotal: number;
    shippingCost: number;
    discount: number;
    total: number;
    couponCode: string;
    /** Money in and still due (report/sales.ts). */
    received?: number;
    due?: number;
}

const fmt = (n: number): string => `৳${Math.round(Number(n || 0)).toLocaleString('en-IN')}`;
const METHOD: Record<string, string> = { cod: 'Cash on delivery', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', sslcommerz: 'Online (SSLCommerz)', bank: 'Bank transfer' };
const PAYMENT: Record<string, string> = { pending: 'Not paid yet', paid: 'Paid', failed: 'Payment failed', refunded: 'Refunded' };
const words = (map: Record<string, string>, v: string) => map[v] || String(v || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' });
const esc = (x: unknown) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/**
 * Fetch an order with the populated fields invoices need.
 */
const fetchOrder = async (orderId: string): Promise<any> => {
    const order = await Order.findById(orderId)
        .populate('user', 'firstName lastName email phone')
        .populate('items.product', 'name sku thumbnail');
    if (!order) throw new AppError(404, 'Order not found');
    return order;
};

/**
 * Build the customer-facing InvoiceData from an order.
 */
const buildCustomerInvoice = (order: any): IInvoiceData => {
    const user = order.user || {};
    const ship = order.shippingAddress || {};
    // The person on the order; the account it was placed from may be someone else's.
    const name = ship.fullName || `${user.firstName || ''} ${user.lastName || ''}`.trim();
    // A guest's account has a stand-in address nobody reads.
    const real = (e?: string) => (e && !/@(guest\.karmogroup\.com|phone\.karmo\.local)$/i.test(e) ? e : '');

    const items: IInvoiceItem[] = (order.items || []).map((item: any) => ({
        name: item.name,
        sku: item.product?.sku || '',
        price: item.price,
        quantity: item.quantity,
        total: item.total,
        detail: [item.size, item.color].filter(Boolean).join(', '),
    }));

    return {
        invoiceNumber: `INV-${order.orderId}`,
        orderId: order.orderId,
        date: new Date(order.createdAt).toISOString(),
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        brand: 'Karmo Group',
        billTo: {
            name,
            phone: ship.phone || user.phone || '',
            email: real(ship.email) || real(user.email),
        },
        shipTo: {
            name: ship.fullName || name,
            phone: ship.phone || '',
            address: ship.address || '',
            area: ship.area || '',
            city: ship.city || '',
            postalCode: ship.postalCode || '',
        },
        items,
        subtotal: order.subtotal,
        shippingCost: order.shippingCost || 0,
        discount: order.discount || 0,
        total: order.total,
        couponCode: order.couponCode || '',
        received: receivedOf(order),
        due: dueOf(order),
    };
};

/**
 * The invoice as an A4 PDF: Karmo's letterhead, who and where, the goods, the money.
 */
const generateInvoicePdf = async (invoice: IInvoiceData): Promise<Buffer> => {
    const doc = newPdf();
    doc.info.Title = `Invoice ${invoice.invoiceNumber}`;
    const L = 36;
    const W = doc.page.width - L * 2;
    const INK = '#1F2937';
    const SOFT = '#6B7280';
    const end = doc.page.height - 44;
    const say = (text: string, x: number, y: number, width: number, o: { size?: number; bold?: boolean; ink?: string; align?: 'left' | 'right' | 'center' } = {}) => {
        doc.font(o.bold ? 'bold' : 'regular').fontSize(o.size || 9.5).fillColor(o.ink || INK).text(text, x, y, { width, align: o.align || 'left' });
        return doc.y;
    };

    // ── Letterhead ──
    let y = 34;
    doc.image(LOGO.png, L, y, { height: 36 });
    say('INVOICE', L + W / 2, y - 4, W / 2, { size: 20, bold: true, ink: '#111827', align: 'right' });
    say(invoice.orderId, L + W / 2, y + 23, W / 2, { size: 10.5, bold: true, ink: BRAND_RED, align: 'right' });
    y = say(`${COMPANY.address}  ·  ${COMPANY.phone}`, L, y + 44, W, { size: 8.5, ink: SOFT }) + 5;
    doc.moveTo(L, y).lineTo(L + W, y).lineWidth(1.2).strokeColor(BRAND_RED).stroke();
    y += 14;

    // ── Who, and about the order ──
    const col = W * 0.56;
    const x2 = L + col + 20;
    const w2 = W - col - 20;
    const s = invoice.shipTo;
    const phones = [...new Set([invoice.billTo.phone, s.phone].filter(Boolean))].join(', ');
    let a = say('Deliver to', L, y, col, { size: 8.5, ink: SOFT });
    a = say(s.name || invoice.billTo.name || 'Customer', L, a + 1, col, { size: 12, bold: true, ink: '#111827' });
    if (phones) a = say(phones, L, a, col);
    const address = [s.address, s.area, s.city, s.postalCode].filter(Boolean).join(', ');
    if (address) a = say(address, L, a, col);
    if (invoice.billTo.email) a = say(invoice.billTo.email, L, a, col, { ink: SOFT });
    let b = y;
    for (const [k, v] of [
        ['Invoice no.', invoice.invoiceNumber], ['Order date', dayOf(invoice.date)], ['Payment', words(METHOD, invoice.paymentMethod)],
        ['Payment status', words(PAYMENT, invoice.paymentStatus)], ['Order status', words(ORDER_STATUS_LABEL, invoice.status)],
    ]) {
        say(k, x2, b, 80, { size: 9, ink: SOFT });
        b = Math.max(say(v, x2 + 80, b, w2 - 80, { size: 9, bold: true, align: 'right' }), b + 14) + 1;
    }
    y = Math.max(a, b) + 16;

    // ── The goods ──
    const w = [28, W - 28 - 80 - 45 - 90, 80, 45, 90];
    const xs = w.map((_, i) => L + w.slice(0, i).reduce((p, n) => p + n, 0));
    const heads = ['#', 'Product', 'Price', 'Qty', 'Amount'];
    const head = () => {
        doc.rect(L, y, W, 23).fill(BRAND_RED);
        heads.forEach((h, i) => say(h, xs[i] + 6, y + 5, w[i] - 12, { size: 9, bold: true, ink: '#FFFFFF', align: i > 1 ? 'right' : 'left' }));
        y += 23;
    };
    head();
    invoice.items.forEach((item, n) => {
        doc.font('regular').fontSize(9.5);
        const more = [item.detail, item.sku && `SKU ${item.sku}`].filter(Boolean).join('  ·  ');
        const nameH = doc.heightOfString(item.name, { width: w[1] - 12 });
        const h = nameH + (more ? doc.fontSize(8).heightOfString(more, { width: w[1] - 12 }) : 0) + 11;
        if (y + h > end) { doc.addPage(); y = 36; head(); }
        say(String(n + 1), xs[0] + 6, y + 5, w[0] - 8, { ink: SOFT });
        say(item.name, xs[1] + 6, y + 5, w[1] - 12);
        if (more) say(more, xs[1] + 6, y + 5 + nameH, w[1] - 12, { size: 8, ink: SOFT });
        say(fmt(item.price), xs[2] + 6, y + 5, w[2] - 12, { align: 'right' });
        say(String(item.quantity), xs[3] + 6, y + 5, w[3] - 12, { align: 'right' });
        say(fmt(item.total), xs[4] + 6, y + 5, w[4] - 12, { bold: true, align: 'right' });
        y += h;
        doc.moveTo(L, y).lineTo(L + W, y).lineWidth(0.5).strokeColor('#E5E7EB').stroke();
    });

    // ── The money ──
    if (y + 150 > end) { doc.addPage(); y = 36; }
    y += 10;
    const tw = 220;
    const tx = L + W - tw;
    const row = (k: string, v: string, o: { bold?: boolean; ink?: string } = {}) => {
        say(k, tx + 6, y, tw / 2, { bold: o.bold, ink: o.ink || SOFT });
        say(v, tx + tw / 2, y, tw / 2 - 6, { bold: o.bold, ink: o.ink, align: 'right' });
        y += 17;
    };
    row('Subtotal', fmt(invoice.subtotal));
    if (invoice.discount > 0) row(invoice.couponCode ? `Discount (${invoice.couponCode})` : 'Discount', `− ${fmt(invoice.discount)}`);
    row('Delivery', invoice.shippingCost > 0 ? fmt(invoice.shippingCost) : 'Free');
    doc.rect(tx, y, tw, 25).fill('#FDF1F1');
    say('Total', tx + 6, y + 4, tw / 2, { size: 11.5, bold: true, ink: BRAND_RED });
    say(fmt(invoice.total), tx + tw / 2, y + 4, tw / 2 - 6, { size: 11.5, bold: true, ink: BRAND_RED, align: 'right' });
    y += 31;
    if (invoice.received) row('Received', fmt(invoice.received), { ink: '#047857' });
    if (invoice.due) row('Still to pay', fmt(invoice.due), { bold: true, ink: '#111827' });

    y += 18;
    if (y + 20 > end) { doc.addPage(); y = 36; }
    say(`Thank you for shopping with ${COMPANY.name}.`, L, y, W, { size: 9.5, ink: SOFT, align: 'center' });
    pdfFooter(doc, `${COMPANY.name}  ·  Invoice ${invoice.invoiceNumber}`);
    return pdfBuffer(doc);
};

/**
 * Branded HTML invoice summary for the email body.
 */
const buildInvoiceEmailHtml = (invoice: IInvoiceData): string => {
    const rows = invoice.items
        .map(
            (i) => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #eee;">${esc(i.name)}${i.detail ? ` (${esc(i.detail)})` : ''}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${i.quantity}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${fmt(i.total)}</td>
        </tr>`
        )
        .join('');

    return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #eee;">
    <div style="background:${BRAND_RED};color:#fff;padding:24px;">
      <h1 style="margin:0;font-size:22px;">Karmo Group</h1>
      <p style="margin:4px 0 0;font-size:14px;">Invoice ${invoice.invoiceNumber}</p>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 8px;">Order <strong>${invoice.orderId}</strong> &middot; ${new Date(invoice.date).toLocaleDateString('en-GB')}</p>
      <p style="margin:0 0 16px;color:#555;">Hi ${esc(invoice.billTo.name || 'there')}, your invoice is attached as a PDF. Here is a summary:</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead>
          <tr style="background:#fafafa;">
            <th style="padding:8px;text-align:left;border-bottom:2px solid ${BRAND_RED};">Item</th>
            <th style="padding:8px;text-align:center;border-bottom:2px solid ${BRAND_RED};">Qty</th>
            <th style="padding:8px;text-align:right;border-bottom:2px solid ${BRAND_RED};">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <table style="width:100%;margin-top:16px;font-size:14px;">
        <tr><td style="padding:4px 8px;">Subtotal</td><td style="padding:4px 8px;text-align:right;">${fmt(invoice.subtotal)}</td></tr>
        <tr><td style="padding:4px 8px;">Shipping</td><td style="padding:4px 8px;text-align:right;">${fmt(invoice.shippingCost)}</td></tr>
        ${invoice.discount > 0 ? `<tr><td style="padding:4px 8px;">Discount</td><td style="padding:4px 8px;text-align:right;">- ${fmt(invoice.discount)}</td></tr>` : ''}
        <tr><td style="padding:8px;font-weight:bold;color:${BRAND_RED};border-top:2px solid ${BRAND_RED};">Grand Total</td><td style="padding:8px;text-align:right;font-weight:bold;color:${BRAND_RED};border-top:2px solid ${BRAND_RED};">${fmt(invoice.total)}</td></tr>
      </table>
      <p style="margin:16px 0 0;color:#555;">Payment: ${words(METHOD, invoice.paymentMethod)} (${words(PAYMENT, invoice.paymentStatus)})</p>
    </div>
    <div style="background:#fafafa;padding:16px;text-align:center;color:#888;font-size:12px;">
      Thank you for shopping with Karmo Group
    </div>
  </div>`;
};

// ── Auth-scoped public service methods ──────────────────────────────

const getInvoiceData = async (
    orderId: string,
    requester: { userId: string; role: string }
): Promise<IInvoiceData> => {
    const order = await fetchOrder(orderId);
    if (!INVOICE_STAFF.includes(requester.role) && order.user?._id?.toString() !== requester.userId) {
        throw new AppError(403, 'You do not have permission to view this invoice');
    }
    return buildCustomerInvoice(order);
};

const getInvoicePdf = async (
    orderId: string,
    requester: { userId: string; role: string }
): Promise<Buffer> => {
    const order = await fetchOrder(orderId);
    if (!INVOICE_STAFF.includes(requester.role) && order.user?._id?.toString() !== requester.userId) {
        throw new AppError(403, 'You do not have permission to view this invoice');
    }
    return generateInvoicePdf(buildCustomerInvoice(order));
};

/**
 * Build + email the customer invoice (PDF attached). Never throws to caller.
 */
const emailInvoiceToCustomer = async (orderId: string): Promise<void> => {
    try {
        // Drawing the PDF is heavy work: only when there is a mail to send it with.
        if (!isEmailConfigured()) return;
        const order = await fetchOrder(orderId);
        // An account made by a guest order has a stand-in address nobody reads.
        const real = (e?: string) => (e && !/@(guest\.karmogroup\.com|phone\.karmo\.local)$/i.test(e) ? e : '');
        const to = real(order.shippingAddress?.email) || real(order.user?.email);
        if (!to) return;
        const invoice = buildCustomerInvoice(order);
        const pdf = await generateInvoicePdf(invoice);
        await sendEmail({
            to,
            subject: `Your Karmo Group Invoice ${invoice.invoiceNumber}`,
            html: buildInvoiceEmailHtml(invoice),
            attachments: [
                {
                    filename: `Invoice-${order.orderId}.pdf`,
                    content: pdf,
                    contentType: 'application/pdf',
                },
            ],
        });
    } catch (err) {
        console.error('[Invoice] Failed to email invoice:', err);
    }
};

const InvoiceService = {
    fetchOrder,
    buildCustomerInvoice,
    generateInvoicePdf,
    getInvoiceData,
    getInvoicePdf,
    emailInvoiceToCustomer,
};

export default InvoiceService;
