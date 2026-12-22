import express from 'express';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import AccountsController from './accounts.controller';
import { vendorPaymentValidation, settingsValidation, checkValidation, entryValidation, checksValidation } from './accounts.validation';

/** /api/accounts — profit per sale, vendor ledgers and the cashbook. Super admin only. */
const router = express.Router();
router.use(authMiddleware, authorizeRoles('superadmin'));

router.get('/summary', AccountsController.summary);
router.get('/lines/export', AccountsController.exportLines);
router.get('/lines', AccountsController.lines);
router.get('/vendors', AccountsController.vendors);
router.get('/vendors/:id/statement', AccountsController.statement);
router.get('/vendor-payments', AccountsController.payments);
router.post('/vendor-payments', validateRequest(vendorPaymentValidation), AccountsController.addPayment);
router.delete('/vendor-payments/:id', AccountsController.removePayment);
router.get('/cashbook', AccountsController.cashbook);
router.put('/check', validateRequest(checkValidation), AccountsController.check);
router.put('/checks', validateRequest(checksValidation), AccountsController.checks);
router.get('/daily', AccountsController.daily);
router.get('/products', AccountsController.products);
router.get('/entries', AccountsController.entries);
router.post('/entries', validateRequest(entryValidation), AccountsController.addEntry);
router.delete('/entries/:id', AccountsController.removeEntry);
router.get('/balance', AccountsController.balance);
router.get('/settings', AccountsController.getSettings);
router.put('/settings', validateRequest(settingsValidation), AccountsController.updateSettings);

export const AccountsRoutes = router;
