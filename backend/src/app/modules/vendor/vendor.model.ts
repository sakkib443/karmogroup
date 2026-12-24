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
        // Used when neither a price row nor a campaign covers the order's date.
        defaultCommission: { type: Number, default: 0, min: 0, max: 100 },
        note: { type: String, default: '' },
        // ── Who they are (for the agreement and the accounts; none of it changes any money) ──
        legalName: { type: String, default: '', trim: true },        // the company's registered name
        website: { type: String, default: '', trim: true },
        tradeLicense: { type: String, default: '', trim: true },
        bin: { type: String, default: '', trim: true },              // VAT registration
        tin: { type: String, default: '', trim: true },
        contactRole: { type: String, default: '', trim: true },      // the contact person's post
        phone2: { type: String, default: '', trim: true },
        accountsPerson: { type: String, default: '', trim: true },   // who settles the money on their side
        accountsPhone: { type: String, default: '', trim: true },
        accountsEmail: { type: String, default: '', trim: true },
        // ── How money is settled with them ──
        settleBy: { type: String, enum: ['', 'bank', 'bkash', 'nagad', 'rocket', 'cash'], default: '' },
        bankName: { type: String, default: '', trim: true },
        bankBranch: { type: String, default: '', trim: true },
        bankAccountName: { type: String, default: '', trim: true },
        bankAccountNo: { type: String, default: '', trim: true },
        walletNo: { type: String, default: '', trim: true },
        settleCycle: { type: String, default: '', trim: true },      // e.g. "Every 15 days", "Monthly, by the 10th"
        // ── The agreement ──
        agreementFrom: { type: Date, default: null },
        agreementTo: { type: Date, default: null },
        returnTerms: { type: String, default: '' },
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

/**
 * A vendor's terms for a stretch of days, under a name ("Eid sale", "Regular 2027"): how many
 * percent below MRP the vendor sells, and the commission it keeps. It covers every product
 * that has no price row of its own on the day; two campaigns of one vendor never run on the
 * same day. An order keeps the campaign it was sold under (order.vendorSnapshot), so changing
 * a campaign later never changes an old order.
 */
const vendorCampaignSchema = new Schema(
    {
        vendor: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
        name: { type: String, required: true, trim: true },
        validFrom: { type: Date, required: true },
        validTo: { type: Date, default: null },                // null = until another campaign starts
        discountPct: { type: Number, default: 0, min: 0, max: 100 },   // off the MRP
        commissionType: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
        commissionValue: { type: Number, default: 0, min: 0 },  // percent of the selling price, or taka per piece
        note: { type: String, default: '' },
    },
    { timestamps: true }
);
vendorCampaignSchema.index({ vendor: 1, validFrom: -1 });

export const VendorCampaign = model('VendorCampaign', vendorCampaignSchema);

/** The vendor's price of a product under a campaign: the MRP less the campaign's percent, in whole taka. */
export const campaignPrice = (mrp: unknown, discountPct: unknown) =>
    Math.round((Math.round(Number(mrp) || 0) * (100 - Math.min(100, Math.max(0, Number(discountPct) || 0)))) / 100);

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
