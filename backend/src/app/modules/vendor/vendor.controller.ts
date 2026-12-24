import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import VendorService from './vendor.service';
import VendorPerformance from './vendor.performance';
import { vendorReport } from './vendor.report';

const q = (req: Request) => req.query as Record<string, unknown>;

const VendorController = {
    list: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendors', data: await VendorService.list(q(req)) });
    }),
    get: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendor', data: await VendorService.get(req.params.id, q(req)) });
    }),
    create: catchAsync(async (req: Request, res: Response) => {
        const v = await VendorService.create(req.body || {});
        sendResponse(res, { statusCode: 201, success: true, message: `${v.name} added`, data: v });
    }),
    update: catchAsync(async (req: Request, res: Response) => {
        const v = await VendorService.update(req.params.id, req.body || {});
        sendResponse(res, { statusCode: 200, success: true, message: `${v.name} saved`, data: v });
    }),
    remove: catchAsync(async (req: Request, res: Response) => {
        const r = await VendorService.remove(req.params.id);
        sendResponse(res, {
            statusCode: 200, success: true, data: r,
            message: r.hidden ? 'Vendor removed from the lists — its old orders keep it' : 'Vendor deleted',
        });
    }),
    prices: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Prices', data: await VendorService.prices(req.params.id, q(req)) });
    }),
    addPrice: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 201, success: true, message: 'Price added', data: await VendorService.addPrice(req.params.id, req.body || {}) });
    }),
    updatePrice: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Price saved', data: await VendorService.updatePrice(req.params.id, req.params.rowId, req.body || {}) });
    }),
    removePrice: catchAsync(async (req: Request, res: Response) => {
        await VendorService.removePrice(req.params.id, req.params.rowId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Price deleted' });
    }),
    campaigns: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Campaigns', data: await VendorService.campaigns(req.params.id) });
    }),
    addCampaign: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 201, success: true, message: 'Campaign added', data: await VendorService.addCampaign(req.params.id, req.body || {}) });
    }),
    updateCampaign: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Campaign saved', data: await VendorService.updateCampaign(req.params.id, req.params.campaignId, req.body || {}) });
    }),
    removeCampaign: catchAsync(async (req: Request, res: Response) => {
        await VendorService.removeCampaign(req.params.id, req.params.campaignId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Campaign deleted' });
    }),
    /** GET /api/vendors/:id/price?product=&name=&size=&date= — the vendor's price row for an order line. */
    priceFor: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendor price', data: await VendorService.priceFor(req.params.id, q(req)) });
    }),
    /** POST /api/vendors/orders/:orderId/recalculate — save the order's vendor figures again from today's price list. */
    recalculate: catchAsync(async (req: Request, res: Response) => {
        const actor = { id: req.user!.userId, name: req.user!.name, role: req.user!.role };
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendor figures re-calculated', data: await VendorService.recalculate(req.params.orderId, actor) });
    }),
    /** GET /api/vendors/performance?from=&to=&vendor= — every vendor side by side (balances for the super admin only). */
    performance: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendor performance', data: await VendorPerformance.performance(q(req), req.user?.role === 'superadmin') });
    }),
    /** GET /api/vendors/report?vendor=&product=&campaign=&places=&thana=&from=&to=&beforeFrom=&beforeTo= (vendor.report.ts). */
    report: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendor report', data: await vendorReport(q(req), req.user?.role === 'superadmin') });
    }),
    /** GET /api/vendors/orders?vendor=&status=&from=&to=&search=&page=&limit= — orders sold through vendors, with their figures. */
    orders: catchAsync(async (req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Vendor orders', data: await VendorPerformance.orders(q(req)) });
    }),
    /** GET /api/vendors/check-order-id?vendor=&vendorOrderId=&except= */
    checkOrderId: catchAsync(async (req: Request, res: Response) => {
        const o = await VendorService.findVendorOrderId(req.query.vendor, req.query.vendorOrderId, req.query.except);
        sendResponse(res, { statusCode: 200, success: true, message: o ? 'Already used' : 'Free', data: { used: !!o, order: o } });
    }),
};

export default VendorController;
