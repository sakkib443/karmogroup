import express, { Request, Response } from 'express';
import RoleController from './role.controller';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { updateUserRoleValidation, createStaffValidation } from './role.validation';
import { R, STAFF_ROLES } from '../../constants/roles';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import StaffService, { hidesMoney, teamRoles } from '../user/staff.service';

const router = express.Router();

// Admins and the super admin manage staff. Which roles each may hand out is checked
// in role.service.ts (an admin only the roles below it).
router.get('/permissions', authMiddleware, authorizeRoles(...R.admin), RoleController.getPermissions);
router.get('/staff', authMiddleware, authorizeRoles(...R.admin), RoleController.getStaff);
router.post('/staff', authMiddleware, authorizeRoles(...R.admin), validateRequest(createStaffValidation), RoleController.createStaff);
// The Staff section (read-only numbers and logs): super admin, admin, manager, HR; online sales read their own team.
// Accounts entries are left out for manager, HR and online sales.
// GET /api/roles/team · /team/performance · /team/activity · /team/:id
const ops = [authMiddleware, authorizeRoles(...R.staffViewers)];
const q = (req: Request) => req.query as Record<string, unknown>;
const whose = (req: Request) => teamRoles(String(req.user!.role), req.query.as);
const noMoney = (req: Request) => hidesMoney(String(req.user!.role), req.query.as);
router.get('/team', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff', data: await StaffService.team(whose(req), noMoney(req)) });
}));
router.get('/team/performance', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff performance', data: await StaffService.performance(q(req), whose(req), noMoney(req)) });
}));
router.get('/team/activity', ...ops, catchAsync(async (req: Request, res: Response) => {
    const r = await StaffService.activity(q(req), whose(req), noMoney(req));
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff activity', data: r.data, meta: { ...r.meta, from: r.from, to: r.to, byGroup: r.byGroup } as any });
}));
// Anyone on the staff may read their own page, whatever their role. Keep it above /team/:id.
router.get('/team/me', authMiddleware, authorizeRoles(...STAFF_ROLES), catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Your work', data: await StaffService.profile(String(req.user!.userId), q(req)) });
}));
router.get('/team/:id', ...ops, catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Staff profile', data: await StaffService.profile(String(req.params.id), q(req), whose(req), noMoney(req)) });
}));

router.patch('/:userId', authMiddleware, authorizeRoles(...R.admin), validateRequest(updateUserRoleValidation), RoleController.updateUserRole);

export const RoleRoutes = router;
