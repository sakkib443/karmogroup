import { Schema, model } from 'mongoose';

/**
 * A message from the website: the contact form above the footer, the chat bubble's
 * "Leave a message", or a product page. The desk moves it
 *   New (pending) → In progress → Replied → Closed
 * (any step may be skipped), can hand it to one staff member, and keeps a log of every
 * note, status change, hand-over and SMS / email reply.
 */
export const INQUIRY_STATUSES = ['pending', 'in_progress', 'replied', 'closed'] as const;
export const INQUIRY_SOURCES = ['contact_form', 'chat', 'product'] as const;

const actorSchema = new Schema({ id: { type: Schema.Types.ObjectId, ref: 'User' }, name: String, role: String }, { _id: false });

const logSchema = new Schema({
    kind: { type: String, enum: ['note', 'status', 'assign', 'sms', 'email'], required: true },
    text: { type: String, default: '', maxlength: 2000 },
    /** For a status change, the new status; for a reply, where it went (number / email). */
    status: { type: String, default: '' },
    to: { type: String, default: '' },
    /** For a reply: sent | failed | not_configured. */
    result: { type: String, default: '' },
    error: { type: String, default: '' },
    by: { type: actorSchema },
    at: { type: Date, default: Date.now },
}, { _id: true });

const inquirySchema = new Schema(
    {
        product: { type: Schema.Types.ObjectId, ref: 'Product' },   // only when asked from a product page
        name: { type: String, required: true, maxlength: 100, trim: true },
        phone: { type: String, required: true, maxlength: 100, trim: true }, // phone or email
        /** An email given beside the phone (the product page asks for both). */
        email: { type: String, default: '', maxlength: 120, trim: true, lowercase: true },
        message: { type: String, required: true, maxlength: 2000, trim: true },
        /** Where it was sent from. */
        source: { type: String, enum: INQUIRY_SOURCES, default: 'contact_form' },
        /** The page it was sent from, e.g. "/foam" or "/contact". */
        page: { type: String, default: '', maxlength: 300 },
        status: { type: String, enum: INQUIRY_STATUSES, default: 'pending' },
        /** The latest note (older pages read this one field). The full history is in `log`. */
        adminReply: { type: String, default: '' },
        handledBy: { type: actorSchema },
        handledAt: { type: Date },
        /** The staff member looking after it (empty = anyone). */
        assignedTo: { type: actorSchema, default: undefined },
        assignedAt: { type: Date },
        log: { type: [logSchema], default: [] },
    },
    { timestamps: true, toJSON: { virtuals: true } }
);

inquirySchema.index({ product: 1, createdAt: -1 });
inquirySchema.index({ status: 1, createdAt: -1 });
inquirySchema.index({ phone: 1, createdAt: -1 });

export const Inquiry = model('Inquiry', inquirySchema);
