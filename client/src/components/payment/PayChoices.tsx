"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { LuBanknote, LuCreditCard, LuChevronRight } from 'react-icons/lu';
import { useGetPaymentMethodsQuery, usePayCashMutation } from '@/redux/api/paymentApi';
import { brandOf, gatewayTag, type PayMethod } from './gateways';
import { useGatewayRedirect } from './useGatewayRedirect';

/**
 * The online ways to pay, one button each. `method` is the one tried last: it comes first as
 * "Try again with…", the others are the switch. `unplaced` = the customer left the payment page,
 * so there is no order yet; then cash on delivery is a button that places it.
 */
export default function PayChoices({ txnId, orderId, method, showCash = true, unplaced = false }: {
    txnId?: string; orderId?: string; method?: string; showCash?: boolean; unplaced?: boolean;
}) {
    const { data, isLoading } = useGetPaymentMethodsQuery(undefined);
    const { pay, going } = useGatewayRedirect({ txnId, orderId });

    const router = useRouter();
    const [payCash] = usePayCashMutation();
    const [placing, setPlacing] = useState(false);
    const cashInstead = async () => {
        if (placing || going) return;
        setPlacing(true);
        try {
            const { data: o } = await payCash(txnId ? { transactionId: txnId } : { orderId }).unwrap();
            router.replace(`/checkout/success?${new URLSearchParams({ order: o.orderId, id: o._id, method: 'cod' })}`);
        } catch (err) {
            toast.error((err as { data?: { message?: string } })?.data?.message || 'We could not place the order. Please try again in a moment.', { duration: 6000 });
            setPlacing(false);
        }
    };

    const all: PayMethod[] = data?.data?.methods || [];
    const gateways = all
        .filter((m) => m.mode === 'gateway')
        .sort((a, b) => Number(b.id === method) - Number(a.id === method));
    const cash = showCash && all.some((m) => m.mode === 'cod');

    if (isLoading) return <div className="h-14 animate-pulse rounded-sm bg-[#f5f3ef]" />;

    return (
        <div className="space-y-2.5 text-left">
            {gateways.map((m) => {
                const brand = brandOf(m.id);
                const tag = gatewayTag(m);
                const busy = going === m.id;
                return (
                    <button key={m.id} type="button" onClick={() => pay(m.id)} disabled={Boolean(going) || placing}
                        className="flex w-full items-center gap-3 rounded-sm border bg-white px-3.5 py-3 text-left transition-shadow hover:shadow-[0_2px_10px_rgba(0,0,0,0.08)] disabled:cursor-not-allowed disabled:opacity-60"
                        style={{ borderColor: m.id === method ? brand.color : '#d9d9de' }}>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-[12px] font-extrabold text-white" style={{ background: brand.color }}>
                            {brand.short || <LuCreditCard size={17} />}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                                {busy ? `Opening ${brand.name}…` : m.id === method ? `Try again with ${brand.name}` : `Pay with ${brand.name}`}
                                {tag && <span className="border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-amber-700">{tag}</span>}
                            </span>
                            {m.id === 'sslcommerz' && <span className="mt-0.5 block text-xs text-ink/45">Card, mobile banking or net banking</span>}
                        </span>
                        {busy
                            ? <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-ink/15 border-t-ink/60" />
                            : <LuChevronRight size={17} className="shrink-0 text-ink/35" />}
                    </button>
                );
            })}
            {gateways.length === 0 && (
                <p className="rounded-sm border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">Online payment is not available right now. {unplaced ? 'Please choose another way, or call us.' : 'Please call us about this order.'}</p>
            )}
            {cash && unplaced && (
                <button type="button" onClick={cashInstead} disabled={Boolean(going) || placing}
                    className="flex w-full items-center gap-3 rounded-sm border border-[#d9d9de] bg-white px-3.5 py-3 text-left transition-shadow hover:shadow-[0_2px_10px_rgba(0,0,0,0.08)] disabled:cursor-not-allowed disabled:opacity-60">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#16a34a] text-white"><LuBanknote size={18} /></span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink">{placing ? 'Placing your order…' : 'Order with cash on delivery'}</span>
                        <span className="mt-0.5 block text-xs text-ink/45">Places the order now, you pay when it arrives</span>
                    </span>
                    {placing
                        ? <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-ink/15 border-t-ink/60" />
                        : <LuChevronRight size={17} className="shrink-0 text-ink/35" />}
                </button>
            )}
            {cash && !unplaced && (
                <p className="rounded-sm bg-[#f0fdf4] px-3.5 py-3 text-[13px] leading-relaxed text-[#166534]">
                    <b className="font-semibold">Rather pay cash?</b> Your order stays as it is. When our team calls to confirm it, tell them you will pay on delivery.
                </p>
            )}
        </div>
    );
}
