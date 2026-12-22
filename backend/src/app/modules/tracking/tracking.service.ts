import { Types } from 'mongoose';
import AppError from '../../utils/AppError';
import { TrackingSettings } from './tracking.model';

/**
 * Server-side tracking settings: the secret keys and the on/off switches.
 *
 * Nothing here ever returns a key to the admin panel: `view()` says only whether one is
 * set. `secrets()` is for the server's own senders (Meta, GA4, TikTok) and must never be
 * put in a response.
 */

type Platform = 'meta' | 'ga4' | 'tiktok';

/** The secret field of each platform, and how it looks. */
const KEY: Record<Platform, { field: 'token' | 'apiSecret'; label: string; pattern: RegExp }> = {
    // A Conversions API access token: letters and digits, often 150–250 long.
    meta: { field: 'token', label: 'Meta Conversions API token', pattern: /^[A-Za-z0-9]{50,600}$/ },
    // A Measurement Protocol API secret: about 22 letters, digits, - and _.
    ga4: { field: 'apiSecret', label: 'GA4 API secret', pattern: /^[A-Za-z0-9_-]{10,100}$/ },
    // A TikTok Events API access token.
    tiktok: { field: 'token', label: 'TikTok Events API token', pattern: /^[A-Za-z0-9_-]{20,200}$/ },
};
const TEST_CODE = /^[A-Za-z0-9]{4,30}$/;
const PLATFORMS = Object.keys(KEY) as Platform[];
const ALL_KEYS = PLATFORMS.map((p) => `+${p}.${KEY[p].field}`).join(' ');

async function load() {
    const doc = await TrackingSettings.findOne({ _key: 'main' }).select(ALL_KEYS).lean();
    return (doc || {}) as any;
}

/** What the admin panel may see: switches, test codes, and whether each key is set. */
function viewOf(doc: any) {
    const out: Record<string, unknown> = {};
    for (const p of PLATFORMS) {
        const s = doc[p] || {};
        out[p] = {
            enabled: !!s.enabled,
            keySet: !!s[KEY[p].field],
            ...(p === 'ga4' ? {} : { testEventCode: s.testEventCode || '' }),
            ...(p === 'meta' ? { deskOrders: !!s.deskOrders } : {}),
        };
    }
    out.updatedAt = doc.updatedAt || null;
    out.updatedBy = doc.updatedBy?.name || '';
    return out;
}

const TrackingService = {
    async view() {
        return viewOf(await load());
    },

    /**
     * Save what was sent, per platform: `enabled`, a new `key` (empty or left out keeps the
     * old one), `clearKey: true` to remove it, and `testEventCode` ('' removes it).
     */
    async update(body: any, by?: { userId: string; name?: string }) {
        const set: Record<string, unknown> = {};
        for (const p of PLATFORMS) {
            const b = body?.[p];
            if (b === undefined || b === null) continue;
            if (typeof b !== 'object') throw new AppError(400, `Settings for ${p} must be an object`);
            const field = `${p}.${KEY[p].field}`;

            if (b.enabled !== undefined) {
                if (typeof b.enabled !== 'boolean') throw new AppError(400, `The ${p} switch must be on or off`);
                set[`${p}.enabled`] = b.enabled;
            }
            if (b.clearKey === true) {
                set[field] = '';
                set[`${p}.enabled`] = false;
            } else if (b.key !== undefined && b.key !== '') {
                const key = typeof b.key === 'string' ? b.key.trim() : '';
                if (!KEY[p].pattern.test(key)) throw new AppError(400, `${KEY[p].label} does not look right`);
                set[field] = key;
            }
            if (p === 'meta' && b.deskOrders !== undefined) {
                if (typeof b.deskOrders !== 'boolean') throw new AppError(400, 'The desk orders switch must be on or off');
                set['meta.deskOrders'] = b.deskOrders;
            }
            if (p !== 'ga4' && b.testEventCode !== undefined) {
                const code = typeof b.testEventCode === 'string' ? b.testEventCode.trim() : '';
                if (code && !TEST_CODE.test(code)) throw new AppError(400, 'A test event code is letters and digits only');
                set[`${p}.testEventCode`] = code;
            }
        }
        if (!Object.keys(set).length) return this.view();

        // A switch cannot be on without its key.
        const current = await load();
        for (const p of PLATFORMS) {
            if (set[`${p}.enabled`] !== true) continue;
            const key = set[`${p}.${KEY[p].field}`] ?? current[p]?.[KEY[p].field];
            if (!key) throw new AppError(400, `Add the ${KEY[p].label} before switching it on`);
        }

        if (by?.userId && Types.ObjectId.isValid(by.userId)) set.updatedBy = { id: new Types.ObjectId(by.userId), name: by.name || '' };
        const doc = await TrackingSettings.findOneAndUpdate({ _key: 'main' }, { $set: set }, { new: true, upsert: true }).select(ALL_KEYS).lean();
        return viewOf(doc);
    },

    /**
     * The keys, for the server's own senders only. A platform is in the result only when
     * it is switched on and has a key (`includeOff`: a saved key counts while switched off, for
     * the admin's "Test connection"). Never send this to a browser.
     */
    async secrets(includeOff = false): Promise<{ meta?: { token: string; testEventCode: string; deskOrders: boolean }; ga4?: { apiSecret: string }; tiktok?: { token: string; testEventCode: string } }> {
        const doc = await load();
        const out: any = {};
        const on = (p: Platform) => includeOff || !!doc[p]?.enabled;
        if (on('meta') && doc.meta?.token) out.meta = { token: doc.meta.token, testEventCode: doc.meta.testEventCode || '', deskOrders: !!doc.meta.deskOrders };
        if (on('ga4') && doc.ga4?.apiSecret) out.ga4 = { apiSecret: doc.ga4.apiSecret };
        if (on('tiktok') && doc.tiktok?.token) out.tiktok = { token: doc.tiktok.token, testEventCode: doc.tiktok.testEventCode || '' };
        return out;
    },
};

export default TrackingService;
