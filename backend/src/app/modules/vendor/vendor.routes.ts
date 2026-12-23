import express from 'express';
import VendorController from './vendor.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';

const router = express.Router();

// The order desk picks a vendor and checks its order IDs; only admins change vendors and
// their prices (the super admin always passes).
router.get('/', authMiddleware, authorizeRoles(...R.orderViewers, ...R.money), VendorController.list);
// Vendors › Performance and Vendor orders (admin; the super admin also gets Accounts' vendor balances).
router.get('/performance', authMiddleware, authorizeRoles(...R.admin), VendorController.performance);
router.get('/orders', authMiddleware, authorizeRoles(...R.admin), VendorController.orders);
router.get('/check-order-id', authMiddleware, authorizeRoles(...R.orderDesk), VendorController.checkOrderId);
router.post('/orders/:orderId/recalculate', authMiddleware, authorizeRoles(...R.admin), VendorController.recalculate);
router.post('/', authMiddleware, authorizeRoles(...R.admin), VendorController.create);
router.get('/:id/price', authMiddleware, authorizeRoles(...R.orderDesk), VendorController.priceFor);
router.get('/:id', authMiddleware, authorizeRoles(...R.admin), VendorController.get);
router.patch('/:id', authMiddleware, authorizeRoles(...R.admin), VendorController.update);
router.delete('/:id', authMiddleware, authorizeRoles(...R.admin), VendorController.remove);
router.get('/:id/prices', authMiddleware, authorizeRoles(...R.admin), VendorController.prices);
router.post('/:id/prices', authMiddleware, authorizeRoles(...R.admin), VendorController.addPrice);
router.patch('/:id/prices/:rowId', authMiddleware, authorizeRoles(...R.admin), VendorController.updatePrice);
router.delete('/:id/prices/:rowId', authMiddleware, authorizeRoles(...R.admin), VendorController.removePrice);

export const VendorRoutes = router;
