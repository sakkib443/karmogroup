/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from 'react';
import { useValidateCouponMutation } from '@/redux/api/couponApi';
import { type AppliedCoupon, loadAppliedCoupons, saveAppliedCoupons } from '@/lib/coupons';

/** `off` = why a saved coupon gives nothing right now (e.g. the bag fell under its minimum). */
export type LiveCoupon = AppliedCoupon & { off?: string };

/** `category` is the division of a Karmo catalogue line (mattress, foam…), for scoped coupons. */
interface Line { productId: string; price: number; quantity: number; category?: string }

/**
 * The shop's rule: one discount coupon per order, and one free-delivery coupon may go with it.
 * A coupon saved before the rule (or from another tab) past that is switched off, with why.
 */
export function oneDiscountOnly(list: LiveCoupon[]): LiveCoupon[] {
    let discount = false;
    let free = false;
    return list.map((c) => {
        if (c.off) return c;
        if (c.freeShipping) {
            if (free) return { ...c, discount: 0, freeShipping: false, off: 'Only one free-delivery coupon can be used on an order' };
            free = true;
            return c;
        }
        if (discount) return { ...c, discount: 0, off: 'Only one discount coupon can be used on an order (a free-delivery coupon can go with it)' };
        discount = true;
        return c;
    });
}

/**
 * The coupons on the order, with their discount worked out again whenever the chosen items
 * change. The server does its own sum when the order is placed, so a discount remembered from
 * a bigger or smaller bag would show a total the customer is not charged.
 */
export function useLiveCoupons(items: Line[], subtotal: number, phone?: string) {
    const [coupons, setCoupons] = useState<LiveCoupon[]>([]);
    const [validateCoupon] = useValidateCouponMutation();
    // Signed in or a guest: a guest's phone (once it is a full number) counts toward the
    // coupon's per-customer limit.
    const guestPhone = /^01\d{9}$/.test(String(phone || '').replace(/[\s-]/g, '')) ? String(phone).replace(/[\s-]/g, '') : '';

    // Read after the first paint (localStorage is not there on the server).
    useEffect(() => {
        const t = setTimeout(() => setCoupons(oneDiscountOnly(loadAppliedCoupons())), 0);
        return () => clearTimeout(t);
    }, []);

    const save = (list: LiveCoupon[]) => {
        setCoupons(list);
        saveAppliedCoupons(list);
    };

    const codes = coupons.map((c) => c.code).join(',');
    const lines = items.map((i) => ({ product: i.productId, price: i.price, quantity: i.quantity, ...(i.category ? { division: i.category } : {}) }));
    const signature = JSON.stringify(lines);

    useEffect(() => {
        if (!codes || subtotal <= 0) return;
        let stale = false;
        const timer = setTimeout(async () => {
            const fresh = await Promise.all(loadAppliedCoupons().map(async (c): Promise<LiveCoupon> => {
                try {
                    const { data } = await validateCoupon({ code: c.code, orderAmount: subtotal, items: lines, ...(guestPhone ? { phone: guestPhone } : {}) }).unwrap();
                    return { code: c.code, discount: data?.discount ?? 0, freeShipping: Boolean(data?.freeShipping), message: c.message };
                } catch (err: any) {
                    // Only a clear "no" from the shop switches a coupon off, not a lost connection.
                    if (err?.status !== 400 && err?.status !== 404) return c;
                    return { code: c.code, discount: 0, freeShipping: false, off: err?.data?.message || 'Not valid for this order' };
                }
            }));
            if (!stale) save(oneDiscountOnly(fresh));
        }, 350);
        return () => { stale = true; clearTimeout(timer); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [codes, signature, subtotal, guestPhone]);

    return { coupons, save };
}
