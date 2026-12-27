import type { ReportSpec } from '../../utils/reportFile';
import { ORDER_STATUS_LABEL } from '../order/order.model';

const day = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
/** What the marks on a line mean, in words. Cost price is not kept, so its mark is left out. */
const NOTE: Record<string, string> = { vendorFigures_live: "Vendor figures from today's prices" };
const noteOf = (f: string) => (f === 'costMissing' ? '' : NOTE[f] || f.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase()));

/** The Accounts lines (every line the filters match) as a report, Excel or PDF, with the totals. */
export function linesReport(data: { from: string; to: string; rows: any[]; totals: Record<string, number>; flags: Record<string, boolean>; deliveryLeftOut?: boolean }, filters: string[]): ReportSpec {
    const t = data.totals;
    return {
        title: 'Accounts — every line',
        period: data.from === data.to ? day(data.from) : `${day(data.from)} – ${day(data.to)}`,
        filters,
        cards: [
            { label: 'Order lines', value: data.rows.length, type: 'num' },
            { label: 'Pieces', value: t.qty, type: 'num' },
            { label: 'Sale', value: t.lineSale, type: 'money' },
            { label: 'Net sale', value: t.netSale, type: 'money' },
            { label: "Vendors' commission", value: t.commission, type: 'money' },
            { label: 'Profit', value: t.profit, type: 'money' },
        ],
        sections: [{
            title: 'Order lines',
            columns: [
                { label: 'Date', type: 'date' }, { label: 'Order' }, { label: 'Status', excelOnly: true }, { label: 'Sold by' }, { label: 'Product' }, { label: 'Size' },
                { label: 'Qty', type: 'num' }, { label: 'MRP each', type: 'money', excelOnly: true }, { label: 'Price each', type: 'money', excelOnly: true }, { label: 'MRP', type: 'money' },
                { label: 'Discount', type: 'money' }, { label: 'Sale', type: 'money' }, { label: 'Coupon', type: 'money' }, { label: 'Net sale', type: 'money', excelOnly: true },
                { label: 'Delivery', type: 'money' }, { label: 'Courier', type: 'money' }, { label: 'Gateway', type: 'money' }, { label: 'Gateway name', excelOnly: true },
                { label: 'Commission', type: 'money' }, { label: 'Profit', type: 'money' }, { label: 'Note', excelOnly: true },
            ],
            rows: data.rows.map((r) => [
                String(r.date).slice(0, 10), r.orderNo, ORDER_STATUS_LABEL[r.status] || r.status, r.source === 'vendor' ? r.vendorName || 'Vendor' : 'Karmo', r.product, r.size || '',
                r.qty, r.mrp, r.unitPrice, r.mrp * r.qty, r.mrpDiscount, r.lineSale, r.couponShare, r.netSale, r.deliveryShare, r.courierShare, r.gatewayShare,
                r.gatewayMethod || '', r.commission, r.profit,
                [...(r.flags || []).map(noteOf), r.courierEstimated ? 'Courier charge is an estimate' : ''].filter((x, i, l) => x && l.indexOf(x) === i).join(', '),
            ]),
            total: ['Total', '', '', '', '', '', t.qty, null, null, t.mrpTotal, t.mrpDiscount, t.lineSale, t.couponShare, t.netSale, t.deliveryShare, t.courierShare, t.gatewayShare, '', t.commission, t.profit, ''],
        }],
        notes: [
            `Profit = sale − coupon + delivery${data.flags.withCourier ? ' − courier' : ''}${data.flags.withGateway ? ' − gateway' : ''} − commission.`,
            ...(!data.flags.withCourier ? ['The courier charge is shown but not taken off the profit.'] : []),
            ...(!data.flags.withGateway ? ['The gateway charge is shown but not taken off the profit.'] : []),
            ...(data.deliveryLeftOut ? ['With a product filter on, delivery charges are left out.'] : []),
        ],
    };
}
