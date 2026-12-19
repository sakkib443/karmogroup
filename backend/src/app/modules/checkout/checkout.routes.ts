import express, { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import AppError from '../../utils/AppError';
import validateRequest from '../../middlewares/validateRequest';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';
import type { Viewer } from '../order/order.desk';
import { CheckoutService } from './checkout.service';

const text = (n: number) => z.string().max(n).optional();
const trackValidation = z.object({
    body: z.object({
        type: z.enum(['visit', 'details']),
        device: z.string().regex(/^[A-Za-z0-9-]{8,80}$/),
        name: text(200), phone: text(40), email: text(200), address: text(600), area: text(120), city: text(120), method: text(20),
        total: z.number().optional(),
        items: z.array(z.object({ name: text(300), image: text(1000), size: text(200), color: text(200), quantity: z.number().optional(), price: z.number().optional() })).max(60).optional(),
    }),
});
const followValidation = z.object({
    params: z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i) }),
    body: z.object({ state: z.enum(['', 'called', 'no_answer', 'not_interested']), note: z.string().max(300).optional() }),
});

/** A public address that writes: at most 60 reports a minute from one internet connection. */
const seen = new Map<string, { n: number; until: number }>();
const slow = (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
    const ip = String(req.ip || '');
    const s = seen.get(ip);
    if (!s || s.until < now) seen.set(ip, { n: 1, until: now + 60e3 });
    else if (++s.n > 60) return next(new AppError(429, 'Too many requests'));
    next();
};
const viewerOf = (req: Request): Viewer => ({ userId: req.user!.userId, role: req.user!.role, name: req.user!.name, divisions: req.user!.divisions });

const router = express.Router();
const desk = [authMiddleware, authorizeRoles(...R.orderDesk)];

// The checkout page reports who came and what they typed.
router.post('/track', slow, validateRequest(trackValidation), catchAsync(async (req: Request, res: Response) => {
    await CheckoutService.track(req.body, { ip: String(req.ip || '').replace(/^::ffff:/, ''), userAgent: req.get('user-agent') || '' });
    sendResponse(res, { statusCode: 200, success: true, message: 'ok', data: null });
}));

// ── Incomplete orders (super admin, admin, manager, online sales) ──
router.get('/', ...desk, catchAsync(async (req: Request, res: Response) => {
    const r = await CheckoutService.list(req.query as Record<string, unknown>);
    sendResponse(res, { statusCode: 200, success: true, message: 'Incomplete orders', meta: r.meta, data: { list: r.data, counts: r.counts } });
}));
router.patch('/:id/follow', ...desk, validateRequest(followValidation), catchAsync(async (req: Request, res: Response) => {
    await CheckoutService.follow(req.params.id, viewerOf(req), req.body);
    sendResponse(res, { statusCode: 200, success: true, message: 'Saved', data: null });
}));
router.post('/:id/order', ...desk, catchAsync(async (req: Request, res: Response) => {
    const data = await CheckoutService.makeOrder(req.params.id, viewerOf(req));
    sendResponse(res, { statusCode: 200, success: true, message: `Order ${data.orderId} is placed`, data });
}));

export const CheckoutRoutes = router;
