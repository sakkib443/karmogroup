"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import { useAppDispatch, useAppSelector } from '@/redux';
import { setPrices, type CartItem } from '@/redux/slices/cartSlice';
import { getDisplayPrice } from '@/utils/offerPrice';

const isDbProduct = (id: string) => /^[a-f0-9]{24}$/i.test(id || '');
const same = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/** Today's price of each line, by the same rules the order is charged by. Lines that cannot be told are left out. */
async function pricesNow(items: CartItem[]): Promise<{ id: string; price: number; mrp: number }[]> {
    const own = items.filter((i) => isDbProduct(i.productId));
    const catalogue = items.filter((i) => !isDbProduct(i.productId));
    const [fromShop, fromCatalogue] = await Promise.all([
        (async () => {
            if (!own.length) return [];
            const ids = [...new Set(own.map((i) => i.productId))].join(',');
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/products?ids=${ids}&limit=100`);
            const products: any[] = res.ok ? (await res.json())?.data || [] : [];
            return own.flatMap((i) => {
                const p = products.find((x) => String(x._id) === i.productId);
                if (!p) return [];
                const v = p.variants?.length ? p.variants.find((x: any) => same(x.color, i.color) && same(x.size, i.size)) : null;
                if (p.variants?.length && !v) return [];
                const now = getDisplayPrice(v ? { price: v.price, originalPrice: v.originalPrice, offerStartDate: p.offerStartDate, offerEndDate: p.offerEndDate } : p);
                return [{ id: i.id, price: now.currentPrice, mrp: now.originalPrice || now.currentPrice }];
            });
        })().catch(() => []),
        (async () => {
            if (!catalogue.length) return [];
            const lines = catalogue.map((i) => ({ slug: i.productId, division: i.category, dims: i.dims, size: i.size, option: i.option }));
            const res = await fetch('/api/catalogue-quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) });
            const quotes: any[] = res.ok ? (await res.json())?.lines || [] : [];
            return catalogue.flatMap((i, n) => (quotes[n]?.ok && quotes[n].unit > 0 ? [{ id: i.id, price: Math.round(quotes[n].unit), mrp: Math.round(quotes[n].mrp || quotes[n].unit) }] : []));
        })().catch(() => []),
    ]);
    return [...fromShop, ...fromCatalogue].filter((p) => p.price > 0);
}

/**
 * A bag may be days old. On the bag and the checkout its prices are brought up to date once, so the
 * customer sees what will be charged instead of being turned away at "Place order".
 */
export function useFreshPrices() {
    const dispatch = useAppDispatch();
    const items = useAppSelector((s: any) => s.cart.items) as CartItem[];
    const asked = useRef('');
    const key = items.map((i) => i.id).sort().join('|');
    useEffect(() => {
        if (!key || asked.current === key) return;
        asked.current = key;
        pricesNow(items).then((now) => {
            const moved = now.filter((n) => { const i = items.find((x) => x.id === n.id); return i && Math.abs(i.price - n.price) > 1; });
            if (!moved.length) return;
            dispatch(setPrices(moved));
            toast(moved.length === 1 ? 'A price has changed. Your bag now shows today’s price.' : 'Some prices have changed. Your bag now shows today’s prices.', { duration: 6000 });
        });
    }, [key, items, dispatch]);
}
