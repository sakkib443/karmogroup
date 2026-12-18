/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LuCheck, LuTriangleAlert } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useConfirmSimulatedPaymentMutation, useVerifyPaymentQuery } from '@/redux/api/paymentApi';
import { tk } from '@/components/karmo/shop/ShopChrome';
import { brandOf } from './gateways';

/**
 * The stand-in for the real gateway while there are no merchant keys. It walks the same steps
 * as SSLCommerz or bKash so the whole order can be tried, but it has no input fields at all:
 * nobody should be able to type a real card, number, PIN or OTP here.
 */
type Outcome = 'success' | 'fail' | 'cancel';

interface ScreenProps {
    amount: number | null;
    orderNo?: string;
    busy: Outcome | '';
    finish: (outcome: Outcome) => void;
}

const money = (n: number | null) => (n == null ? '—' : tk(n));

/** Stays on top of both screens, whatever step they are on. */
const DemoBar = () => (
    <p className="flex items-center justify-center gap-2 bg-amber-400 px-4 py-2.5 text-center text-[13px] font-bold text-black">
        <LuTriangleAlert size={16} className="shrink-0" /> DEMO. No money is taken. Do not give real card or wallet details.
    </p>
);

const FakeField = ({ label, value }: { label: string; value: string }) => (
    <div>
        <p className="text-[11px] font-semibold text-black/50">{label}</p>
        <p aria-hidden className="mt-1 select-none rounded-sm border border-dashed border-black/20 bg-black/[0.03] px-3 py-2.5 font-mono text-sm text-black/40">{value}</p>
    </div>
);

/** The three ways a payment can end, to try each one. */
function Outcomes({ amount, busy, finish, color, payLabel }: ScreenProps & { color: string; payLabel: string }) {
    const off = Boolean(busy);
    return (
        <div className="space-y-2.5">
            <button type="button" onClick={() => finish('success')} disabled={off} className="h-12 w-full rounded-sm text-[15px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60" style={{ background: color }}>
                {busy === 'success' ? 'Working…' : `${payLabel} ${money(amount)}`}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => finish('fail')} disabled={off} className="h-11 rounded-sm border border-red-300 bg-white text-[13px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60">
                    {busy === 'fail' ? 'Working…' : 'Make it fail'}
                </button>
                <button type="button" onClick={() => finish('cancel')} disabled={off} className="h-11 rounded-sm border border-black/20 bg-white text-[13px] font-semibold text-black/70 hover:bg-black/[0.03] disabled:opacity-60">
                    {busy === 'cancel' ? 'Working…' : 'Cancel'}
                </button>
            </div>
        </div>
    );
}

const SSL_TABS = [
    { id: 'cards', label: 'Cards', options: ['VISA', 'Mastercard', 'AMEX', 'Nexus'] },
    { id: 'mobile', label: 'Mobile banking', options: ['bKash', 'Nagad', 'Rocket', 'Upay'] },
    { id: 'net', label: 'Net banking', options: ['City Touch', 'iBanking', 'MTB', 'Bank Asia'] },
];

function SslScreen(props: ScreenProps) {
    const [tab, setTab] = useState(0);
    const [pick, setPick] = useState(0);
    const active = SSL_TABS[tab];
    return (
        <>
            <div className="flex items-center justify-between gap-3 bg-[#0b3c7d] px-5 py-4 text-white">
                <div>
                    <p className="text-lg font-bold leading-tight">SSLCommerz</p>
                    <p className="text-[11px] text-white/70">Demo copy of the payment page</p>
                </div>
                <p className="text-right">
                    <span className="block whitespace-nowrap text-[11px] text-white/70">{props.orderNo ? `Order ${props.orderNo}` : "Your order"}</span>
                    <span className="block text-xl font-bold tabular-nums">{money(props.amount)}</span>
                </p>
            </div>
            <div className="grid grid-cols-3 border-b border-black/10" role="tablist">
                {SSL_TABS.map((t, i) => (
                    <button key={t.id} type="button" role="tab" aria-selected={i === tab} onClick={() => { setTab(i); setPick(0); }}
                        className={`border-b-2 px-1 py-3 text-[13px] font-semibold ${i === tab ? 'border-[#0b3c7d] text-[#0b3c7d]' : 'border-transparent text-black/50 hover:text-black/80'}`}>
                        {t.label}
                    </button>
                ))}
            </div>
            <div className="space-y-5 px-5 py-5">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {active.options.map((o, i) => (
                        <button key={o} type="button" onClick={() => setPick(i)} aria-pressed={i === pick}
                            className={`h-11 rounded-sm border text-[13px] font-bold ${i === pick ? 'border-[#0b3c7d] bg-[#0b3c7d]/5 text-[#0b3c7d]' : 'border-black/15 text-black/60 hover:border-black/30'}`}>
                            {o}
                        </button>
                    ))}
                </div>
                {active.id === 'cards' ? (
                    <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2"><FakeField label="Card number" value="DEMO  ••••  ••••  ••••" /></div>
                        <FakeField label="Expiry" value="MM / YY" />
                        <FakeField label="CVC" value="•••" />
                    </div>
                ) : (
                    <p className="rounded-sm bg-black/[0.03] px-4 py-3.5 text-[13px] leading-relaxed text-black/60">
                        On the real page {active.options[pick]} opens here and asks you to approve the payment. In this demo there is nothing to fill in.
                    </p>
                )}
                <Outcomes {...props} color="#0b3c7d" payLabel="Demo pay" />
            </div>
        </>
    );
}

const BKASH_STEPS = [
    { title: 'Your bKash number', value: '01XXX-XXXXXX', note: 'On the real page you type your bKash account number here.' },
    { title: 'Verification code', value: '• • • • • •', note: 'bKash then sends a code by SMS and you type it here.' },
    { title: 'Your bKash PIN', value: '• • • • •', note: 'Last, you approve the payment with your PIN. Only ever on bKash’s own page.' },
];

function BkashScreen(props: ScreenProps) {
    const [step, setStep] = useState(0);
    const last = step === BKASH_STEPS.length - 1;
    const s = BKASH_STEPS[step];
    return (
        <>
            <div className="px-5 pb-4 pt-5 text-center">
                <p className="text-2xl font-extrabold tracking-tight text-[#E2136E]">bKash <span className="text-sm font-semibold text-black/50">payment (demo)</span></p>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-black/10 px-5 py-3 text-sm">
                <span className="min-w-0"><span className="block font-bold text-black/80">Karmo</span><span className="block text-xs text-black/50">{props.orderNo ? `Order ${props.orderNo}` : 'Your order'}</span></span>
                <span className="text-xl font-bold tabular-nums text-black/80">{money(props.amount)}</span>
            </div>
            <div className="bg-[#E2136E] px-5 py-6 text-center text-white">
                <ol className="mx-auto mb-5 flex max-w-[220px] items-center justify-between" aria-label="bKash steps">
                    {BKASH_STEPS.map((b, i) => (
                        <li key={b.title} aria-current={i === step ? 'step' : undefined} className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i <= step ? 'bg-white text-[#E2136E]' : 'bg-white/25 text-white'}`}>
                            {i < step ? <LuCheck size={14} strokeWidth={3} /> : i + 1}
                        </li>
                    ))}
                </ol>
                <p className="text-sm font-semibold">{s.title}</p>
                <p aria-hidden className="mx-auto mt-2.5 max-w-[260px] select-none rounded-sm bg-white/90 px-3 py-3 font-mono text-base text-black/35">{s.value}</p>
                <p className="mx-auto mt-3 max-w-xs text-[13px] leading-relaxed text-white/90">{s.note} Nothing to type in this demo.</p>
            </div>
            <div className="px-5 py-5">
                {last ? <Outcomes {...props} color="#E2136E" payLabel="Demo pay" /> : (
                    <div className="grid grid-cols-2 gap-2.5">
                        <button type="button" onClick={() => props.finish('cancel')} disabled={Boolean(props.busy)} className="h-12 rounded-sm border border-black/20 text-sm font-semibold text-black/70 hover:bg-black/[0.03] disabled:opacity-60">{props.busy === 'cancel' ? 'Working…' : 'Cancel'}</button>
                        <button type="button" onClick={() => setStep(step + 1)} disabled={Boolean(props.busy)} className="h-12 rounded-sm bg-[#E2136E] text-sm font-bold text-white hover:opacity-90 disabled:opacity-60">Next</button>
                        <button type="button" onClick={() => setStep(BKASH_STEPS.length - 1)} className="col-span-2 py-1 text-[13px] text-black/50 underline hover:text-black/80">Skip to the last step</button>
                    </div>
                )}
            </div>
        </>
    );
}

const LANDING: Record<string, string> = { success: 'success', refunded: 'success', failed: 'fail', cancelled: 'cancel' };

function DemoGatewayInner() {
    const params = useSearchParams();
    const router = useRouter();
    const txn = params.get('txn') || '';

    const { data, isLoading, isError } = useVerifyPaymentQuery(txn, { skip: !txn, refetchOnMountOrArgChange: true });
    const [confirmDemo] = useConfirmSimulatedPaymentMutation();
    const [busy, setBusy] = useState<Outcome | ''>('');

    const t = data?.data?.transaction;
    // The server's own figures; the address is only a stand-in while they load.
    const method: string = t?.method || params.get('method') || 'sslcommerz';
    const amount: number | null = t?.amount ?? (Number(params.get('amount')) || null);
    const settled = !busy && LANDING[t?.status];

    const finish = async (outcome: Outcome) => {
        if (busy) return;
        setBusy(outcome);
        try {
            await confirmDemo({ transactionId: txn, outcome }).unwrap();
            // replace: "Back" from the result must not return to a finished payment.
            router.replace(`/payment/${outcome}?txn=${encodeURIComponent(txn)}`);
        } catch (err: any) {
            toast.error(err?.data?.message || 'The demo payment did not work. Please try again.');
            setBusy('');
        }
    };

    const screen: ScreenProps = { amount, orderNo: data?.data?.order?.orderId, busy, finish };
    const note = (text: string, to?: string) => (
        <div className="px-6 py-12 text-center">
            <p className="text-sm leading-relaxed text-black/60">{text}</p>
            <button type="button" onClick={() => router.replace(to || '/')} className="mt-6 h-11 rounded-sm bg-brand px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-white hover:bg-brand-dark">
                {to ? 'See the result' : 'Back to the shop'}
            </button>
        </div>
    );

    return (
        <div className="min-h-screen px-3 py-8 sm:py-14" style={{ background: method === 'bkash' ? '#fdf1f6' : '#eef2f8' }}>
            <div className="mx-auto w-full max-w-md overflow-hidden rounded-md border border-black/10 bg-white shadow-[0_18px_50px_-24px_rgba(0,0,0,0.45)]">
                <DemoBar />
                {isLoading ? <p className="px-6 py-16 text-center text-sm text-black/50">Opening {brandOf(method).name}…</p>
                    : !txn || isError || !t ? note('We could not find this payment. Open your order and start the payment again.')
                        : settled ? note('This demo payment is already finished.', `/payment/${settled}?txn=${encodeURIComponent(txn)}`)
                            : t.demo === false ? note('This is a real payment, so it cannot be finished on the demo page.', `/payment/cancel?txn=${encodeURIComponent(txn)}`)
                                : method === 'bkash' ? <BkashScreen {...screen} /> : <SslScreen {...screen} />}
            </div>
            <p className="mx-auto mt-4 max-w-md text-center text-xs leading-relaxed text-black/50">
                This page stands in for {method === 'bkash' ? 'bKash' : 'SSLCommerz'} until the shop&apos;s merchant account is connected. It is not run by {method === 'bkash' ? 'bKash' : 'SSLCommerz'}.
            </p>
        </div>
    );
}

export default function DemoGateway() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
            <DemoGatewayInner />
        </Suspense>
    );
}
