import { memo } from '../../utils/memo';
import AppError from '../../utils/AppError';
import { DISTRICT_NAMES, DHAKA_AREAS } from '../order/order.places';
import { ShippingZone, ShippingRate, ShippingSettings, IShippingSettings } from './shipping.model';

export type FreeReason = 'product' | 'coupon' | 'threshold' | 'quantity' | null;
export type DeliveryArea = 'inside_dhaka' | 'outside_dhaka';

/** What is being sent: the weighed goods, and the mattresses that go at a flat rate. */
export interface Parcel {
    weightKg: number;
    mattresses: number;
}

/** Pathao's quoted rates (BDT), inside and outside Dhaka (Pathao proposal, 31 Dec 2026). Dhaka suburbs pay the outside rate. */
type Rates = { to500g: number; to1kg: number; to2kg: number; perExtraKg: number };
const WEIGHT_RATES: Record<DeliveryArea, Rates> = {
    inside_dhaka: { to500g: 60, to1kg: 70, to2kg: 90, perExtraKg: 15 },
    outside_dhaka: { to500g: 110, to1kg: 130, to2kg: 150, perExtraKg: 20 },
};

/** Pathao's "Dhaka Suburbs": Gazipur and Narayanganj, and the outer thanas of Dhaka district. Charged as outside Dhaka. */
const SUBURB_DISTRICTS = ['gazipur', 'narayanganj', 'গাজীপুর', 'নারায়ণগঞ্জ'];
const SUBURB_THANAS = ['savar', 'ashulia', 'keraniganj', 'dhamrai', 'nawabganj', 'dohar', 'tongi', 'fatullah', 'siddhirganj', 'rupganj', 'sonargaon', 'kaliakair', 'kaliganj', 'kapasia', 'sreepur', 'araihazar', 'bandar'];
/** The district box or the thana / address names a Dhaka suburb. */
export function isDhakaSuburb(city?: string, place?: string): boolean {
    const word = (text: string, w: string) => new RegExp(`(^|[^a-z\u0980-\u09ff])${w}($|[^a-z\u0980-\u09ff])`, 'i').test(text);
    const c = String(city || '').toLowerCase();
    const p = String(place || '').toLowerCase();
    if (SUBURB_DISTRICTS.some((d) => word(c, d) || word(p, d))) return true;
    return SUBURB_THANAS.some((t) => word(p, t) || word(c, t));
}
/** Each mattress, anywhere in Bangladesh. */
const MATTRESS_RATE = 1000;

/** The delivery charge of a parcel. A part of a kilo over 2 kg counts as a full kilo. */
export function parcelCharge(area: DeliveryArea, { weightKg, mattresses }: Parcel, suburb = false): number {
    const r = WEIGHT_RATES[suburb ? 'outside_dhaka' : area];
    const kg = Math.max(0, weightKg);
    let byWeight = 0;
    if (kg > 2) byWeight = r.to2kg + Math.ceil(kg - 2) * r.perExtraKg;
    else if (kg > 1) byWeight = r.to2kg;
    else if (kg > 0.5) byWeight = r.to1kg;
    else if (kg > 0) byWeight = r.to500g;
    return byWeight + mattresses * MATTRESS_RATE;
}

/** The one charge per order for an area, or null when the admin has fixed charges off. */
export const fixedCharge = (settings: IShippingSettings | null, area: DeliveryArea): number | null => {
    if (settings?.fixedChargeEnabled === false) return null;
    return Math.max(0, Math.round(area === 'inside_dhaka' ? settings?.fixedInsideDhakaRate ?? 200 : settings?.fixedOutsideDhakaRate ?? 500));
};

/**
 * With fixed charges on, an order that is weighed pays Pathao's rates: each mattress 1000 anywhere
 * in Bangladesh, and the other goods (foam, pillows, comforters…) by the weight table. The fixed
 * charge for the area is left for an order with nothing to weigh. Null when fixed charges are off.
 */
export const fixedModeCharge = (settings: IShippingSettings | null, area: DeliveryArea, parcel?: Parcel): number | null => {
    const fixed = fixedCharge(settings, area);
    if (fixed === null) return null;
    return parcel && (parcel.mattresses > 0 || parcel.weightKg > 0) ? parcelCharge(area, parcel) : fixed;
};

/** "Dhaka Road, Khulna" is Khulna: of several districts named in the city box, the last one. */
function lastDistrict(city: string): string {
    const text = city.toLowerCase();
    let at = -1; let name = '';
    for (const d of DISTRICT_NAMES) {
        const i = text.lastIndexOf(d.toLowerCase());
        if (i > at) { at = i; name = d; }
    }
    return name;
}

const lettersOf = (s: string) => s.toLowerCase().replace(/[^a-z\u0980-\u09ff]/g, '');
const DHAKA_AREA_SET = new Set(DHAKA_AREAS.map(lettersOf));

/**
 * The area of a website order: always read from its own address, never from what the browser
 * says, so nobody outside Dhaka can pay the Dhaka charge. This is the ONE place that decides
 * inside / outside Dhaka: the checkout page asks it too (POST /shipping/quote with the city),
 * so the charge the customer sees is the charge of the order.
 *   1. a district named in the district box (of several, the last one);
 *   2. else a part of Dhaka written there on its own ("Mirpur", "Uttara");
 *   3. else whatever is written there; nothing there: the thana and the address.
 */
export function areaOfAddress(a: { city?: string; area?: string; address?: string } | undefined): DeliveryArea {
    const city = String(a?.city || '').trim();
    const district = lastDistrict(city);
    if (isDhakaSuburb(city, `${a?.area || ''} ${a?.address || ''}`)) return 'outside_dhaka';
    if (!district && DHAKA_AREA_SET.has(lettersOf(city))) return 'inside_dhaka';
    return resolveArea(undefined, district || city || `${a?.area || ''} ${a?.address || ''}`.trim());
}

/**
 * The district box says Dhaka, but the thana or the address names another district: the charge
 * follows the district box, so staff are told to ask on the confirmation call. Null when nothing
 * looks wrong. ("Mymensingh Road" in a Dhaka address is a false alarm, and harmless.)
 */
export function otherDistrictIn(a: { city?: string; area?: string; address?: string } | undefined): string | null {
    if (areaOfAddress(a) !== 'inside_dhaka') return null;
    const named = lastDistrict(`${a?.area || ''} ${a?.address || ''}`);
    return named && !['dhaka', 'ঢাকা'].includes(named.toLowerCase()) ? named : null;
}

/** The picked area, else read from the city typed; nothing typed yet counts as inside Dhaka. */
export function resolveArea(area?: string, city?: string): DeliveryArea {
    if (area === 'inside_dhaka' || area === 'outside_dhaka') return area;
    const c = (city || '').trim().toLowerCase();
    return !c || c.includes('dhaka') || c.includes('ঢাকা') ? 'inside_dhaka' : 'outside_dhaka';
}

export interface ShippingQuoteInput {
    city?: string;
    /** The thana and address, to tell a Dhaka suburb (weight table only). */
    place?: string;
    /** Inside / outside Dhaka, picked at checkout. */
    area?: string;
    /** When given, the charge comes from the weight table, not the zones. */
    parcel?: Parcel;
    subtotal?: number;
    // Per-item free-delivery flags (from Product.shippingConfig.freeShipping).
    items?: { freeShipping?: boolean }[];
    // Total item quantity in the cart/order (for quantity-based free shipping).
    totalQuantity?: number;
    // Resolved upstream from a free_shipping coupon.
    couponFreeShipping?: boolean;
}

export interface ShippingQuoteResult {
    shippingCost: number;
    estimatedDays: string;
    freeShipping: boolean;
    freeReason: FreeReason;
}

// ── Settings singleton (admin-tunable; self-seeds defaults on first read) ──
const keptSettings = memo(30_000, async () => {
    const saved = await ShippingSettings.findOne({ _key: 'main' });
    if (saved) return saved as IShippingSettings;
    // Upsert keeps a single 'main' doc and applies schema defaults on insert.
    return await ShippingSettings.findOneAndUpdate(
        { _key: 'main' },
        { $setOnInsert: { _key: 'main' } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
    ) as IShippingSettings;
});
/** Read for every cart and order, so kept for half a minute; a save shows at once. */
export const getSettings = (): Promise<IShippingSettings> => keptSettings.get();

export async function updateSettings(payload: Partial<IShippingSettings>): Promise<IShippingSettings> {
    const allowed: (keyof IShippingSettings)[] = [
        'fixedChargeEnabled', 'fixedInsideDhakaRate', 'fixedOutsideDhakaRate',
        'freeShippingThreshold', 'freeShippingByThresholdEnabled',
        'defaultInsideDhakaRate', 'defaultOutsideDhakaRate', 'defaultEstimatedDays',
        'quantityFreeShippingEnabled', 'minItemsForFreeShipping',
        'defaultCommissionRate',
    ];
    const $set: any = {};
    for (const k of allowed) {
        const v: any = payload[k];
        if (v === undefined) continue;
        if (typeof v !== 'boolean' && k !== 'defaultEstimatedDays' && !(Number.isFinite(Number(v)) && Number(v) >= 0)) throw new AppError(400, 'A delivery charge cannot be below 0');
        $set[k] = v;
    }
    const saved = await ShippingSettings.findOneAndUpdate(
        { _key: 'main' },
        { $set, $setOnInsert: { _key: 'main' } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
    ) as IShippingSettings;
    keptSettings.clear();
    return saved;
}

/**
 * Authoritative, customer-facing shipping-cost computation. Never throws.
 *
 * Free-shipping resolution order (first match wins → cost 0):
 *   1. Product free delivery — EVERY checked-out item is free-delivery.
 *   2. Free-shipping coupon — couponFreeShipping passed in.
 *   3. Subtotal threshold — enabled AND subtotal >= threshold.
 *   4. Quantity threshold — enabled AND totalQuantity >= minItems.
 * With fixed charges on (Admin → Shipping → Settings), 3 and 4 do not apply and the order
 * costs the one amount set for its area.
 * Otherwise: with a parcel, the weight table; without one, zone match by city →
 * rate.price (honoring the rate's freeShippingMinimum); else default flat
 * (inside/outside Dhaka) from settings.
 */
export async function computeShippingCost(
    { city, place, area, parcel, subtotal, items, totalQuantity, couponFreeShipping }: ShippingQuoteInput,
): Promise<ShippingQuoteResult> {
    const sub = Number(subtotal) || 0;
    const cityStr = (city || '').toString().trim().toLowerCase();

    let settings: IShippingSettings | null = null;
    try {
        settings = await getSettings();
    } catch {
        settings = null; // fall back to hardcoded defaults below — never throw
    }
    const threshold = settings?.freeShippingThreshold ?? 5000;
    const thresholdEnabled = settings?.freeShippingByThresholdEnabled ?? true;
    const insideRate = settings?.defaultInsideDhakaRate ?? 60;
    const outsideRate = settings?.defaultOutsideDhakaRate ?? 120;
    const defaultDays = settings?.defaultEstimatedDays || '3-5 days';
    const qtyEnabled = settings?.quantityFreeShippingEnabled ?? false;
    const minItems = settings?.minItemsForFreeShipping ?? 0;

    const free = (reason: FreeReason): ShippingQuoteResult =>
        ({ shippingCost: 0, estimatedDays: defaultDays, freeShipping: true, freeReason: reason });

    // 1) Every item is free-delivery (per-order shipping → all-or-nothing).
    if (Array.isArray(items) && items.length > 0 && items.every((i) => i?.freeShipping === true)) {
        return free('product');
    }

    // 2) Free-shipping coupon.
    if (couponFreeShipping) return free('coupon');

    // The fixed charge for the area (a Dhaka suburb counts as outside Dhaka).
    const where: DeliveryArea = area === 'inside_dhaka' || area === 'outside_dhaka' ? area
        : isDhakaSuburb(city, place) ? 'outside_dhaka' : resolveArea(undefined, city);
    const fixed = fixedModeCharge(settings, where, parcel);
    if (fixed !== null) return { shippingCost: fixed, estimatedDays: defaultDays, freeShipping: false, freeReason: null };

    // 3) Subtotal threshold.
    if (thresholdEnabled && threshold > 0 && sub >= threshold) return free('threshold');

    // 4) Quantity threshold.
    if (qtyEnabled && minItems > 0 && Number(totalQuantity || 0) >= minItems) return free('quantity');

    // 5) The weight table.
    if (parcel) {
        return {
            shippingCost: parcelCharge(where, parcel),
            estimatedDays: defaultDays,
            freeShipping: false,
            freeReason: null,
        };
    }

    // 6) Zone match → paid rate (with optional per-zone free minimum).
    if (cityStr) {
        try {
            const zones = await ShippingZone.find({ isActive: true });
            const matchedZone = zones.find((z) => {
                const nameMatch = (z.name || '').toLowerCase().includes(cityStr)
                    || cityStr.includes((z.name || '').toLowerCase());
                const regionMatch = (z.regions || []).some((r) => {
                    const rl = (r || '').toLowerCase();
                    return rl && (rl.includes(cityStr) || cityStr.includes(rl));
                });
                return Boolean((z.name && nameMatch) || regionMatch);
            });

            if (matchedZone) {
                const rate = await ShippingRate.findOne({ zone: matchedZone._id, isActive: true }).sort('price');
                if (rate && typeof rate.price === 'number') {
                    const rateFreeMin = (rate as any).freeShippingMinimum || 0;
                    if (rateFreeMin > 0 && sub >= rateFreeMin) {
                        return { shippingCost: 0, estimatedDays: rate.estimatedDays || defaultDays, freeShipping: true, freeReason: 'threshold' };
                    }
                    return {
                        shippingCost: rate.price,
                        estimatedDays: rate.estimatedDays || defaultDays,
                        freeShipping: false,
                        freeReason: null,
                    };
                }
            }
        } catch {
            // Swallow DB errors → fall through to the default flat rate. Never throw.
        }
    }

    // 7) Default flat rate.
    // "Dhaka" typed in English or Bangla.
    const isDhaka = cityStr.includes('dhaka') || cityStr.includes('ঢাকা');
    return {
        shippingCost: isDhaka ? insideRate : outsideRate,
        estimatedDays: defaultDays,
        freeShipping: false,
        freeReason: null,
    };
}

export default { computeShippingCost, getSettings, updateSettings };
