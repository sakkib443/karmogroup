/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from 'react';
import { useAppSelector } from '@/redux';
import { useValidateCouponMutation } from '@/redux/api/couponApi';
import { type AppliedCoupon, loadAppliedCoupons, saveAppliedCoupons } from '@/lib/coupons';

/** `off` = why a saved coupon gives nothing right now (e.g. the bag fell under its minimum). */
export type LiveCoupon = AppliedCoupon & { off?: string };

interface Line { productId: string; price: number; quantity: number }

/**
 * The coupons on the order, with their discount worked out again whenever the chosen items
 * change. The server does its own sum when the order is placed, so a discount remembered from
 * a bigger or smaller bag would show a total the customer is not charged.
 */
export function useLiveCoupons(items: Line[], subtotal: number) {
    const [coupons, setCoupons] = useState<LiveCoupon[]>([]);
    const [validateCoupon] = useValidateCouponMutation();
    const { isAuthenticated } = useAppSelector((s) => s.auth); // the check needs a login

    useEffect(() => { setCoupons(loadAppliedCoupons()); }, []);

    const save = (list: LiveCoupon[]) => {
        setCoupons(list);
        saveAppliedCoupons(list);
    };

    const codes = coupons.map((c) => c.code).join(',');
    const lines = items.map((i) => ({ product: i.productId, price: i.price, quantity: i.quantity }));
    const signature = JSON.stringify(lines);

    useEffect(() => {
        if (!codes || subtotal <= 0 || !isAuthenticated) return;
        let stale = false;
        const timer = setTimeout(async () => {
            const fresh = await Promise.all(loadAppliedCoupons().map(async (c): Promise<LiveCoupon> => {
                try {
                    const { data } = await validateCoupon({ code: c.code, orderAmount: subtotal, items: lines }).unwrap();
                    return { code: c.code, discount: data?.discount ?? 0, freeShipping: Boolean(data?.freeShipping), message: c.message };
                } catch (err: any) {
                    // Only a clear "no" from the shop switches a coupon off, not a lost connection.
                    if (err?.status !== 400 && err?.status !== 404) return c;
                    return { code: c.code, discount: 0, freeShipping: false, off: err?.data?.message || 'Not valid for this order' };
                }
            }));
            if (!stale) save(fresh);
        }, 350);
        return () => { stale = true; clearTimeout(timer); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [codes, signature, subtotal, isAuthenticated]);

    return { coupons, save };
}
