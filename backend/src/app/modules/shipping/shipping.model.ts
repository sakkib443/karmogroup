import mongoose, { Schema, Document } from 'mongoose';

// ── Shipping Zone ──────────────────────────────────
export interface IShippingZone extends Document {
    name: string;
    regions: string[];
    isActive: boolean;
}

const shippingZoneSchema = new Schema<IShippingZone>({
    name: { type: String, required: true },
    regions: [{ type: String }],
    isActive: { type: Boolean, default: true },
}, { timestamps: true });

export const ShippingZone = mongoose.model<IShippingZone>('ShippingZone', shippingZoneSchema);

// ── Shipping Rate ──────────────────────────────────
export interface IShippingRate extends Document {
    name: string;
    zone: mongoose.Types.ObjectId;
    minWeight: number;
    maxWeight: number;
    price: number;
    // Order subtotal at/above which this zone's shipping is free (0 = disabled).
    freeShippingMinimum: number;
    estimatedDays: string;
    isActive: boolean;
}

const shippingRateSchema = new Schema<IShippingRate>({
    name: { type: String, required: true },
    zone: { type: Schema.Types.ObjectId, ref: 'ShippingZone' },
    minWeight: { type: Number, default: 0 },
    maxWeight: { type: Number, default: 999 },
    price: { type: Number, required: true },
    freeShippingMinimum: { type: Number, default: 0 },
    estimatedDays: { type: String, default: '3-5 days' },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });

export const ShippingRate = mongoose.model<IShippingRate>('ShippingRate', shippingRateSchema);

// ── Shipping Settings (singleton — admin-tunable global rules) ──────
export interface IShippingSettings extends Document {
    _key: string;
    fixedChargeEnabled: boolean;
    fixedInsideDhakaRate: number;
    fixedOutsideDhakaRate: number;
    freeShippingThreshold: number;
    freeShippingByThresholdEnabled: boolean;
    defaultInsideDhakaRate: number;
    defaultOutsideDhakaRate: number;
    defaultEstimatedDays: string;
    quantityFreeShippingEnabled: boolean;
    minItemsForFreeShipping: number;
    // Platform commission fallback (%) used when a product's category tree has no rate set.
    defaultCommissionRate: number;
}

const shippingSettingsSchema = new Schema<IShippingSettings>({
    _key: { type: String, default: 'main', unique: true },
    // One charge per order, whatever is in it. Off: the weight table and the free-delivery
    // rules below decide.
    fixedChargeEnabled: { type: Boolean, default: true },
    fixedInsideDhakaRate: { type: Number, default: 200, min: 0 },
    fixedOutsideDhakaRate: { type: Number, default: 500, min: 0 },
    freeShippingThreshold: { type: Number, default: 5000 },
    // Off: delivery is charged by weight, and every mattress costs over the threshold.
    freeShippingByThresholdEnabled: { type: Boolean, default: false },
    defaultInsideDhakaRate: { type: Number, default: 60 },
    defaultOutsideDhakaRate: { type: Number, default: 120 },
    defaultEstimatedDays: { type: String, default: '3-5 days' },
    quantityFreeShippingEnabled: { type: Boolean, default: false },
    minItemsForFreeShipping: { type: Number, default: 0 },
    defaultCommissionRate: { type: Number, default: 10, min: 0, max: 100 },
}, { timestamps: true });

export const ShippingSettings = mongoose.model<IShippingSettings>('ShippingSettings', shippingSettingsSchema);
