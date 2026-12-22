import express from 'express';
import ReviewController from './review.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import {
    createReviewValidation, updateReviewValidation, publicCreateReviewValidation,
    adminCreateReviewValidation, adminUpdateReviewValidation,
} from './review.validation';
import { R } from '../../constants/roles';

const router = express.Router();

// Public routes (no auth)
router.get('/product/:productId', ReviewController.getProductReviews);
// Website (catalogue) products, by slug: approved reviews + average, and averages for many cards.
router.get('/catalogue/summary', ReviewController.getCatalogueSummary);
router.get('/catalogue/:slug', ReviewController.getCatalogueReviews);
router.post('/public', validateRequest(publicCreateReviewValidation), ReviewController.publicCreate);
router.patch('/:reviewId/like', ReviewController.likeReview);
router.post('/:reviewId/reply', ReviewController.replyToReview);
router.patch('/:reviewId/replies/:replyId/like', ReviewController.likeReply);

// Staff (admin, manager; the super admin passes every check)
const staff = [authMiddleware, authorizeRoles(...R.ops)];
router.get('/', ...staff, ReviewController.getAll);
router.get('/admin/check-order', ...staff, ReviewController.checkOrder);
router.post('/admin/resync-product-stats', ...staff, ReviewController.resyncProductStats);
router.post('/admin', ...staff, validateRequest(adminCreateReviewValidation), ReviewController.adminCreate);
router.get('/admin/:id', ...staff, ReviewController.getOne);
router.patch('/admin/:id', ...staff, validateRequest(adminUpdateReviewValidation), ReviewController.adminUpdate);

// Logged-in customers
router.get('/my', authMiddleware, ReviewController.getMine);
router.post('/', authMiddleware, validateRequest(createReviewValidation), ReviewController.create);
router.patch('/:id', authMiddleware, validateRequest(updateReviewValidation), ReviewController.update);
router.delete('/:id', authMiddleware, ReviewController.delete);

export const ReviewRoutes = router;
