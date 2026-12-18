"use client";

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { OrderPlaced, PaymentNotStarted } from '@/components/payment/OrderResult';

/** ?order=KRM-0001&id=<order _id>, plus pay=failed&method= when the gateway page could not be opened. */
function SuccessInner() {
    const params = useSearchParams();
    // Only things that look like our own references are put on the page.
    const take = (name: string, ok: RegExp) => { const v = params.get(name) || ''; return ok.test(v) ? v : undefined; };
    const orderNo = take('order', /^[A-Za-z0-9#-]{3,30}$/);
    const id = take('id', /^[a-f0-9]{24}$/i);
    const method = take('method', /^(bkash|nagad|rocket|sslcommerz|cod)$/);

    if (params.get('pay') === 'failed' && id) return <PaymentNotStarted id={id} orderNo={orderNo} method={method} />;
    return <OrderPlaced id={id} orderNo={orderNo} cod={method === 'cod'} />;
}

export default function CheckoutSuccessPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
            <SuccessInner />
        </Suspense>
    );
}
