import { Schema, model } from 'mongoose';

/**
 * A staff note on one customer ("prefers evening calls", "returned twice — confirm first").
 * Kept apart from the User document so a note never touches the account itself.
 */
const customerNoteSchema = new Schema(
    {
        customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        text: { type: String, required: true, trim: true, maxlength: 2000 },
        by: { id: { type: Schema.Types.ObjectId, ref: 'User' }, name: String, role: String },
    },
    { timestamps: true },
);

customerNoteSchema.index({ customer: 1, createdAt: -1 });

export const CustomerNote = model('CustomerNote', customerNoteSchema);
