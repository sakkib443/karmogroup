import express from 'express';
import SiteContentController from './siteContent.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';

const router = express.Router();

// Public — anyone can fetch site content
router.get('/', SiteContentController.get);

// Public — get single legal page by slug
router.get('/legal/:slug', SiteContentController.getLegalPage);

// Admin — get all legal pages
router.get('/legal', authMiddleware, authorizeRoles('admin'), SiteContentController.getAllLegalPages);

// Admin — full update
router.put('/', authMiddleware, authorizeRoles('admin'), SiteContentController.update);

// Admin — update legal page by slug
router.put('/legal/:slug', authMiddleware, authorizeRoles('admin'), SiteContentController.updateLegalPage);

// Admin — update specific section
router.put('/marketing', authMiddleware, authorizeRoles('superadmin'), SiteContentController.updateMarketing);
router.put('/seo', authMiddleware, authorizeRoles('superadmin'), SiteContentController.updateSeo);
router.put('/payment', authMiddleware, authorizeRoles('admin'), SiteContentController.updatePayment);
router.patch('/:section', authMiddleware, authorizeRoles('admin'), SiteContentController.updateSection);

export const SiteContentRoutes = router;
