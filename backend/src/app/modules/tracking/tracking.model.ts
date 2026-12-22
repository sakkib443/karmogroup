import { Schema, model } from 'mongoose';

/**
 * The secret keys for server-side tracking: the Meta Conversions API token, the GA4
 * Measurement Protocol API secret and the TikTok Events API token, with a switch for each.
 *
 * Kept apart from site content on purpose: site content is public (GET /api/site-content),
 * this never is. The keys are `select: false`, so no query returns them unless it asks by
 * name, and only tracking.service.ts does that. The admin panel is only told whether a key
 * is set. One document, like site content.
 */
const actor = new Schema({ id: { type: Schema.Types.ObjectId, ref: 'User' }, name: String }, { _id: false });

const healthSchema = new Schema({ failStreak: Number, lastError: String, lastFailAt: Date, lastOkAt: Date }, { _id: false });

const trackingSettingsSchema = new Schema({
    _key: { type: String, default: 'main', unique: true },

    meta: {
        enabled: { type: Boolean, default: false },
        token: { type: String, default: '', select: false },
        // From Events Manager → Test events. Only while testing: events sent with it still count.
        testEventCode: { type: String, default: '' },
        // Also send the sales taken at the desk (phone, Messenger, WhatsApp) as offline sales,
        // matched by the customer's hashed phone. Off until the owner agrees.
        deskOrders: { type: Boolean, default: false },
    },
    ga4: {
        enabled: { type: Boolean, default: false },
        apiSecret: { type: String, default: '', select: false },
    },
    tiktok: {
        enabled: { type: Boolean, default: false },
        token: { type: String, default: '', select: false },
        testEventCode: { type: String, default: '' },
    },

    updatedBy: { type: actor, default: undefined },

    // Failures in a row per platform (tracking.log.ts noteHealth), for the report's warning.
    health: {
        meta: { type: healthSchema, default: undefined },
        ga4: { type: healthSchema, default: undefined },
        tiktok: { type: healthSchema, default: undefined },
    },
}, { timestamps: true });

export const TrackingSettings = model('TrackingSettings', trackingSettingsSchema);
