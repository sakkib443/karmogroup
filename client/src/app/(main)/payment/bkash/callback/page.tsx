/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { LuCircleAlert } from 'react-icons/lu';
import { useExecuteBkashMutation } from '@/redux/api/paymentApi';
import ResultShell, { OrderLinks } from '@/components/payment/ResultShell';

/** Where each answer goes. 'pending' lands on success, which keeps asking until bKash is sure. */
const LANDING: Record<string, string> = { success: 'success', pending: 'success', failed: 'fail', cancelled: 'cancel' };

/**
 * bKash sends the customer back here with ?paymentID=...&status=success|failure|cancel. We always
 * run the execute step, also after a cancel, so the attempt is recorded, then go to the result page.
 */
const BkashCallbackInner = () => {
    const params = useSearchParams();
    const router = useRouter();
    const [executeBkash] = useExecuteBkashMutation();
    const [problem, setProblem] = useState('');
    const ran = useRef(false);
    const paymentID = params.get('paymentID') || '';

    const execute = async () => {
        setProblem('');
        try {
            const status = (params.get('status') || '').toLowerCase() || undefined;
            const res = await executeBkash({ paymentID, status }).unwrap();
            const { transactionId, status: result } = res?.data || {};
            const page = LANDING[result] || 'fail';
            router.replace(`/payment/${page}${transactionId ? `?txn=${encodeURIComponent(transactionId)}` : ''}`);
        } catch (err: any) {
            setProblem(err?.status === 404
                ? 'We could not find this bKash payment. Open your order to see if it is paid.'
                : 'We could not reach bKash to confirm the payment. Please check again before paying a second time.');
        }
    };

    useEffect(() => {
        if (ran.current) return;
        ran.current = true;
        if (paymentID) execute();
        else setProblem('This link has no bKash payment in it. Open your order to see if it is paid.');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!problem) {
        return (
            <ResultShell eyebrow="Karmo · Payment" title="Checking your" accent="payment" heading="Confirming with bKash…"
                icon={<span className="inline-block h-9 w-9 animate-spin rounded-full border-4 border-ink/10 border-t-[#E2136E]" />}>
                <p>Please stay on this page, it only takes a moment.</p>
            </ResultShell>
        );
    }
    return (
        <ResultShell eyebrow="Karmo · Payment" title="Payment" accent="not confirmed yet" tone="wait" icon={<LuCircleAlert size={38} />} heading="Your bKash payment is not confirmed yet"
            footer={
                <div className="space-y-3">
                    {paymentID ? (
                        <button type="button" onClick={execute} className="h-12 w-full rounded-sm bg-brand text-[12px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-dark">Check again</button>
                    ) : null}
                    <OrderLinks strong={!paymentID} />
                </div>
            }>
            <p>{problem}</p>
        </ResultShell>
    );
};

export default function BkashCallbackPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
            <BkashCallbackInner />
        </Suspense>
    );
}
