import config from '../../config';
import AppError from '../../utils/AppError';

// ── Pathao Courier merchant API wrapper ──────────────────────────────
// Sign in with the merchant's client id/secret + login (password grant) for a
// bearer token, then create one parcel per order.
//   POST {base}/aladdin/api/v1/issue-token
//   POST {base}/aladdin/api/v1/orders

const cfg = () => config.pathao;

function ensureConfigured(): void {
    const { client_id, client_secret, username, password, store_id } = cfg();
    if (!client_id || !client_secret || !username || !password || !store_id) {
        throw new AppError(
            503,
            'Pathao courier is not set up. Add PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD and PATHAO_STORE_ID to the server .env, then restart.'
        );
    }
}

// The token lasts for days; keep it until shortly before it runs out.
let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
    const { base_url, client_id, client_secret, username, password } = cfg();
    let res: Response;
    try {
        res = await fetch(`${base_url}/aladdin/api/v1/issue-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ client_id, client_secret, username, password, grant_type: 'password' }),
            signal: AbortSignal.timeout(20_000),
        });
    } catch {
        throw new AppError(504, 'Pathao did not answer in time (sign-in). Try again in a minute.');
    }
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.access_token) {
        throw new AppError(502, `Pathao sign-in failed${data?.message ? `: ${data.message}` : ''}`);
    }
    cached = { token: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
    return cached.token;
}

/** "+880 1712-345678" → "01712345678" — Pathao wants the 11-digit local form. */
function localPhone(raw: string): string {
    const digits = String(raw || '').replace(/\D/g, '');
    return digits.startsWith('880') ? digits.slice(2) : digits;
}

export interface PathaoOrderInput {
    merchantOrderId: string;  // our order number, shown on Pathao's side
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    amountToCollect: number;  // 0 for prepaid
    itemQuantity: number;
    /** Parcel weight, kg (Pathao takes 0.5 to 10). */
    itemWeightKg: number;
    /** Pathao city and zone; left out = Pathao reads them from the address. */
    cityId?: number;
    zoneId?: number;
    itemDescription?: string;
    specialInstruction?: string;
}

/* ─── Pathao's city and zone lists (read-only, kept for a day) ─── */

type Place = { id: number; name: string };
const DAY_MS = 24 * 3600e3;
let cityCache: { at: number; list: Place[] } | null = null;
const zoneCache = new Map<number, { at: number; list: Place[] }>();

async function getList(path: string): Promise<any[]> {
    const { base_url } = cfg();
    const res = await fetch(`${base_url}${path}`, {
        headers: { Authorization: `Bearer ${await accessToken()}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
        if (res.status === 401) cached = null;
        throw new AppError(502, `Pathao did not return its area list${data?.message ? `: ${data.message}` : ''}`);
    }
    const list = data?.data?.data ?? data?.data ?? [];
    return Array.isArray(list) ? list : [];
}

async function cities(): Promise<Place[]> {
    if (cityCache && Date.now() - cityCache.at < DAY_MS) return cityCache.list;
    const list = (await getList('/aladdin/api/v1/city-list')).map((c: any) => ({ id: Number(c.city_id), name: String(c.city_name || '') })).filter((c) => c.id);
    cityCache = { at: Date.now(), list };
    return list;
}

async function zones(cityId: number): Promise<Place[]> {
    const hit = zoneCache.get(cityId);
    if (hit && Date.now() - hit.at < DAY_MS) return hit.list;
    const list = (await getList(`/aladdin/api/v1/cities/${cityId}/zone-list`)).map((z: any) => ({ id: Number(z.zone_id), name: String(z.zone_name || '') })).filter((z) => z.id);
    zoneCache.set(cityId, { at: Date.now(), list });
    return list;
}

/** "Cox's Bazar" → "coxsbazar"; old and new spellings meet on the skeleton (no vowels, no h). */
const flat = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const skeleton = (s: string) => flat(s).replace(/[aeiouyh]/g, '').replace(/(.)\1+/g, '$1');
const ALIAS: Record<string, string> = { chattogram: 'chittagong', chittagong: 'chattogram' };

/** The one place whose name matches: exact, then old/new spelling, then a single name that starts with it. */
function pick(list: Place[], name: string): { place?: Place; why?: string } {
    const f = flat(name);
    if (!f) return { why: 'no name on the order' };
    const exact = list.filter((p) => flat(p.name) === f || flat(p.name) === ALIAS[f]);
    if (exact.length === 1) return { place: exact[0] };
    const sk = skeleton(name);
    const bySkeleton = list.filter((p) => skeleton(p.name) === sk);
    if (bySkeleton.length === 1) return { place: bySkeleton[0] };
    const starts = list.filter((p) => flat(p.name).startsWith(f));
    if (starts.length === 1) return { place: starts[0] };
    if (exact.length + bySkeleton.length + starts.length > 1) return { why: `several Pathao areas match "${name}"` };
    return { why: `Pathao has no area named "${name}"` };
}

export type PathaoPlace = { cityId?: number; cityName?: string; zoneId?: number; zoneName?: string; warnings: string[] };

const PathaoService = {
    /**
     * The Pathao city (district) and zone (thana) for an order. When one is not found the
     * env default (PATHAO_CITY_ID / PATHAO_ZONE_ID) is used if set, otherwise Pathao reads
     * the address itself — either way a warning says so, for staff to check.
     */
    async findPlace(district: string, thana: string): Promise<PathaoPlace> {
        ensureConfigured();
        const { city_id, zone_id } = cfg();
        const warnings: string[] = [];
        const out: PathaoPlace = { warnings };
        let cityList: Place[] = [];
        try { cityList = await cities(); } catch (e: any) { warnings.push(`Could not load Pathao's city list (${e?.message || 'error'})`); }
        const city = cityList.length ? pick(cityList, district) : { why: '' };
        if (city.place) { out.cityId = city.place.id; out.cityName = city.place.name; }
        if (out.cityId) {
            let zoneList: Place[] = [];
            try { zoneList = await zones(out.cityId); } catch (e: any) { warnings.push(`Could not load Pathao's zones for ${out.cityName} (${e?.message || 'error'})`); }
            const sameAsDistrict = flat(thana) === flat(district);
            const zone = zoneList.length && thana && !sameAsDistrict ? pick(zoneList, thana) : { why: !thana || sameAsDistrict ? 'the order has no thana' : '' };
            if (zone.place) { out.zoneId = zone.place.id; out.zoneName = zone.place.name; }
            else if (zone.why) warnings.push(`Pathao zone not found: ${zone.why}`);
        } else if (city.why) warnings.push(`Pathao city not found: ${city.why}`);

        if (!out.cityId && city_id) { out.cityId = Number(city_id); out.zoneId = zone_id ? Number(zone_id) : undefined; warnings.push('Sent to the default Pathao city/zone from the server settings — check it in Pathao'); }
        else if (out.cityId && !out.zoneId && zone_id && Number(city_id) === out.cityId) { out.zoneId = Number(zone_id); warnings.push('Sent to the default Pathao zone from the server settings — check it in Pathao'); }
        if (!out.cityId || !out.zoneId) warnings.push('Pathao will read the area from the address — check it in Pathao after sending');
        return out;
    },

    async createOrder(input: PathaoOrderInput) {
        ensureConfigured();
        const { base_url, store_id } = cfg();

        const phone = localPhone(input.recipientPhone);
        if (!/^01\d{9}$/.test(phone)) {
            throw new AppError(400, `Pathao needs an 11-digit mobile number; this order has "${input.recipientPhone}"`);
        }

        const body: Record<string, unknown> = {
            store_id: Number(store_id),
            merchant_order_id: input.merchantOrderId,
            recipient_name: input.recipientName,
            recipient_phone: phone,
            recipient_address: input.recipientAddress,
            delivery_type: 48,          // 48 = normal delivery, 12 = on demand
            item_type: 2,               // 1 = document, 2 = parcel
            item_quantity: Math.max(1, Math.round(input.itemQuantity)),
            item_weight: Math.min(10, Math.max(0.5, Math.round(input.itemWeightKg * 10) / 10)),
            amount_to_collect: Math.round(input.amountToCollect),
            item_description: (input.itemDescription || '').slice(0, 250),
            special_instruction: (input.specialInstruction || '').slice(0, 250),
        };
        if (input.cityId) body.recipient_city = input.cityId;
        if (input.cityId && input.zoneId) body.recipient_zone = input.zoneId;

        const token = await accessToken();
        let res: Response;
        try {
            res = await fetch(`${base_url}/aladdin/api/v1/orders`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify(body),
                signal: AbortSignal.timeout(30_000),
            });
        } catch {
            // No answer: Pathao may or may not have made the parcel.
            throw Object.assign(new AppError(504, 'Pathao did not answer. Check the Pathao panel for this order before trying again — it may already be booked.'), { unsure: true });
        }
        const data: any = await res.json().catch(() => ({}));
        const booked = data?.data;
        if (!res.ok || !booked?.consignment_id) {
            if (res.status === 401) cached = null; // stale token — sign in again next time
            const detail = data?.errors
                ? Object.values(data.errors).flat().join(' ')
                : data?.message;
            throw new AppError(502, `Pathao did not accept the parcel${detail ? `: ${detail}` : ''}`);
        }

        return {
            consignmentId: String(booked.consignment_id),
            status: String(booked.order_status || 'Pending'),
            deliveryFee: Number(booked.delivery_fee) || 0,
        };
    },

    /** Where a parcel is now — GET {base}/aladdin/api/v1/orders/{consignment_id}/info */
    async getStatus(consignmentId: string) {
        ensureConfigured();
        const { base_url } = cfg();
        const token = await accessToken();
        let res: Response;
        try {
            res = await fetch(`${base_url}/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`, {
                headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
                signal: AbortSignal.timeout(20_000),
            });
        } catch {
            throw new AppError(504, 'Pathao did not answer in time (parcel status). Try again in a minute.');
        }
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok || !data?.data) {
            if (res.status === 401) cached = null;
            throw new AppError(502, `Pathao did not return the parcel status${data?.message ? `: ${data.message}` : ''}`);
        }
        const d = data.data;
        const num = (v: unknown) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
        // Pathao's parcel info gives the status; the money fields are read only when it sends them.
        return {
            status: String(d.order_status || ''),
            collected: num(d.collected_amount ?? d.cash_collected ?? d.amount_collected),
            deliveryFee: num(d.delivery_fee),
            codFee: num(d.cod_fee),
        };
    },
};

export default PathaoService;
