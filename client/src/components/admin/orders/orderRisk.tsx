"use client";

/**
 * The fake-order check and the "is it really paid?" marks, shared by the order list, the
 * order page and the Fraud check page. The server works the risk out (modules/fraud); here
 * it is only shown and judged.
 */
import React, { useState } from 'react';
import { LuCheck, LuShieldAlert, LuShieldCheck, LuShieldX, LuTriangleAlert } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useSetOrderVerdictMutation, type IOrderRisk } from '@/redux/api/fraudApi';
import { ORDER_STATUS_CONFIG, getStatusConfig } from '@/lib/orderStatus';
import { Btn, Field, Modal, TEXTAREA, cx } from '@/components/admin/ui';
import { nextStatuses } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';

const apiError = (e: unknown, fallback: string) =>
    (e as { data?: { message?: string } })?.data?.message || fallback;

export const RISK_TITLE: Record<string, string> = { high: 'High risk', medium: 'Medium risk', low: 'Low risk', none: 'No risk found' };

// Still at the desk, so a check can still save something. Same list as OPEN in the server's
// fraud.service.ts, so the badge and the "To check" filter agree.
const OPEN = ['pending', 'confirmed', 'factory', 'challan_ready', 'courier_entry', 'processing'];
const risky = (risk?: IOrderRisk | null) => risk?.level === 'high' || risk?.level === 'medium';
type Checked = { status?: string; risk?: IOrderRisk | null };

/** Risky, still open, and judged by nobody yet. */
export const needsCheck = (o: Checked): boolean => !o.risk?.verdict && risky(o.risk) && OPEN.includes(o.status || 'pending');

/** Does the order page have something to say? A delivered order turned out fine. */
export const showsFakeCard = (o: Checked): boolean =>
    !!o.risk?.verdict || (risky(o.risk) && !['delivered', 'returned', 'refunded'].includes(o.status || 'pending'));

const CHIP = 'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium ring-1';

/** "Check" until someone judges the order, then "Fake" or "Genuine". Nothing on a clean order. */
export function RiskBadge({ order, className }: { order: Checked; className?: string }) {
    const risk = order.risk;
    if (!risk) return null;
    const why = (risk.reasons || []).filter((r) => r.points >= 0).map((r) => r.text).join('\n');
    if (risk.verdict === 'fake') {
        return <span title={risk.verdictNote || why || undefined} className={cx(CHIP, 'bg-red-600 text-white ring-red-600', className)}><LuShieldX size={11} /> Fake</span>;
    }
    if (risk.verdict === 'genuine') {
        return <span title={risk.verdictNote || undefined} className={cx(CHIP, 'bg-emerald-50 text-emerald-700 ring-emerald-200', className)}><LuShieldCheck size={11} /> Genuine</span>;
    }
    if (!needsCheck(order)) return null;
    const high = risk.level === 'high';
    return (
        <span title={why ? `May be a fake order:\n${why}` : 'May be a fake order'}
            className={cx(CHIP, high ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-amber-50 text-amber-700 ring-amber-200', className)}>
            <LuShieldAlert size={11} /> Check{high ? ' · high risk' : ''}
        </span>
    );
}

/** Why, in plain words. Points below zero speak for the customer, so they come last, with a tick. */
export function RiskReasons({ risk, className }: { risk?: IOrderRisk | null; className?: string }) {
    const bad = (risk?.reasons || []).filter((r) => r.points >= 0);
    const good = (risk?.reasons || []).filter((r) => r.points < 0);
    if (!bad.length && !good.length) return null;
    return (
        <ul className={cx('space-y-1 text-[13px] leading-snug', className)}>
            {bad.map((r) => <li key={r.code} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-current" /><span className="min-w-0">{r.text}</span></li>)}
            {good.map((r) => <li key={r.code} className="flex gap-1.5 text-emerald-700"><LuCheck size={13} className="-ml-1 mt-0.5 shrink-0" /><span className="min-w-0">{r.text}</span></li>)}
        </ul>
    );
}

/* ─── Is it really paid? ─────────────────────────────────── */

type PayFields = {
    paymentMethod?: string; paymentStatus?: string; status?: string; source?: string; demoPayment?: boolean;
    paymentDetails?: { transactionId?: string } | null;
};

/**
 * The customer chose to pay online but the money has not come: they closed the gateway, or
 * it failed. An order added at the desk never went to a gateway, so it is not one of these.
 */
export function onlinePaymentUnfinished(o?: PayFields | null): boolean {
    if (!o || o.paymentStatus === 'paid' || o.paymentStatus === 'refunded' || o.source === 'manual') return false;
    if (['cancelled', 'returned', 'refunded'].includes(o.status || '')) return false;
    const method = (o.paymentMethod || '').toLowerCase();
    // With a transaction ID the customer sent the money to the shop's own number, by hand.
    return method === 'sslcommerz' || (['bkash', 'nagad', 'rocket'].includes(method) && !o.paymentDetails?.transactionId);
}

/** Beside "Paid": the payment was the demo screen, so no real money came. */
export function DemoMark({ order }: { order?: PayFields | null }) {
    if (!order?.demoPayment || !['paid', 'refunded'].includes(order.paymentStatus || '')) return null;
    return (
        <span title="Paid on the demo screen — no real money came in"
            className="inline-flex items-center rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700">Demo</span>
    );
}

export function UnfinishedPayment({ order, className }: { order?: PayFields | null; className?: string }) {
    if (!onlinePaymentUnfinished(order)) return null;
    return (
        <span title="The customer chose to pay online but no money has come. Call before sending the goods."
            className={cx('inline-flex items-start gap-1 text-[11px] font-medium leading-snug text-amber-700', className)}>
            <LuTriangleAlert size={11} className="mt-0.5 shrink-0" /> Online payment not finished
        </span>
    );
}

/* ─── Marking an order fake ──────────────────────────────── */

/** What the dialog needs; both an order and a row of the Fraud check list fit. */
export interface FakeTarget {
    _id: string;
    orderId?: string;
    status?: string;
    source?: string;
    paymentStatus?: string;
    demoPayment?: boolean;
    shippingAddress?: { fullName?: string; phone?: string };
    client?: { ip?: string };
}

// Already closed, so "fake" only marks it.
const CLOSED = ['delivered', 'cancelled', 'returned', 'refunded'];

/** "Fake order": a note, and whether to stop this phone / IP from ordering again. */
export function FakeOrderModal({ order, onClose, onDone }: { order: FakeTarget; onClose: () => void; onDone?: () => void }) {
    const [note, setNote] = useState('');
    const [blockPhone, setBlockPhone] = useState(false);
    const [blockIp, setBlockIp] = useState(false);
    const [setVerdict, { isLoading }] = useSetOrderVerdictMutation();
    const { role } = useViewRole();
    const phone = order.shippingAddress?.phone || '';
    const ip = order.client?.ip || '';
    // "Fake" also cancels, when this role may cancel from here (the server decides the same way).
    const status = order.status || 'pending';
    const cancels = !CLOSED.includes(status) && nextStatuses(role, status, Object.keys(ORDER_STATUS_CONFIG)).includes('cancelled');
    const withCourier = !CLOSED.includes(status) && !OPEN.includes(status);
    const reallyPaid = order.paymentStatus === 'paid' && !order.demoPayment;

    const submit = async () => {
        try {
            const res = await setVerdict({
                id: order._id, verdict: 'fake', note: note.trim() || undefined,
                blockPhone: blockPhone || undefined, blockIp: blockIp || undefined,
            }).unwrap();
            // The server also says when it could not cancel, and why.
            const text = `${order.orderId}: ${res?.message || 'Marked as fake'}`;
            if (/not cancelled/i.test(text)) toast(text, { icon: '⚠️', duration: 8000 }); else toast.success(text);
            onClose();
            onDone?.();
        } catch (e) {
            toast.error(apiError(e, 'Could not mark the order'));
        }
    };

    const tick = (on: boolean, set: (v: boolean) => void, title: React.ReactNode, hint: string) => (
        <label className={cx('flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition', on ? 'border-red-300 bg-red-50' : 'border-gray-200 hover:bg-gray-50')}>
            <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
            <span className="min-w-0">
                <span className="block break-words text-sm font-medium text-gray-800">{title}</span>
                <span className="block text-xs text-gray-500">{hint}</span>
            </span>
        </label>
    );

    return (
        <Modal open onClose={onClose} width="max-w-md"
            title={`Mark ${order.orderId || 'this order'} as fake?`}
            subtitle={[order.shippingAddress?.fullName, phone].filter(Boolean).join(' · ')}
            footer={<>
                <Btn onClick={onClose} disabled={isLoading}>Go back</Btn>
                <Btn variant="danger" onClick={submit} disabled={isLoading}>{isLoading ? 'Saving…' : cancels ? 'Fake, cancel order' : 'Mark as fake'}</Btn>
            </>}
        >
            <p className={cx('mb-4 rounded-xl px-3 py-2.5 text-sm', cancels ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-800')}>
                {cancels
                    ? 'The order will be cancelled.'
                    : CLOSED.includes(status)
                        ? `The order is already ${getStatusConfig(status).label.toLowerCase()}, so that stays. It is only marked as fake.`
                        : `You cannot cancel an order at ${getStatusConfig(status).label}, so it is only marked as fake. Ask an admin to cancel it.`}
                {withCourier && ' The parcel is already with the courier: ask them to bring it back.'}
                {reallyPaid && ' The customer has paid: send the money back separately, under Payment attempts on the order.'}
            </p>
            <Field label="Note (optional)">
                <textarea className={TEXTAREA} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Phone is off, address does not exist" />
            </Field>
            <div className="mt-4 space-y-2">
                {phone && tick(blockPhone, setBlockPhone, <>Block this phone <span className="font-mono text-gray-600">{phone}</span></>, 'Nobody can order with this number again.')}
                {ip && tick(blockIp, setBlockIp, <>Block this IP <span className="font-mono text-gray-600">{ip}</span></>,
                    'This can stop other customers too: many people on one mobile network share an IP. Use it only for repeated fakes.')}
            </div>
        </Modal>
    );
}

/** The quick "Genuine" answer, and taking an answer back ('' clears it). */
export function useVerdict() {
    const [setVerdict, { isLoading }] = useSetOrderVerdictMutation();
    const judge = async (order: { _id: string; orderId?: string }, verdict: 'genuine' | '') => {
        try {
            await setVerdict({ id: order._id, verdict }).unwrap();
            toast.success(verdict ? `${order.orderId} marked genuine` : `${order.orderId}: answer removed`);
        } catch (e) {
            toast.error(apiError(e, 'Could not save'));
        }
    };
    return { judge, isLoading };
}
