"use client";

import { useEffect, useRef } from 'react';
import { trackPurchase } from '@/lib/marketing';
import { useLastOrder } from './lastOrder';

/**
 * The order is placed: sends Purchase (paid online) or OrderPlaced (cash, "send money") once per order (trackPurchase remembers
 * it for the tab, so a reload does not count it again).
 *
 * The products and amounts come from what this tab saved at checkout (lastOrder). An order
 * that was not placed from this tab is not sent from here: the server will send it
 * (server-side tracking). `fallbackTotal` covers a tab that lost its saved copy.
 */
export function useTrackPurchase(orderNo: string | undefined, fallbackTotal?: number, kind: 'purchase' | 'order_placed' = 'purchase') {
    const last = useLastOrder(orderNo);
    // useLastOrder gives a fresh object every render: run the effect only when the order
    // itself changes, reading the latest copy from a ref.
    const lastRef = useRef(last);
    useEffect(() => { lastRef.current = last; });
    const lastKey = last ? `${last.orderNo}:${last.total}` : '';
    useEffect(() => {
        const last = lastRef.current;
        if (!orderNo || orderNo === 'SAMPLE') return;
        if (!last && !(Number(fallbackTotal) > 0)) return;
        const items = (last?.items || []).map((i) => ({
            id: i.id || i.name,
            name: i.name,
            price: Number(i.price) || 0,
            quantity: Number(i.quantity) || 1,
            ...(i.category ? { category: i.category } : {}),
        }));
        trackPurchase({ id: orderNo, value: last ? Number(last.total) || 0 : Number(fallbackTotal) || 0, shipping: last ? Number(last.delivery) || 0 : undefined }, items, kind);
    }, [orderNo, lastKey, fallbackTotal, kind]);
}
