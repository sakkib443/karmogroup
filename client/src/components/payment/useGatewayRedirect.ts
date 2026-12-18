/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useInitPaymentMutation, useRetryPaymentMutation } from '@/redux/api/paymentApi';

/**
 * Starts (or restarts) a payment and hands the browser to the gateway.
 * `txnId` retries that attempt and works without a login; `orderId` starts a first one.
 */
export function useGatewayRedirect({ txnId, orderId }: { txnId?: string; orderId?: string }) {
    const [initPayment] = useInitPaymentMutation();
    const [retryPayment] = useRetryPaymentMutation();
    const [going, setGoing] = useState(''); // the method being opened

    // Coming back with the browser's Back button can restore the page as it was left,
    // spinner and all. Load it fresh instead.
    useEffect(() => {
        const onShow = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
        window.addEventListener('pageshow', onShow);
        return () => window.removeEventListener('pageshow', onShow);
    }, []);

    const pay = async (method: string) => {
        if (going) return;
        setGoing(method);
        try {
            const res = txnId
                ? await retryPayment({ transactionId: txnId, method }).unwrap()
                : await initPayment({ orderId, method }).unwrap();
            const url = res?.data?.redirectUrl;
            if (!url) throw new Error('no redirect');
            window.location.href = url;
        } catch (err: any) {
            toast.error(err?.data?.message || 'We could not open the payment page. Please try again in a moment.', { duration: 6000 });
            setGoing('');
        }
    };

    return { pay, going };
}
