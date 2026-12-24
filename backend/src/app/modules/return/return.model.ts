import { Schema, model } from 'mongoose';
import { Counter, nextInSeries } from '../order/order.model';

const returnItemSchema = new Schema({
    // The order line that comes back. A mattress, foam or pillow has no product record, only a slug.
    item: { type: Schema.Types.ObjectId },
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    slug: { type: String, default: '' },
    size: { type: String, default: '' },
    name: { type: String, required: true },
    thumbnail: { type: String, default: '' },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
}, { _id: false });

const timelineSchema = new Schema({
    status: { type: String },
    note: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
}, { _id: false });

const returnRequestSchema = new Schema(
    {
        returnId: { type: String, unique: true },
        order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
        orderId: { type: String, default: '' },
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        items: { type: [returnItemSchema], required: true },
        reason: {
            type: String,
            enum: ['defective', 'wrong_item', 'not_as_described', 'damaged', 'changed_mind', 'other'],
            required: true,
        },
        description: { type: String, default: '' },
        images: { type: [String], default: [] },
        status: {
            type: String,
            enum: ['pending', 'approved', 'rejected', 'refunded'],
            default: 'pending',
        },
        refundAmount: { type: Number, default: 0 },
        rejectionReason: { type: String, default: '' },
        resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        resolvedAt: { type: Date, default: null },
        timeline: { type: [timelineSchema], default: [] },
    },
    { timestamps: true }
);

// RET-0001, RET-0002… from a counter, so two requests at the same moment never get the same
// number. The counter starts after the returns that are already there.
returnRequestSchema.pre('save', async function (next) {
    if (!this.returnId) {
        const All = this.constructor as any;
        const key = 'return-no';
        if (!(await Counter.exists({ _id: key }))) {
            await Counter.updateOne({ _id: key }, { $setOnInsert: { seq: await All.countDocuments() } }, { upsert: true }).catch(() => {});
        }
        do this.returnId = `RET-${String(await nextInSeries(key, 1)).padStart(4, '0')}`;
        while (await All.exists({ returnId: this.returnId }));
    }
    next();
});

returnRequestSchema.index({ user: 1, status: 1 });

export const ReturnRequest = model('ReturnRequest', returnRequestSchema);
