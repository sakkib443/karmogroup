/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { LuCircleX, LuClock, LuSlash, LuRotateCcw, LuCircleAlert } from 'react-icons/lu';
import { useVerifyPaymentQuery } from '@/redux/api/paymentApi';
import { tk } from '@/components/karmo/shop/ShopChrome';
import ResultShell, { NoOrderLinks, OrderLinks } from './ResultShell';
import PayChoices from './PayChoices';
import OrderDetails from './OrderDetails';
import { brandOf, CLOSED_ORDER } from './gateways';
import { useBagDone } from './paidBag';
import { useTrackPurchase } from './useTrackPurchase';

export type Landing = 'success' | 'fail' | 'cancel';

const POLL_MS = 3000;
const MAX_POLLS = 8;

const Spinner = () => <span className="inline-block h-9 w-9 animate-spin rounded-full border-4 border-ink/10 border-t-brand" />;

/**
 * One page for /payment/success, /fail and /cancel. The address only says how the gateway
 * sent the customer back; what is shown comes from the server's own record (/verify).
 */
function PaymentResultInner({ landing }: { landing: Landing }) {
    const txn = useSearchParams().get('txn') || '';
    const [polls, setPolls] = useState(0);
    const [polling, setPolling] = useState(false);

    const { data, isLoading, isFetching, isError, refetch, fulfilledTimeStamp } = useVerifyPaymentQuery(txn, {
        skip: !txn,
        refetchOnMountOrArgChange: true,
        pollingInterval: polling ? POLL_MS : 0,
    });

    const t = data?.data?.transaction;
    const order = data?.data?.order;
    const orderPaid = (data?.data?.orderPaymentStatus || order?.paymentStatus) === 'paid';
    const closed = CLOSED_ORDER.includes(order?.status);
    // Not an order yet: it is placed when the payment is confirmed, or with cash on delivery.
    const unplaced = order?.status === 'incomplete';
    const waiting = !orderPaid && (t?.status === 'pending' || t?.status === 'initiated');

    // The bank's own message can land a few seconds after the customer does.
    useEffect(() => { if (fulfilledTimeStamp) setPolls((n) => n + 1); }, [fulfilledTimeStamp]);
    useEffect(() => { setPolling(waiting && polls < MAX_POLLS); }, [waiting, polls]);

    const orderNo: string | undefined = order?.orderId;
    useBagDone(orderNo, Boolean(order) && !unplaced);
    // Purchase for Meta, TikTok and GA4, once the gateway has confirmed the money (not demo payments).
    useTrackPurchase(orderPaid && !unplaced && !t?.demo ? orderNo : undefined, Number(order?.total) || undefined);
    const links = (strong: boolean) => unplaced ? <NoOrderLinks /> : <OrderLinks id={order?._id} orderNo={orderNo} strong={strong} />;
    const rows = (status: string): [string, React.ReactNode][] => [
        ['Order number', unplaced ? undefined : orderNo],
        ['Amount', t?.amount != null ? tk(t.amount) : undefined],
        ['Method', t?.method ? brandOf(t.method).name : undefined],
        ['Payment', status],
        ['Transaction ID', t?.status === 'success' && t?.gatewayTxnId ? <span className="break-all font-mono text-xs">{t.gatewayTxnId}</span> : undefined],
    ];
    const demoNote = t?.demo ? 'No real money was taken.' : undefined;

    if (isLoading || (isFetching && !data)) {
        return <ResultShell icon={<Spinner />} heading="One moment…"><p>We are checking your payment.</p></ResultShell>;
    }

    // No reference, or the server could not be asked: say exactly that and claim nothing.
    if (!t) {
        return (
            <ResultShell icon={<LuCircleAlert size={38} />} heading="We could not check this payment"
                footer={
                    <div className="space-y-3">
                        {isError && txn ? (
                            <button type="button" onClick={() => refetch()} disabled={isFetching} className="h-12 w-full rounded-sm bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60">
                                {isFetching ? 'Checking…' : 'Check again'}
                            </button>
                        ) : null}
                        {links(!(isError && txn))}
                    </div>
                }>
                <p>{txn ? 'Please check again before paying a second time. Your order is placed as soon as the payment is confirmed.' : 'This link has no payment reference. Open your order to see if it is paid.'}</p>
            </ResultShell>
        );
    }

    if (t.status === 'refunded') {
        return (
            <ResultShell icon={<LuRotateCcw size={36} />} heading="This payment was refunded" rows={rows('Refunded')} demo={demoNote} footer={links(true)}>
                <p>The money goes back to the account you paid from. It can take a few working days to show.</p>
            </ResultShell>
        );
    }

    if (t.status === 'success') {
        return (
            <ResultShell tone="done" heading={t.demo ? 'Demo payment complete' : 'Thank you, your payment is in'} orderNo={orderNo} rows={rows('Paid').slice(1)} demo={demoNote} footer={links(true)}
                details={closed ? undefined : <OrderDetails orderNo={orderNo} method={t.method} paid />}>
                {closed
                    ? <p>This order was already closed when the payment came in. Please call us and we will sort it out.</p>
                    : <p>Your order is placed and {t.demo ? 'marked as paid for this demo' : 'paid'}. Our team will call you shortly to confirm it and the delivery date.</p>}
            </ResultShell>
        );
    }

    // This attempt did not go through, but another one for the same order did.
    if (orderPaid) {
        return (
            <ResultShell tone="done" heading="This order is already paid" rows={[['Order number', orderNo], ['Amount', order?.total != null ? tk(order.total) : undefined], ['Payment', 'Paid']]} footer={links(true)}>
                <p>Another payment for this order went through, so there is nothing more to pay.</p>
            </ResultShell>
        );
    }

    if (waiting && landing === 'success') {
        const gaveUp = polls >= MAX_POLLS;
        return (
            <ResultShell tone="wait" icon={gaveUp ? <LuClock size={38} /> : <Spinner />}
                heading={gaveUp ? 'Still waiting for confirmation' : 'Confirming your payment…'} rows={rows('Waiting for confirmation')} demo={demoNote}
                footer={
                    <div className="space-y-3">
                        {gaveUp ? (
                            <button type="button" onClick={() => setPolls(0)} className="h-12 w-full rounded-sm bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark">Check again</button>
                        ) : null}
                        {links(false)}
                    </div>
                }>
                <p>{gaveUp
                    ? `${brandOf(t.method).name} has not confirmed it yet. Please do not pay twice: your order is placed as soon as we hear back.`
                    : 'This takes a few seconds, please stay on this page.'}</p>
            </ResultShell>
        );
    }

    const saved = unplaced ? 'Your order is not placed yet.' : 'Your order is saved.';
    const failed = t.status === 'failed';
    const cancelled = t.status === 'cancelled';
    const look = failed
        ? { tone: 'bad' as const, icon: <LuCircleX size={40} />, heading: 'Your payment did not go through', status: 'Failed', text: `${saved} You can try again, or choose another way.` }
        : cancelled
            ? { tone: 'wait' as const, icon: <LuSlash size={36} />, heading: 'You cancelled the payment', status: 'Cancelled', text: unplaced ? 'Your order is not placed yet. Your things are still in your bag.' : 'Your order is saved and not paid yet. You can pay whenever you are ready.' }
            : { tone: 'wait' as const, icon: <LuClock size={38} />, heading: 'The payment is not finished', status: 'Not paid yet', text: `${saved} If you already paid, wait a moment and this page will change by itself.` };

    return (
        <ResultShell tone={look.tone} icon={look.icon} heading={look.heading}
            rows={[...rows(look.status), ['Reason', failed && t.failReason ? String(t.failReason) : undefined]]}
            demo={t.demo ? 'No real money was involved.' : undefined}
            footer={
                <div className="space-y-6">
                    {closed ? null : <PayChoices txnId={txn} method={t.method} unplaced={unplaced} />}
                    {links(closed)}
                </div>
            }>
            <p>{closed ? 'This order is closed, so it can no longer be paid.' : look.text}</p>
        </ResultShell>
    );
}

export default function PaymentResult({ landing }: { landing: Landing }) {
    return (
        <Suspense fallback={<div className="min-h-screen bg-white" />}>
            <PaymentResultInner landing={landing} />
        </Suspense>
    );
}
