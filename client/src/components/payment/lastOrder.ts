/**
 * What was just ordered, kept in this browser tab only, so the page after checkout (and after
 * the payment gateway) can show it. Nothing is fetched by order number: a guest's address
 * must not be readable by anyone who guesses one.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'karmo_last_order';

export interface LastOrder {
    orderNo: string;
    /** id and category are for the shop's tracking (Purchase); older saved copies have neither. */
    items: { id?: string; category?: string; name: string; image?: string; detail?: string; quantity: number; price: number }[];
    subtotal: number;
    discount: number;
    delivery: number;
    total: number;
    method: string;
    days?: string;
    to: { name: string; phone: string; address: string; area?: string; city: string };
}

export const saveLastOrder = (o: LastOrder) => {
    try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch { /* the page then shows only the number */ }
};

/** For looking at the page without ordering: /checkout/success?order=SAMPLE&method=cod, not on the live site. */
const SAMPLE: LastOrder = {
    orderNo: 'SAMPLE',
    items: [
        { name: 'Karmo 1965 Premium Sofa Foam', image: '/pages/foam/furniture/products/karmo-1965-premium-sofa-foam.webp', detail: '78 × 24 × 4 inch', quantity: 2, price: 4200 },
        { name: 'Karmo 280 Semi Rubber Foam', image: '/pages/foam/furniture/products/karmo-280-semi-rubber-foam-set-v11.webp', detail: '72 × 24 × 3 inch', quantity: 1, price: 3100 },
    ],
    subtotal: 11500, discount: 0, delivery: 200, total: 11700, method: 'cod', days: '3-5 days',
    to: { name: 'Rahim Uddin', phone: '01700000000', address: 'House 12, Road 4', area: 'Mirpur', city: 'Dhaka' },
};

const never = () => () => {};
const read = () => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } };

/** The saved order, only when it is the one this page is about. */
export function useLastOrder(orderNo?: string): LastOrder | null {
    const raw = useSyncExternalStore(never, read, () => '');
    if (!orderNo) return null;
    if (process.env.NODE_ENV !== 'production' && orderNo === 'SAMPLE') return SAMPLE;
    try {
        const o = JSON.parse(raw) as LastOrder;
        return o?.orderNo === orderNo && Array.isArray(o.items) ? o : null;
    } catch {
        return null;
    }
}
