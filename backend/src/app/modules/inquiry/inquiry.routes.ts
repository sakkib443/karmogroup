import express from 'express';
import InquiryController from './inquiry.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';

const router = express.Router();

// Public routes (no auth needed)
router.post('/', InquiryController.create);
router.get('/product/:productId', InquiryController.getByProduct);

// Admin routes — the inquiry desk (super admin, admin, manager, online sales)
const desk = [authMiddleware, authorizeRoles(...R.orderDesk)];
router.get('/', ...desk, InquiryController.getAll);
router.get('/staff', ...desk, InquiryController.staff);
router.get('/:id', ...desk, InquiryController.getOne);
router.patch('/:id', ...desk, InquiryController.updateStatus);
router.post('/:id/notes', ...desk, InquiryController.addNote);
router.post('/:id/assign', ...desk, InquiryController.assign);
router.post('/:id/reply', ...desk, InquiryController.reply);
router.delete('/:id', authMiddleware, authorizeRoles('admin'), InquiryController.delete);

export const InquiryRoutes = router;
