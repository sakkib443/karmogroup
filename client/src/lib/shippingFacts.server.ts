/**
 * The delivery facts for the Product schema (Google's "shipping details"), read from the
 * live shipping settings so the schema always says what checkout charges.
 *
 * Only when a fixed charge is switched on in Admin → Shipping: then every order inside Dhaka
 * and outside Dhaka costs one known amount. With weight-based charges the price depends on the
 * basket, so no shipping details are given (Google needs a real amount). Any failure → null.
 */
const API_BASE = process.env.INTERNAL_API_URL
    ? `${process.env.INTERNAL_API_URL}/api`
    : process.env.NEXT_PUBLIC_API_URL?.startsWith('http')
        ? process.env.NEXT_PUBLIC_API_URL
        : 'http://localhost:5000/api';

export type ShippingFacts = { insideDhaka: number; outsideDhaka: number; minDays: number; maxDays: number };

export async function getShippingFacts(): Promise<ShippingFacts | null> {
    try {
        const res = await fetch(`${API_BASE}/shipping/settings`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
        if (!res.ok) return null;
        const s = (await res.json())?.data;
        if (!s?.fixedChargeEnabled) return null;
        const insideDhaka = Number(s.fixedInsideDhakaRate);
        const outsideDhaka = Number(s.fixedOutsideDhakaRate);
        if (!(insideDhaka >= 0) || !(outsideDhaka >= 0)) return null;
        const days = String(s.defaultEstimatedDays || '').match(/(\d+)\s*[-–]\s*(\d+)/);
        const [minDays, maxDays] = days ? [Number(days[1]), Number(days[2])] : [3, 5];
        return { insideDhaka, outsideDhaka, minDays, maxDays };
    } catch {
        return null;
    }
}
