import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import CouponService from './coupon.service';
import { ActivityLogService } from '../activityLog/activityLog.service';

/** "SAVE10 · 10% off" — what the Activity log shows for a coupon. */
const describe = (c: any) => {
    const off = c?.discountType === 'percentage' ? `${c.discountValue}% off` : c?.discountType === 'free_shipping' ? 'free delivery' : `৳${c?.discountValue ?? 0} off`;
    return [c?.code, off, c?.isActive === false ? 'off' : ''].filter(Boolean).join(' · ');
};
/** Staff › Activity log (group "coupon"). Never throws. */
const logCoupon = (req: Request, action: string, c: any, extra?: Record<string, unknown>) =>
    ActivityLogService.logActivity({
        actor: req.user?.userId, actorName: req.user?.name || req.user?.email, action,
        target: `Coupon:${c?.code || ''}`, meta: { couponId: String(c?._id || ''), code: c?.code, summary: describe(c), ...extra },
    });

const CouponController = {
    getAll: catchAsync(async (req: Request, res: Response) => {
        const coupons = await CouponService.getAll();
        sendResponse(res, { statusCode: 200, success: true, message: 'Coupons fetched', data: coupons });
    }),
    validate: catchAsync(async (req: Request, res: Response) => {
        // Signed in or a guest (optionalAuth): a guest is known by the phone typed at checkout.
        const result = await CouponService.validate(req.body.code, {
            orderAmount: req.body.orderAmount,
            items: req.body.items,
            // Staff checking a coupon for a phone order are not the customer: only the phone counts then.
            userId: req.user?.role === 'user' ? req.user.userId : undefined,
            phone: req.body.phone,
            otherCodes: req.body.otherCodes,
        });
        sendResponse(res, { statusCode: 200, success: true, message: 'Coupon is valid', data: result });
    }),
    create: catchAsync(async (req: Request, res: Response) => {
        const coupon = await CouponService.create(req.body);
        logCoupon(req, 'coupon_create', coupon);
        sendResponse(res, { statusCode: 201, success: true, message: 'Coupon created', data: coupon });
    }),
    update: catchAsync(async (req: Request, res: Response) => {
        const coupon = await CouponService.update(req.params.id, req.body);
        // Only the Active switch sent = the on/off toggle on the list.
        const keys = Object.keys(req.body || {}).filter((k) => k !== 'id' && k !== '_id');
        const toggle = keys.length === 1 && keys[0] === 'isActive';
        logCoupon(req, toggle ? (coupon.isActive ? 'coupon_on' : 'coupon_off') : 'coupon_edit', coupon, toggle ? undefined : { fields: keys });
        sendResponse(res, { statusCode: 200, success: true, message: 'Coupon updated', data: coupon });
    }),
    delete: catchAsync(async (req: Request, res: Response) => {
        const coupon = await CouponService.delete(req.params.id);
        logCoupon(req, 'coupon_delete', coupon, { usedCount: coupon.usedCount || 0 });
        sendResponse(res, { statusCode: 200, success: true, message: 'Coupon deleted' });
    }),
};

export default CouponController;
