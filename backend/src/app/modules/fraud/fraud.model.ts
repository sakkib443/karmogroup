import { Schema, model } from 'mongoose';

/** A phone number or internet address staff have blocked: the website takes no order from it. */
const fraudBlockSchema = new Schema({
    type: { type: String, enum: ['phone', 'ip'], required: true },
    value: { type: String, required: true },
    reason: { type: String, default: '' },
    by: {
        id: { type: Schema.Types.ObjectId, ref: 'User' },
        name: { type: String, default: '' },
        role: { type: String, default: '' },
    },
}, { timestamps: true });
fraudBlockSchema.index({ type: 1, value: 1 }, { unique: true });

export const FraudBlock = model('FraudBlock', fraudBlockSchema);
