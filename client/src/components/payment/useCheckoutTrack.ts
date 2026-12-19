"use client";

/**
 * Tells the server who is at the checkout and what they typed, so staff can call someone who
 * did not finish (Incomplete orders in the admin panel). Best effort: it never slows or stops
 * a checkout, and staff trying the shop are left out.
 */
import { useEffect, useRef } from 'react';
import { API_URL, API_CONFIGURED } from '@/config/api';
import { deviceId } from './gateways';

export interface CheckoutNow {
    name: string; phone: string; email: string; address: string; area: string; city: string; method: string; total: number;
    items: { name: string; image?: string; size?: string; color?: string; quantity: number; price: number }[];
}

export function useCheckoutTrack(now: CheckoutNow, on: boolean) {
    const latest = useRef(now);
    const sent = useRef('');
    useEffect(() => { latest.current = now; });

    const body = JSON.stringify(now);
    useEffect(() => {
        if (!on || !API_CONFIGURED) return;
        const send = (type: 'visit' | 'details') => {
            const device = deviceId();
            const text = JSON.stringify(latest.current);
            if (!device || (type === 'details' && text === sent.current)) return;
            sent.current = text;
            fetch(`${API_URL}/checkouts/track`, {
                method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ type, device, ...latest.current }),
            }).catch(() => {});
        };
        const first = !sent.current;
        const timer = setTimeout(() => send(first ? 'visit' : 'details'), first ? 1200 : 1500);
        // Leaving with something just typed: send it now.
        const onHide = () => { if (document.visibilityState === 'hidden' && sent.current) send('details'); };
        document.addEventListener('visibilitychange', onHide);
        return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onHide); };
    }, [body, on]);
}
