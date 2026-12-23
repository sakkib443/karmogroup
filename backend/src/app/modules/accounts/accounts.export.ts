import ExcelJS from 'exceljs';

/** The Accounts lines (every line the filters match) as an Excel file, with a totals row. */
export async function buildLinesXlsx(data: { from: string; to: string; rows: any[]; totals: Record<string, number>; flags: Record<string, boolean> }): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Karmo Group';
    const ws = wb.addWorksheet('Accounts lines', { views: [{ state: 'frozen', ySplit: 1 }] });
    const cols: [string, string, number][] = [
        ['Date', 'date', 12], ['Order', 'orderNo', 12], ['Status', 'status', 12], ['Source', 'source', 9], ['Vendor', 'vendorName', 16],
        ['Product', 'product', 36], ['Size', 'size', 16], ['Qty', 'qty', 6], ['MRP', 'mrp', 10], ['Unit price', 'unitPrice', 10],
        ['MRP discount', 'mrpDiscount', 12], ['Line sale', 'lineSale', 11], ['Coupon', 'couponShare', 10], ['Net sale', 'netSale', 11],
        ['Delivery charged', 'deliveryShare', 12], ['Courier', 'courierShare', 10], ['Gateway', 'gatewayShare', 10], ['Gateway method', 'gatewayMethod', 12],
        ['Commission', 'commission', 11], ['Total value', 'profit', 12], ['Notes', 'flags', 40],
    ];
    ws.columns = cols.map(([header, key, width]) => ({ header, key, width }));
    ws.getRow(1).font = { bold: true };
    const money = new Set(['mrp', 'unitPrice', 'mrpDiscount', 'lineSale', 'couponShare', 'netSale', 'deliveryShare', 'courierShare', 'gatewayShare', 'commission', 'goodsCost', 'profit']);
    for (const r of data.rows) ws.addRow({ ...r, flags: (r.flags || []).join(', ') });
    const t = data.totals;
    const tr = ws.addRow({
        date: 'Total', qty: t.qty, mrp: t.mrp, mrpDiscount: t.mrpDiscount, lineSale: t.lineSale, couponShare: t.couponShare, netSale: t.netSale,
        deliveryShare: t.deliveryShare, courierShare: t.courierShare, gatewayShare: t.gatewayShare, commission: t.commission, goodsCost: t.goodsCost, profit: t.profit,
    });
    tr.font = { bold: true };
    ws.columns.forEach((c) => { if (c.key && money.has(c.key)) c.numFmt = '#,##0'; });
    const info = wb.addWorksheet('About');
    info.columns = [{ width: 34 }, { width: 40 }];
    info.addRow(['Period', `${data.from} to ${data.to} (Dhaka days)`]);
    info.addRow(['MRP in the totals row', 'MRP × quantity of every line']);
    info.addRow(['Courier taken off the total value', data.flags.withCourier ? 'Yes' : 'No']);
    info.addRow(['Gateway fee taken off the total value', data.flags.withGateway ? 'Yes' : 'No']);
    const arr = await wb.xlsx.writeBuffer();
    return Buffer.from(arr as ArrayBuffer);
}
