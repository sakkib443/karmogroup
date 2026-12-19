import { Schema, model } from 'mongoose';

/**
 * Someone who came to the checkout: what they had in the bag, what they typed, and how far
 * they got. It stays "open" until they order; open ones are the Incomplete orders page.
 * One browser has one open record, however many times it comes back.
 */
const actor = new Schema({ id: { type: Schema.Types.ObjectId, ref: 'User' }, name: String, role: String }, { _id: false });

const checkoutVisitSchema = new Schema({
    device: { type: String, required: true },       // random id the browser keeps
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '' },

    name: { type: String, default: '' },
    phone: { type: String, default: '' },           // only a full 11-digit number
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    area: { type: String, default: '' },
    city: { type: String, default: '' },
    items: { type: [new Schema({ name: String, image: String, size: String, color: String, quantity: Number, price: Number }, { _id: false })], default: [] },
    total: { type: Number, default: 0 },
    method: { type: String, default: '' },

    /** opened = came to checkout · details = typed a name or number · payment = went to the payment page */
    stage: { type: String, enum: ['opened', 'details', 'payment'], default: 'opened' },
    visits: { type: Number, default: 1 },           // times they came to checkout
    payVisits: { type: Number, default: 0 },        // times they went to the payment page
    events: { type: [new Schema({ type: String, note: String, by: String, at: Date }, { _id: false, typeKey: '$type' } as any)], default: [] },

    /** Orders saved for the payment page, not placed because no money came. The last one is `order`. */
    orders: { type: [Schema.Types.ObjectId], default: [] },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    orderNo: { type: String, default: '' },

    status: { type: String, enum: ['open', 'ordered'], default: 'open' },
    orderedId: { type: Schema.Types.ObjectId, ref: 'Order' },
    orderedNo: { type: String, default: '' },
    orderedAt: { type: Date },

    followUp: {
        state: { type: String, enum: ['', 'called', 'no_answer', 'not_interested'], default: '' },
        note: { type: String, default: '' },
        by: { type: actor },
        at: { type: Date },
    },
    firstAt: { type: Date, default: Date.now },
    lastAt: { type: Date, default: Date.now },
});

checkoutVisitSchema.index({ device: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });
checkoutVisitSchema.index({ status: 1, stage: 1, lastAt: -1 });
checkoutVisitSchema.index({ orders: 1 });
checkoutVisitSchema.index({ phone: 1, status: 1 });
// Nobody to call behind these: gone after 60 days.
checkoutVisitSchema.index({ lastAt: 1 }, { expireAfterSeconds: 60 * 24 * 3600, partialFilterExpression: { stage: 'opened' } });

export const CheckoutVisit = model('CheckoutVisit', checkoutVisitSchema);
