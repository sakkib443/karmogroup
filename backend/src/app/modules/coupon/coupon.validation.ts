import { z } from 'zod';

const DIVISION_KEYS = ['mattress', 'foam', 'fiber_pillow', 'hometex', 'chemicals', 'general'] as const;

/** Empty, 0 or null = no limit. */
const optionalLimit = z.number().int().min(0).nullable().optional();

const couponFields = {
    // Letters, digits, - and _ only (the customer types it); stored in capitals.
    code: z.string().trim().toUpperCase()
        .min(1, 'Enter a coupon code')
        .max(20, 'The coupon code can be at most 20 characters')
        .regex(/^[A-Z0-9_-]+$/, 'The coupon code can have only letters, digits, - and _ (no spaces)'),
    description: z.string().max(300).optional(),
    discountType: z.enum(['percentage', 'fixed', 'free_shipping']),
    discountValue: z.number().min(0),
    maxDiscount: z.number().min(0).nullable().optional(),
    minOrderAmount: z.number().min(0),
    usageLimit: optionalLimit,
    // Uses per customer (account, or phone for a guest). Empty = no limit.
    perUserLimit: optionalLimit,
    startDate: z.string().or(z.date()).nullable().optional(),
    expiresAt: z.string().or(z.date()),
    isActive: z.boolean(),
    applicableTo: z.enum(['all', 'specific_products', 'specific_categories']),
    specificProducts: z.array(z.string().regex(/^[a-f0-9]{24}$/i, 'Pick products from the list')),
    specificCategories: z.array(z.string().regex(/^[a-f0-9]{24}$/i, 'Pick categories from the list')),
    // Karmo's own website products (mattress, foam, pillows…) by slug, and whole divisions.
    specificSlugs: z.array(z.string().trim().min(1).max(120)),
    specificDivisions: z.array(z.enum(DIVISION_KEYS)),
};

export const createCouponValidation = z.object({
    body: z.object({
        ...couponFields,
        discountType: couponFields.discountType.default('percentage'),
        discountValue: couponFields.discountValue.optional().default(0),
        minOrderAmount: couponFields.minOrderAmount.default(0),
        isActive: couponFields.isActive.default(true),
        applicableTo: couponFields.applicableTo.optional().default('all'),
        specificProducts: couponFields.specificProducts.optional().default([]),
        specificCategories: couponFields.specificCategories.optional().default([]),
        specificSlugs: couponFields.specificSlugs.optional().default([]),
        specificDivisions: couponFields.specificDivisions.optional().default([]),
    }),
});

/** Editing: any of the fields, each checked like on create. */
export const updateCouponValidation = z.object({
    body: z.object(couponFields).partial(),
});

export const validateCouponValidation = z.object({
    body: z.object({
        code: z.string().min(1, 'Coupon code is required'),
        // orderAmount is kept for the min-order check; items enable product/category scoping.
        orderAmount: z.number().min(0).optional(),
        items: z.array(z.object({
            // A product _id, or the slug of a Karmo catalogue line (mattress, foam, pillows…).
            product: z.string().min(1),
            price: z.number().min(0),
            quantity: z.number().min(1),
            division: z.string().optional(),
        })).optional(),
        // A guest's phone, for the per-customer limit.
        phone: z.string().max(20).optional(),
        // The coupons already on the cart (at most one discount coupon per order).
        otherCodes: z.array(z.string().max(20)).max(5).optional(),
    }),
});
