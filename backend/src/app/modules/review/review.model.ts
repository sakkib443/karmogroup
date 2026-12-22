import { Schema, model, Types } from 'mongoose';

/**
 * A product review. The website sells Karmo's own catalogue lines (mattress, foam, pillow,
 * comforter…), which live in the client's data files and are known by slug + division — so a
 * review names its product by `productSlug` (+ `division`, `productName` as a snapshot).
 * `product` (a products-collection id) is kept for the older shop pages and is optional.
 *
 * `status` is the moderation state: pending (new, waiting) · approved (shown on the site) ·
 * hidden (kept, not shown). `isApproved` mirrors `status === 'approved'` for older readers.
 */
export const REVIEW_STATUSES = ['pending', 'approved', 'hidden'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

const replySchema = new Schema(
    {
        text: { type: String, required: true, maxlength: 500 },
        userName: { type: String, maxlength: 50, default: 'Anonymous' },
        likes: { type: Number, default: 0 },
    },
    { timestamps: true }
);

const reviewSchema = new Schema(
    {
        product: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
        productSlug: { type: String, default: '', trim: true, lowercase: true },
        division: { type: String, default: '', trim: true },
        productName: { type: String, default: '', maxlength: 160 },
        user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        userName: { type: String, maxlength: 50, default: 'Anonymous' },
        customerPhone: { type: String, default: '', maxlength: 20 },
        rating: { type: Number, required: true, min: 1, max: 5 },
        title: { type: String, maxlength: 100, default: '' },
        comment: { type: String, required: true, maxlength: 2000 },
        images: [{ type: String }],
        isVerifiedPurchase: { type: Boolean, default: false },
        orderNumber: { type: String, default: '' },
        status: { type: String, enum: REVIEW_STATUSES, default: 'pending' },
        isApproved: { type: Boolean, default: false },
        // Who wrote it in: the customer on the website, or staff adding the client's existing reviews.
        source: { type: String, enum: ['customer', 'admin'], default: 'customer' },
        addedBy: { id: { type: Schema.Types.ObjectId, ref: 'User' }, name: { type: String, default: '' } },
        // The date the review was given (staff may back-date the client's older reviews).
        reviewedAt: { type: Date, default: () => new Date() },
        // The shop's public answer, shown under the review.
        adminReply: { type: String, default: '', maxlength: 1000 },
        adminReplyAt: { type: Date },
        adminReplyBy: { type: String, default: '' },
        moderatedBy: { type: String, default: '' },
        moderatedAt: { type: Date },
        helpfulVotes: { type: Number, default: 0 },
        likes: { type: Number, default: 0 },
        replies: { type: [replySchema], default: [] },
    },
    { timestamps: true, toJSON: { virtuals: true } }
);

// One review per logged-in user per product (guest and staff-added reviews have no user).
reviewSchema.index(
    { product: 1, user: 1 },
    { unique: true, partialFilterExpression: { user: { $type: 'objectId' }, product: { $type: 'objectId' } } }
);
reviewSchema.index({ product: 1, isApproved: 1 });
reviewSchema.index({ productSlug: 1, status: 1, reviewedAt: -1 });
reviewSchema.index({ status: 1, reviewedAt: -1 });

// Keep the legacy flag in step with the status on every save.
reviewSchema.pre('save', function () {
    this.isApproved = this.status === 'approved';
});

/** Recompute a products-collection product's rating + review count from its approved reviews. */
export async function syncProductStats(productId?: Types.ObjectId | string | null) {
    if (!productId) return;
    const { Product } = require('../product/product.model');
    const stats = await Review.aggregate([
        { $match: { product: new Types.ObjectId(String(productId)), status: 'approved' } },
        { $group: { _id: '$product', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    const count = stats.length > 0 ? stats[0].count : 0;
    const rating = stats.length > 0 ? Math.round(stats[0].avgRating * 10) / 10 : 0;
    await Product.findByIdAndUpdate(productId, { rating, reviewCount: count, commentCount: count });
}

reviewSchema.post('save', async function () {
    try { await syncProductStats(this.product as Types.ObjectId | null); } catch { /* stats are best-effort */ }
});

export const Review = model('Review', reviewSchema);
