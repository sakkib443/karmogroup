"use client";

import React from 'react';
import { LuCreditCard, LuSearch } from 'react-icons/lu';
import ResultShell, { NoOrderLinks, OrderLinks } from './ResultShell';
import PayChoices from './PayChoices';
import OrderDetails from './OrderDetails';
import { useLastOrder } from './lastOrder';
import { brandOf } from './gateways';
import { useBagDone } from './paidBag';
import { useTrackPurchase } from './useTrackPurchase';

/** Cash on delivery and "send money" orders end here: nothing more to pay online. */
export function OrderPlaced({ id, orderNo, cod }: { id?: string; orderNo?: string; cod?: boolean }) {
    useBagDone(orderNo, true);
    // Cash on delivery and "send money" orders end here: not a sale until staff confirm it,
    // so this is OrderPlaced; our server sends the Purchase on confirming.
    useTrackPurchase(orderNo, undefined, 'order_placed');
    const first = useLastOrder(orderNo)?.to.name.trim().split(/\s+/)[0];
    // Opened without an order in the address: do not thank anyone for an order that may not exist.
    if (!id && !orderNo) {
        return (
            <ResultShell icon={<LuSearch size={36} />} heading="We could not see which order this is"
                footer={<OrderLinks />}>
                <p>If you have just placed an order, you can find it with your order number. Otherwise nothing was ordered.</p>
            </ResultShell>
        );
    }
    return (
        <ResultShell tone="done" heading={`Thank you${first ? `, ${first}` : ''}! Your order is placed`}
            orderNo={orderNo}
            footer={<OrderLinks id={id} orderNo={orderNo} />}
            details={<OrderDetails orderNo={orderNo} method={cod ? 'cod' : undefined} />}>
            <p>
                We have your order. Our team will call you shortly to confirm it and the delivery date.
            </p>
        </ResultShell>
    );
}

/** The gateway page could not be opened. Nothing is ordered yet. */
export function PaymentNotStarted({ id, method }: { id: string; method?: string }) {
    return (
        <ResultShell tone="wait" icon={<LuCreditCard size={38} />}
            heading="We could not open the payment page"
            rows={[['Payment', method ? `${brandOf(method).name}, not paid` : 'Not paid']]}
            footer={
                <div className="space-y-6">
                    <PayChoices orderId={id} method={method} unplaced />
                    <NoOrderLinks />
                </div>
            }>
            <p>Your order is not placed yet and no money was taken. Try the payment again, or choose another way.</p>
        </ResultShell>
    );
}
