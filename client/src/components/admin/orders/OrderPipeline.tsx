/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState } from 'react';
import {
    LuCheck, LuCopy, LuArrowRight, LuUndo2, LuTruck, LuX, LuEye, LuFileText, LuReceiptText, LuCopyPlus,
    LuShieldCheck, LuPrinter, LuDownload, LuTag,
} from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { copyText as copyClipboard } from '@/lib/copyText';
import {
    useUpdateOrderStatusMutation, useIssueMemoMutation, useReprintMemoMutation,
} from '@/redux/api/orderApi';
import { useViewRole } from '@/components/admin/viewRole';
import { FORWARD_STEPS, ORDER_DESK_STEPS, statusProgressIndex, STATUS_COLOR as STEP_COLOR, getStatusConfig } from '@/lib/orderStatus';
import { can, nextStatuses } from '@/components/admin/access';
import { Btn, Modal, Field, TEXTAREA, cx } from '@/components/admin/ui';
import { CancelOrderModal, SmsButton } from './OrderActions';
import { orderSummaryText, orderDivisions, divisionLabel, openOrderPapers, openMemo, openChallan } from './orderPapers';
import PrintOrdersModal from '@/components/admin/print/PrintOrdersModal';
import { SURFACE } from '@/components/admin/dashboards/OrdersOverview';

/** What the step means for whoever is at the desk. */
const STEP_HINT: Record<string, string> = {
    pending: 'Call the customer, check the size and price, then confirm.',
    confirmed: 'Confirmed. Now send it to the factory.',
    factory: 'Being made. When the goods are ready, move it to courier entry.',
    courier_entry: 'Goods are ready. Now send the parcel to the courier.',
    shipped: 'On its way with the courier.',
};
const FACTORY_HINT = 'Download the challan, then make and pack what is on it.';

const NEXT_LABEL: Record<string, string> = {
    confirmed: 'Send to factory',
    factory: 'Move to courier entry',
};

const ALL = [...ORDER_DESK_STEPS, 'delivered', 'cancelled', 'returned', 'refunded'];

function apiError(e: unknown, fallback: string) {
    return (e as { data?: { message?: string } })?.data?.message || fallback;
}
const when = (d?: string) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const tryOpen = (fn: () => void) => {
    try { fn(); } catch (e) { toast.error((e as Error).message || 'Could not open the paper'); }
};

/** Where the order stands and the next thing to do. `onSend` opens the page's "Send to courier" check. */
export default function OrderPipeline({ order, onSend }: { order: any; onSend: () => void }) {
    const { role } = useViewRole();
    const [updateStatus, { isLoading: isMoving }] = useUpdateOrderStatusMutation();
    const [issueMemo, { isLoading: isIssuingMemo }] = useIssueMemoMutation();
    const [reprintMemo, { isLoading: isReprintingMemo }] = useReprintMemoMutation();
    const [copied, setCopied] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [reprint, setReprint] = useState(false);
    const [labelOpen, setLabelOpen] = useState(false);
    const [reason, setReason] = useState('');

    const status: string = order?.status || 'pending';
    const idx = ORDER_DESK_STEPS.indexOf(status);
    const onDesk = idx >= 0;
    const busy = isMoving;
    // Every step to Delivered; none for an order that ended another way.
    const at = statusProgressIndex(status);
    const allowed = nextStatuses(role, status, ALL);
    const may = (to: string) => allowed.includes(to);
    const isFactory = role === 'factory';
    const jobs: any[] = order?.jobs || [];

    const move = async (to: string, done: string) => {
        try {
            await updateStatus({ id: order._id, status: to }).unwrap();
            toast.success(done);
        } catch (e) {
            toast.error(apiError(e, 'Could not change the status'));
        }
    };

    const copySummary = async () => {
        try {
            if (!(await copyClipboard(orderSummaryText(order)))) throw new Error('blocked');
            setCopied(true);
            toast.success('Order summary copied');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Could not copy — your browser blocked the clipboard');
        }
    };

    /* ── The memo: its original once, view copies any time, a duplicate with a reason ── */

    const doIssueMemo = async () => {
        if (!window.confirm('Issue the memo now? The original prints once — after that only view copies, or a duplicate from an admin.')) return;
        try {
            const res: any = await issueMemo(order._id).unwrap();
            toast.success('Memo issued');
            tryOpen(() => openMemo(res?.data || order, 'original'));
        } catch (e) {
            toast.error(apiError(e, 'Could not issue the memo'), { duration: 6000 });
        }
    };

    const submitReprint = async () => {
        if (!reprint) return;
        const why = reason.trim();
        if (why.length < 3) { toast.error('Write why a duplicate is needed'); return; }
        try {
            const res: any = await reprintMemo({ id: order._id, reason: why }).unwrap();
            tryOpen(() => openMemo(res?.data || order, 'duplicate', why));
            toast.success('Duplicate recorded on the order');
            setReprint(false);
            setReason('');
        } catch (e) {
            toast.error(apiError(e, 'Could not make the duplicate'));
        }
    };

    const next = ORDER_DESK_STEPS[idx + 1];
    const prev = idx > 0 ? ORDER_DESK_STEPS[idx - 1] : null;
    const hint = isFactory && ['confirmed', 'factory'].includes(status) ? FACTORY_HINT : STEP_HINT[status];

    // Papers show once the order is confirmed, to whoever may see them.
    const showPapers = idx >= 1 && (can(role, 'viewPapers') || can(role, 'issueMemo'));
    const memo = order?.memo || {};

    return (
        <section className={SURFACE}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-5 py-3">
                <div>
                    <h2 className="text-[15px] font-semibold text-gray-900">Order progress</h2>
                    <p className="text-xs text-gray-500">{onDesk ? hint : `This order is ${getStatusConfig(status).label.toLowerCase()}.`}</p>
                </div>
                <div className="flex items-center gap-4">
                    {prev && status !== 'shipped' && may(prev) && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => move(prev, `Moved back to ${getStatusConfig(prev).label}`)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-800 disabled:opacity-50"
                        >
                            <LuUndo2 size={13} /> Back to {getStatusConfig(prev).label}
                        </button>
                    )}
                    {status !== 'pending' && may('cancelled') && (
                        <button type="button" disabled={busy} onClick={() => setCancelOpen(true)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50">
                            <LuX size={13} /> Cancel order
                        </button>
                    )}
                </div>
            </header>

            {/* Steps */}
            {at >= 0 && <ol className="flex gap-1 overflow-x-auto px-5 py-5 [scrollbar-width:none]">
                {FORWARD_STEPS.map((step, i) => {
                    const reached = i <= at;
                    const current = i === at;
                    const color = STEP_COLOR[step];
                    return (
                        <li key={step} className="flex min-w-[96px] flex-1 flex-col gap-2">
                            <div className="h-1.5 rounded-full" style={{ background: reached ? color : '#E5E7EB' }} />
                            <span
                                className="flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold"
                                style={{ color: reached ? color : '#9CA3AF' }}
                            >
                                <span
                                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] text-white"
                                    style={{ background: reached ? color : '#D1D5DB', boxShadow: current ? `0 0 0 3px ${color}33` : undefined }}
                                >
                                    {reached && !current ? <LuCheck size={10} /> : i + 1}
                                </span>
                                {getStatusConfig(step).label}
                            </span>
                        </li>
                    );
                })}
            </ol>}

            {/* What to do now */}
            <div className={cx('flex flex-wrap items-center gap-2 px-5 pb-5 empty:hidden [&_button]:rounded-md! [&_a]:rounded-md!', at < 0 && 'pt-4')}>
                {status === 'pending' && (<>
                    {may('confirmed') && (
                        <button type="button" disabled={busy} onClick={() => move('confirmed', 'Order confirmed')}
                            className="inline-flex h-10 items-center gap-2 rounded-md px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 disabled:opacity-50"
                            style={{ background: STEP_COLOR.confirmed }}>
                            <LuCheck size={16} /> Confirm order
                        </button>
                    )}
                    {may('cancelled') && (
                        <button type="button" disabled={busy} onClick={() => setCancelOpen(true)}
                            className="inline-flex h-10 items-center gap-2 rounded-md border border-gray-200 px-4 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50">
                            <LuX size={15} /> Cancel order
                        </button>
                    )}
                    {!may('confirmed') && <p className="text-sm text-gray-500">Waiting for the call centre to confirm.</p>}
                </>)}

                {status === 'courier_entry' && can(role, 'courier') && !order?.consignmentId && (
                    <button type="button" disabled={busy} onClick={onSend}
                        className="inline-flex h-10 items-center gap-2 rounded-md px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 disabled:opacity-50"
                        style={{ background: STEP_COLOR.shipped }}>
                        <LuTruck size={16} /> Send to courier
                    </button>
                )}

                {NEXT_LABEL[status] && next && may(next) && (
                    <button type="button" disabled={busy} onClick={() => move(next, `Moved to ${getStatusConfig(next).label}`)}
                        className="inline-flex h-10 items-center gap-2 rounded-md px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 disabled:opacity-50"
                        style={{ background: STEP_COLOR[next] }}>
                        {NEXT_LABEL[status]} <LuArrowRight size={15} />
                    </button>
                )}

                {(idx >= 1 || status === 'cancelled') && can(role, 'sms') && <SmsButton order={order} />}

                {idx >= 1 && (
                    <button type="button" onClick={copySummary}
                        className="inline-flex h-10 items-center gap-2 rounded-md border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50">
                        {copied ? <LuCheck size={15} /> : <LuCopy size={15} />} Copy summary
                    </button>
                )}

                {['courier_entry', 'shipped'].includes(status) && can(role, 'courier') && (
                    <button type="button" onClick={() => setLabelOpen(true)}
                        className="inline-flex h-10 items-center gap-2 rounded-md border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50">
                        <LuTag size={15} /> Courier label
                    </button>
                )}

                {status === 'courier_entry' && may('shipped') && (
                    <button type="button" disabled={busy}
                        onClick={() => { if (window.confirm('Mark shipped without booking a courier here?')) move('shipped', 'Marked shipped'); }}
                        className="text-xs font-medium text-gray-500 underline-offset-2 hover:text-gray-800 hover:underline disabled:opacity-50">
                        Shipped another way
                    </button>
                )}

            </div>

            {/* Papers */}
            {showPapers && (
                <div className="border-t border-gray-100 px-5 py-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-gray-900">Memo &amp; challans</h3>
                        {can(role, 'viewPapers') && !isFactory && (
                            <button type="button" onClick={() => tryOpen(() => openOrderPapers(order, { kind: 'all' }))}
                                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50">
                                <LuPrinter size={14} /> All papers
                            </button>
                        )}
                    </div>

                    <div className="divide-y divide-gray-100 rounded-md border border-gray-200">
                        {/* Memo — the customer's bill; the factory never sees it */}
                        {!isFactory && (
                            <PaperRow
                                icon={<LuReceiptText size={16} />}
                                title="Memo"
                                sub="Customer’s bill"
                                state={memo.issuedAt
                                    ? <Issued at={memo.issuedAt} by={memo.issuedBy?.name} reprints={memo.reprints?.length || 0} />
                                    : <span className="text-xs text-gray-400">Not issued yet</span>}
                            >
                                {!memo.issuedAt && can(role, 'issueMemo') && (
                                    <SmallBtn primary disabled={isIssuingMemo} onClick={doIssueMemo}>
                                        <LuShieldCheck size={13} /> {isIssuingMemo ? 'Issuing…' : 'Issue memo'}
                                    </SmallBtn>
                                )}
                                {can(role, 'viewPapers') && (
                                    <SmallBtn onClick={() => tryOpen(() => openMemo(order, 'view'))}><LuEye size={13} /> View</SmallBtn>
                                )}
                                {memo.issuedAt && can(role, 'reprint') && (
                                    <SmallBtn onClick={() => { setReason(''); setReprint(true); }}><LuCopyPlus size={13} /> Duplicate</SmallBtn>
                                )}
                            </PaperRow>
                        )}

                        {/* Challans — one per division, numbered by the server */}
                        {jobs.length > 0 ? jobs.map((job) => (
                            <PaperRow
                                key={job._id}
                                icon={<LuFileText size={16} />}
                                title={`Challan ${job.challanNo || ''}`}
                                sub={job.label || divisionLabel(job.division)}
                                state={<span className="text-xs text-gray-500">{job.unitsTotal} {job.unitsTotal === 1 ? 'piece' : 'pieces'}</span>}
                            >
                                {can(role, 'viewPapers') && (
                                    <SmallBtn onClick={() => tryOpen(() => openChallan(order, job))}><LuDownload size={13} /> Challan PDF</SmallBtn>
                                )}
                            </PaperRow>
                        )) : orderDivisions(order).map((d) => (
                            // Older orders (before challan numbers).
                            <PaperRow key={d} icon={<LuFileText size={16} />} title="Challan" sub={divisionLabel(d)}
                                state={<span className="text-xs text-gray-400">Older order — no challan number</span>}>
                                {can(role, 'viewPapers') && (
                                    <SmallBtn onClick={() => tryOpen(() => openOrderPapers(order, { kind: 'challan', division: d }))}><LuDownload size={13} /> Challan PDF</SmallBtn>
                                )}
                            </PaperRow>
                        ))}
                    </div>
                </div>
            )}

            <PrintOrdersModal job={labelOpen ? { kind: 'labels', ids: [order._id] } : null} onClose={() => setLabelOpen(false)} />

            {cancelOpen && <CancelOrderModal order={order} open onClose={() => setCancelOpen(false)} />}

            <Modal
                open={reprint}
                onClose={() => setReprint(false)}
                title="Duplicate memo"
                subtitle="The paper prints marked DUPLICATE, and the reason is saved on the order."
                width="max-w-md"
                footer={<>
                    <Btn onClick={() => setReprint(false)}>Cancel</Btn>
                    <Btn variant="primary" onClick={submitReprint} disabled={isReprintingMemo}>
                        {isReprintingMemo ? 'Saving…' : 'Print duplicate'}
                    </Btn>
                </>}
            >
                <Field label="Why is a duplicate needed?" required>
                    <textarea className={TEXTAREA} rows={3} autoFocus value={reason} onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. The original was torn in the factory" />
                </Field>
            </Modal>
        </section>
    );
}

function PaperRow({ icon, title, sub, state, children }: {
    icon: React.ReactNode; title: string; sub?: string; state: React.ReactNode; children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-600">{icon}</span>
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{title}{sub && <span className="ml-1.5 font-normal text-gray-500">· {sub}</span>}</p>
                    <div className="mt-0.5">{state}</div>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">{children}</div>
        </div>
    );
}

function Issued({ at, by, reprints }: { at: string; by?: string; reprints: number }) {
    return (
        <span className="inline-flex flex-wrap items-center gap-x-2 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700"><LuCheck size={12} /> Issued {when(at)}</span>
            {by && <span className="text-gray-500">by {by}</span>}
            {reprints > 0 && <span className="font-medium text-amber-700">· {reprints} duplicate{reprints > 1 ? 's' : ''}</span>}
        </span>
    );
}

function SmallBtn({ primary, disabled, onClick, children }: {
    primary?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode;
}) {
    return (
        <button type="button" disabled={disabled} onClick={onClick}
            className={cx('inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition disabled:opacity-50',
                primary ? 'bg-gray-900 text-white hover:bg-gray-700' : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50')}>
            {children}
        </button>
    );
}
