import { z } from 'zod';

const status = z.enum(['pending', 'approved', 'hidden']);
const image = z.string().trim().max(500).regex(/^(https?:\/\/|\/)/, 'Image must be a link');
const slug = z.string().trim().toLowerCase().max(120);

export const createReviewValidation = z.object({
    body: z.object({
        product: z.string().optional(),
        productSlug: slug.optional(),
        division: z.string().max(40).optional(),
        productName: z.string().max(160).optional(),
        rating: z.number().min(1).max(5),
        title: z.string().max(100).optional(),
        comment: z.string().min(1, 'Comment is required').max(2000),
        images: z.array(image).max(6).optional(),
        userName: z.string().max(50).optional(),
    }).refine((b) => !!b.product || !!b.productSlug, { message: 'Product required', path: ['product'] }),
});

// Public (guest) review — no login required, userName accepted. Waits for approval.
export const publicCreateReviewValidation = z.object({
    body: z.object({
        product: z.string().optional(),
        productSlug: slug.optional(),
        division: z.string().max(40).optional(),
        productName: z.string().max(160).optional(),
        rating: z.number().min(1).max(5),
        comment: z.string().min(1, 'Comment is required').max(2000),
        userName: z.string().max(50).optional(),
    }).refine((b) => !!b.product || !!b.productSlug, { message: 'Product required', path: ['product'] }),
});

export const updateReviewValidation = z.object({
    body: z.object({
        rating: z.number().min(1).max(5).optional(),
        title: z.string().max(100).optional(),
        comment: z.string().max(2000).optional(),
    }),
});

/** Staff add a review (e.g. the client's existing reviews) for a website product. */
export const adminCreateReviewValidation = z.object({
    body: z.object({
        productSlug: slug.min(1, 'Choose a product'),
        division: z.string().max(40).optional(),
        productName: z.string().max(160).optional(),
        userName: z.string().trim().min(1, 'Customer name is required').max(50),
        customerPhone: z.string().trim().max(20).optional(),
        rating: z.number().int().min(1).max(5),
        title: z.string().max(100).optional(),
        comment: z.string().trim().min(1, 'Review text is required').max(2000),
        images: z.array(image).max(6).optional(),
        reviewedAt: z.string().optional(),
        orderNumber: z.string().trim().max(40).optional(),
        isVerifiedPurchase: z.boolean().optional(),
        status: status.optional(),
    }),
});

/** Staff edit / moderate / reply. */
export const adminUpdateReviewValidation = z.object({
    body: z.object({
        status: status.optional(),
        adminReply: z.string().max(1000).optional(),
        productSlug: slug.min(1).optional(),
        division: z.string().max(40).optional(),
        productName: z.string().max(160).optional(),
        userName: z.string().trim().min(1).max(50).optional(),
        customerPhone: z.string().trim().max(20).optional(),
        rating: z.number().int().min(1).max(5).optional(),
        title: z.string().max(100).optional(),
        comment: z.string().trim().min(1).max(2000).optional(),
        images: z.array(image).max(6).optional(),
        reviewedAt: z.string().optional(),
        orderNumber: z.string().trim().max(40).optional(),
        isVerifiedPurchase: z.boolean().optional(),
    }),
});
