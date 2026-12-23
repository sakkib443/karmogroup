import express from 'express';
import JobController from './job.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';

const router = express.Router();

// ── Public (career page) ───────────────────────────────────────────────────
router.get('/public', JobController.getPublic);
router.get('/public/filters', JobController.getFilterOptions);
router.get('/public/:slug', JobController.getBySlug);

// ── Admin ──────────────────────────────────────────────────────────────────
router.get('/stats', authMiddleware, authorizeRoles(...R.hr), JobController.stats);
router.get('/', authMiddleware, authorizeRoles(...R.hr), JobController.getAll);
router.get('/:id', authMiddleware, authorizeRoles(...R.hr), JobController.getById);
router.post('/', authMiddleware, authorizeRoles(...R.hr), JobController.create);
router.post('/:id/duplicate', authMiddleware, authorizeRoles(...R.hr), JobController.duplicate);
router.patch('/:id/status', authMiddleware, authorizeRoles(...R.hr), JobController.updateStatus);
router.patch('/:id', authMiddleware, authorizeRoles(...R.hr), JobController.update);
router.delete('/:id', authMiddleware, authorizeRoles(...R.hr), JobController.delete);

export const JobRoutes = router;
