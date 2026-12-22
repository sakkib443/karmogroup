import express, { Request, Response } from 'express';
import { authMiddleware, authorizeRoles } from '../../middlewares/auth';
import { R } from '../../constants/roles';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { quickSearch } from './search.service';

const router = express.Router();

// The admin panel's quick search box: orders, customers, staff and vendors in one go.
// Each kind only appears for the roles that may open it.
router.get('/', authMiddleware, authorizeRoles(...R.orderViewers), catchAsync(async (req: Request, res: Response) => {
    const data = await quickSearch(String(req.query.q || ''), {
        userId: req.user!.userId, role: req.user!.role, name: req.user!.name, divisions: req.user!.divisions,
    });
    sendResponse(res, { statusCode: 200, success: true, message: 'Search', data });
}));

export const SearchRoutes = router;
