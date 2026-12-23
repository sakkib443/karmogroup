import express from 'express';
import ApplicationController from './application.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';

const router = express.Router();

// ── Public (no login — candidates apply as guests) ─────────────────────────
router.post('/', ApplicationController.create);
router.get('/track/:trackingId', ApplicationController.track);

// ── Admin ──────────────────────────────────────────────────────────────────
router.use(authMiddleware, authorizeRoles(...R.hr));

router.get('/stats', ApplicationController.stats);
router.get('/export', ApplicationController.exportCsv);
router.get('/overview', ApplicationController.overview);
router.get('/board', ApplicationController.board);
router.get('/job-options', ApplicationController.jobOptions);
router.get('/interviews', ApplicationController.interviews);
router.get('/', ApplicationController.getAll);
router.get('/:id', ApplicationController.getById);
router.patch('/bulk-status', ApplicationController.bulkStatus);
router.patch('/:id/status', ApplicationController.updateStatus);
router.post('/:id/seen', ApplicationController.markSeen);
router.post('/:id/interviews', ApplicationController.addInterview);
router.patch('/:id/interviews/:interviewId', ApplicationController.updateInterview);
router.patch('/:id/interviews/:interviewId/outcome', ApplicationController.setOutcome);
router.delete('/:id/interviews/:interviewId', ApplicationController.removeInterview);
router.patch('/:id', ApplicationController.update);
router.delete('/:id', ApplicationController.delete);

export const ApplicationRoutes = router;
