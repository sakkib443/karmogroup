import express, { Request, Response } from 'express';
import RoleController from './role.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { updateUserRoleValidation, createStaffValidation } from './role.validation';
import { R } from '../../constants/roles';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import StaffService from '../user/staff.service';

const router = express.Router();

// Admins and the super admin manage staff. Which roles each may hand out is checked
// in role.service.ts (an admin only the roles below it).
router.get('/permissions', authMiddleware, authorizeRoles(...R.admin), RoleController.getPermissions);
router.get('/staff', authMiddleware, authorizeRoles(...R.admin), RoleController.getStaff);
router.post('/staff', authMiddleware, authorizeRoles(...R.admin), validateRequest(createStaffValidation), RoleController.createStaff);
// The Staff section (read-only numbers and logs): super admin, admin, manager.
// GET /api/roles/team · /team/performance · /team/activity · /team/:id
const ops = [authMiddleware, authorizeRoles(...R.ops)];
const q = (req: Request) => req.query as Record<string, unknown>;
router.get('/team', ...ops, catchAsync(async (_req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff', data: await StaffService.team() });
}));
router.get('/team/performance', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff performance', data: await StaffService.performance(q(req)) });
}));
router.get('/team/activity', ...ops, catchAsync(async (req: Request, res: Response) => {
    const r = await StaffService.activity(q(req));
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff activity', data: r.data, meta: { ...r.meta, from: r.from, to: r.to, byGroup: r.byGroup } as any });
}));
router.get('/team/:id', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff profile', data: await StaffService.profile(String(req.params.id), q(req)) });
}));

router.patch('/:userId', authMiddleware, authorizeRoles(...R.admin), validateRequest(updateUserRoleValidation), RoleController.updateUserRole);

export const RoleRoutes = router;
