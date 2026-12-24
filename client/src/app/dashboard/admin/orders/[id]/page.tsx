"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
    FiArrowLeft,
    FiTruck,
    FiPackage,
    FiDollarSign,
    FiMapPin,
    FiUser,
    FiClock,
    FiCheckCircle,
    FiPrinter,
    FiEdit3,
    FiSave,
    FiMail,
    FiPhone,
    FiSend,
    FiCopy,
    FiExternalLink,
    FiRefreshCw,
    FiX,
    FiAlertCircle
} from 'react-icons/fi';
import {
    useGetAdminOrderByIdQuery,
    useUpdateOrderStatusMutation,
    useUpdatePaymentStatusMutation,
    useAddAdminNoteMutation
} from '@/redux/api/orderApi';
import { useBookCourierPackageMutation, useRefreshCourierStatusMutation } from '@/redux/api/courierApi';
import OrderProgress from '@/components/order/OrderProgress';
import { toast } from 'react-hot-toast';
import { copyText as copyClipboard } from '@/lib/copyText';
import {
    ORDER_STATUS_CONFIG,
    getStatusConfig,
    paymentMethodLabel,
    courierStatusLabel,
    courierStatusBadgeClass
} from '@/lib/orderStatus';
import FraudOrderBanner from '../../fraud-check/FraudOrderBanner';
import PrintOrdersModal, { type PrintKind } from '@/components/admin/print/PrintOrdersModal';
import EditOrderModal from '@/components/admin/orders/EditOrderModal';
import OrderPipeline from '@/components/admin/orders/OrderPipeline';
import { CancelOrderModal } from '@/components/admin/orders/OrderActions';
import FakeOrderCard from '@/components/admin/orders/FakeOrderCard';
import OrderTrackingCard from '@/components/admin/marketing/OrderTrackingCard';
import PaymentAttempts from '@/components/admin/orders/PaymentAttempts';
import { DemoMark, FakeOrderModal, showsFakeCard, onlinePaymentUnfinished } from '@/components/admin/orders/orderRisk';
import { can, nextStatuses, ROLE_LABEL } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';
import { OrderVendorCard, AdvanceRows } from '@/components/admin/vendors/OrderVendorParts';
import { VendorBadge } from '@/components/admin/vendors/vendorUi';
import { useGetVendorsQuery } from '@/redux/api/vendorApi';
import { Btn, LoadFailed, fmtDateTime, taka } from '@/components/admin/ui';
import { SURFACE } from '@/components/admin/dashboards/OrdersOverview';
import { toneOf } from '@/components/admin/tones';

// Shared status badge built from the canonical 11-state config
const StatusBadge = ({ status }: { status: string }) => {
    const { label, badgeBg, badgeText, icon: Icon } = getStatusConfig(status);
    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-semibold ${badgeBg} ${badgeText}`}>
            <Icon size={14} />
            <span>{label}</span>
        </span>
    );
};

const PAY_LOOK: Record<string, { label: string; cls: string }> = {
    pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-700' },
    paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-700' },
    failed: { label: 'Failed', cls: 'bg-red-50 text-red-700' },
    refunded: { label: 'Refunded', cls: 'bg-violet-50 text-violet-700' },
};

/** One of the cards across the top, in the dashboard's colours. */
function Glance({ label, value, note, icon, tone }: { label: string; value: React.ReactNode; note: React.ReactNode; icon: React.ReactNode; tone: string }) {
    const [from, to, ground, edge] = toneOf(tone);
    return (
        <div className={`flex items-start gap-3 p-4 ${SURFACE}`} style={{ backgroundColor: ground, borderColor: edge }}>
            <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-white sm:flex" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>{icon}</span>
            <div className="min-w-0">
                <p className="text-xs font-medium text-gray-500">{label}</p>
                <p className="mt-0.5 break-words text-base font-semibold leading-snug text-gray-900">{value}</p>
                <p className="mt-0.5 text-xs text-gray-600">{note}</p>
            </div>
        </div>
    );
}

/** One part of the page. `flush`: the content brings its own padding. */
function Box({ title, icon, aside, flush, children }: { title: string; icon: React.ReactNode; aside?: React.ReactNode; flush?: boolean; children: React.ReactNode }) {
    return (
        <section className={`overflow-hidden ${SURFACE}`}>
            <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-gray-900"><span className="text-[var(--color-primary)]">{icon}</span>{title}</h2>
                {aside}
            </header>
            {flush ? children : <div className="px-5 py-4">{children}</div>}
        </section>
    );
}

const Pair = ({ label, value }: { label: React.ReactNode; value: React.ReactNode }) => (
    <div className="flex items-start justify-between gap-4 text-sm">
        <span className="shrink-0 text-gray-500">{label}</span><span className="min-w-0 text-right font-medium text-gray-900">{value}</span>
    </div>
);

/** A saved order line. The list-price fields are newer — older orders do not have them. */
interface OrderLine {
    name: string;
    image?: string;
    product?: { thumbnail?: string } | null;
    price: number;
    quantity: number;
    returnedQty?: number;
    total?: number;
    color?: string;
    size?: string;
    sku?: string;
    variant?: { sku?: string };
    originalPrice?: number;
    discountPercent?: number;
    priceOverridden?: boolean;
}

interface TimelineStep {
    status: string;
    note?: string;
    createdAt?: string;
    /** Who made the change (staff name and role), when the server recorded it. */
    by?: { name?: string; role?: string };
}

/** One shipment of the order (orders normally have exactly one). */
interface OrderPackage {
    _id: string;
    status: string;
    subtotal: number;
    consignmentId?: string;
    trackingNumber?: string;
    courierStatus?: string;
    courierBookedAt?: string;
    courierAttemptAt?: string;
    carrier?: string;
}

// An order may still be corrected while it is one of these and no parcel has gone to the
// courier. Mirrors EDITABLE_STATUSES / editBlockedReason() in
// Karmo_Server/src/app/modules/order/order.service.ts — change the two together.
// The server decides; this only decides whether to offer the button, and says why not.
const EDITABLE_STATUSES = ['pending', 'confirmed'];

function editBlockedReason(order: { status?: string; packages?: OrderPackage[] }): string | null {
    for (const pkg of order.packages || []) {
        if (pkg.consignmentId) return 'Booked with Steadfast — their API cannot change a parcel, so edit it in the Steadfast panel.';
        if (pkg.courierAttemptAt) return 'A send to Steadfast has not finished. Check the courier card below first.';
        if (pkg.trackingNumber) return 'This order already carries a courier tracking number.';
    }
    if (!EDITABLE_STATUSES.includes(order.status || '')) {
        return `An order that is ${getStatusConfig(order.status || '').label.toLowerCase()} can no longer be edited.`;
    }
    return null;
}

/** Activity-log lines that are not order steps. */
const DESK_EVENTS: Record<string, string> = { fraud_check: 'Fake-order check', payment_received: 'Payment Received' };

/** The order fields a courier booking reads. */
interface CourierOrder {
    orderId?: string;
    total?: number;
    paymentMethod?: string;
    paymentStatus?: string;
    advancePaid?: number;
    shippingCost?: number;
    discount?: number;
    note?: string;
    shippingAddress?: { fullName?: string; phone?: string; address?: string; area?: string; city?: string; postalCode?: string };
    packages?: { _id: string }[];
}

// Steadfast's public tracking page — the code must be pasted there; there is no verified deep-link format.
const STEADFAST_TRACKING_URL = 'https://steadfast.com.bd/tracking';

// The courier takes a parcel only from Courier Entry (bookCore in backend courier.service.ts).
const SENDABLE_STATUS = 'courier_entry';

type Carrier = 'pathao' | 'steadfast';
const CARRIER_NAME: Record<Carrier, string> = { pathao: 'Pathao', steadfast: 'Steadfast' };

/** The server's error message from an RTK Query failure, else the fallback. */
const apiError = (e: unknown, fallback: string) =>
    (e as { data?: { message?: string } } | null)?.data?.message || fallback;

// Mirrors codFor(order) in backend courier.service.ts — change the two together. Read-only:
// it only shows the amount; the server works it out again when it books.
function codFor(order: CourierOrder): number {
    return order.paymentStatus === 'paid' ? 0 : Math.max(0, Math.round((order.total || 0) - (order.advancePaid || 0)));
}

// What bookCore() in courier.service.ts sends to the courier, rebuilt the same way,
// so the confirmation shows exactly what will go out.
function courierPayload(order: CourierOrder) {
    const a = order.shippingAddress || {};
    return {
        invoice: String(order.orderId || ''),
        recipientName: a.fullName || '',
        recipientPhone: (a.phone || '').replace(/\D/g, '').slice(-11),
        recipientAddress: [a.address, a.area, a.city, a.postalCode].filter(Boolean).join(', '),
        codAmount: codFor(order),
        note: order.note || '',
    };
}

/** Confirmation before a real Pathao or Steadfast parcel is created. */
function SendToCourierModal({ order, title, sending, error, onCancel, onConfirm }: {
    order: CourierOrder;
    title: string;
    sending: boolean;
    error: string;
    onCancel: () => void;
    onConfirm: (carrier: Carrier) => void;
}) {
    const [carrier, setCarrier] = useState<Carrier>('pathao');
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !sending) onCancel(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [sending, onCancel]);

    const p = courierPayload(order);
    const method = (order.paymentMethod || '').toLowerCase();
    const codHint = p.codAmount > 0 ? '' :
        method !== 'cod' ? `Paid by ${paymentMethodLabel(order.paymentMethod || '') || 'another method'} — nothing to collect.` :
        order.paymentStatus === 'paid' ? 'Already paid — nothing to collect.' : '';

    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={sending ? undefined : onCancel} />
            <div role="dialog" aria-modal="true" aria-labelledby="send-steadfast-title" className="relative w-full max-w-md bg-white rounded-md border border-gray-200 shadow-xl flex flex-col max-h-[90vh]">
                <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-gray-100">
                    <div className="flex items-center gap-2 text-gray-800">
                        <FiSend className="text-[var(--color-primary)]" size={18} />
                        <div>
                            <h3 id="send-steadfast-title" className="font-bold">Send to courier</h3>
                            <p className="text-xs text-gray-500">{title}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onCancel} disabled={sending} aria-label="Close" className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40">
                        <FiX size={16} />
                    </button>
                </div>

                <div className="px-6 py-4 space-y-4 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-2">
                        {(Object.keys(CARRIER_NAME) as Carrier[]).map((c) => (
                            <button key={c} type="button" onClick={() => setCarrier(c)} disabled={sending} aria-pressed={carrier === c}
                                className={`rounded-md border px-3 py-2.5 text-sm font-bold transition ${carrier === c ? 'border-[var(--color-primary)] bg-[var(--color-primary-lightest)] text-[var(--color-primary)]' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                                {CARRIER_NAME[c]}
                            </button>
                        ))}
                    </div>
                    <div className="space-y-2.5 text-sm">
                        <div className="flex gap-3">
                            <span className="w-20 shrink-0 text-xs font-bold text-gray-400 uppercase pt-0.5">Name</span>
                            <span className="font-semibold text-gray-800">{p.recipientName || '—'}</span>
                        </div>
                        <div className="flex gap-3">
                            <span className="w-20 shrink-0 text-xs font-bold text-gray-400 uppercase pt-0.5">Phone</span>
                            <span className="font-mono text-gray-800">{p.recipientPhone || '—'}</span>
                        </div>
                        <div className="flex gap-3">
                            <span className="w-20 shrink-0 text-xs font-bold text-gray-400 uppercase pt-0.5">Address</span>
                            <span className="text-gray-700 break-words min-w-0">{p.recipientAddress || '—'}</span>
                        </div>
                        <div className="flex gap-3">
                            <span className="w-20 shrink-0 text-xs font-bold text-gray-400 uppercase pt-0.5">Note</span>
                            <span className="text-gray-700 break-words min-w-0 whitespace-pre-line">{p.note || <span className="text-gray-400">No note</span>}</span>
                        </div>
                        <div className="flex gap-3">
                            <span className="w-20 shrink-0 text-xs font-bold text-gray-400 uppercase pt-0.5">Invoice</span>
                            <span className="font-mono text-xs text-gray-600 pt-0.5">{p.invoice}</span>
                        </div>
                    </div>

                    <div className={`rounded-md border px-4 py-3 ${p.codAmount > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-gray-50 border-gray-200'}`}>
                        <div className="flex items-center justify-between gap-3">
                            <span className={`text-sm font-semibold ${p.codAmount > 0 ? 'text-emerald-700' : 'text-gray-600'}`}>COD amount {CARRIER_NAME[carrier]} will collect</span>
                            <span className={`text-lg font-bold ${p.codAmount > 0 ? 'text-emerald-700' : 'text-gray-500'}`}>৳{p.codAmount.toLocaleString()}</span>
                        </div>
                        {codHint && <p className="text-xs text-gray-500 mt-1">{codHint}</p>}
                    </div>

                    <p className="text-xs text-gray-400">Check these details first — after sending, changes must be made in the {CARRIER_NAME[carrier]} panel.</p>

                    {error && (
                        <div role="alert" className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-md px-3 py-2.5">
                            <FiAlertCircle size={14} className="shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/50">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={sending}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 transition-all disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => onConfirm(carrier)}
                        disabled={sending}
                        className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-md text-sm font-bold hover:bg-[var(--color-primary-dark)] transition-all shadow-md disabled:opacity-50 flex items-center gap-2"
                    >
                        <FiSend size={14} />
                        {sending ? 'Sending…' : `Send with ${CARRIER_NAME[carrier]}`}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function OrderDetailsPage() {
    const { id } = useParams();
    const router = useRouter();
    const { data: orderResponse, isLoading, error: orderError, refetch: refetchOrder } = useGetAdminOrderByIdQuery(id);
    const order = orderResponse?.data;

    const [updateStatus, { isLoading: isUpdatingStatus }] = useUpdateOrderStatusMutation();
    const [updatePayment, { isLoading: isUpdatingPayment }] = useUpdatePaymentStatusMutation();
    const [addNote, { isLoading: isAddingNote }] = useAddAdminNoteMutation();
    const [bookCourier, { isLoading: isSending }] = useBookCourierPackageMutation();
    const [refreshCourier] = useRefreshCourierStatusMutation();
    const [busyPkg, setBusyPkg] = useState<string | null>(null);
    // The parcel waiting in the "Send to courier" confirmation, and why the last send failed.
    const [sendPkgId, setSendPkgId] = useState<string | null>(null);
    const [sendError, setSendError] = useState('');
    // What this person may do comes from their role (components/admin/access.ts); the server checks again.
    const { role } = useViewRole();
    const seeMoney = can(role, 'seeMoney');
    const [cancelOpen, setCancelOpen] = useState(false);
    const [fakeOpen, setFakeOpen] = useState(false);
    const [allLog, setAllLog] = useState(false);
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true }, { skip: !order?.vendor || role === 'factory' });
    const vendorColor = vendors.find((v) => v._id === order?.vendor)?.color;

    const openSendToCourier = (packageId: string) => {
        setSendError('');
        setSendPkgId(packageId);
    };

    const closeSendToCourier = () => {
        if (isSending) return;
        setSendPkgId(null);
        setSendError('');
    };

    const handleSendToCourier = async (carrier: Carrier) => {
        if (!order?._id || !sendPkgId) return;
        setSendError('');
        try {
            const res = await bookCourier({ orderId: order._id, packageId: sendPkgId, carrier }).unwrap();
            const code = res?.data?.trackingNumber;
            toast.success(code ? `Sent with ${CARRIER_NAME[carrier]} — ${code}` : `Sent with ${CARRIER_NAME[carrier]}`);
            setSendPkgId(null);
        } catch (e) {
            setSendError(apiError(e, `Could not send with ${CARRIER_NAME[carrier]}.`));
        }
    };

    const handleRefreshCourier = async (packageId: string) => {
        if (!order?._id) return;
        setBusyPkg(packageId);
        try {
            const res = await refreshCourier({ orderId: order._id, packageId }).unwrap();
            toast.success(`Courier status: ${res?.data?.courierStatus ? courierStatusLabel(res.data.courierStatus) : 'updated'}`);
            if (res?.data?.needsConfirmation) {
                toast('The courier is sending this parcel back — mark the order Returned when it arrives.', { icon: '↩️', duration: 7000 });
            }
        } catch (e) {
            toast.error(apiError(e, 'Failed to fetch the courier status'));
        } finally { setBusyPkg(null); }
    };

    const copyText = async (code: string) => {
        try {
            if (!(await copyClipboard(code))) throw new Error('blocked');
            toast.success('Copied');
        } catch {
            toast.error('Could not copy — select the code and copy it by hand');
        }
    };

    const [adminNote, setAdminNote] = useState('');
    const [selectedStatus, setSelectedStatus] = useState('');
    const [selectedPaymentStatus, setSelectedPaymentStatus] = useState('');
    const [printKind, setPrintKind] = useState<PrintKind | null>(null);
    const [isEditing, setIsEditing] = useState(false);

    const handleUpdateStatus = async () => {
        if (!selectedStatus) return;
        // Cancelling needs a reason — the modal asks for it.
        if (selectedStatus === 'cancelled') { setCancelOpen(true); setSelectedStatus(''); return; }
        try {
            await updateStatus({ id, status: selectedStatus }).unwrap();
            toast.success('Order status updated');
            setSelectedStatus('');
        } catch (error) {
            toast.error(apiError(error, 'Failed to update status'));
        }
    };

    const handleUpdatePayment = async () => {
        if (!selectedPaymentStatus) return;
        // A refund needs a reason; a refunded order no longer counts as a sale anywhere.
        let note: string | undefined;
        if (selectedPaymentStatus === 'refunded') {
            note = window.prompt('Why is the money given back? (a refunded order no longer counts as a sale)')?.trim();
            if (!note || note.length < 3) { toast.error('Write the reason for the refund (at least 3 letters)'); return; }
        }
        for (let asked = false; ; asked = true) {
            try {
                await updatePayment({ id, paymentStatus: selectedPaymentStatus, note }).unwrap();
                toast.success('Payment status updated');
                setSelectedPaymentStatus('');
                return;
            } catch (error) {
                const said = apiError(error, 'Failed to update payment');
                // The parcel is with a courier that will still ask for cash: the server wants to know how the money came.
                if (!asked && selectedPaymentStatus === 'paid' && said.startsWith('This parcel is with ')) {
                    const r = window.prompt(said)?.trim();
                    if (r && r.length >= 3) { note = r; continue; }
                    if (r !== undefined) toast.error('Write how the money came (at least 3 letters)');
                    return;
                }
                toast.error(said);
                return;
            }
        }
    };

    const handleAddNote = async () => {
        if (!adminNote) return;
        try {
            await addNote({ id, note: adminNote }).unwrap();
            toast.success('Note added');
            setAdminNote('');
        } catch (error) {
            toast.error(apiError(error, 'Failed to add note'));
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="animate-spin w-10 h-10 border-4 border-[var(--color-primary)] border-t-transparent rounded-full font-medium"></div>
            </div>
        );
    }

    if (!order && orderError && ![403, 404].includes(Number((orderError as { status?: unknown }).status))) {
        return <div className="p-8 text-center"><LoadFailed onRetry={refetchOrder} /></div>;
    }

    if (!order) {
        return <div className="p-8 text-center text-gray-500">Order not found</div>;
    }

    // One order is one parcel; its courier booking lives on the order itself.
    const parcelShown = order.status === SENDABLE_STATUS || !!order.consignmentId;
    const packages: OrderPackage[] = parcelShown ? [{
        _id: order._id, status: order.status, subtotal: order.total || 0,
        consignmentId: order.consignmentId, trackingNumber: order.trackingNumber, courierStatus: order.courierStatus,
        courierBookedAt: order.courierBookedAt, carrier: order.carrier,
    }] : [];
    const sendPkg = sendPkgId ? packages.find((p) => p._id === sendPkgId) : undefined;
    // Tracking typed in by hand (no booking here). Shown read-only so older data is never hidden.
    const editBlocked = editBlockedReason(order);
    // Only the moves this role may make from here.
    const statusChoices = nextStatuses(role, order.status || 'pending', Object.keys(ORDER_STATUS_CONFIG));
    const legacyTracking = order.consignmentId ? '' : [order.carrier, order.trackingNumber]
        .map((v: unknown) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean)
        .join(' · ');

    const ship = order.shippingAddress || {};
    // The person on the order comes first; the account it was placed from may be someone else's.
    const account = order.user?.firstName ? `${order.user.firstName} ${order.user.lastName || ''}`.trim() : '';
    const phone: string = ship.phone || order.user?.phone || '';
    const customerName: string = ship.fullName || account || 'Guest';
    const place = [ship.area, ship.city].filter(Boolean).join(', ');
    const pieces = order.items.reduce((n: number, i: OrderLine) => n + (i.quantity || 0), 0);
    const methodLabel = order.paymentMethod ? paymentMethodLabel(order.paymentMethod) : '—';
    const pay = PAY_LOOK[order.paymentStatus] || PAY_LOOK.pending;
    const closed = ['cancelled', 'returned', 'refunded'].includes(order.status);
    // Newest first, so the last thing that happened is on top.
    const log: TimelineStep[] = [...(order.timeline || [])].reverse();
    // Up to the courier the order desk already shows the steps.
    const onTheWay = !['pending', 'confirmed', 'factory', 'challan_ready', 'courier_entry'].includes(order.status);

    return (
        <div className="mb-10 space-y-4">
            {/* Which order, where it stands, and what can be done with the whole of it */}
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                    <button type="button" onClick={() => router.back()} aria-label="Back" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50">
                        <FiArrowLeft size={17} />
                    </button>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">{order.orderId || order.orderNumber}</h1>
                            <button type="button" onClick={() => copyText(order.orderId || order.orderNumber)} aria-label="Copy the order number" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><FiCopy size={14} /></button>
                            <StatusBadge status={order.status} />
                            {role !== 'factory' && order.vendorName && <VendorBadge name={order.vendorName} color={vendorColor} className="py-1!" />}
                        </div>
                        <p className="mt-1 text-[13px] text-gray-500">Placed {fmtDateTime(order.createdAt)}{order.source === 'manual' ? ' · Phone / walk-in order' : ''}{order.createdBy?.name ? ` · taken by ${order.createdBy.name}` : ''}</p>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2 [&>*]:rounded-md!">
                    {phone && role !== 'factory' && <a href={`tel:${phone}`} className="inline-flex h-9 items-center gap-1.5 border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50"><FiPhone size={14} /> Call</a>}
                    {can(role, 'editOrder') && <Btn icon={<FiEdit3 size={14} />} onClick={() => setIsEditing(true)} disabled={!!editBlocked} title={editBlocked || undefined}>Edit order</Btn>}
                    {/* Invoice = Karmo's memo in a print preview (Print / Save as PDF there). */}
                    {seeMoney && <Btn variant="primary" icon={<FiPrinter size={14} />} onClick={() => setPrintKind('invoices')}>Invoice</Btn>}
                </div>
            </div>

            {/* The four things looked for first */}
            <div className={`grid grid-cols-2 gap-3 ${seeMoney ? 'xl:grid-cols-4' : place ? 'xl:grid-cols-3' : ''}`}>
                <Glance label="Customer" tone="bg-sky-500" icon={<FiUser size={16} />} value={customerName} note={phone || 'No phone number'} />
                {/* The factory is not told where an order goes. */}
                {(place || role !== 'factory') && <Glance label="Deliver to" tone="bg-violet-500" icon={<FiMapPin size={16} />} value={place || 'No district written'} note={`${order.shippingMethod || 'Standard'} delivery`} />}
                {seeMoney ? <>
                    <Glance label="Order total" tone="bg-[#d44348]" icon={<FiPackage size={16} />} value={taka(order.total)} note={`${pieces} ${pieces === 1 ? 'piece' : 'pieces'} · ${methodLabel}`} />
                    <Glance label={closed ? 'Payment' : 'Still to collect'} tone={closed ? 'bg-gray-500' : order.due > 0 ? 'bg-amber-500' : 'bg-emerald-500'} icon={<FiDollarSign size={16} />}
                        value={closed ? pay.label : taka(order.due)} note={closed ? methodLabel : order.due > 0 ? `Payment ${pay.label.toLowerCase()}` : order.paymentStatus === 'paid' ? 'Paid in full' : 'Nothing more to collect'} />
                </> : <Glance label="To make" tone="bg-[#d44348]" icon={<FiPackage size={16} />} value={`${pieces} ${pieces === 1 ? 'piece' : 'pieces'}`} note={`${order.items.length} ${order.items.length === 1 ? 'product' : 'products'}`} />}
            </div>

            {/* Fake-order check: why this order may be fake, and what staff found */}
            <FakeOrderCard order={order} />

            {/* This customer's history: shows only when they refused or cancelled before */}
            {can(role, 'courier') && <FraudOrderBanner orderId={order._id} />}

            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
                {/* Left: what to do next, what was ordered, what happened */}
                <div className="min-w-0 space-y-4">
                    {/* Pending → Confirmed → Factory → Challan Ready → Courier Entry → Shipped */}
                    <OrderPipeline order={order} />

                    <Box title="Products" icon={<FiPackage size={15} />} aside={<span className="text-xs text-gray-500">{order.items.length} {order.items.length === 1 ? 'product' : 'products'} · {pieces} {pieces === 1 ? 'piece' : 'pieces'}</span>} flush>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50/70 text-xs text-gray-500">
                                    <tr>
                                        <th className="px-5 py-2.5 text-left font-medium">Product</th>
                                        {seeMoney && <th className="px-3 py-2.5 text-right font-medium">Price</th>}
                                        <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                                        {seeMoney && <th className="px-5 py-2.5 text-right font-medium">Total</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {order.items.map((item: OrderLine, idx: number) => {
                                        const price = item.price || 0;
                                        // The saved line total; old data without one falls back to price × qty.
                                        const lineTotal = typeof item.total === 'number' ? item.total : price * (item.quantity || 1);
                                        const original = item.originalPrice || 0;
                                        const soldBelowList = original > price;
                                        const pctOff = !soldBelowList ? 0
                                            : (item.discountPercent && item.discountPercent > 0 ? item.discountPercent : ((original - price) / original) * 100);
                                        const sku = item.sku || item.variant?.sku;
                                        const image = item.product?.thumbnail || item.image;
                                        return (
                                            <tr key={idx}>
                                                <td className="px-5 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-gray-50 text-gray-300">
                                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                                            {image ? <img src={image} alt={item.name} className="h-full w-full object-cover" /> : <FiPackage size={18} />}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="font-medium text-gray-900">{item.name}</p>
                                                            {(item.size || item.color) && <p className="mt-0.5 text-xs text-gray-600">{[item.size, item.color].filter(Boolean).join(' · ')}</p>}
                                                            {sku && <p className="mt-0.5 font-mono text-[11px] text-gray-400">SKU {sku}</p>}
                                                            {!!item.returnedQty && <p className="mt-0.5 text-xs font-medium text-amber-700">{item.returnedQty} came back</p>}
                                                        </div>
                                                    </div>
                                                </td>
                                                {seeMoney && (
                                                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-gray-700">
                                                        {taka(price)}
                                                        {soldBelowList && <span className="block text-xs text-gray-400"><span className="line-through">{taka(original)}</span> <span className="font-medium text-red-600">−{Math.round(pctOff * 10) / 10}%</span></span>}
                                                        {item.priceOverridden && <span className="block text-xs font-medium text-amber-700">Custom price</span>}
                                                    </td>
                                                )}
                                                <td className="px-3 py-3 text-right tabular-nums text-gray-700">{item.quantity}</td>
                                                {seeMoney && <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-gray-900">{taka(lineTotal)}</td>}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {seeMoney && (
                            <div className="border-t border-gray-100 bg-gray-50/50 px-5 py-4">
                                <div className="ml-auto max-w-xs space-y-1.5 text-sm">
                                    <Pair label="Products" value={taka(order.subtotal)} />
                                    <Pair label="Delivery" value={taka(order.shippingCost)} />
                                    {order.discount > 0 && <Pair label={order.couponCode ? `Discount · ${String(order.couponCode).toUpperCase()}` : 'Discount'} value={<span className="text-red-600">−{taka(order.discount)}</span>} />}
                                    <div className="flex items-center justify-between border-t border-gray-200 pt-2 text-base font-semibold text-gray-900"><span>Total</span><span className="tabular-nums">{taka(order.total)}</span></div>
                                    {order.returnedAmount > 0 && <Pair label="Given back" value={<span className="text-red-600">−{taka(order.returnedAmount)}</span>} />}
                                </div>
                            </div>
                        )}
                    </Box>

                    {onTheWay && <OrderProgress status={order.status} timeline={order.timeline} className="!rounded-md" />}

                    <Box title="What happened" icon={<FiClock size={15} />} aside={<span className="text-xs text-gray-500">Newest first</span>}>
                        {!log.length ? <p className="py-3 text-center text-sm text-gray-400">Nothing recorded yet.</p> : (
                            <ol>
                                {(allLog ? log : log.slice(0, 6)).map((step, idx, shown) => (
                                    <li key={idx} className="relative flex gap-3 pb-4 last:pb-0">
                                        {idx < shown.length - 1 && <span className="absolute bottom-0 left-[5px] top-4 w-px bg-gray-200" />}
                                        <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 ${idx === 0 ? 'border-[var(--color-primary)] bg-[var(--color-primary)]' : 'border-gray-300 bg-white'}`} />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                                <p className="text-sm font-medium text-gray-900">{DESK_EVENTS[step.status] || getStatusConfig(step.status).label}</p>
                                                <span className="text-xs text-gray-400">{step.createdAt ? fmtDateTime(step.createdAt) : ''}</span>
                                            </div>
                                            {step.note && <p className="mt-0.5 break-words text-[13px] text-gray-600">{step.note}</p>}
                                            {step.by?.name && <p className="mt-0.5 text-xs text-gray-400">by {step.by.name}{step.by.role ? ` · ${ROLE_LABEL[step.by.role] || step.by.role}` : ''}</p>}
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                        {log.length > 6 && <button type="button" onClick={() => setAllLog(!allLog)} className="mt-4 w-full rounded-md border border-gray-200 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">{allLog ? 'Show fewer' : `Show all ${log.length}`}</button>}
                    </Box>
                </div>

                {/* Right: who, the money, the parcel, the vendor, and the desk's own tools */}
                <div className="min-w-0 space-y-4">
                    <Box title="Customer and delivery" icon={<FiUser size={15} />}
                        aside={phone && role !== 'factory' ? <Link href={`/dashboard/admin/orders?search=${encodeURIComponent(phone)}`} className="text-xs font-semibold text-[var(--color-primary)] hover:underline">All orders</Link> : null}>
                        <p className="font-medium text-gray-900">{customerName}</p>
                        {phone && (
                            <p className="mt-1 flex items-center gap-2 text-sm text-gray-700">
                                <FiPhone size={13} className="shrink-0 text-gray-400" /><a href={`tel:${phone}`} className="tabular-nums hover:underline">{phone}</a>
                                <button type="button" onClick={() => copyText(phone)} aria-label="Copy the phone number" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><FiCopy size={13} /></button>
                            </p>
                        )}
                        {order.user?.email && <p className="mt-1 flex items-center gap-2 text-sm text-gray-700"><FiMail size={13} className="shrink-0 text-gray-400" /><span className="min-w-0 break-all">{order.user.email}</span></p>}
                        {account && account !== customerName && <p className="mt-1 text-xs text-gray-500">Ordered from the account of {account}{order.user?.phone && order.user.phone !== phone ? ` · ${order.user.phone}` : ''}</p>}
                        {(ship.address || place || role !== 'factory') && <div className="mt-3 border-t border-gray-100 pt-3 text-sm">
                            <div className="flex items-start gap-2">
                                <FiMapPin size={13} className="mt-1 shrink-0 text-gray-400" />
                                <div className="min-w-0 flex-1 text-gray-700">
                                    <p className="break-words">{ship.address || 'No address written'}</p>
                                    <p>{[ship.area, ship.city, ship.postalCode].filter(Boolean).join(', ')}</p>
                                </div>
                                <button type="button" onClick={() => copyText([ship.fullName, ship.phone, ship.address, place, ship.postalCode].filter(Boolean).join('\n'))} aria-label="Copy the address" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><FiCopy size={13} /></button>
                            </div>
                        </div>}
                        {order.note && <p className="mt-3 whitespace-pre-line break-words rounded-md border border-amber-200/70 bg-amber-50/60 px-3 py-2 text-[13px] text-amber-900"><b className="font-semibold">Note with the order:</b> {order.note}</p>}
                    </Box>

                    {/* Payment — not for the factory, which sees no money */}
                    {seeMoney && (
                        <Box title="Payment" icon={<FiDollarSign size={15} />} flush
                            aside={<span className="flex flex-wrap items-center justify-end gap-1.5"><DemoMark order={order} /><span className={`rounded px-2 py-0.5 text-xs font-semibold ${pay.cls}`}>{pay.label}</span></span>}>
                            <div className="space-y-2.5 px-5 py-4 text-sm">
                                {onlinePaymentUnfinished(order) && (
                                    <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                                        <FiAlertCircle size={14} className="mt-0.5 shrink-0" />
                                        <span><b>Online payment not finished.</b> No money has come for this order. Call the customer before sending the goods.</span>
                                    </p>
                                )}
                                <Pair label="Paid by" value={methodLabel} />
                                {order.paidAt && ['paid', 'refunded'].includes(order.paymentStatus) && <Pair label="Paid on" value={fmtDateTime(order.paidAt)} />}
                                {order.paymentDetails?.senderNumber && <Pair label={order.paymentMethod === 'bank' ? 'Paid from' : 'Sender number'} value={<span className="font-mono">{order.paymentDetails.senderNumber}</span>} />}
                                {(order.paymentDetails?.transactionId || order.transactionId) && <Pair label="Transaction ID" value={<span className="break-all font-mono text-xs">{order.paymentDetails?.transactionId || order.transactionId}</span>} />}
                                {order.paymentDetails?.paymentTime && <Pair label="Payment time" value={fmtDateTime(order.paymentDetails.paymentTime)} />}

                                <AdvanceRows order={order} canEdit={can(role, 'payment')} />

                                {/* Change payment status (a refund: admins only) */}
                                {can(role, 'payment') && (
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="text-gray-500">Change to</span>
                                        <span className="flex items-center gap-2">
                                            <select value={selectedPaymentStatus || order.paymentStatus} onChange={(e) => setSelectedPaymentStatus(e.target.value)} aria-label="Payment status"
                                                className="h-8 rounded-md border border-gray-200 bg-white px-2 text-xs outline-none focus:border-[var(--color-primary)]">
                                                <option value="pending">Pending</option>
                                                <option value="paid">Paid</option>
                                                <option value="failed">Failed</option>
                                                {(can(role, 'refund') || order.paymentStatus === 'refunded') && <option value="refunded">Refunded</option>}
                                            </select>
                                            {selectedPaymentStatus && selectedPaymentStatus !== order.paymentStatus && (
                                                <button type="button" onClick={handleUpdatePayment} disabled={isUpdatingPayment} className="inline-flex h-8 items-center gap-1 rounded-md bg-[var(--color-primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-50">
                                                    <FiCheckCircle size={13} /> Save
                                                </button>
                                            )}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <PaymentAttempts order={order} />
                        </Box>
                    )}

                    {/* Courier — Pathao or Steadfast */}
                    {can(role, 'courier') && (packages.length > 0 || legacyTracking) && (
                        <Box title="Courier" icon={<FiTruck size={15} />}>
                            <p className="mb-3 text-xs text-gray-500">Sending creates a real Pathao or Steadfast parcel. They pick it up and collect any cash due; the order is marked shipped.</p>
                            <div className="space-y-3">
                                {packages.map((pkg, idx) => {
                                    const booked = !!(pkg.consignmentId || pkg.trackingNumber);
                                    const busy = busyPkg === pkg._id;
                                    const trackingCode = pkg.trackingNumber || '';
                                    return (
                                        <div key={pkg._id} className="border border-gray-200 rounded-md p-3 bg-gray-50/50">
                                            <div className="flex items-center justify-between mb-3 gap-2">
                                                <span className="text-sm font-semibold text-gray-700 truncate">{packages.length > 1 ? `Package ${idx + 1}` : 'Parcel'}{pkg.carrier ? ` · ${pkg.carrier}` : ''}</span>
                                                <StatusBadge status={pkg.status} />
                                            </div>
                                            {booked ? (
                                                <div className="space-y-2.5">
                                                    <div className="flex items-center justify-between gap-2 text-xs">
                                                        <span className="text-gray-400">Courier status</span>
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold ${courierStatusBadgeClass(pkg.courierStatus)}`}>
                                                            {courierStatusLabel(pkg.courierStatus)}
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between gap-2 text-xs">
                                                        <span className="text-gray-400">Consignment ID</span>
                                                        <span className="font-mono text-gray-700">{pkg.consignmentId || '—'}</span>
                                                    </div>
                                                    {pkg.courierBookedAt && (
                                                        <div className="flex justify-between gap-2 text-xs">
                                                            <span className="text-gray-400">Sent</span>
                                                            <span className="text-gray-600 text-right">{fmtDateTime(pkg.courierBookedAt)}</span>
                                                        </div>
                                                    )}
                                                    <div className="space-y-1.5">
                                                        <span className="block text-xs text-gray-400">Tracking code</span>
                                                        {trackingCode ? (
                                                            <>
                                                                <p className="font-mono text-sm font-semibold text-gray-800 bg-white border border-gray-200 rounded-md px-2 py-1.5 break-all">{trackingCode}</p>
                                                                {/* Copy first, then paste it on the courier's tracking page. */}
                                                                <div className="flex gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => copyText(trackingCode)}
                                                                        aria-label="Copy tracking code"
                                                                        className="shrink-0 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-all"
                                                                    >
                                                                        <FiCopy size={13} /> Copy
                                                                    </button>
                                                                    {/steadfast/i.test(pkg.carrier || '') && <a
                                                                        href={STEADFAST_TRACKING_URL}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        title="Opens Steadfast's tracking page — paste the code there"
                                                                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-all whitespace-nowrap"
                                                                    >
                                                                        Open Steadfast tracking <FiExternalLink size={13} />
                                                                    </a>}
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <p className="font-mono text-xs text-gray-500">—</p>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRefreshCourier(pkg._id)}
                                                        disabled={busy}
                                                        className="w-full flex items-center justify-center gap-1.5 py-1.5 border border-[var(--color-primary)] text-[var(--color-primary)] bg-white rounded-md text-xs font-semibold hover:bg-gray-50 transition-all disabled:opacity-50"
                                                    >
                                                        <FiRefreshCw size={13} className={busy ? 'animate-spin' : ''} />
                                                        {busy ? 'Refreshing…' : 'Refresh status'}
                                                    </button>
                                                    <p className="text-xs text-gray-500">Editing after sending isn&apos;t supported — use the {pkg.carrier || 'courier'} panel.</p>
                                                </div>
                                            ) : pkg.status !== SENDABLE_STATUS ? (
                                                <p className="text-xs text-gray-400">Move the order to Courier Entry to send it.</p>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => openSendToCourier(pkg._id)}
                                                    disabled={isSending}
                                                    className="w-full py-2.5 bg-[var(--color-primary)] text-white rounded-md text-sm font-semibold hover:bg-[var(--color-primary-dark)] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                                >
                                                    <FiSend size={16} />
                                                    Send to courier
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                            {legacyTracking && (
                                <p className={`text-[11px] text-gray-500 ${packages.length > 0 ? 'mt-3 pt-3 border-t border-gray-100' : ''}`}>
                                    Legacy tracking: <span className="font-mono text-gray-700">{legacyTracking}</span>
                                </p>
                            )}
                        </Box>
                    )}
                    {/* Which marketplace sold it, and its vendor challan */}
                    {role !== 'factory' && <OrderVendorCard order={order} canEdit={can(role, 'vendor')} />}

                    {(statusChoices.length > 0 || can(role, 'note')) && (
                        <Box title="Status and note" icon={<FiEdit3 size={15} />}>
                            <div className="space-y-4">
                                {statusChoices.length > 0 && (
                                    <div>
                                        <label htmlFor="order-status" className="mb-1 block text-xs font-medium text-gray-500">Change status</label>
                                        <div className="flex gap-2">
                                            <select id="order-status" value={selectedStatus || order.status} onChange={(e) => setSelectedStatus(e.target.value)}
                                                className="h-9 min-w-0 flex-1 rounded-md border border-gray-200 bg-white px-2 text-sm outline-none focus:border-[var(--color-primary)]">
                                                {Object.entries(ORDER_STATUS_CONFIG)
                                                    .filter(([key]) => key === order.status || statusChoices.includes(key))
                                                    .map(([key, cfg]) => <option key={key} value={key}>{cfg.label}</option>)}
                                            </select>
                                            <Btn variant="primary" className="rounded-md!" icon={<FiSave size={14} />} onClick={handleUpdateStatus} disabled={!selectedStatus || selectedStatus === order.status || isUpdatingStatus}>Save</Btn>
                                        </div>
                                    </div>
                                )}
                                {can(role, 'note') && (
                                    <div>
                                        <label htmlFor="order-note" className="mb-1 block text-xs font-medium text-gray-500">Private note (customers never see it)</label>
                                        <textarea id="order-note" value={adminNote || order.adminNote || ''} onChange={(e) => setAdminNote(e.target.value)} placeholder="Write a note about this order"
                                            className="h-20 w-full rounded-md border border-gray-200 bg-white p-2.5 text-sm outline-none focus:border-[var(--color-primary)]" />
                                        <Btn className="mt-1.5 w-full rounded-md!" onClick={handleAddNote} disabled={!adminNote || isAddingNote}>{isAddingNote ? 'Saving…' : 'Save note'}</Btn>
                                    </div>
                                )}
                                {/* The card at the top asks this when the check stopped the order */}
                                {can(role, 'fraud') && !showsFakeCard(order) && (
                                    <button type="button" onClick={() => setFakeOpen(true)} className="text-xs font-semibold text-red-700 hover:underline">Mark as fake order</button>
                                )}
                            </div>
                        </Box>
                    )}

                    {/* Which ad it came from, and what Facebook, Google and TikTok were told (super admin) */}
                    {role === 'superadmin' && <OrderTrackingCard order={order} />}
                </div>
            </div>

            <PrintOrdersModal
                job={printKind ? { kind: printKind, ids: [order._id] } : null}
                onClose={() => setPrintKind(null)}
            />

            {fakeOpen && <FakeOrderModal order={order} onClose={() => setFakeOpen(false)} />}
            {cancelOpen && <CancelOrderModal order={order} open onClose={() => setCancelOpen(false)} />}

            {isEditing && !editBlocked && (
                <EditOrderModal order={order} onClose={() => setIsEditing(false)} />
            )}

            {sendPkg && (
                <SendToCourierModal
                    order={order}
                    title={`Order ${order.orderId || order.orderNumber}${packages.length > 1 ? ` · Package ${packages.indexOf(sendPkg) + 1}` : ''}`}
                    sending={isSending}
                    error={sendError}
                    onCancel={closeSendToCourier}
                    onConfirm={handleSendToCourier}
                />
            )}
        </div>
    );
}
