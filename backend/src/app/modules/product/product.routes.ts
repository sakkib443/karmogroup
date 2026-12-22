import express from 'express';
import ProductController from './product.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { createProductValidation, updateProductValidation, bulkStatusValidation, bulkDeleteValidation, bulkUploadValidation, rejectProductValidation } from './product.validation';
import { R } from '../../constants/roles';
import { ProductContentRoutes } from './productContent';

const router = express.Router();

// Product edits from Admin → Products (laid over the website's catalogue). Before '/:id'.
router.use('/content', ProductContentRoutes);

// ── Public routes ───────────────────────────────────────────────
router.get('/', ProductController.getAll);
router.get('/featured', ProductController.getFeatured);
// Live search + brand facets — MUST be before the generic '/:id' route.
router.get('/suggest', ProductController.suggest);
router.get('/brands', ProductController.getBrands);
router.get('/slug/:slug', ProductController.getBySlug);
router.patch('/:id/stat', ProductController.incrementStat);
router.get('/:id/related/:categoryId', ProductController.getRelated);
router.get('/:id', ProductController.getById);

// ── Admin routes ────────────────────────────────────────────────
// Two- and three-part addresses, so '/:id' above never catches them.
router.get('/admin/list', authMiddleware, authorizeRoles(...R.ops), ProductController.getAdminList);
router.get('/admin/catalogue-orders', authMiddleware, authorizeRoles(...R.ops), ProductController.getCatalogueOrders);
router.get('/admin/pending', authMiddleware, authorizeRoles(...R.admin), ProductController.getApprovalQueue);
router.patch('/admin/:id/approve', authMiddleware, authorizeRoles(...R.admin), ProductController.approve);
router.patch('/admin/:id/reject', authMiddleware, authorizeRoles(...R.admin), validateRequest(rejectProductValidation), ProductController.reject);
router.get('/admin/stats', authMiddleware, authorizeRoles(...R.ops), ProductController.getStats);
router.get('/admin/low-stock', authMiddleware, authorizeRoles(...R.ops), ProductController.getLowStock);
router.post('/admin/bulk-upload', authMiddleware, authorizeRoles('admin'), validateRequest(bulkUploadValidation), ProductController.bulkUpload);
router.post('/', authMiddleware, authorizeRoles(...R.ops), validateRequest(createProductValidation), ProductController.create);
router.patch('/admin/bulk-status', authMiddleware, authorizeRoles('admin'), validateRequest(bulkStatusValidation), ProductController.bulkUpdateStatus);
router.delete('/admin/bulk-delete', authMiddleware, authorizeRoles('admin'), validateRequest(bulkDeleteValidation), ProductController.bulkDelete);
router.patch('/:id', authMiddleware, authorizeRoles(...R.ops), validateRequest(updateProductValidation), ProductController.update);
router.delete('/:id', authMiddleware, authorizeRoles('admin'), ProductController.delete);

export const ProductRoutes = router;
