import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import AccountsService from './accounts.service';
import { linesReport } from './accounts.export';
import { sendReport } from '../../utils/reportFile';

const q = (req: Request) => req.query as Record<string, unknown>;
const actor = (req: Request) => ({ id: req.user?.userId, name: req.user?.name || req.user?.email || '', role: req.user?.role || '' });
const ok = (res: Response, message: string, data: unknown, statusCode = 200) => sendResponse(res, { statusCode, success: true, message, data });

const AccountsController = {
    summary: catchAsync(async (req: Request, res: Response) => ok(res, 'Accounts summary', await AccountsService.summary(q(req)))),
    lines: catchAsync(async (req: Request, res: Response) => ok(res, 'Accounts lines', await AccountsService.lines(q(req)))),
    exportLines: catchAsync(async (req: Request, res: Response) => {
        const data = await AccountsService.lines(q(req), true);
        const filters = String(req.query.filterText || '').slice(0, 400).split(' · ').filter(Boolean);
        await sendReport(res, linesReport(data, filters), req.query.format, req.user?.name || '', `karmo-accounts-${data.from}-to-${data.to}`);
    }),
    orders: catchAsync(async (req: Request, res: Response) => ok(res, 'Orders sheet', await AccountsService.orders(q(req)))),
    vendorPaid: catchAsync(async (req: Request, res: Response) => ok(res, req.body?.paid ? 'Marked as paid' : 'Marked as unpaid', await AccountsService.setVendorPaid(String(req.params.id), req.body?.paid === true, actor(req)))),
    vendors: catchAsync(async (req: Request, res: Response) => ok(res, 'Vendor accounts', await AccountsService.vendors(q(req)))),
    statement: catchAsync(async (req: Request, res: Response) => ok(res, 'Vendor statement', await AccountsService.statement(String(req.params.id), q(req)))),
    addPayment: catchAsync(async (req: Request, res: Response) => ok(res, 'Vendor payment saved', await AccountsService.addPayment(req.body, actor(req)), 201)),
    payments: catchAsync(async (req: Request, res: Response) => ok(res, 'Vendor payments', await AccountsService.payments(q(req)))),
    removePayment: catchAsync(async (req: Request, res: Response) => ok(res, 'Vendor payment removed', await AccountsService.removePayment(String(req.params.id), actor(req)))),
    cashbook: catchAsync(async (req: Request, res: Response) => ok(res, 'Cashbook', await AccountsService.cashbook(q(req)))),
    check: catchAsync(async (req: Request, res: Response) => ok(res, 'Balance saved', await AccountsService.check(req.body, actor(req)))),
    daily: catchAsync(async (req: Request, res: Response) => ok(res, 'Daily sales', await AccountsService.daily(q(req)))),
    products: catchAsync(async (req: Request, res: Response) => ok(res, 'Sales by product', await AccountsService.products(q(req)))),
    entries: catchAsync(async (req: Request, res: Response) => ok(res, 'Money entries', await AccountsService.entries(q(req)))),
    addEntry: catchAsync(async (req: Request, res: Response) => ok(res, 'Entry saved', await AccountsService.addEntry(req.body, actor(req)), 201)),
    removeEntry: catchAsync(async (req: Request, res: Response) => ok(res, 'Entry removed', await AccountsService.removeEntry(String(req.params.id), actor(req)))),
    balance: catchAsync(async (req: Request, res: Response) => ok(res, 'Full account', await AccountsService.balance(q(req)))),
    checks: catchAsync(async (req: Request, res: Response) => ok(res, 'Balances saved', await AccountsService.checks(req.body, actor(req)))),
    getSettings: catchAsync(async (_req: Request, res: Response) => ok(res, 'Accounts settings', await AccountsService.getSettings())),
    updateSettings: catchAsync(async (req: Request, res: Response) => ok(res, 'Accounts settings saved', await AccountsService.updateSettings(req.body, actor(req)))),
};

export default AccountsController;
