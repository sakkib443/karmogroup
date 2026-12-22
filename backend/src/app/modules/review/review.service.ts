import { Types } from 'mongoose';
import { Review, syncProductStats, REVIEW_STATUSES, type ReviewStatus } from './review.model';
import AppError from '../../utils/AppError';
import QueryBuilder from '../../utils/QueryBuilder';
import { ActivityLogService } from '../activityLog/activityLog.service';

type Actor = { userId?: string; name?: string; email?: string } | undefined;

/** What the website may see of a review — no phone, order number or staff names. */
const PUBLIC_FIELDS = '-customerPhone -orderNumber -addedBy -moderatedBy -moderatedAt -adminReplyBy -user';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);
const cleanSlug = (v: unknown) => clean(v, 120).toLowerCase();
const cleanImages = (v: unknown) =>
    Array.isArray(v) ? v.map((u) => clean(u, 500)).filter((u) => /^(https?:\/\/|\/)/i.test(u)).slice(0, 6) : [];
const parseDate = (v: unknown): Date | undefined => {
    if (!v) return undefined;
    const d = new Date(String(v));
    if (Number.isNaN(d.getTime())) throw new AppError(400, 'Invalid review date');
    if (d.getTime() > Date.now() + 24 * 3600 * 1000) throw new AppError(400, 'The review date cannot be in the future');
    return d;
};
const actorName = (a: Actor) => a?.name || a?.email || 'Staff';
const log = (a: Actor, action: string, target: string, meta?: unknown) =>
    ActivityLogService.logActivity({ actor: a?.userId, actorName: actorName(a), action, target, meta });

/** Average, count and 5→1 star breakdown of a set of approved reviews. */
async function summarise(match: Record<string, unknown>) {
    const [row] = await Review.aggregate([
        { $match: { ...match, status: 'approved' } },
        {
            $group: {
                _id: null, count: { $sum: 1 }, avg: { $avg: '$rating' },
                s5: { $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] } },
                s4: { $sum: { $cond: [{ $eq: ['$rating', 4] }, 1, 0] } },
                s3: { $sum: { $cond: [{ $eq: ['$rating', 3] }, 1, 0] } },
                s2: { $sum: { $cond: [{ $eq: ['$rating', 2] }, 1, 0] } },
                s1: { $sum: { $cond: [{ $eq: ['$rating', 1] }, 1, 0] } },
            },
        },
    ]);
    return {
        count: row?.count || 0,
        average: row ? Math.round(row.avg * 10) / 10 : 0,
        breakdown: { 5: row?.s5 || 0, 4: row?.s4 || 0, 3: row?.s3 || 0, 2: row?.s2 || 0, 1: row?.s1 || 0 },
    };
}

/**
 * Look an order up by its number (KRM-1234) and see whether it holds the product.
 * Returns null when there is no such order.
 */
async function findOrder(orderNumber: string, productSlug?: string) {
    const { Order } = require('../order/order.model');
    const id = clean(orderNumber, 40).toUpperCase();
    if (!id) return null;
    const order = await Order.findOne({ orderId: id }).select('orderId status items shippingAddress createdAt').lean();
    if (!order) return null;
    const items = (order.items || []) as { slug?: string; name?: string }[];
    const slug = cleanSlug(productSlug);
    return {
        orderNumber: order.orderId as string,
        status: order.status as string,
        placedAt: order.createdAt as Date,
        customerName: order.shippingAddress?.fullName || '',
        phone: order.shippingAddress?.phone || '',
        items: items.map((i) => ({ slug: i.slug || '', name: i.name || '' })),
        hasProduct: !!slug && items.some((i) => (i.slug || '').toLowerCase() === slug),
    };
}

/** Resolve the order number into the verified-buyer flag. A given order must exist and hold the product. */
async function verifyOrder(orderNumber: unknown, productSlug: string) {
    const num = clean(orderNumber, 40);
    if (!num) return { orderNumber: '', isVerifiedPurchase: false };
    const found = await findOrder(num, productSlug);
    if (!found) throw new AppError(400, `Order ${num.toUpperCase()} was not found`);
    if (!found.hasProduct) throw new AppError(400, `Order ${found.orderNumber} does not have this product`);
    return { orderNumber: found.orderNumber, isVerifiedPurchase: true };
}

/** Build the list filter from the admin page's query. */
function adminFilter(query: Record<string, unknown>, withStatus = true) {
    const f: Record<string, unknown> = {};
    const status = String(query.status || '');
    if (withStatus && (REVIEW_STATUSES as readonly string[]).includes(status)) f.status = status;
    const rating = Number(query.rating);
    if (rating >= 1 && rating <= 5) f.rating = rating;
    if (query.division) f.division = clean(query.division, 40);
    if (query.productSlug) f.productSlug = cleanSlug(query.productSlug);
    if (query.source === 'admin' || query.source === 'customer') f.source = query.source;
    if (query.verified === 'true') f.isVerifiedPurchase = true;
    if (query.hasImages === 'true') f['images.0'] = { $exists: true };
    const range: Record<string, Date> = {};
    if (query.from) { const d = new Date(String(query.from)); if (!Number.isNaN(d.getTime())) range.$gte = d; }
    if (query.to) {
        const d = new Date(String(query.to));
        if (!Number.isNaN(d.getTime())) { d.setHours(23, 59, 59, 999); range.$lte = d; }
    }
    if (Object.keys(range).length) f.reviewedAt = range;
    const term = clean(query.searchTerm || query.search, 80);
    if (term) {
        const re = { $regex: escapeRe(term), $options: 'i' };
        f.$or = [{ userName: re }, { comment: re }, { title: re }, { productName: re }, { productSlug: re }, { orderNumber: re }, { customerPhone: re }];
    }
    return f;
}

const ReviewService = {
    // Public: approved reviews of a products-collection product (older shop pages).
    async getProductReviews(productId: string, query: Record<string, unknown>) {
        if (!Types.ObjectId.isValid(productId)) return { reviews: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } };
        const reviewQuery = new QueryBuilder(
            Review.find({ product: productId, status: 'approved' }).select(PUBLIC_FIELDS),
            query
        ).sort().paginate();

        const reviews = await reviewQuery.modelQuery;
        const meta = await reviewQuery.countTotal();
        return { reviews, meta };
    },

    // Public: approved reviews of a website (catalogue) product, newest first, with the average.
    async getCatalogueReviews(slug: string, query: Record<string, unknown>) {
        const productSlug = cleanSlug(slug);
        const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 50);
        const page = Math.max(Number(query.page) || 1, 1);
        const filter = { productSlug, status: 'approved' };
        const [reviews, total, summary] = await Promise.all([
            Review.find(filter).select(PUBLIC_FIELDS).sort({ reviewedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Review.countDocuments(filter),
            summarise({ productSlug }),
        ]);
        return { reviews, meta: { page, limit, total, totalPages: Math.ceil(total / limit), summary } };
    },

    // Public: { slug: { average, count } } for many products at once (product cards).
    async getCatalogueSummary(slugsParam: unknown) {
        const slugs = String(slugsParam || '').split(',').map(cleanSlug).filter(Boolean).slice(0, 200);
        const match: Record<string, unknown> = { status: 'approved', productSlug: slugs.length ? { $in: slugs } : { $ne: '' } };
        const rows = await Review.aggregate([
            { $match: match },
            { $group: { _id: '$productSlug', count: { $sum: 1 }, avg: { $avg: '$rating' } } },
        ]);
        const out: Record<string, { average: number; count: number }> = {};
        for (const r of rows) out[r._id] = { count: r.count, average: Math.round(r.avg * 10) / 10 };
        return out;
    },

    // Logged-in customer: their own review history (newest first)
    async getMyReviews(userId: string, query: Record<string, unknown>) {
        const reviewQuery = new QueryBuilder(
            Review.find({ user: userId }).populate('product', 'name thumbnail slug'),
            { sort: '-createdAt', ...query }
        ).sort().paginate();

        const reviews = await reviewQuery.modelQuery;
        const meta = await reviewQuery.countTotal();
        return { reviews, meta };
    },

    // Logged-in customer review. Waits for a staff member to approve it.
    async createReview(userId: string, payload: any) {
        const product = payload.product && Types.ObjectId.isValid(payload.product) ? payload.product : null;
        const productSlug = cleanSlug(payload.productSlug);
        if (!product && !productSlug) throw new AppError(400, 'Product required');
        const exists = await Review.findOne(product ? { product, user: userId } : { productSlug, user: userId });
        if (exists) throw new AppError(400, 'You have already reviewed this product');
        const review = await Review.create({
            product, productSlug, division: clean(payload.division, 40), productName: clean(payload.productName, 160),
            user: userId, userName: clean(payload.userName, 50) || 'Customer',
            rating: payload.rating, title: clean(payload.title, 100), comment: clean(payload.comment),
            images: cleanImages(payload.images), status: 'pending', source: 'customer',
        });

        // Let the admins know there is something new to moderate. Fire-and-forget.
        try {
            const { NotificationService } = require('../notification/notification.service');
            const { Product } = require('../product/product.model');
            const named = product ? Product.findById(product).select('name') : Promise.resolve({ name: review.productName });
            named.then((p: any) => {
                NotificationService.notifyAdmins({
                    type: 'new_review',
                    title: 'New product review',
                    message: `${review.rating}★ review left on "${p?.name || review.productName || 'a product'}".`,
                    link: '/dashboard/admin/reviews?status=pending',
                    meta: { reviewId: review._id.toString(), product: String(product || productSlug), rating: review.rating },
                }).catch(() => {});
            }).catch(() => {});
        } catch {
            // never block the review from being saved
        }

        return review;
    },

    // Public (guest) review — no login required. Waits for a staff member to approve it.
    async publicCreateReview(payload: any) {
        const product = payload.product && Types.ObjectId.isValid(payload.product) ? payload.product : null;
        const productSlug = cleanSlug(payload.productSlug);
        if (!product && !productSlug) throw new AppError(400, 'Product required');
        return await Review.create({
            product, productSlug, division: clean(payload.division, 40), productName: clean(payload.productName, 160),
            rating: payload.rating,
            comment: clean(payload.comment),
            userName: clean(payload.userName, 50) || 'Anonymous',
            user: null, status: 'pending', source: 'customer',
        });
    },

    async updateReview(id: string, userId: string, payload: any) {
        const review = await Review.findOne({ _id: id, user: userId });
        if (!review) throw new AppError(404, 'Review not found');
        if (payload.rating != null) review.rating = payload.rating;
        if (payload.title != null) review.title = clean(payload.title, 100);
        if (payload.comment != null) review.comment = clean(payload.comment);
        // An edited review goes back for approval.
        review.status = 'pending';
        await review.save();
        return review;
    },

    async deleteReview(id: string, userId: string, isAdmin: boolean, actor?: Actor) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Review not found');
        const filter = isAdmin ? { _id: id } : { _id: id, user: userId };
        const review = await Review.findOneAndDelete(filter);
        if (!review) throw new AppError(404, 'Review not found');
        await syncProductStats(review.product as Types.ObjectId | null).catch(() => {});
        if (isAdmin) log(actor, 'review_delete', String(review._id), { product: review.productSlug || String(review.product || ''), userName: review.userName, rating: review.rating });
        return review;
    },

    // Admin: filtered list + counts per status (counts follow every filter but the status).
    async getAllReviews(query: Record<string, unknown>) {
        const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
        const page = Math.max(Number(query.page) || 1, 1);
        const filter = adminFilter(query);
        const base = adminFilter(query, false);
        const sortKey = String(query.sort || '-reviewedAt');
        const SORTS: Record<string, Record<string, 1 | -1>> = {
            '-reviewedAt': { reviewedAt: -1, _id: -1 }, reviewedAt: { reviewedAt: 1, _id: 1 },
            '-rating': { rating: -1, reviewedAt: -1 }, rating: { rating: 1, reviewedAt: -1 },
            '-createdAt': { createdAt: -1 },
        };
        const [reviews, total, byStatus, approved] = await Promise.all([
            Review.find(filter)
                .populate('user', 'firstName lastName email phone')
                .populate('product', 'name thumbnail slug')
                .sort(SORTS[sortKey] || SORTS['-reviewedAt'])
                .skip((page - 1) * limit).limit(limit).lean(),
            Review.countDocuments(filter),
            Review.aggregate([{ $match: base }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
            summarise(base),
        ]);
        const counts: Record<string, number> = { pending: 0, approved: 0, hidden: 0 };
        for (const r of byStatus) counts[r._id] = r.n;
        const summary = {
            ...counts,
            total: counts.pending + counts.approved + counts.hidden,
            average: approved.average,
            breakdown: approved.breakdown,
        };
        return { reviews, meta: { page, limit, total, totalPages: Math.ceil(total / limit), summary } };
    },

    // Admin: one review.
    async getOne(id: string) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Review not found');
        const review = await Review.findById(id).populate('user', 'firstName lastName email phone').populate('product', 'name thumbnail slug').lean();
        if (!review) throw new AppError(404, 'Review not found');
        return review;
    },

    // Admin: look an order up for the verified-buyer flag.
    async checkOrder(orderNumber: unknown, productSlug: unknown) {
        const found = await findOrder(String(orderNumber || ''), String(productSlug || ''));
        if (!found) return { found: false };
        return { found: true, ...found };
    },

    // Admin: add a review by hand (e.g. the client's existing reviews from Facebook / WhatsApp).
    async adminCreate(payload: any, actor: Actor) {
        const productSlug = cleanSlug(payload.productSlug);
        if (!productSlug) throw new AppError(400, 'Choose a product');
        const verified = await verifyOrder(payload.orderNumber, productSlug);
        const status: ReviewStatus = (REVIEW_STATUSES as readonly string[]).includes(payload.status) ? payload.status : 'approved';
        const review = await Review.create({
            productSlug,
            division: clean(payload.division, 40),
            productName: clean(payload.productName, 160),
            userName: clean(payload.userName, 50),
            customerPhone: clean(payload.customerPhone, 20),
            rating: Math.round(Number(payload.rating)),
            title: clean(payload.title, 100),
            comment: clean(payload.comment),
            images: cleanImages(payload.images),
            reviewedAt: parseDate(payload.reviewedAt) || new Date(),
            ...verified,
            status,
            source: 'admin',
            addedBy: { id: actor?.userId, name: actorName(actor) },
            moderatedBy: actorName(actor),
            moderatedAt: new Date(),
        });
        log(actor, 'review_add', String(review._id), { product: productSlug, userName: review.userName, rating: review.rating, status });
        return review;
    },

    // Admin: approve / hide / reply / edit.
    async adminUpdate(id: string, payload: any, actor: Actor) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Review not found');
        const review = await Review.findById(id);
        if (!review) throw new AppError(404, 'Review not found');
        const changed: string[] = [];

        if (payload.status !== undefined && payload.status !== review.status) {
            if (!(REVIEW_STATUSES as readonly string[]).includes(payload.status)) throw new AppError(400, 'Invalid status');
            review.status = payload.status;
            review.moderatedBy = actorName(actor);
            review.moderatedAt = new Date();
            changed.push(`status:${payload.status}`);
        }
        if (payload.adminReply !== undefined) {
            const reply = clean(payload.adminReply, 1000);
            if (reply !== (review.adminReply || '')) {
                review.adminReply = reply;
                review.adminReplyAt = reply ? new Date() : undefined;
                review.adminReplyBy = reply ? actorName(actor) : '';
                changed.push(reply ? 'reply' : 'reply_removed');
            }
        }
        if (payload.productSlug !== undefined) {
            const s = cleanSlug(payload.productSlug);
            if (s && s !== review.productSlug) { review.productSlug = s; changed.push('product'); }
        }
        if (payload.division !== undefined) review.division = clean(payload.division, 40);
        if (payload.productName !== undefined) review.productName = clean(payload.productName, 160);
        if (payload.userName !== undefined && clean(payload.userName, 50)) review.userName = clean(payload.userName, 50);
        if (payload.customerPhone !== undefined) review.customerPhone = clean(payload.customerPhone, 20);
        if (payload.rating !== undefined) review.rating = Math.round(Number(payload.rating));
        if (payload.title !== undefined) review.title = clean(payload.title, 100);
        if (payload.comment !== undefined && clean(payload.comment)) review.comment = clean(payload.comment);
        if (payload.images !== undefined) review.images = cleanImages(payload.images);
        if (payload.reviewedAt !== undefined) { const d = parseDate(payload.reviewedAt); if (d) review.reviewedAt = d; }
        if (payload.orderNumber !== undefined || changed.includes('product')) {
            const num = payload.orderNumber !== undefined ? payload.orderNumber : review.orderNumber;
            const v = await verifyOrder(num, review.productSlug || '');
            review.orderNumber = v.orderNumber;
            review.isVerifiedPurchase = v.isVerifiedPurchase;
        }
        // A customer's own logged-in review stays verified only by an order; staff cannot tick it by hand.

        await review.save();
        log(actor, 'review_update', String(review._id), { changed, product: review.productSlug || String(review.product || '') });
        return review;
    },

    // Public: increment review like count
    async likeReview(reviewId: string) {
        const review = await Review.findByIdAndUpdate(
            reviewId,
            { $inc: { likes: 1 } },
            { new: true }
        );
        if (!review) throw new AppError(404, 'Review not found');
        return review;
    },

    // Public: add reply to a review
    async replyToReview(reviewId: string, payload: { text: string; userName?: string }) {
        const text = (payload.text || '').trim();
        if (!text) throw new AppError(400, 'Reply text is required');

        const review = await Review.findByIdAndUpdate(
            reviewId,
            {
                $push: {
                    replies: {
                        text,
                        userName: payload.userName?.trim() || 'Anonymous',
                        likes: 0,
                    },
                },
            },
            { new: true }
        );
        if (!review) throw new AppError(404, 'Review not found');
        return review;
    },

    // Public: like a specific reply inside a review
    async likeReply(reviewId: string, replyId: string) {
        const review = await Review.findOneAndUpdate(
            { _id: reviewId, 'replies._id': replyId },
            { $inc: { 'replies.$.likes': 1 } },
            { new: true }
        );
        if (!review) throw new AppError(404, 'Reply not found');
        return review;
    },

    // Admin: recompute reviewCount / commentCount / rating for every product — fixes drift from legacy data
    async resyncProductStats() {
        const { Product } = require('../product/product.model');
        const aggregated = await Review.aggregate([
            { $match: { status: 'approved', product: { $type: 'objectId' } } },
            {
                $group: {
                    _id: '$product',
                    count: { $sum: 1 },
                    avgRating: { $avg: '$rating' },
                },
            },
        ]);

        const statsByProduct = new Map<string, { count: number; rating: number }>();
        for (const row of aggregated) {
            statsByProduct.set(String(row._id), {
                count: row.count,
                rating: Math.round(row.avgRating * 10) / 10,
            });
        }

        const allProducts = await Product.find({}, '_id').lean();
        let updated = 0;
        for (const p of allProducts) {
            const s = statsByProduct.get(String(p._id)) || { count: 0, rating: 0 };
            await Product.findByIdAndUpdate(p._id, {
                reviewCount: s.count,
                commentCount: s.count,
                rating: s.rating,
            });
            updated++;
        }

        return { scanned: allProducts.length, updated };
    },
};

export default ReviewService;
