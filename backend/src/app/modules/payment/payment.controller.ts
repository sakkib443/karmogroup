import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import AppError from '../../utils/AppError';
import config from '../../config';
import { PaymentService } from './payment.service';

/** Send the browser to the page that fits what the gateway really said, not the link it came by. */
const backToSite = (res: Response, r: { transactionId: string; status: string; returnBase: string }) => {
    const page = ['success', 'refunded', 'pending', 'initiated'].includes(r.status) ? 'success' : r.status === 'cancelled' ? 'cancel' : 'fail';
    res.redirect(303, `${r.returnBase || config.payment.frontend_url}/payment/${page}${r.transactionId ? `?txn=${r.transactionId}` : ''}`);
};

const PaymentController = {
    // ── PUBLIC: GET /payments/methods ────────────────────────────────
    // What checkout may offer and how each method collects money
    // (gateway / manual send-money / cash on delivery).
    methods: catchAsync(async (_req: Request, res: Response) => {
        const data = await PaymentService.getAvailableMethods();
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'Payment methods fetched',
            data,
        });
    }),

    // ── PUBLIC: POST /payments/init ──────────────────────────────────
    init: catchAsync(async (req: Request, res: Response) => {
        const { orderId, method } = req.body;
        const result = await PaymentService.initPayment({ orderId, method, origin: req.get('origin') });
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'Payment initialized',
            data: result,
        });
    }),

    // ── PUBLIC: POST /payments/cash — cash on delivery instead ───────
    cash: catchAsync(async (req: Request, res: Response) => {
        const data = await PaymentService.payCash(req.body);
        sendResponse(res, { statusCode: 200, success: true, message: 'Order placed successfully', data });
    }),

    // ── PUBLIC: SSLCommerz callbacks (browser/gateway redirects) ─────
    // success/fail/cancel redirect the browser back to the frontend.
    sslcommerzSuccess: catchAsync(async (req: Request, res: Response) => {
        const payload = { ...req.body, ...req.query } as Record<string, any>;
        backToSite(res, await PaymentService.handleSslcommerzCallback('success', payload));
    }),

    sslcommerzFail: catchAsync(async (req: Request, res: Response) => {
        const payload = { ...req.body, ...req.query } as Record<string, any>;
        backToSite(res, await PaymentService.handleSslcommerzCallback('fail', payload));
    }),

    sslcommerzCancel: catchAsync(async (req: Request, res: Response) => {
        const payload = { ...req.body, ...req.query } as Record<string, any>;
        backToSite(res, await PaymentService.handleSslcommerzCallback('cancel', payload));
    }),

    // server-to-server IPN: respond JSON, no redirect.
    sslcommerzIpn: catchAsync(async (req: Request, res: Response) => {
        const payload = { ...req.body, ...req.query } as Record<string, any>;
        const { transactionId, status } = await PaymentService.handleSslcommerzCallback('ipn', payload);
        const result = { transactionId, status };
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'IPN processed',
            data: result,
        });
    }),

    // ── PUBLIC: POST /payments/bkash/execute ─────────────────────────
    bkashExecute: catchAsync(async (req: Request, res: Response) => {
        const { paymentID, status } = req.body;
        const result = await PaymentService.executeBkash(paymentID, status);
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'bKash payment executed',
            data: result,
        });
    }),

    // ── PUBLIC (DEV-SIM): POST /payments/simulate/confirm ────────────
    simulateConfirm: catchAsync(async (req: Request, res: Response) => {
        const { transactionId, outcome } = req.body;
        const result = await PaymentService.confirmSimulated(transactionId, outcome);
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'Simulated payment processed',
            data: result,
        });
    }),

    // ── PUBLIC: GET /payments/verify/:transactionId ──────────────────
    verify: catchAsync(async (req: Request, res: Response) => {
        const result = await PaymentService.verifyPayment(req.params.transactionId);
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'Payment verified',
            data: result,
        });
    }),

    // ── AUTH: GET /payments/my (user payment history) ────────────────
    getMyTransactions: catchAsync(async (req: Request, res: Response) => {
        if (!req.user) throw new AppError(401, 'You are not logged in.');
        const data = await PaymentService.getMyTransactions(req.user.userId);
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'Payment history fetched',
            data,
        });
    }),

    // ── PUBLIC: POST /payments/:transactionId/retry ──────────────────
    // No login: a guest with an old account is not signed in, and the long random
    // transaction id is only on the link of the person who tried to pay.
    retry: catchAsync(async (req: Request, res: Response) => {
        const result = await PaymentService.retryPayment(req.params.transactionId, req.body?.method, req.get('origin'));
        sendResponse(res, {
            statusCode: 200,
            success: true,
            message: 'Payment retry initialized',
            data: result,
        });
    }),

    // ── ADMIN ────────────────────────────────────────────────────────
    forOrder: catchAsync(async (req: Request, res: Response) => {
        const data = await PaymentService.forOrder(req.params.orderId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Payment attempts', data });
    }),

    recheck: catchAsync(async (req: Request, res: Response) => {
        const data = await PaymentService.recheck(req.params.transactionId);
        sendResponse(res, { statusCode: 200, success: true, message: data.message, data });
    }),

    refund: catchAsync(async (req: Request, res: Response) => {
        const viewer = { userId: req.user!.userId, role: req.user!.role, name: req.user!.name };
        const data = await PaymentService.refund(req.params.transactionId, req.body.reason, viewer);
        sendResponse(res, { statusCode: 200, success: true, message: data.message, data });
    }),

    setup: catchAsync(async (_req: Request, res: Response) => {
        sendResponse(res, { statusCode: 200, success: true, message: 'Payment setup', data: PaymentService.getSetup() });
    }),

};

export default PaymentController;
