"use client";

import React from 'react';
import { LuCreditCard, LuSearch } from 'react-icons/lu';
import ResultShell, { OrderLinks } from './ResultShell';
import PayChoices from './PayChoices';
import { brandOf } from './gateways';

/** Cash on delivery and "send money" orders end here: nothing more to pay online. */
export function OrderPlaced({ id, orderNo, cod }: { id?: string; orderNo?: string; cod?: boolean }) {
    // Opened without an order in the address: do not thank anyone for an order that may not exist.
    if (!id && !orderNo) {
        return (
            <ResultShell eyebrow="Karmo · Order" title="No order" accent="to show" icon={<LuSearch size={36} />} heading="We could not see which order this is"
                footer={<OrderLinks />}>
                <p>If you have just placed an order, you can find it with your order number. Otherwise nothing was ordered.</p>
            </ResultShell>
        );
    }
    return (
        <ResultShell eyebrow="Karmo · Thank you" title="Order" accent="placed" tone="done" heading="Thank you for your order"
            rows={[['Order number', orderNo]]}
            footer={<OrderLinks id={id} orderNo={orderNo} />}>
            <p>
                Your order has been placed. Our team will call you shortly to confirm the order and the delivery date.
                {cod ? ' Pay in cash when it arrives.' : ''}
            </p>
            <p className="mt-3">Once it is confirmed, you will get an SMS on your mobile number with the order details.</p>
        </ResultShell>
    );
}

/** The order is saved, but the gateway page could not be opened. */
export function PaymentNotStarted({ id, orderNo, method }: { id: string; orderNo?: string; method?: string }) {
    return (
        <ResultShell eyebrow="Karmo · Payment" title="Order saved," accent="not paid yet" tone="wait" icon={<LuCreditCard size={38} />}
            heading="We could not open the payment page"
            rows={[['Order number', orderNo], ['Payment', method ? `${brandOf(method).name}, not paid` : 'Not paid']]}
            footer={
                <div className="space-y-6">
                    <PayChoices orderId={id} method={method} />
                    <OrderLinks id={id} orderNo={orderNo} strong={false} />
                </div>
            }>
            <p>Your order is safe with us and no money was taken. Try the payment again, or pay another way.</p>
        </ResultShell>
    );
}
