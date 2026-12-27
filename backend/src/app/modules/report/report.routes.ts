import express, { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R, STAFF_ROLES } from '../../constants/roles';
import ReportService from './report.service';
import validateRequest from '../../middlewares/validateRequest';
import { reportFileValidation } from './report.validation';
import { sendReport } from '../../utils/reportFile';

/** Sales reports, payments and staff activity: super admin, admin, manager. */
const router = express.Router();
const ops = [authMiddleware, authorizeRoles(...R.ops)];
const q = (req: Request) => req.query as Record<string, unknown>;

router.get('/sales', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Sales report', data: await ReportService.sales(q(req)) });
}));

// The dashboard home page: today, and the last 7 / 30 days (?days=7|30) — the same numbers as /sales.
router.get('/overview', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Dashboard overview', data: await ReportService.overview(q(req)) });
}));

router.get('/breakdown', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Customers, products, places and timing', data: await ReportService.breakdown(q(req)) });
}));

// The orders behind the numbers, for the Excel download.
router.get('/orders', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Orders', data: await ReportService.orders(q(req)) });
}));

// What a report page shows, as an Excel or PDF file. The page sends the very rows on its screen,
// so the file cannot say something else; nothing is read from or written to the database.
router.post('/file', authMiddleware, authorizeRoles(...R.ops, ...R.money), validateRequest(reportFileValidation), catchAsync(async (req: Request, res: Response) => {
    const { format, name, ...spec } = req.body;
    await sendReport(res, spec, format, req.user?.name || '', name);
}));

router.get('/payments', authMiddleware, authorizeRoles(...R.ops, ...R.money), catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Payments', data: await ReportService.payments(q(req)) });
}));

router.get('/staff', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff activity', data: await ReportService.staff(q(req)) });
}));

// Any staff member's own numbers (My profile).
router.get('/me', authMiddleware, authorizeRoles(...STAFF_ROLES.filter((r) => r !== 'superadmin')), catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'My activity', data: await ReportService.mine(req.user!.userId, q(req)) });
}));

router.get('/staff/log', ...ops, catchAsync(async (req: Request, res: Response) => {
    const r = await ReportService.log(q(req));
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff log', data: r.data, meta: r.meta });
}));

export const ReportRoutes = router;
