import express from 'express';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';
import validateRequest from '../../middlewares/validateRequest';
import PaymentController from './payment.controller';
import {
    initPaymentValidation,
    payCashValidation,
    bkashExecuteValidation,
    simulateConfirmValidation,
    retryPaymentValidation,
    refundValidation,
} from './payment.validation';

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────
// PUBLIC ROUTES (no auth) — gateways/redirects hit these.
// MUST be declared BEFORE the admin guard below.
// ─────────────────────────────────────────────────────────────────────

// Which methods checkout may offer, and how each one collects money.
router.get('/methods', PaymentController.methods);

// Start a payment for an existing order → { redirectUrl, transactionId }
router.post('/init', validateRequest(initPaymentValidation), PaymentController.init);

// Cash on delivery instead, for an order that stopped at the payment page.
router.post('/cash', validateRequest(payCashValidation), PaymentController.cash);

// SSLCommerz callbacks (gateway posts form-encoded; some setups use GET).
router.get('/sslcommerz/success', PaymentController.sslcommerzSuccess);
router.post('/sslcommerz/success', PaymentController.sslcommerzSuccess);
router.get('/sslcommerz/fail', PaymentController.sslcommerzFail);
router.post('/sslcommerz/fail', PaymentController.sslcommerzFail);
router.get('/sslcommerz/cancel', PaymentController.sslcommerzCancel);
router.post('/sslcommerz/cancel', PaymentController.sslcommerzCancel);
router.get('/sslcommerz/ipn', PaymentController.sslcommerzIpn);
router.post('/sslcommerz/ipn', PaymentController.sslcommerzIpn);

// bKash execute step.
router.post('/bkash/execute', validateRequest(bkashExecuteValidation), PaymentController.bkashExecute);

// DEV-SIMULATION confirm (called by the frontend /payment/simulate page).
router.post('/simulate/confirm', validateRequest(simulateConfirmValidation), PaymentController.simulateConfirm);

// Public verify.
router.get('/verify/:transactionId', PaymentController.verify);

// ─────────────────────────────────────────────────────────────────────
// AUTHENTICATED USER ROUTES (logged-in, any role) — declared per-route
// so they sit ABOVE the admin guard.
// ─────────────────────────────────────────────────────────────────────
router.get('/my', authMiddleware, PaymentController.getMyTransactions);

// Public: pay again (see the controller for why no login).
router.post('/:transactionId/retry', validateRequest(retryPaymentValidation), PaymentController.retry);

// ─────────────────────────────────────────────────────────────────────
// ADMIN — one order's attempts, asking the gateway, sending money back, setup.
// Marking an order paid by hand lives on /orders/admin/:id/payment, the list of
// money received on /reports/payments.
// ─────────────────────────────────────────────────────────────────────
router.get('/admin/config', authMiddleware, authorizeRoles(...R.admin), PaymentController.setup);
router.get('/admin/order/:orderId', authMiddleware, authorizeRoles(...R.ops), PaymentController.forOrder);
router.post('/admin/:transactionId/recheck', authMiddleware, authorizeRoles(...R.admin), PaymentController.recheck);
router.post('/admin/:transactionId/refund', authMiddleware, authorizeRoles(...R.admin), validateRequest(refundValidation), PaymentController.refund);

export const PaymentRoutes = router;
