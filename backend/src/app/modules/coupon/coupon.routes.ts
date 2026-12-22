import express from 'express';
import CouponController from './coupon.controller';
import { authMiddleware, authorizeRoles, optionalAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { createCouponValidation, updateCouponValidation, validateCouponValidation } from './coupon.validation';

const router = express.Router();

// Guests check coupons too (guest checkout); a signed-in customer is read from the token.
router.post('/validate', optionalAuth, validateRequest(validateCouponValidation), CouponController.validate);
router.get('/', authMiddleware, authorizeRoles('admin'), CouponController.getAll);
router.post('/', authMiddleware, authorizeRoles('admin'), validateRequest(createCouponValidation), CouponController.create);
router.patch('/:id', authMiddleware, authorizeRoles('admin'), validateRequest(updateCouponValidation), CouponController.update);
router.delete('/:id', authMiddleware, authorizeRoles('admin'), CouponController.delete);

export const CouponRoutes = router;
