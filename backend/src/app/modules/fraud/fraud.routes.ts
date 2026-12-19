import express, { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';
import FraudService from './fraud.service';
import validateRequest from '../../middlewares/validateRequest';
import { z } from 'zod';
import type { Viewer } from '../order/order.desk';

const viewerOf = (req: Request): Viewer => ({ userId: req.user!.userId, role: req.user!.role, name: req.user!.name, divisions: req.user!.divisions });
const verdictValidation = z.object({
    body: z.object({
        verdict: z.enum(['', 'genuine', 'fake']),
        note: z.string().max(500).optional(),
        blockPhone: z.boolean().optional(),
        blockIp: z.boolean().optional(),
    }),
});
const blockValidation = z.object({
    body: z.object({ type: z.enum(['phone', 'ip']), value: z.string().min(1, 'Type a number or address').max(60), reason: z.string().max(300).optional() }),
});

/** Fraud check: super admin, admin, manager and online sales. */
const router = express.Router();
const desk = [authMiddleware, authorizeRoles(...R.orderDesk)];

router.get('/customers', ...desk, catchAsync(async (req: Request, res: Response) => {
    const r = await FraudService.customers(req.query as Record<string, unknown>);
    sendResponse(res, { statusCode: 200, success: true, message: 'Risky customers', meta: r.meta, data: { list: r.data, summary: r.summary } });
}));

router.get('/lookup', ...desk, catchAsync(async (req: Request, res: Response) => {
    const data = await FraudService.lookup(String(req.query.q || ''));
    sendResponse(res, { statusCode: 200, success: true, message: data ? 'History' : 'No orders from this number', data });
}));

router.get('/order/:orderId', ...desk, catchAsync(async (req: Request, res: Response) => {
    const data = await FraudService.forOrder(req.params.orderId);
    sendResponse(res, { statusCode: 200, success: true, message: 'Order risk', data });
}));

// ── The fake-order check on website orders ──
router.get('/orders', ...desk, catchAsync(async (req: Request, res: Response) => {
    const r = await FraudService.orders(req.query as Record<string, unknown>);
    sendResponse(res, { statusCode: 200, success: true, message: 'Orders to check', meta: r.meta, data: { list: r.data, summary: r.summary } });
}));

router.patch('/orders/:id/verdict', ...desk, validateRequest(verdictValidation), catchAsync(async (req: Request, res: Response) => {
    const { order, message } = await FraudService.verdict(req.params.id, viewerOf(req), req.body);
    sendResponse(res, { statusCode: 200, success: true, message, data: order });
}));

router.post('/check-open', ...desk, catchAsync(async (_req: Request, res: Response) => {
    const data = await FraudService.checkOpen();
    sendResponse(res, { statusCode: 200, success: true, message: `${data.checked} checked, ${data.risky} look risky`, data });
}));

router.post('/orders/:id/recheck', ...desk, catchAsync(async (req: Request, res: Response) => {
    const data = await FraudService.recheck(req.params.id, viewerOf(req));
    sendResponse(res, { statusCode: 200, success: true, message: 'Checked again', data });
}));

router.get('/blocks', ...desk, catchAsync(async (_req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Blocked', data: await FraudService.blocks() });
}));

router.post('/blocks', ...desk, validateRequest(blockValidation), catchAsync(async (req: Request, res: Response) => {
    const data = await FraudService.block(viewerOf(req), req.body);
    sendResponse(res, { statusCode: 201, success: true, message: 'Blocked', data });
}));

router.delete('/blocks/:id', ...desk, catchAsync(async (req: Request, res: Response) => {
    await FraudService.unblock(req.params.id);
    sendResponse(res, { statusCode: 200, success: true, message: 'Unblocked', data: null });
}));

export const FraudRoutes = router;
