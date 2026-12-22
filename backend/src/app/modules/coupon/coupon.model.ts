import { Schema, model } from 'mongoose';

const couponSchema = new Schema(
    {
        code: { type: String, required: true, unique: true, uppercase: true, trim: true },
        description: { type: String, default: '' },
        discountType: { type: String, enum: ['percentage', 'fixed', 'free_shipping'], default: 'percentage' },
        discountValue: { type: Number, required: true, min: 0, default: 0 },
        maxDiscount: { type: Number, default: null }, // max taka for percentage
        minOrderAmount: { type: Number, default: 0 },
        usageLimit: { type: Number, default: null }, // null = unlimited
        usedCount: { type: Number, default: 0 },
        // How many orders one customer may use it on (by account, or by phone for a guest).
        // null = no limit per customer. Cancelled orders give their use back.
        perUserLimit: { type: Number, default: null },
        // Not usable before this moment (null = from when it is made).
        startDate: { type: Date, default: null },
        expiresAt: { type: Date, required: true },
        isActive: { type: Boolean, default: true },

        // ── Scope: which products the coupon discount applies to ──
        // 'all'                → whole order (default)
        // 'specific_products'  → only items whose product is in `specificProducts` (products
        //                         collection) or whose website slug is in `specificSlugs`
        // 'specific_categories'→ only items whose category is in `specificCategories` or whose
        //                         division (mattress, foam, fiber_pillow, hometex…) is in `specificDivisions`
        // Karmo's own catalogue (mattress, foam, pillows…) lives on the website, not in the
        // products collection: those lines are matched by slug and division.
        applicableTo: { type: String, enum: ['all', 'specific_products', 'specific_categories'], default: 'all' },
        specificProducts: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
        specificCategories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
        specificSlugs: { type: [String], default: [] },
        specificDivisions: { type: [String], default: [] },
    },
    { timestamps: true }
);

couponSchema.index({ isActive: 1, expiresAt: 1 });

export const Coupon = model('Coupon', couponSchema);
