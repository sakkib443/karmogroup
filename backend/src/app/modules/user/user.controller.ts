import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import AppError from '../../utils/AppError';
import UserService, { type Actor } from './user.service';
import { User } from './user.model';
import { ActivityLogService } from '../activityLog/activityLog.service';
import { isStaffRole, ROLE_LABEL, type Role } from '../../constants/roles';

const actorOf = (req: Request): Actor => ({ userId: req.user!.userId, role: req.user!.role });

/* Staff › Activity log (group "staff"): adding, changing, blocking and deleting staff
   accounts. Customers' accounts are not logged here. Never throws. */
type Who = { _id?: unknown; firstName?: string; lastName?: string; email?: string; role?: string } | null | undefined;
const whoOf = (u: Who) => [[u?.firstName, u?.lastName].filter((x) => x && x !== '.').join(' ').trim() || u?.email, ROLE_LABEL[u?.role as Role] || u?.role].filter(Boolean).join(' · ');
const logStaff = (req: Request, action: string, u: Who, extra?: { fields?: string[]; from?: string }) => {
    const changed = extra?.fields?.length ? `changed ${extra.fields.join(', ')}` : '';
    const roleMove = extra?.from && extra.from !== u?.role ? `was ${ROLE_LABEL[extra.from as Role] || extra.from}` : '';
    return ActivityLogService.logActivity({
        actor: req.user?.userId, actorName: req.user?.name || req.user?.email, action,
        target: `User:${String(u?._id || '')}`,
        meta: { targetEmail: u?.email, targetRole: u?.role, fields: extra?.fields, summary: [whoOf(u), roleMove, changed].filter(Boolean).join(' · ') },
    });
};
const before = (id: string) => User.findById(id).select('firstName lastName email phone role status divisions avatar permissions').lean().catch(() => null) as Promise<Who & { status?: string }>;

const UserController = {
    // POST /api/users/admin — add any account (admin / super admin)
    adminCreateUser: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.adminCreateUser(actorOf(req), req.body);
        if (user && isStaffRole(user.role)) logStaff(req, 'staff_add', user);
        sendResponse(res, { statusCode: 201, success: true, message: 'Account created', data: user });
    }),

    // POST /api/users/admin/customers — add a buyer by hand
    adminCreateCustomer: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.adminCreateCustomer(req.body);
        sendResponse(res, { statusCode: 201, success: true, message: 'Customer added', data: user });
    }),

    // GET /api/users/admin/lookup?phone= — the customer on file for a mobile number, or null
    lookupCustomer: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.lookupCustomer(String(req.query.phone || ''));
        sendResponse(res, { statusCode: 200, success: true, message: user ? 'Customer found' : 'No customer with this number', data: user });
    }),

    // GET /api/users/admin/all (admin)
    getAllUsers: catchAsync(async (req: Request, res: Response) => {
        const { users, meta } = await UserService.getAllUsers(req.query as Record<string, unknown>);
        sendResponse(res, { statusCode: 200, success: true, message: 'Users fetched successfully', data: users, meta });
    }),

    // GET /api/users/admin/customers — buyers with their orders
    getCustomers: catchAsync(async (req: Request, res: Response) => {
        const { customers, meta, stats } = await UserService.getCustomers(req.query as Record<string, unknown>);
        sendResponse(res, { statusCode: 200, success: true, message: 'Customers', data: { customers, stats }, meta });
    }),

    // GET /api/users/admin/stats (admin)
    getAdminStats: catchAsync(async (req: Request, res: Response) => {
        const stats = await UserService.getAdminStats();
        sendResponse(res, { statusCode: 200, success: true, message: 'User stats fetched', data: stats });
    }),

    // GET /api/users/me
    getMyProfile: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.getMyProfile(req.user!.userId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Profile fetched successfully', data: user });
    }),

    // PATCH /api/users/me
    updateMyProfile: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.updateMyProfile(req.user!.userId, req.body);
        sendResponse(res, { statusCode: 200, success: true, message: 'Profile updated successfully', data: user });
    }),

    // GET /api/users/admin/:id (admin)
    getUserById: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.getUserById(req.params.id);
        sendResponse(res, { statusCode: 200, success: true, message: 'User fetched successfully', data: user });
    }),

    // PATCH /api/users/admin/:id (admin)
    adminUpdateUser: catchAsync(async (req: Request, res: Response) => {
        const was = await before(req.params.id);
        const user = await UserService.adminUpdateUser(actorOf(req), req.params.id, req.body);
        if (user && (isStaffRole(user.role) || isStaffRole(was?.role))) {
            // Only what really changed (the form sends every field back).
            const body = (req.body || {}) as Record<string, unknown>;
            const old = (was || {}) as Record<string, unknown>;
            const fields = Object.keys(body).filter((k) => !['_id', 'id', 'confirmPassword'].includes(k))
                .filter((k) => (k === 'password' ? !!body[k] : JSON.stringify(body[k] ?? '') !== JSON.stringify(old[k] ?? '')));
            const onlyPassword = fields.length === 1 && fields[0] === 'password';
            logStaff(req, onlyPassword ? 'staff_password' : 'staff_edit', user, { fields, from: was?.role });
        }
        sendResponse(res, { statusCode: 200, success: true, message: 'User updated successfully', data: user });
    }),

    // GET /api/users/addresses
    getMyAddresses: catchAsync(async (req: Request, res: Response) => {
        const addresses = await UserService.getMyAddresses(req.user!.userId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Addresses fetched', data: addresses });
    }),

    // POST /api/users/addresses
    addShippingAddress: catchAsync(async (req: Request, res: Response) => {
        const addresses = await UserService.addShippingAddress(req.user!.userId, req.body);
        sendResponse(res, { statusCode: 201, success: true, message: 'Address added successfully', data: addresses });
    }),

    // PATCH /api/users/addresses/:addressId
    updateShippingAddress: catchAsync(async (req: Request, res: Response) => {
        const addresses = await UserService.updateShippingAddress(req.user!.userId, req.params.addressId, req.body);
        sendResponse(res, { statusCode: 200, success: true, message: 'Address updated successfully', data: addresses });
    }),

    // DELETE /api/users/addresses/:addressId
    deleteShippingAddress: catchAsync(async (req: Request, res: Response) => {
        const addresses = await UserService.deleteShippingAddress(req.user!.userId, req.params.addressId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Address deleted successfully', data: addresses });
    }),

    // GET /api/users/wishlist
    getWishlist: catchAsync(async (req: Request, res: Response) => {
        const wishlist = await UserService.getWishlist(req.user!.userId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Wishlist fetched', data: wishlist });
    }),

    // POST /api/users/wishlist/:productId (legacy)
    toggleWishlist: catchAsync(async (req: Request, res: Response) => {
        const result = await UserService.toggleWishlist(req.user!.userId, req.params.productId);
        sendResponse(res, { statusCode: 200, success: true, message: result.added ? 'Added to wishlist' : 'Removed from wishlist', data: result });
    }),

    // POST /api/users/wishlist (from body)
    toggleWishlistFromBody: catchAsync(async (req: Request, res: Response) => {
        const { productId } = req.body;
        const result = await UserService.toggleWishlist(req.user!.userId, productId);
        sendResponse(res, { statusCode: 200, success: true, message: result.added ? 'Added to wishlist' : 'Removed from wishlist', data: result });
    }),

    // GET /api/users/wishlist/shared/:userId (public, read-only)
    getSharedWishlist: catchAsync(async (req: Request, res: Response) => {
        const wishlist = await UserService.getSharedWishlist(req.params.userId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Shared wishlist fetched', data: wishlist });
    }),

    // POST /api/users/wishlist/merge (auth) — merge guest local wishlist on login
    mergeWishlist: catchAsync(async (req: Request, res: Response) => {
        const { productIds } = req.body;
        if (!Array.isArray(productIds) || !productIds.every((id) => typeof id === 'string')) {
            throw new AppError(400, 'productIds must be an array of strings');
        }
        const wishlist = await UserService.mergeWishlist(req.user!.userId, productIds);
        sendResponse(res, { statusCode: 200, success: true, message: 'Wishlist merged', data: wishlist });
    }),

    // PATCH /api/users/admin/:id/status (admin)
    updateUserStatus: catchAsync(async (req: Request, res: Response) => {
        const user = await UserService.updateUserStatus(actorOf(req), req.params.id, req.body.status);
        if (user && isStaffRole(user.role)) logStaff(req, req.body.status === 'blocked' ? 'staff_block' : 'staff_unblock', user);
        sendResponse(res, { statusCode: 200, success: true, message: 'User status updated', data: user });
    }),

    // DELETE /api/users/admin/:id (admin)
    deleteUser: catchAsync(async (req: Request, res: Response) => {
        const was = await before(req.params.id);
        await UserService.deleteUser(actorOf(req), req.params.id);
        if (was && isStaffRole(was.role)) logStaff(req, 'staff_delete', was);
        sendResponse(res, { statusCode: 200, success: true, message: 'User deleted successfully' });
    }),
};

export default UserController;
