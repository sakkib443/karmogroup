import { Schema, model } from 'mongoose';
import type { SendResult } from './tracking.send';
import { TrackingSettings } from './tracking.model';

/**
 * What server-side tracking keeps for the admin's Tracking report:
 *
 * - TrackingLog: one line per order event per platform (Purchase, Delivered, refund):
 *   when, sent or failed, and the platform's error. A failed one is tried again by itself
 *   (tracking.retry.ts). Kept 60 days.
 * - TrackingDay: one document per Dhaka day with counters: the shop's visitor steps (page
 *   views, product views, add to cart, checkout) and how many browser events each platform
 *   took or refused. Numbers only, nothing about who.
 * - TrackingVisitor: one row per visitor per day, by a random ID the browser keeps (never a
 *   name, phone or IP), only to count different visitors. Kept 40 days.
 * - TrackingProductDay: per product per day, how often it was viewed and added to the cart.
 */

export type Platform = 'meta' | 'ga4' | 'tiktok';
export const PLATFORMS: Platform[] = ['meta', 'ga4', 'tiktok'];
export type OrderEventKind = 'purchase' | 'delivered' | 'refund';

const trackingLogSchema = new Schema({
    at: { type: Date, default: Date.now },
    platform: { type: String, enum: PLATFORMS, required: true },
    kind: { type: String, enum: ['purchase', 'delivered', 'refund'], required: true },
    event: { type: String, default: '' },          // the platform's name for it
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNo: { type: String, default: '' },
    eventTime: { type: Number },                   // seconds; the same on every try
    status: { type: String, enum: ['sent', 'failed', 'expired'], required: true },
    error: { type: String, default: '' },
    attempts: { type: Number, default: 1 },
    nextTryAt: { type: Date },                     // set while it waits to be tried again
    by: { type: String, default: '' },             // 'auto', 'retry' or the admin who resent it
}, { versionKey: false });
trackingLogSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 24 * 3600 });
trackingLogSchema.index({ status: 1, nextTryAt: 1 });
trackingLogSchema.index({ order: 1, platform: 1, kind: 1 });
export const TrackingLog = model('TrackingLog', trackingLogSchema);

/** The visitor steps of one platform group (meta, google, tiktok): who came from there. */
const STEPS = {
    pageViews: { type: Number }, productViews: { type: Number }, addToCart: { type: Number },
    checkouts: { type: Number }, contacts: { type: Number },
};
const PRODUCT_STEPS = { views: { type: Number }, carts: { type: Number } };

const trackingDaySchema = new Schema({
    _id: { type: String },                         // YYYY-MM-DD, Dhaka time
    pageViews: { type: Number, default: 0 },
    productViews: { type: Number, default: 0 },
    addToCart: { type: Number, default: 0 },
    checkouts: { type: Number, default: 0 },
    contacts: { type: Number, default: 0 },
    bots: { type: Number, default: 0 },            // refused as bots
    // Browser events passed on: <platform>Sent / <platform>Failed
    metaSent: { type: Number, default: 0 }, metaFailed: { type: Number, default: 0 },
    tiktokSent: { type: Number, default: 0 }, tiktokFailed: { type: Number, default: 0 },
    // The same steps for visitors from each platform group (tracking.channel.ts)
    g: { meta: STEPS, google: STEPS, tiktok: STEPS },
}, { versionKey: false });
export const TrackingDay = model('TrackingDay', trackingDaySchema);

const trackingVisitorSchema = new Schema({
    day: { type: String, required: true },
    v: { type: String, required: true },
    g: { type: String },                            // meta, google or tiktok, when known
    at: { type: Date, default: Date.now },
}, { versionKey: false });
trackingVisitorSchema.index({ day: 1, v: 1 }, { unique: true });
trackingVisitorSchema.index({ at: 1 }, { expireAfterSeconds: 40 * 24 * 3600 });
export const TrackingVisitor = model('TrackingVisitor', trackingVisitorSchema);

const trackingProductDaySchema = new Schema({
    day: { type: String, required: true },
    product: { type: String, required: true },     // the shop's product ID (slug or _id)
    name: { type: String, default: '' },
    views: { type: Number, default: 0 },
    carts: { type: Number, default: 0 },
    g: { meta: PRODUCT_STEPS, google: PRODUCT_STEPS, tiktok: PRODUCT_STEPS },
    at: { type: Date },                             // first counted; kept 400 days
}, { versionKey: false });
trackingProductDaySchema.index({ day: 1, product: 1 }, { unique: true });
trackingProductDaySchema.index({ at: 1 }, { expireAfterSeconds: 400 * 24 * 3600 });
export const TrackingProductDay = model('TrackingProductDay', trackingProductDaySchema);

/** Today in Dhaka (UTC+6), as YYYY-MM-DD. */
export const dhakaDay = (d = new Date()) => new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 10);

/* ─── Platform health, for the alert on the Tracking report ─── */

/**
 * Failures in a row per platform, in memory and in the settings document, so the report can
 * warn when a key has stopped working (an expired Meta token, say). Written only when it
 * changes, not on every event.
 */
const streak: Record<Platform, number> = { meta: 0, ga4: 0, tiktok: 0 };
let loaded = false;
/** Failures this many in a row raise the alert on the Tracking report. */
export const ALERT_AFTER = 3;
/** An answer that says the key itself is bad (Meta 190, TikTok 401xx, HTTP 401/403): no point waiting for 3. */
const KEY_REFUSED = /(^|\D)(190|401|403|40001|40100|40105)(\D|$)|OAuthException|access token/i;

const wroteFail: Partial<Record<Platform, number>> = {};
export async function noteHealth(platform: Platform, r: SendResult, keyDead = false): Promise<void> {
    if (r.status === 'skipped') return;
    if (!loaded) {
        loaded = true;
        const s: any = await TrackingSettings.findOne({ _key: 'main' }).select('health').lean();
        for (const p of PLATFORMS) streak[p] = Number(s?.health?.[p]?.failStreak) || 0;
    }
    if (r.status === 'sent') {
        if (!streak[platform]) return;
        streak[platform] = 0;
        await TrackingSettings.updateOne({ _key: 'main' }, { $set: { [`health.${platform}.failStreak`]: 0, [`health.${platform}.lastOkAt`]: new Date(), [`health.${platform}.checkOk`]: true } });
        return;
    }
    streak[platform] += 1;
    // A refused key raises the alert at once.
    if (keyDead || KEY_REFUSED.test(r.error || '')) streak[platform] = Math.max(streak[platform], ALERT_AFTER);
    // The alert is up already: with every page view failing, write it down once a minute at most.
    const now = Date.now();
    if (streak[platform] > ALERT_AFTER && now - (wroteFail[platform] || 0) < 60_000) return;
    wroteFail[platform] = now;
    await TrackingSettings.updateOne({ _key: 'main' }, {
        $set: { [`health.${platform}.failStreak`]: streak[platform], [`health.${platform}.lastError`]: r.error || '', [`health.${platform}.lastFailAt`]: new Date() },
    });
}
/** When "Test connection" was last pressed and how it went. */
export const noteCheck = (platform: Platform, ok: boolean) =>
    TrackingSettings.updateOne({ _key: 'main' }, { $set: { [`health.${platform}.checkedAt`]: new Date(), [`health.${platform}.checkOk`]: ok } });
/** After the keys are saved: a new key starts with a clean record. */
export async function resetHealth(): Promise<void> {
    for (const p of PLATFORMS) streak[p] = 0;
    await TrackingSettings.updateOne({ _key: 'main' }, { $unset: { health: 1 } });
}
