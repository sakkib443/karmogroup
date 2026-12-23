import { Schema, model } from 'mongoose';

/**
 * Where an order was sold besides Karmo's own website: marketplaces such as Othoba,
 * CartUp, SaRa or Tojo Global. Each sells Karmo products at its own price and keeps a
 * commission on every sale; what is left is what the vendor pays Karmo.
 */
const vendorSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        // Badge colour on the order list.
        color: { type: String, default: '#4F46E5' },
        contactPerson: { type: String, default: '', trim: true },
        phone: { type: String, default: '', trim: true },
        email: { type: String, default: '', trim: true },
        address: { type: String, default: '', trim: true },
        // Used when a product has no price row of its own for the order's date.
        defaultCommission: { type: Number, default: 0, min: 0, max: 100 },
        note: { type: String, default: '' },
        isActive: { type: Boolean, default: true },
        // A vendor with orders is never removed for real, so old orders keep their vendor.
        isDeleted: { type: Boolean, default: false },
    },
    { timestamps: true }
);
vendorSchema.index({ name: 1 });

export const Vendor = model('Vendor', vendorSchema);

/**
 * One product's terms with one vendor for a stretch of days: the MRP, Karmo's own
 * price, the price the vendor sells at, and the vendor's commission. A new row for the
 * same product closes the one before it, so the history reads date by date. A row may
 * start in the future (an upcoming change).
 */
const vendorPriceSchema = new Schema(
    {
        vendor: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
        // A website catalogue slug, a product id, or '' for a product typed by hand.
        productKey: { type: String, default: '', trim: true },
        productName: { type: String, required: true, trim: true },
        division: { type: String, default: '' },
        size: { type: String, default: '', trim: true },   // '' = every size
        sku: { type: String, default: '', trim: true },
        mrp: { type: Number, required: true, min: 0 },
        regularPrice: { type: Number, default: 0, min: 0 },  // Karmo's own selling price
        salePrice: { type: Number, required: true, min: 0 }, // what the vendor sells it for
        commissionType: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
        commissionValue: { type: Number, default: 0, min: 0 },
        validFrom: { type: Date, required: true },
        validTo: { type: Date, default: null },              // null = until a new row replaces it
        note: { type: String, default: '' },
    },
    { timestamps: true }
);
vendorPriceSchema.index({ vendor: 1, productKey: 1, productName: 1, validFrom: -1 });

export const VendorPrice = model('VendorPrice', vendorPriceSchema);

/** What one piece earns at this row: discount, commission, and what Karmo gets. */
export function priceMath(p: { mrp: number; salePrice: number; commissionType?: string; commissionValue?: number }) {
    const mrp = Math.round(Number(p.mrp) || 0);
    const sale = Math.round(Number(p.salePrice) || 0);
    const discount = Math.max(0, mrp - sale);
    const commission = p.commissionType === 'fixed'
        ? Math.round(Number(p.commissionValue) || 0)
        : Math.round((sale * (Number(p.commissionValue) || 0)) / 100);
    return {
        discount,
        discountPercent: mrp > 0 ? Math.round((discount / mrp) * 1000) / 10 : 0,
        commission,
        karmoGets: sale - commission,
    };
}
