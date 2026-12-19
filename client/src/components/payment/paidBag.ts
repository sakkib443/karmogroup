"use client";

/**
 * The bag stays as it is while the customer is on the payment page: nothing is ordered until
 * the money comes, and someone who turns back must find their things. Only when the order is
 * really placed are the ordered lines taken out, here.
 */
import { useCallback, useEffect } from 'react';
import { useAppDispatch } from '@/redux';
import { removeFromCart } from '@/redux/slices/cartSlice';
import { clearAppliedCoupons } from '@/lib/coupons';
import { endCheckoutAttempt } from './gateways';

const KEY = 'karmo_paying_for';

/** Remember which lines of the bag this order is for, before leaving for the payment page. */
export const keepBagUntilPaid = (orderNo: string, lines: string[]) => {
    try { localStorage.setItem(KEY, JSON.stringify({ orderNo, lines })); } catch { /* the bag then simply stays */ }
};

export function useEmptyBag() {
    const dispatch = useAppDispatch();
    return useCallback((lines: string[]) => {
        lines.forEach((id) => dispatch(removeFromCart(id)));
        try {
            localStorage.removeItem('karmogroup_selected_cart');
            sessionStorage.removeItem('karmo_cart_unticked');
            localStorage.removeItem(KEY);
        } catch { /* nothing to clear */ }
        clearAppliedCoupons();
        endCheckoutAttempt();
    }, [dispatch]);
}

/** On the page that says the order is placed: take its lines out of the bag, once. */
export function useBagDone(orderNo: string | undefined, placed: boolean) {
    const empty = useEmptyBag();
    useEffect(() => {
        if (!placed || !orderNo) return;
        try {
            const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (kept?.orderNo === orderNo && Array.isArray(kept.lines)) empty(kept.lines);
        } catch { /* the bag then simply stays */ }
    }, [orderNo, placed, empty]);
}
