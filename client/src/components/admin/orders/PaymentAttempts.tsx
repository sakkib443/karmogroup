"use client";

import React, { useState } from 'react';
import { LuChevronDown, LuRefreshCw, LuUndo2 } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useGetOrderPaymentsQuery, useRecheckPaymentMutation, useRefundPaymentMutation, type IOrderPayment } from '@/redux/api/paymentApi';
import { paymentMethodLabel } from '@/lib/orderStatus';
import { Badge, Btn, Field, Modal, TEXTAREA, fmtDateTime, taka, type Tone } from '@/components/admin/ui';
import { can } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';

const STATUS: Record<IOrderPayment['status'], { label: string; tone: Tone }> = {
    initiated: { label: 'Not finished', tone: 'amber' },
    pending: { label: 'Waiting', tone: 'amber' },
    success: { label: 'Paid', tone: 'green' },
    failed: { label: 'Failed', tone: 'red' },
    cancelled: { label: 'Cancelled', tone: 'gray' },
    refunded: { label: 'Refunded', tone: 'purple' },
};
const apiError = (e: unknown, fallback: string) =>
    (e as { data?: { message?: string } })?.data?.message || fallback;
/** Paid through a gateway, so the gateway can be asked and can send the money back. */
const isGateway = (t: IOrderPayment) => !!t.gateway;
/** A refund was sent but the gateway never answered; the server refuses a second one. */
const refundUnclear = (t: IOrderPayment) => t.status === 'success' && !!t.refund;

function RefundModal({ payment, orderId, onClose }: { payment: IOrderPayment; orderId?: string; onClose: () => void }) {
    const [reason, setReason] = useState('');
    const [refund, { isLoading }] = useRefundPaymentMutation();
    const ok = reason.trim().length >= 3;

    const submit = async () => {
        if (!ok) return;
        try {
            const res = await refund({ transactionId: payment._id, reason: reason.trim() }).unwrap();
            toast.success(res?.data?.message || res?.message || 'Refunded');
            onClose();
        } catch (e) {
            toast.error(apiError(e, 'Could not refund'), { duration: 7000 });
        }
    };

    return (
        <Modal open onClose={isLoading ? () => {} : onClose} width="max-w-md"
            title={`Refund ${taka(payment.amount)}?`}
            subtitle={[orderId, paymentMethodLabel(payment.method)].filter(Boolean).join(' · ')}
            footer={<>
                <Btn onClick={onClose} disabled={isLoading}>Go back</Btn>
                <Btn variant="danger" onClick={submit} disabled={!ok || isLoading}>{isLoading ? 'Refunding…' : `Refund ${taka(payment.amount)}`}</Btn>
            </>}
        >
            {payment.demo ? (
                <p className="mb-4 rounded-xl bg-violet-50 px-3 py-2.5 text-sm text-violet-800">This was a demo payment, so the refund is only pretend. No money moves.</p>
            ) : (
                <p className="mb-4 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-800">
                    This sends <b>{taka(payment.amount)}</b> back to the customer through {paymentMethodLabel(payment.method)}. It cannot be undone here.
                </p>
            )}
            <Field label="Reason" required hint="Kept with the payment, so everyone can see why.">
                <textarea className={TEXTAREA} rows={2} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Product not available" />
            </Field>
        </Modal>
    );
}

/** Every try at paying this order, newest first, inside Payment Information. */
export default function PaymentAttempts({ order }: { order: { _id: string; orderId?: string } }) {
    const { role } = useViewRole();
    const mayRead = can(role, 'paymentAttempts');
    const mayAct = can(role, 'refund');
    const { data, isError } = useGetOrderPaymentsQuery(order._id, { skip: !mayRead });
    const [recheck] = useRecheckPaymentMutation();
    const [busy, setBusy] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [refunding, setRefunding] = useState<IOrderPayment | null>(null);
    const list = data?.data || [];
    if (!mayRead || (!list.length && !isError)) return null;

    const ask = async (t: IOrderPayment) => {
        setBusy(t._id);
        try {
            const res = await recheck(t._id).unwrap();
            const text = res?.data?.message || res?.message || 'Checked';
            if (res?.data?.status === 'success') toast.success(text); else toast(text, { duration: 6000 });
        } catch (e) {
            toast.error(apiError(e, 'Could not ask the gateway'), { duration: 7000 });
        } finally { setBusy(null); }
    };

    return (
        <div className="border-t border-gray-100 px-5 py-3">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-sm font-semibold text-gray-900">
                Payment attempts{list.length ? ` (${list.length})` : ''} <LuChevronDown size={15} className={`text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {!open ? null : isError ? <p className="mt-2 text-xs text-gray-400">Could not load the payment attempts.</p> : (
                <ul className="mt-2 divide-y divide-gray-100">
                    {list.map((t) => {
                        const st = STATUS[t.status] || { label: t.status, tone: 'gray' as Tone };
                        const canAsk = mayAct && isGateway(t) && !['success', 'refunded'].includes(t.status);
                        const canRefund = mayAct && isGateway(t) && t.status === 'success' && !t.refund;
                        return (
                            <li key={t._id} className="py-3 text-sm first:pt-1 last:pb-0">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                                        <span className="font-semibold text-gray-800">{paymentMethodLabel(t.method)}</span>
                                        <Badge tone={st.tone}>{st.label}</Badge>
                                        {t.demo && <Badge tone="purple">Demo</Badge>}
                                    </span>
                                    <span className="shrink-0 font-semibold tabular-nums text-gray-900">{taka(t.amount)}</span>
                                </div>
                                <p className="mt-0.5 text-xs text-gray-400">{fmtDateTime(t.createdAt)}</p>
                                {t.gatewayTxnId && <p className="mt-0.5 break-all font-mono text-[11px] text-gray-500">{t.gatewayTxnId}</p>}
                                {t.failReason && <p className="mt-0.5 break-words text-xs text-red-600">{t.failReason}</p>}
                                {refundUnclear(t) && (
                                    <p className="mt-1.5 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-800">
                                        A refund was started{t.refund?.at ? ` on ${fmtDateTime(t.refund.at)}` : ''} but the gateway did not answer. Check the merchant panel to see if the money went.
                                    </p>
                                )}
                                {t.status === 'refunded' && t.refund?.at && (
                                    <p className="mt-1.5 break-words rounded-md bg-violet-50 px-2 py-1.5 text-xs text-violet-800">
                                        {taka(t.refund.amount ?? t.amount)} sent back{t.demo ? ' (demo)' : ''} · {fmtDateTime(t.refund.at)}{t.refund.by?.name ? ` · ${t.refund.by.name}` : ''}
                                        {t.refund.reason ? ` — ${t.refund.reason}` : ''}
                                        {t.refund.refId && <span className="block break-all font-mono text-[11px] opacity-70">{t.refund.refId}</span>}
                                    </p>
                                )}
                                {(canAsk || canRefund) && (
                                    <div className="mt-2 flex gap-2">
                                        {canAsk && (
                                            <button type="button" onClick={() => ask(t)} disabled={busy === t._id} title="Ask the gateway if the money came"
                                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                                                <LuRefreshCw size={12} className={busy === t._id ? 'animate-spin' : ''} /> {busy === t._id ? 'Asking…' : 'Recheck'}
                                            </button>
                                        )}
                                        {canRefund && (
                                            <button type="button" onClick={() => setRefunding(t)}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50">
                                                <LuUndo2 size={13} /> Refund
                                            </button>
                                        )}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            {refunding && <RefundModal payment={refunding} orderId={order.orderId} onClose={() => setRefunding(null)} />}
        </div>
    );
}
