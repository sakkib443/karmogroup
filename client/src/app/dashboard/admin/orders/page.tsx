/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useMemo, useSyncExternalStore, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
    LuPlus, LuListChecks, LuStore, LuEye, LuExternalLink, LuStickyNote, LuX, LuPackage, LuTag, LuReceiptText, LuRepeat,
    LuCheck, LuCopy, LuZap, LuFileText, LuTruck, LuArrowRight, LuSlidersHorizontal, LuArrowUp,
    LuArrowDown, LuChevronsUpDown, LuChevronDown, LuBan, LuWallet, LuMapPin, LuClipboardList, LuSend,
} from 'react-icons/lu';
import {
    useGetAdminOrdersQuery,
    useUpdateOrderStatusMutation,
    useUpdatePaymentStatusMutation,
    useGetOrderStatsQuery,
    useAddAdminNoteMutation,
    useSendWithPathaoMutation,
    useSendOrderSmsMutation,
} from '@/redux/api/orderApi';
import { useGetProductsQuery } from '@/redux/api/productApi';
import { useGetZonesQuery } from '@/redux/api/shippingApi';
import { BD_DIVISIONS, BD_DISTRICTS, getDivision, getDistrict, districtTerms, divisionTerms, zoneTerms } from '@/lib/bdGeo';
import { thanasOf } from '@/lib/bdThanas';
import { toast } from 'react-hot-toast';
import { copyText as copyClipboard } from '@/lib/copyText';
import ExportMenu from './_components/ExportMenu';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { downloadOrders } from '@/lib/downloadOrders';
import type { FileFormat } from '@/lib/reportFile';
import { dateRange } from './_components/dateRange';
import { ORDER_STATUS_CONFIG, ORDER_VIEWS, ORDER_DESK_STEPS, getStatusConfig, paymentMethodLabel, statusColor } from '@/lib/orderStatus';
import {
    PageHeader, Btn, SearchInput, SelectPill, EmptyRow, SkeletonRows, LoadFailed, RowMenu, Modal,
    TEXTAREA, taka, cx,
} from '@/components/admin/ui';
import { Dropdown, MenuItem, MenuLabel, MenuDivider, PillSelect, type PillOption } from '@/components/admin/orders/OrderListUi';
import { orderSummaryText, orderDocumentText, orderDivisions, divisionLabel, openOrderPapers, openOrdersPapers, type PaperKind } from '@/components/admin/orders/orderPapers';
import PrintOrdersModal, { type PrintJob, type PrintKind } from '@/components/admin/print/PrintOrdersModal';
import { CancelOrderModal, SmsButton, CANCEL_REASONS } from '@/components/admin/orders/OrderActions';
import { can, nextStatuses } from '@/components/admin/access';
import { RiskBadge, DemoMark, UnfinishedPayment } from '@/components/admin/orders/orderRisk';
import PageGuide from '@/components/admin/PageGuide';
import { useGetVendorsQuery, useLazyGetVendorChallanQuery, useSetOrderAdvanceMutation, ADVANCE_METHODS, type AdvanceMethod } from '@/redux/api/vendorApi';
import { VendorBadge } from '@/components/admin/vendors/vendorUi';
import { openVendorChallan } from '@/components/admin/orders/orderPapers';
import { useViewRole } from '@/components/admin/viewRole';
import { useProductPicture } from '@/components/admin/orders/productPicture';

/* ─── Small corners ──────────────────────────────────────── */

// The shared admin controls are pills; on this page every box keeps small, rounded-md corners.
const SQ = 'rounded-md!';
const Select = (p: React.ComponentProps<typeof SelectPill>) => <SelectPill {...p} selectClassName={SQ} />;
const Search = (p: React.ComponentProps<typeof SearchInput>) => <SearchInput {...p} inputClassName={SQ} />;
const Button = (p: React.ComponentProps<typeof Btn>) => <Btn {...p} className={cx(SQ, p.className)} />;

/* ─── Options ────────────────────────────────────────────── */

const CLOSED = ['delivered', 'cancelled', 'returned', 'refunded'];

/** Status pills: the order desk's steps first, in order, then the closing states. */
const STATUS_PILLS: PillOption[] = [
    ...ORDER_DESK_STEPS.map((s) => ({ value: s, label: getStatusConfig(s).label, color: statusColor(s), group: 'Order desk' })),
    { value: 'hold', label: getStatusConfig('hold').label, color: statusColor('hold'), group: 'Paused' },
    ...CLOSED.map((s) => ({ value: s, label: getStatusConfig(s).label, color: statusColor(s), group: 'Closed' })),
];
const ALL_STATUSES = STATUS_PILLS.map((p) => p.value);

const PAYMENT: Record<string, { label: string; color: string }> = {
    pending: { label: 'Unpaid', color: '#DC2626' },
    paid: { label: 'Paid', color: '#059669' },
    failed: { label: 'Failed', color: '#B91C1C' },
    refunded: { label: 'Refunded', color: '#7C3AED' },
};
const PAYMENT_PILLS: PillOption[] = Object.entries(PAYMENT).map(([value, p]) => ({ value, ...p }));

const STATUS_OPTIONS = [
    ...Object.entries(ORDER_STATUS_CONFIG).map(([value, cfg]) => ({ value, label: cfg.label })),
    ...Object.entries(ORDER_VIEWS).map(([value, label]) => ({ value, label })),
];
/** The status box holds one status or one ready-made view; the server takes them apart. */
const statusParams = (v: string) => (v === 'all' ? {} : v in ORDER_VIEWS ? { view: v } : { status: v });
const PAYMENT_OPTIONS = Object.entries(PAYMENT).map(([value, p]) => ({ value, label: p.label }));
const METHOD_OPTIONS = ['cod', 'bkash', 'nagad', 'rocket', 'sslcommerz'].map((m) => ({ value: m, label: paymentMethodLabel(m) }));
const DIVISION_OPTIONS = ['foam', 'mattress', 'fiber_pillow', 'hometex', 'chemicals'].map((d) => ({ value: d, label: divisionLabel(d) }));
const COURIER_OPTIONS = [{ value: 'unbooked', label: 'Not booked yet' }, { value: 'booked', label: 'Booked with courier' }];
/** The fake-order check: what it stopped at, and what people answered. */
const RISK_OPTIONS = [{ value: 'review', label: 'To check' }, { value: 'high', label: 'High risk' }, { value: 'fake', label: 'Fake' }, { value: 'genuine', label: 'Genuine' }];

const DATE_PRESETS = [
    { value: 'all', label: 'All time' },
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
    { value: 'this_month', label: 'This month' },
    { value: 'last_month', label: 'Last month' },
    { value: 'this_year', label: 'This year' },
    { value: 'custom', label: 'Custom range…' },
];
/** Today and Yesterday sit as tabs beside the search; the rest of the dates live in the dropdown. */
const DATE_TABS = DATE_PRESETS.filter((d) => d.value === 'today' || d.value === 'yesterday');
const DATE_RANGES = DATE_PRESETS.filter((d) => !DATE_TABS.includes(d));

const SORTS = [
    { value: '-createdAt', label: 'Newest first' },
    { value: 'createdAt', label: 'Oldest first' },
    { value: '-total', label: 'Amount: high to low' },
    { value: 'total', label: 'Amount: low to high' },
    { value: 'shippingAddress.fullName', label: 'Customer: A to Z' },
    { value: '-orderId', label: 'Order no: high to low' },
    { value: 'orderId', label: 'Order no: low to high' },
];

/** What the list can show, in the order the desk reads it: the tick boxes above the list. Several choices share one column of the table (GROUPS), so it fits the screen. */
const COLUMNS = [
    { key: 'product', label: 'Product' },
    { key: 'order', label: 'Order no' },
    { key: 'date', label: 'Date' },
    { key: 'customer', label: 'Name' },
    { key: 'phone', label: 'Phone' },
    { key: 'place', label: 'Location' },
    { key: 'vendor', label: 'Vendor' },
    { key: 'payment', label: 'Payment' },
    { key: 'amount', label: 'Amount' },
    { key: 'status', label: 'Status' },
    { key: 'next', label: 'Next step' },
    { key: 'tracking', label: 'Tracking' },
    { key: 'statusBy', label: 'Status changed by' },
    { key: 'editedBy', label: 'Edited by' },
] as const;
type ColKey = (typeof COLUMNS)[number]['key'];
const GROUPS: Record<'order' | 'customer' | 'money' | 'state', ColKey[]> = {
    order: ['order', 'date', 'vendor'], customer: ['customer', 'phone', 'place'], money: ['amount', 'payment'], state: ['status', 'next'],
};
/** Columns that start switched off. A saved view that never knew a column gets its default. */
const DEFAULT_HIDDEN: ColKey[] = ['tracking', 'statusBy', 'editedBy'];

// Every tile is one status's own count from GET /orders/admin/stats — none of them adds statuses up.
const TILES = ['all', ...ORDER_DESK_STEPS, 'hold', 'delivered', 'cancelled', 'returned'];
const tileLabel = (key: string) => (key === 'all' ? 'All orders' : key === 'hold' ? 'Hold' : getStatusConfig(key).label);

// Column choice, row height and page size are remembered per browser. The page reads them
// with useSyncExternalStore (server snapshot = defaults), so there is no load-then-set effect.
// A private window that refuses storage still works — the view just lives in memory.
const VIEW_KEY = 'karmo.admin.orders.view';
const PAGE_SIZES = [25, 50, 100];
let memView = '';
const viewListeners = new Set<() => void>();
const subscribeView = (cb: () => void) => { viewListeners.add(cb); return () => { viewListeners.delete(cb); }; };
const readView = () => { try { return localStorage.getItem(VIEW_KEY) ?? memView; } catch { return memView; } };
const writeView = (v: { hidden: string[]; dense: boolean; pageSize: number }) => {
    memView = JSON.stringify({ ...v, known: COLUMNS.map((c) => c.key) });
    try { localStorage.setItem(VIEW_KEY, memView); } catch { /* memory only */ }
    viewListeners.forEach((l) => l());
};
function parseView(raw: string) {
    let v: any = {};
    try { v = JSON.parse(raw || '{}') || {}; } catch { /* defaults */ }
    const known: string[] = Array.isArray(v.known) ? v.known : [];
    return {
        hidden: new Set<ColKey>([
            ...(Array.isArray(v.hidden) ? v.hidden : []),
            ...DEFAULT_HIDDEN.filter((k) => !known.includes(k)),
        ]),
        dense: v.dense === true,
        pageSize: PAGE_SIZES.includes(v.pageSize) ? (v.pageSize as number) : 50,
    };
}

/** Nothing is left to do on these, so the list shows only their status. */
const NO_NEXT = ['hold', 'cancelled', 'returned', 'refunded'];

/* ─── Helpers ────────────────────────────────────────────── */

const customerName = (o: any) =>
    o.shippingAddress?.fullName || `${o.user?.firstName || ''} ${o.user?.lastName || ''}`.trim() || 'Guest';
const customerPhone = (o: any) => o.shippingAddress?.phone || o.user?.phone || '';
const customerPlace = (o: any) => [o.shippingAddress?.area, o.shippingAddress?.city].filter(Boolean).join(', ');
const consignment = (o: any) =>
    o.consignmentId || (o.packages || []).map((p: any) => p.consignmentId).filter(Boolean).join(', ');
// Steadfast's public tracking page — the code must be pasted there; there is no verified deep-link
// format (same rule as the order page, orders/[id]/page.tsx). Pathao opens on the consignment.
const STEADFAST_TRACKING_URL = 'https://steadfast.com.bd/tracking';
/** The courier's public tracking page for a booked order, or null before it is booked. */
const trackingLink = (o: any): { code: string; carrier: string; href: string } | null => {
    const code = String(o.trackingNumber || o.consignmentId || (o.packages || []).map((p: any) => p.consignmentId).find(Boolean) || '').trim();
    if (!code) return null;
    const carrier = String(o.carrier || '');
    if (/steadfast/i.test(carrier)) return { code, carrier: 'Steadfast', href: STEADFAST_TRACKING_URL };
    if (/pathao/i.test(carrier)) {
        const cid = String(o.consignmentId || code).trim();
        return { code: cid, carrier: 'Pathao', href: `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(cid)}` };
    }
    return null;
};
/** Timeline lines that are a real order status (backend ORDER_STATUSES); every other line is an edit or note. */
const REAL_STATUSES = new Set([
    'pending', 'confirmed', 'factory', 'courier_entry', 'shipped', 'challan_ready',
    'delivered', 'cancelled', 'returned', 'refunded', 'hold',
    'processing', 'on_the_way', 'out_for_delivery', 'delivery_attempt',
]);
/** With the courier, or about to be: these have a courier label. */
const LABEL_STATUSES = ['courier_entry', 'shipped', 'on_the_way', 'out_for_delivery', 'delivery_attempt'];
/** Not edits: what the system, the courier or the customer wrote on its own. */
const NOT_EDITS = new Set(['incomplete', 'sms', 'scan_alert']);
/** The newest timeline line that matches, by time (lines are pushed in order, so the last wins ties). */
const lastLine = (o: any, pick: (status: string) => boolean) => {
    let best: any = null;
    for (const t of o.timeline || []) {
        if (!t || !pick(String(t.status || ''))) continue;
        if (!best || new Date(t.createdAt || 0).getTime() >= new Date(best.createdAt || 0).getTime()) best = t;
    }
    return best;
};
const statusChange = (o: any) => lastLine(o, (s) => REAL_STATUSES.has(s));
const lastEdit = (o: any) => lastLine(o, (s) => !!s && !REAL_STATUSES.has(s) && !NOT_EDITS.has(s));
/** An order is copied (summary / details) only once the customer has confirmed it. */
const canCopy = (o: any) => (o.status || 'pending') !== 'pending';

/** What has come in and what is still owed on an order — as the server works it out (report/sales.ts receivedOf / dueOf). */
function money(o: any) {
    const short = Number(o.short) || 0;
    return {
        paid: Number(o.received) || 0, due: Number(o.due) || 0, refunded: o.paymentStatus === 'refunded',
        // Money that will not come though the order stands: a partial delivery, or goods that came back.
        short,
        shortNote: !short ? '' : o.courierOutcome === 'partial' && o.paymentStatus !== 'paid' ? `Got ${taka(Number(o.received) || 0)} only` : `${taka(short)} returned`,
    };
}

const fmtDay = (d?: string) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtTime = (d?: string) => d ? new Date(d).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }) : '';
const isToday = (d?: string) => !!d && new Date(d).toDateString() === new Date().toDateString();

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
    return v;
}

const apiError = (e: unknown, fallback: string) => (e as { data?: { message?: string } })?.data?.message || fallback;

/* ─── Small pieces ───────────────────────────────────────── */

/**
 * Same phone, same day. Two parcels to one customer are paid for twice at the courier
 * and are often one order placed again by mistake, so the row links straight to the
 * other order. The server works this out (repeatToday on each order).
 */
function RepeatTodayChip({ info }: { info?: { count: number; position: number; other: { _id: string; orderId: string } } | null }) {
    if (!info?.other?._id) return null;
    const nth = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
    const label = info.position > 1 ? `${nth(info.position)} order today` : `1st of ${info.count} today`;
    return (
        <Link
            href={`/dashboard/admin/orders/${info.other._id}`}
            title={`Same phone ordered ${info.count} times today — open ${info.other.orderId}`}
            className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100"
        >
            <LuRepeat size={11} /> {label}
        </Link>
    );
}

const ACTION = 'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition disabled:opacity-50';
const ICON_BTN = 'inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent';
const ACTION_OUTLINE = cx(ACTION, 'border border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50');

/** A quiet action button — dark for the main step (Confirm), outlined for the rest. */
function ActionBtn({ primary, icon, onClick, disabled, children }: {
    primary?: boolean; icon?: React.ReactNode; onClick: () => void; disabled?: boolean; children: React.ReactNode;
}) {
    return (
        <button type="button" onClick={onClick} disabled={disabled}
            className={primary ? cx(ACTION, 'bg-gray-900 text-white hover:bg-gray-700') : ACTION_OUTLINE}>
            {icon}{children}
        </button>
    );
}

/** The small arrow that moves an order on to its next desk step. */
function NextArrow({ to, onClick, disabled }: { to: string; onClick: () => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            title={`Move to ${getStatusConfig(to).label}`}
            aria-label={`Move to ${getStatusConfig(to).label}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-500 transition hover:border-gray-300 hover:bg-gray-50 hover:text-gray-800 disabled:opacity-50"
        >
            <LuArrowRight size={14} />
        </button>
    );
}

/** A product's picture; a parcel sign when there is none, or when it does not load. */
function ProductPicture({ src, name, className }: { src?: string; name?: string; className?: string }) {
    const [broken, setBroken] = useState(false);
    return (
        <span className={cx('flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-gray-50 text-gray-300', className)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {src && !broken ? <img src={src} alt={name || ''} loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" /> : <LuPackage size={18} />}
        </span>
    );
}

/** One order in the list: its own white box, with a gap to the next. */
const ROW = 'transition-colors [&>td]:border-y [&>td:first-child]:rounded-l-md [&>td:first-child]:border-l [&>td:last-child]:rounded-r-md [&>td:last-child]:border-r';

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="min-w-0">
            <p className="mb-1.5 text-xs font-medium text-gray-500">{label}</p>
            {children}
        </div>
    );
}

const PILL_INPUT = 'h-9 w-full rounded-md border border-transparent bg-gray-100 px-4 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary-border)] focus:bg-white';
const DARK_BTN = 'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-white/10 px-3 text-sm font-medium text-white transition hover:bg-white/20';

/* ─── Page ───────────────────────────────────────────────── */

// useSearchParams needs a Suspense boundary (Next.js falls back to client rendering up to it).
export default function OrdersPage() {
    return (
        <Suspense fallback={null}>
            <OrdersPageInner />
        </Suspense>
    );
}

function OrdersPageInner() {
    // ?status=pending (the Dashboard's links) pre-selects the status filter, a view such as
    // ?status=in_process too; ?date=today pre-selects the day;
    // ?search=017… (Compare's customer links) pre-fills the search box;
    // ?risk=review opens the orders that may be fake.
    const params = useSearchParams();
    const statusParam = params.get('status');

    // Filters
    const [search, setSearch] = useState(() => params.get('search') || '');
    const [statusFilter, setStatusFilter] = useState(
        statusParam && STATUS_OPTIONS.some((o) => o.value === statusParam) ? statusParam : 'all',
    );
    const [paymentFilter, setPaymentFilter] = useState('all');
    const [methodFilter, setMethodFilter] = useState('all');
    const [productFilter, setProductFilter] = useState('all');
    const [divisionFilter, setDivisionFilter] = useState('all');
    const [courierFilter, setCourierFilter] = useState('all');
    // Vendors: one or several at once, kept as the server reads them — ids (and 'website') joined by commas.
    const [vendorFilter, setVendorFilter] = useState(() => params.get('vendor') || 'all');
    const [riskFilter, setRiskFilter] = useState(() => RISK_OPTIONS.some((r) => r.value === params.get('risk')) ? params.get('risk')! : 'all');
    const [datePreset, setDatePreset] = useState(() => DATE_PRESETS.some((d) => d.value === params.get('date')) ? params.get('date')! : 'all');
    const [customFrom, setCustomFrom] = useState('');
    const [customTo, setCustomTo] = useState('');
    const [minTotal, setMinTotal] = useState('');
    const [maxTotal, setMaxTotal] = useState('');
    const [geoDivision, setGeoDivision] = useState('all');
    const [geoDistrict, setGeoDistrict] = useState('all');
    const [thana, setThana] = useState('all');
    const [zoneFilter, setZoneFilter] = useState('all');
    const [sort, setSort] = useState('-createdAt');
    const [showFilters, setShowFilters] = useState(false);

    // View (remembered in this browser) — read straight from the store, so no load effect.
    const rawView = useSyncExternalStore(subscribeView, readView, () => '');
    const { hidden, dense, pageSize } = useMemo(() => parseView(rawView), [rawView]);
    const saveView = (patch: { hidden?: ColKey[]; dense?: boolean; pageSize?: number }) =>
        writeView({ hidden: Array.from(hidden), dense, pageSize, ...patch });
    // "See more" adds whole pages below the ones already shown.
    const [extraPages, setExtraPages] = useState(0);
    const visible = pageSize * (extraPages + 1);

    // Work
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [busyId, setBusyId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [noteFor, setNoteFor] = useState<any>(null);
    const [noteText, setNoteText] = useState('');
    const [printJob, setPrintJob] = useState<PrintJob | null>(null);
    const [cancelFor, setCancelFor] = useState<any>(null);
    const [bulkCancel, setBulkCancel] = useState(false);
    const [bulkReason, setBulkReason] = useState(CANCEL_REASONS[0]);

    const q = useDebounced(search);
    const minQ = useDebounced(minTotal, 500);
    const maxQ = useDebounced(maxTotal, 500);
    const range = useMemo(() => dateRange(datePreset, customFrom, customTo), [datePreset, customFrom, customTo]);

    // Delivery zones are kept in Shipping → Zones (a name + the districts it covers).
    const { data: zonesData } = useGetZonesQuery(undefined);
    const zones: any[] = useMemo(() => {
        const list = (zonesData as any)?.data ?? zonesData;
        return Array.isArray(list) ? list : [];
    }, [zonesData]);

    // Location → every spelling of the place, for the server to match in the address.
    const places = useMemo(() => {
        const dist = geoDistrict !== 'all' ? getDistrict(geoDistrict) : undefined;
        const div = !dist && geoDivision !== 'all' ? getDivision(geoDivision) : undefined;
        const terms = dist ? districtTerms(dist) : div ? divisionTerms(div) : [];
        return terms.length ? terms.join('|') : undefined;
    }, [geoDivision, geoDistrict]);
    const zonePlaces = useMemo(() => {
        const z = zoneFilter !== 'all' ? zones.find((zz) => zz._id === zoneFilter) : undefined;
        return z ? zoneTerms(z).join('|') : undefined;
    }, [zoneFilter, zones]);
    const districtOptions = useMemo(() => {
        const list = geoDivision !== 'all' ? BD_DISTRICTS.filter((x) => x.division === geoDivision) : BD_DISTRICTS;
        return list.map((x) => ({ value: x.key, label: `${x.name} · ${x.bn}` }));
    }, [geoDivision]);

    const { data: ordersData, isLoading, isFetching, isError, refetch } = useGetAdminOrdersQuery({
        page: 1,
        limit: visible,
        sort,
        ...statusParams(statusFilter),
        paymentStatus: paymentFilter !== 'all' ? paymentFilter : undefined,
        paymentMethod: methodFilter !== 'all' ? methodFilter : undefined,
        'items.product': productFilter !== 'all' ? productFilter : undefined,
        division: divisionFilter !== 'all' ? divisionFilter : undefined,
        courier: courierFilter !== 'all' ? courierFilter : undefined,
        risk: riskFilter !== 'all' ? riskFilter : undefined,
        vendor: vendorFilter !== 'all' ? vendorFilter : undefined,
        searchTerm: q.trim() || undefined,
        dateFrom: range.from,
        dateTo: range.to,
        minTotal: minQ || undefined,
        maxTotal: maxQ || undefined,
        places,
        thana: thana !== 'all' ? thana : undefined,
        zonePlaces,
    });
    const pictureOf = useProductPicture();
    const { data: statsData } = useGetOrderStatsQuery({});
    // Marketplaces (Othoba, CartUp…) for the filter and the badges; deleted ones stay on old orders by name.
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const vendorColor = (o: any) => vendors.find((v) => v._id === o.vendor)?.color;
    const VENDOR_OPTIONS = [{ value: 'website', label: 'Karmo only' }, { value: 'any', label: 'Vendors only' }, ...vendors.map((v) => ({ value: v._id, label: v.isDeleted ? `${v.name} (deleted)` : v.name }))];
    const vendorPicks = vendorFilter === 'all' ? [] : vendorFilter.split(',').filter(Boolean);
    const vendorLabel = vendorPicks.map((v) => VENDOR_OPTIONS.find((o) => o.value === v)?.label || 'selected').join(', ');
    const toggleVendor = (v: string) => {
        const next = vendorPicks.includes(v) ? vendorPicks.filter((x) => x !== v) : [...vendorPicks, v];
        setVendorFilter(next.length ? next.join(',') : 'all');
        resetPage();
    };
    const [loadChallan] = useLazyGetVendorChallanQuery();
    const [setAdvance] = useSetOrderAdvanceMutation();
    const { data: productsData } = useGetProductsQuery({ limit: 200, sort: 'name', fields: 'name' });
    const [updateStatus] = useUpdateOrderStatusMutation();
    const [updatePayment] = useUpdatePaymentStatusMutation();
    const [sendWithPathao] = useSendWithPathaoMutation();
    const [sendSms] = useSendOrderSmsMutation();
    const [addNote, { isLoading: isSavingNote }] = useAddAdminNoteMutation();
    // What this person may do here comes from their role (components/admin/access.ts);
    // the server checks every step again.
    const { role } = useViewRole();
    const seeMoney = can(role, 'seeMoney');
    const allowed = (o: any) => nextStatuses(role, o.status || 'pending', ALL_STATUSES);
    const mayMove = (o: any, to: string) => allowed(o).includes(to);

    const orders: any[] = useMemo(() => ordersData?.data || [], [ordersData]);
    const meta = ordersData?.meta || { total: 0, totalPages: 1 };
    const stats = statsData?.data || {};
    const products: any[] = productsData?.data || [];
    const hasMore = orders.length < (meta.total || 0);

    // The Export menu: every filter on screen except the dates, and a plain-words list of them.
    const exportBase = {
        sort,
        ...statusParams(statusFilter),
        paymentStatus: paymentFilter !== 'all' ? paymentFilter : undefined,
        paymentMethod: methodFilter !== 'all' ? methodFilter : undefined,
        'items.product': productFilter !== 'all' ? productFilter : undefined,
        division: divisionFilter !== 'all' ? divisionFilter : undefined,
        courier: courierFilter !== 'all' ? courierFilter : undefined,
        risk: riskFilter !== 'all' ? riskFilter : undefined,
        vendor: vendorFilter !== 'all' ? vendorFilter : undefined,
        searchTerm: q.trim() || undefined,
        minTotal: minQ || undefined,
        maxTotal: maxQ || undefined,
        places,
        thana: thana !== 'all' ? thana : undefined,
        zonePlaces,
    };
    const exportFilters = [
        statusFilter !== 'all' && `Status: ${STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label || statusFilter}`,
        paymentFilter !== 'all' && `Payment: ${PAYMENT[paymentFilter]?.label || paymentFilter}`,
        methodFilter !== 'all' && `Method: ${paymentMethodLabel(methodFilter)}`,
        productFilter !== 'all' && `Product: ${products.find((p) => p._id === productFilter)?.name || 'selected'}`,
        divisionFilter !== 'all' && `Division: ${DIVISION_OPTIONS.find((o) => o.value === divisionFilter)?.label || divisionFilter}`,
        courierFilter !== 'all' && `Courier: ${COURIER_OPTIONS.find((o) => o.value === courierFilter)?.label || courierFilter}`,
        riskFilter !== 'all' && `Fake-order check: ${RISK_OPTIONS.find((o) => o.value === riskFilter)?.label || riskFilter}`,
        vendorFilter !== 'all' && `Vendor: ${vendorLabel}`,
        q.trim() && `Search: ${q.trim()}`,
        (minQ || maxQ) && `Total: ${minQ || 0}–${maxQ || '∞'}`,
        (geoDivision !== 'all' || geoDistrict !== 'all' || zoneFilter !== 'all') && ['Location', geoDistrict !== 'all' ? getDistrict(geoDistrict)?.name : getDivision(geoDivision)?.name, thana !== 'all' && thana].filter(Boolean).join(': '),
    ].filter(Boolean) as string[];
    const screenLabel = datePreset === 'custom'
        ? 'Custom dates'
        : DATE_PRESETS.find((d) => d.value === datePreset)?.label || 'All time';
    // The factory sees no prices, so the Payment and Amount columns are not there for it.
    const show = (k: ColKey) => !hidden.has(k) && (seeMoney || (k !== 'payment' && k !== 'amount'));
    const columnChoices = COLUMNS.filter((c) => seeMoney || (c.key !== 'payment' && c.key !== 'amount'));
    const showGroup = (g: keyof typeof GROUPS) => GROUPS[g].some(show);
    const colCount = 2 + (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).filter(showGroup).length
        + (['product', 'tracking', 'statusBy', 'editedBy'] as ColKey[]).filter(show).length;

    // Any change of filter goes back to the first page and starts a fresh selection.
    const resetPage = () => { setExtraPages(0); setSelected(new Set()); };
    const withReset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); resetPage(); };

    const shownTotals = useMemo(() => orders.reduce((acc, o) => {
        const m = money(o);
        if (o.status !== 'cancelled') acc.value += Number(o.total || 0);
        acc.due += m.due;
        return acc;
    }, { value: 0, due: 0 }), [orders]);

    /* ── Single-order actions ── */

    const move = async (o: any, to: string) => {
        // Cancelling needs a reason — the modal asks for it.
        if (to === 'cancelled') { setCancelFor(o); return; }
        setBusyId(o._id);
        try {
            await updateStatus({ id: o._id, status: to }).unwrap();
            // Just confirmed → offer the confirmation SMS to the customer straight away.
            if (to === 'confirmed' && can(role, 'sms')) {
                toast((t) => (
                    <span className="flex items-center gap-3">
                        <span><b>{o.orderId}</b> confirmed</span>
                        <button type="button" onClick={() => { toast.dismiss(t.id); smsNow(o); }}
                            className="inline-flex h-7 items-center gap-1.5 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700">
                            <LuSend size={12} /> Send SMS
                        </button>
                    </span>
                ), { icon: '✅', duration: 10000 });
            } else {
                toast.success(`${o.orderId} → ${getStatusConfig(to).label}`);
            }
        } catch (err) {
            toast.error(apiError(err, 'Failed to update status'));
        } finally {
            setBusyId(null);
        }
    };

    /** The confirmation (or cancellation) SMS to the customer, in one click. */
    const smsNow = async (o: any) => {
        const tId = toast.loading(`Sending SMS to ${customerName(o)}…`);
        try {
            const res: any = await sendSms({ id: o._id, kind: 'confirmed' }).unwrap();
            const status = res?.data?.sms?.status;
            if (status === 'sent') toast.success(`SMS sent to ${customerPhone(o) || customerName(o)}`, { id: tId });
            else if (status === 'not_configured') toast('SMS gateway is not set up yet — nothing was sent. Add SMS_PROVIDER, SMS_API_KEY and SMS_SENDER_ID on the server.', { id: tId, icon: '⚠️', duration: 8000 });
            else toast.error(res?.message || 'SMS failed', { id: tId });
        } catch (err) {
            toast.error(apiError(err, 'Could not send the SMS'), { id: tId });
        }
    };

    /** A refund needs a reason (the server refuses one without). null = the person backed out. */
    const refundReason = (to: string): string | null | undefined => {
        if (to !== 'refunded') return undefined;
        const r = window.prompt('Why is the money given back? (a refunded order no longer counts as a sale)')?.trim();
        if (!r || r.length < 3) { if (r !== undefined) toast.error('Write the reason (at least 3 letters)'); return null; }
        return r;
    };
    const setPayment = async (o: any, to: string) => {
        let note = refundReason(to);
        if (note === null) return;
        for (let asked = false; ; asked = true) {
            try {
                await updatePayment({ id: o._id, paymentStatus: to, note }).unwrap();
                toast.success(`${o.orderId} marked ${PAYMENT[to]?.label || to}`);
                return;
            } catch (err) {
                const said = apiError(err, 'Failed to update payment');
                // The parcel is with a courier that will still ask for cash: the server wants to know how the money came.
                if (!asked && to === 'paid' && said.startsWith('This parcel is with ')) {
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

    // Summary = the short note for the factory team; details = the whole order with its history.
    // Neither goes out before the call to the customer has confirmed the order.
    const copyText = async (o: any, kind: 'summary' | 'details') => {
        if (!canCopy(o)) { toast.error('Confirm the order first — then it can be copied'); return; }
        try {
            if (!(await copyClipboard(kind === 'summary' ? orderSummaryText(o) : orderDocumentText(o)))) throw new Error('blocked');
            setCopiedId(o._id);
            toast.success(`${o.orderId} ${kind} copied`);
            setTimeout(() => setCopiedId((id) => (id === o._id ? null : id)), 2000);
        } catch {
            toast.error('Could not copy — your browser blocked the clipboard');
        }
    };

    const papers = (o: any, paper: PaperKind) => {
        try { openOrderPapers(o, paper); } catch (e) { toast.error((e as Error).message || 'Could not open the papers'); }
    };

    const pathao = async (o: any) => {
        setBusyId(o._id);
        try {
            const res = await sendWithPathao(o._id).unwrap();
            const cid = (res?.data as any)?.consignmentId;
            toast.success(cid ? `${o.orderId} sent with Pathao — ${cid}` : `${o.orderId} sent with Pathao`);
        } catch (e) {
            toast.error(apiError(e, 'Pathao did not take the parcel'), { duration: 7000 });
        } finally {
            setBusyId(null);
        }
    };

    /** The ticked orders, by the same file the Export menu makes. */
    const exportTicked = async (format: FileFormat) => {
        const n = await downloadOrders(format, { ids: [...selected].join(','), status: statusFilter === 'incomplete' ? 'incomplete' : undefined }, 'Ticked orders', 'selected');
        if (!n) throw new Error('No orders to export');
    };

    /* ── Bulk selection ── */

    const allSelected = orders.length > 0 && orders.every((o: any) => selected.has(o._id));
    const someSelected = selected.size > 0 && !allSelected;
    const selectedOrders = orders.filter((o: any) => selected.has(o._id));

    const toggleOne = (id: string) => setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const toggleAll = () => setSelected((prev) => {
        const next = new Set(prev);
        if (orders.every((o: any) => next.has(o._id))) orders.forEach((o: any) => next.delete(o._id));
        else orders.forEach((o: any) => next.add(o._id));
        return next;
    });
    const clearSelection = () => setSelected(new Set());

    // Labels / invoices for the selected orders, in the order the table shows them.
    const printSelected = (kind: PrintKind) => {
        const shown = selectedOrders.map((o: any) => o._id as string);
        const others = Array.from(selected).filter((id) => !shown.includes(id));
        setPrintJob({ kind, ids: [...shown, ...others] });
    };

    const runBulk = async (label: string, fn: (id: string) => Promise<unknown>) => {
        const ids = Array.from(selected);
        if (!ids.length) return;
        const tId = toast.loading(`Updating ${ids.length} order${ids.length > 1 ? 's' : ''}…`);
        const results = await Promise.allSettled(ids.map(fn));
        const ok = results.filter((r) => r.status === 'fulfilled').length;
        const failed = results.length - ok;
        if (ok > 0) toast.success(`${ok} order${ok > 1 ? 's' : ''} ${label}${failed ? ` · ${failed} failed` : ''}`, { id: tId });
        else toast.error('Could not update the selected orders', { id: tId });
        // Say which ones did not move and why, and leave them ticked.
        const why = results.flatMap((r, i) => (r.status === 'rejected' ? [{ id: ids[i], text: ((m: string) => (m.startsWith('This parcel is with ') ? `${m.split('. ')[0]}. Mark this one paid on its own, to say how the money came.` : m))((r.reason as { data?: { message?: string } })?.data?.message || 'No answer from the server') }] : []));
        if (why.length) {
            const nameOf = (id: string) => orders.find((o: { _id: string; orderId?: string }) => o._id === id)?.orderId || id.slice(-6);
            toast.error(why.slice(0, 4).map((w) => `${nameOf(w.id)}: ${w.text}`).join('\n') + (why.length > 4 ? `\n+ ${why.length - 4} more` : ''), { duration: 9000, style: { whiteSpace: 'pre-line' } });
            setSelected(new Set(why.map((w) => w.id)));
            return;
        }
        clearSelection();
    };

    const bulkStatus = (to: string) => {
        if (to === 'cancelled') { setBulkReason(CANCEL_REASONS[0]); setBulkCancel(true); return; }
        // Finished orders taken back to an earlier step move money: never without asking.
        const steps = ['pending', 'hold', 'confirmed', 'processing', 'shipped', 'delivered'];
        const back = orders.filter((o: { _id: string; status: string }) => selected.has(o._id)
            && (['cancelled', 'returned', 'refunded'].includes(o.status) || (steps.includes(to) && steps.indexOf(o.status) > Math.max(1, steps.indexOf(to))))).length;
        if (back && !window.confirm(`${back} of these orders ${back > 1 ? 'are' : 'is'} already further on or closed (shipped, delivered, cancelled, returned or refunded). Move ${back > 1 ? 'them' : 'it'} back to ${getStatusConfig(to).label} too?`)) return;
        runBulk(`moved to ${getStatusConfig(to).label}`, (id) => updateStatus({ id, status: to }).unwrap());
    };
    const confirmBulkCancel = () => {
        setBulkCancel(false);
        runBulk('cancelled', (id) => updateStatus({ id, status: 'cancelled', note: bulkReason }).unwrap());
    };
    const bulkPayment = (to: string) => {
        const note = refundReason(to);
        if (note === null) return;
        runBulk(`marked ${PAYMENT[to]?.label || to}`, (id) => updatePayment({ id, paymentStatus: to, note }).unwrap());
    };

    const bulkCopy = async (kind: 'summary' | 'details') => {
        const ready = selectedOrders.filter(canCopy);
        const skipped = selectedOrders.length - ready.length;
        if (!ready.length) { toast.error('Confirm these orders first — pending orders cannot be copied'); return; }
        try {
            const text = ready.map(kind === 'summary' ? orderSummaryText : orderDocumentText).join('\n\n────────────\n\n');
            if (!(await copyClipboard(text))) throw new Error('blocked');
            toast.success(`${ready.length} ${kind === 'summary' ? 'summaries' : 'orders'} copied${skipped ? ` · ${skipped} pending skipped` : ''}`);
        } catch {
            toast.error('Could not copy — your browser blocked the clipboard');
        }
    };
    const bulkPapers = (paper: 'all' | 'memo' | 'challans') => {
        try { openOrdersPapers(selectedOrders, paper); } catch (e) { toast.error((e as Error).message || 'Could not open the papers'); }
    };

    const saveNote = async () => {
        if (!noteText.trim()) { toast.error('Write a note first'); return; }
        try {
            await addNote({ id: noteFor._id, note: noteText.trim() }).unwrap();
            toast.success('Note added to the order timeline');
            setNoteFor(null);
            setNoteText('');
        } catch (err) {
            toast.error(apiError(err, 'Failed to add note'));
        }
    };

    /* ── Filter chips ── */

    const label = (opts: { value: string; label: string }[], v: string) => opts.find((o) => o.value === v)?.label || v;
    const chips = [
        statusFilter !== 'all' && { key: 'status', text: `Status: ${STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label || statusFilter}`, clear: () => setStatusFilter('all') },
        datePreset !== 'all' && {
            key: 'date',
            text: datePreset === 'custom' ? `Date: ${customFrom || '…'} → ${customTo || '…'}` : `Date: ${label(DATE_PRESETS, datePreset)}`,
            clear: () => { setDatePreset('all'); setCustomFrom(''); setCustomTo(''); },
        },
        paymentFilter !== 'all' && { key: 'payment', text: `Payment: ${PAYMENT[paymentFilter]?.label}`, clear: () => setPaymentFilter('all') },
        methodFilter !== 'all' && { key: 'method', text: `Method: ${paymentMethodLabel(methodFilter)}`, clear: () => setMethodFilter('all') },
        productFilter !== 'all' && { key: 'product', text: `Product: ${products.find((p) => p._id === productFilter)?.name || '…'}`, clear: () => setProductFilter('all') },
        geoDivision !== 'all' && { key: 'geoDivision', text: `Division: ${getDivision(geoDivision)?.name}`, clear: () => { setGeoDivision('all'); setGeoDistrict('all'); setThana('all'); } },
        geoDistrict !== 'all' && { key: 'geoDistrict', text: `District: ${getDistrict(geoDistrict)?.name}`, clear: () => { setGeoDistrict('all'); setThana('all'); } },
        thana !== 'all' && { key: 'thana', text: `Thana: ${thana}`, clear: () => setThana('all') },
        zoneFilter !== 'all' && { key: 'zone', text: `Zone: ${zones.find((z) => z._id === zoneFilter)?.name || '…'}`, clear: () => setZoneFilter('all') },
        divisionFilter !== 'all' && { key: 'division', text: `Product division: ${divisionLabel(divisionFilter)}`, clear: () => setDivisionFilter('all') },
        courierFilter !== 'all' && { key: 'courier', text: `Courier: ${label(COURIER_OPTIONS, courierFilter)}`, clear: () => setCourierFilter('all') },
        vendorFilter !== 'all' && { key: 'vendor', text: `Vendor: ${vendorLabel}`, clear: () => setVendorFilter('all') },
        riskFilter !== 'all' && { key: 'risk', text: `Fake-order check: ${label(RISK_OPTIONS, riskFilter)}`, clear: () => setRiskFilter('all') },
        (minTotal || maxTotal) && { key: 'amount', text: `Amount: ${minTotal ? taka(Number(minTotal)) : '৳0'} – ${maxTotal ? taka(Number(maxTotal)) : 'any'}`, clear: () => { setMinTotal(''); setMaxTotal(''); } },
        search.trim() && { key: 'search', text: `“${search.trim()}”`, clear: () => setSearch('') },
    ].filter(Boolean) as { key: string; text: string; clear: () => void }[];
    const advancedCount = [methodFilter, productFilter, divisionFilter, courierFilter, riskFilter, geoDivision, geoDistrict, thana, zoneFilter]
        .filter((v) => v !== 'all').length + (minTotal || maxTotal ? 1 : 0);

    const clearAll = () => {
        setStatusFilter('all'); setPaymentFilter('all'); setMethodFilter('all'); setProductFilter('all');
        setDivisionFilter('all'); setCourierFilter('all'); setRiskFilter('all'); setVendorFilter('all'); setDatePreset('all'); setCustomFrom(''); setCustomTo('');
        setMinTotal(''); setMaxTotal(''); setSearch('');
        setGeoDivision('all'); setGeoDistrict('all'); setThana('all'); setZoneFilter('all');
        resetPage();
    };

    // A district belongs to one division: picking it sets the division; a new division drops a district outside it.
    const pickDivision = (v: string) => {
        setGeoDivision(v);
        if (v !== 'all' && geoDistrict !== 'all' && getDistrict(geoDistrict)?.division !== v) { setGeoDistrict('all'); setThana('all'); }
        resetPage();
    };
    const pickDistrict = (v: string) => {
        setGeoDistrict(v);
        setThana('all');
        if (v !== 'all') setGeoDivision(getDistrict(v)?.division || 'all');
        resetPage();
    };

    /* ── Columns / sorting ── */

    const toggleCol = (k: ColKey) => {
        const next = new Set(hidden);
        if (next.has(k)) next.delete(k); else next.add(k);
        saveView({ hidden: Array.from(next) });
    };

    const th = 'px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-gray-500 whitespace-nowrap';
    const td = cx('px-2.5 text-sm text-gray-700 align-middle', dense ? 'py-2' : 'py-4');

    /** A header that sorts by its column; clicking again flips the direction. */
    const sortTh = (text: string, field: string, { right = false, firstDesc = false } = {}) => {
        const dir = sort === field ? 'asc' : sort === `-${field}` ? 'desc' : null;
        const nextSort = dir === 'asc' ? `-${field}` : dir === 'desc' ? field : firstDesc ? `-${field}` : field;
        return (
            <th className={cx(th, right && 'text-right')}>
                <button type="button" onClick={() => { setSort(nextSort); resetPage(); }}
                    className={cx('inline-flex items-center gap-1 uppercase tracking-wider transition hover:text-gray-900', dir && 'text-gray-900')}>
                    {text}
                    {dir === 'asc' ? <LuArrowUp size={12} /> : dir === 'desc' ? <LuArrowDown size={12} /> : <LuChevronsUpDown size={12} className="opacity-40" />}
                </button>
            </th>
        );
    };

    /* ── Row pieces ── */

    const papersMenu = (o: any) => (
        <Dropdown
            ariaLabel="Papers"
            width={220}
            buttonClassName={ACTION_OUTLINE}
            button={<><LuFileText size={13} /> Papers <LuChevronDown size={12} className="text-gray-400" /></>}
        >
            {(close) => <>
                <MenuItem icon={<LuZap size={14} />} onClick={() => { close(); papers(o, { kind: 'all' }); }}>Download All</MenuItem>
                <MenuItem icon={<LuReceiptText size={14} />} onClick={() => { close(); papers(o, { kind: 'memo' }); }}>Download Memo</MenuItem>
                {orderDivisions(o).length > 0 && <><MenuDivider /><MenuLabel>Challans</MenuLabel></>}
                {orderDivisions(o).map((d) => (
                    <MenuItem key={d} icon={<LuFileText size={14} />} onClick={() => { close(); papers(o, { kind: 'challan', division: d }); }}>
                        Challan: {divisionLabel(d)}
                    </MenuItem>
                ))}
            </>}
        </Dropdown>
    );

    const waiting = (text: string) => <span className="text-xs text-gray-400">{text}</span>;

    /** The courier label of one order, in a print preview. */
    const labelBtn = (o: any) => (
        <button type="button" className={ACTION_OUTLINE} onClick={() => setPrintJob({ kind: 'labels', ids: [o._id] })}><LuTag size={13} /> Label</button>
    );

    /** The one thing to do next at the order desk, by status and by who is looking. */
    const nextStep = (o: any) => {
        const busy = busyId === o._id;
        // The agency's own confirmations / cancellations: the one-click SMS to the customer.
        if (role === 'agency' && o.status !== 'pending') return <SmsButton order={o} compact />;
        switch (o.status) {
            case 'pending':
                return mayMove(o, 'confirmed')
                    ? <ActionBtn primary icon={<LuCheck size={13} />} disabled={busy} onClick={() => move(o, 'confirmed')}>Confirm</ActionBtn>
                    : waiting('Waiting for the call');
            case 'confirmed':
                if (mayMove(o, 'factory')) {
                    return (
                        <div className="flex flex-wrap items-center gap-1.5">
                            {/* The customer's confirmation SMS — one click, shows "sent" afterwards */}
                            {can(role, 'sms') && <SmsButton order={o} compact />}
                            <ActionBtn disabled={busy} onClick={() => move(o, 'factory')}>
                                Send to factory <LuArrowRight size={13} />
                            </ActionBtn>
                        </div>
                    );
                }
                if (can(role, 'sms') && role !== 'factory') {
                    return (
                        <div className="flex flex-wrap items-center gap-1.5">
                            <SmsButton order={o} compact />
                            {can(role, 'viewPapers') && papersMenu(o)}
                        </div>
                    );
                }
                return can(role, 'viewPapers') ? papersMenu(o) : waiting('With the factory');
            case 'factory':
                return (
                    <div className="flex items-center gap-1.5">
                        {can(role, 'viewPapers') && papersMenu(o)}
                        {mayMove(o, 'courier_entry') && <NextArrow to="courier_entry" disabled={busy} onClick={() => move(o, 'courier_entry')} />}
                    </div>
                );
            case 'courier_entry':
                if (!can(role, 'courier')) return waiting('Booking with the courier');
                return (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <ActionBtn icon={<LuTruck size={13} />} disabled={busy} onClick={() => pathao(o)}>
                            {busy ? 'Sending…' : 'Send with Pathao'}
                        </ActionBtn>
                        {labelBtn(o)}
                    </div>
                );
            case 'shipped':
            case 'delivered': {
                const cid = consignment(o);
                return (
                    <div className="text-xs leading-tight">
                        {cid ? <p className="font-medium text-gray-700">{o.carrier || 'Courier'} · {cid}</p> : <p className="text-gray-400">Handed to courier</p>}
                        {cid && o.courierStatus && <p className="mt-0.5 text-gray-400">{o.courierStatus}</p>}
                        {o.status === 'shipped' && can(role, 'courier') && <div className="mt-1.5">{labelBtn(o)}</div>}
                    </div>
                );
            }
            default:
                return <span className="text-xs text-gray-300">—</span>;
        }
    };

    /** The vendor challan of a marketplace order: commission and what the vendor pays Karmo. */
    const vendorChallan = async (o: any) => {
        try { openVendorChallan(await loadChallan(o._id).unwrap()); }
        catch (err) { toast.error(apiError(err, 'Could not open the vendor challan')); }
    };
    /** Money taken before delivery; the courier then collects only the rest. */
    const askAdvance = async (o: any) => {
        const raw = window.prompt(`Advance received for ${o.orderId} (৳) — total ${taka(o.total)}. Enter 0 to clear.`, String(o.advancePaid || ''));
        if (raw === null) return;
        const amount = Number(raw.replace(/[৳,\s]/g, ''));
        if (!(amount >= 0)) { toast.error('Enter the amount in taka'); return; }
        // How it came in, for the Accounts cash book.
        let method: AdvanceMethod | undefined;
        if (amount > 0) {
            const names = ADVANCE_METHODS.map((m) => m.value).join(' / ');
            const said = window.prompt(`How did the advance come in? ${names}`, o.advanceMethod || 'bkash');
            if (said === null) return;
            const w = said.trim().toLowerCase().replace(/^card$|^online$|^ssl$/, 'sslcommerz');
            const hit = ADVANCE_METHODS.find((m) => m.value === w || m.label.toLowerCase() === w);
            if (!hit) { toast.error(`Type one of: ${names}`); return; }
            method = hit.value;
        }
        try { const r: any = await setAdvance({ id: o._id, amount, method }).unwrap(); toast.success(amount ? `Advance ${taka(amount)} saved · due ${taka(Number(r?.data?.due) || 0)}` : 'Advance cleared'); }
        catch (err) { toast.error(apiError(err, 'Could not save the advance')); }
    };

    const rowMenu = (o: any) => (
        <RowMenu buttonClassName={SQ} items={[
            { label: 'Open full page', icon: <LuExternalLink size={15} />, href: `/dashboard/admin/orders/${o._id}` },
            { label: 'Add note', icon: <LuStickyNote size={15} />, hidden: !can(role, 'note'), onClick: () => { setNoteFor(o); setNoteText(''); } },
            { label: 'Memo & challans', icon: <LuFileText size={15} />, hidden: !can(role, 'viewPapers') || o.status === 'pending', onClick: () => papers(o, { kind: 'all' }) },
            { label: 'Courier label', icon: <LuTag size={15} />, hidden: !can(role, 'courier') || !LABEL_STATUSES.includes(o.status), onClick: () => setPrintJob({ kind: 'labels', ids: [o._id] }) },
            { label: 'Print invoice', icon: <LuReceiptText size={15} />, hidden: !seeMoney, onClick: () => setPrintJob({ kind: 'invoices', ids: [o._id] }) },
            { label: 'Vendor challan', icon: <LuFileText size={15} />, hidden: !o.vendor || !can(role, 'vendor'), onClick: () => vendorChallan(o) },
            { label: Number(o.advancePaid) > 0 ? 'Change advance' : 'Add advance', icon: <LuWallet size={15} />, hidden: !can(role, 'payment') || ['paid', 'refunded'].includes(o.paymentStatus) || o.status === 'cancelled', onClick: () => askAdvance(o) },
            { label: 'Cancel order', icon: <LuBan size={15} />, danger: true, hidden: !mayMove(o, 'cancelled'), onClick: () => move(o, 'cancelled') },
        ]} />
    );

    /** What was ordered, with its picture: up to two products, then how many more. */
    const productLines = (o: any) => {
        const items: any[] = o.items || [];
        if (!items.length) return <span className="text-xs text-gray-300">—</span>;
        const box = dense ? 'h-10 w-10' : items.length > 1 ? 'h-14 w-14' : 'h-[72px] w-[72px]';
        return (
            <div className="space-y-2" title={items.map((it) => `${it.quantity} × ${it.name}`).join('\n')}>
                {items.slice(0, 2).map((it, k) => (
                    <div key={it._id || k} className="flex items-center gap-3">
                        <ProductPicture key={pictureOf(it)} src={pictureOf(it)} name={it.name} className={box} />
                        <div className="min-w-0 max-w-[180px]">
                            <p className="line-clamp-2 text-sm font-semibold leading-5 text-gray-900">{it.name}</p>
                            <p className="mt-0.5 truncate text-xs leading-4 text-gray-500">
                                <b className="font-semibold text-gray-700">{it.quantity} pc{Number(it.quantity) === 1 ? '' : 's'}</b>
                                {[it.size, it.color].filter(Boolean).map((x) => ` · ${x}`).join('')}
                            </p>
                        </div>
                    </div>
                ))}
                {items.length > 2 && <p className="text-xs font-medium text-gray-500">+{items.length - 2} more</p>}
            </div>
        );
    };

    /** Under the order number: may it be fake, and did the same phone order twice today. */
    const orderChips = (o: any) => (
        <span className="flex flex-wrap items-center gap-x-1.5">
            {role !== 'factory' && <RiskBadge order={o} className="mt-1" />}
            <RepeatTodayChip info={o.repeatToday} />
        </span>
    );

    /**
     * Beside the eye: one Copy button with both choices — the short summary for the
     * team, or the full details with history. Locked until the order is confirmed.
     */
    const copyMenu = (o: any) => {
        const ok = canCopy(o);
        const done = copiedId === o._id;
        return (
            <Dropdown
                ariaLabel="Copy order"
                title={ok ? 'Copy summary or full details' : 'Confirm the order first — then it can be copied'}
                disabled={!ok}
                width={244}
                align="right"
                buttonClassName={cx(ICON_BTN, done && 'text-gray-900')}
                button={done ? <LuCheck size={16} /> : <LuCopy size={16} />}
            >
                {(close) => <>
                    <MenuItem icon={<LuCopy size={14} />} hint="Short note for the factory team" onClick={() => { close(); copyText(o, 'summary'); }}>
                        Copy summary
                    </MenuItem>
                    <MenuItem icon={<LuClipboardList size={14} />} hint="Customer, items, payment & history" onClick={() => { close(); copyText(o, 'details'); }}>
                        Copy full details
                    </MenuItem>
                </>}
            </Dropdown>
        );
    };

    /** The courier's tracking page, in a new tab; a dash until the parcel is booked. */
    const trackingCell = (o: any) => {
        const t = trackingLink(o);
        if (!t) return <span className="text-xs text-gray-300">—</span>;
        return (
            <a href={t.href} target="_blank" rel="noopener noreferrer"
                title={t.carrier === 'Steadfast' ? `Opens Steadfast's tracking page — paste ${t.code} there` : `Track ${t.code} on Pathao`}
                className="inline-flex flex-col text-xs leading-tight text-gray-700 hover:text-[var(--color-primary)]">
                <span className="inline-flex items-center gap-1 font-medium">{t.carrier} <LuExternalLink size={11} className="text-gray-400" /></span>
                <span className="mt-0.5 font-mono text-gray-500">{t.code}</span>
            </a>
        );
    };
    /** Who wrote a timeline line, and when; for a status change also which status. */
    const byCell = (t: any, withStatus: boolean) => {
        if (!t) return <span className="text-xs text-gray-300">—</span>;
        return (
            <div className="text-xs leading-tight" title={t.note || undefined}>
                <p className="max-w-[160px] truncate font-medium text-gray-700">{t.by?.name || 'System'}</p>
                <p className="mt-0.5 whitespace-nowrap text-gray-400">
                    {withStatus && <>{getStatusConfig(t.status).label} · </>}{fmtDay(t.createdAt)}, {fmtTime(t.createdAt)}
                </p>
            </div>
        );
    };

    // Only the moves this role may make are offered; with none, the pill is just a label.
    const statusPill = (o: any) => {
        const current = o.status || 'pending';
        const next = allowed(o);
        return (
            <PillSelect ariaLabel="Order status" value={current} disabled={next.length === 0}
                options={STATUS_PILLS.filter((p) => p.value === current || next.includes(p.value))}
                fallbackLabel={getStatusConfig(o.status).label} onChange={(v) => move(o, v)} />
        );
    };
    const paymentPill = (o: any) => (
        <PillSelect ariaLabel="Payment status" value={o.paymentStatus || 'pending'} options={PAYMENT_PILLS.filter((p) => p.value !== 'refunded' || o.paymentStatus === 'refunded' || can(role, 'refund'))}
            disabled={!can(role, 'payment')} onChange={(v) => setPayment(o, v)} />
    );

    /* ── Render ── */

    return (
        <div>
            <PageHeader
                title="Orders"
                subtitle="Every sales order — from the store and taken by phone — from first call to the courier."
                actions={<>
                    {/* What the list shows: tick to show, untick to hide. Remembered in this browser. */}
                    <Dropdown
                        ariaLabel="Show in list"
                        width={320}
                        align="right"
                        buttonClassName="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
                        button={<><LuListChecks size={16} className="text-[var(--color-primary)]" /> Show in list</>}
                    >
                        {() => <>
                            <div className="grid grid-cols-2" role="group" aria-label="Show in the list">
                                {columnChoices.map((c) => (
                                    <label key={c.key} className={cx(c.key === 'statusBy' || c.key === 'editedBy' ? 'hidden lg:flex' : 'flex', 'cursor-pointer select-none items-center gap-2.5 rounded px-2.5 py-2 text-sm hover:bg-gray-50', show(c.key) ? 'text-gray-900' : 'text-gray-500')}>
                                        <input type="checkbox" checked={show(c.key)} onChange={() => toggleCol(c.key)}
                                            className="h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]" />
                                        {c.label}
                                    </label>
                                ))}
                            </div>
                            <MenuDivider />
                            <div className="flex items-center justify-between">
                                <label className="flex cursor-pointer select-none items-center gap-2.5 rounded px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50">
                                    <input type="checkbox" checked={dense} onChange={() => saveView({ dense: !dense })}
                                        className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]" />
                                    Small rows
                                </label>
                                <button type="button" onClick={() => saveView({ hidden: [...DEFAULT_HIDDEN], dense: false })}
                                    className="rounded px-2.5 py-2 text-sm font-semibold text-[var(--color-primary)] hover:underline">Reset</button>
                            </div>
                        </>}
                    </Dropdown>
                    {can(role, 'fraud') && <PageGuide page="orders" />}
                    {can(role, 'export') && (
                        <ExportMenu baseParams={exportBase} screenRange={range} screenLabel={screenLabel} activeFilters={exportFilters} total={meta.total || 0} />
                    )}
                    {can(role, 'createOrder') && <Button variant="primary" icon={<LuPlus size={16} />} href="/dashboard/admin/orders/new">Add order</Button>}
                </>}
            />

            {/* Status tiles — one per step; colour only in the small dot */}
            <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5 2xl:grid-cols-10">
                {TILES.map((key) => {
                    const active = statusFilter === key;
                    const value = key === 'all' ? stats.total : stats[key];
                    return (
                        <button
                            key={key}
                            type="button"
                            onClick={() => { setStatusFilter(active && key !== 'all' ? 'all' : key); resetPage(); }}
                            className={cx(
                                'rounded-md border px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition',
                                active ? 'border-gray-900 shadow-[0_0_0_1px_#111827]' : 'border-gray-200/80 hover:border-gray-300',
                            )}
                            style={{ background: key === 'all' ? '#F9FAFB' : `${statusColor(key)}0D` }}
                        >
                            <p className="flex items-center gap-1.5 truncate text-xs font-medium text-gray-500">
                                {key !== 'all' && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: statusColor(key) }} />}
                                {tileLabel(key)}
                            </p>
                            <p className="mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-gray-900">{Number(value || 0).toLocaleString('en-IN')}</p>
                        </button>
                    );
                })}
            </div>

            {/* Main filters */}
            <div className="mb-3 rounded-md border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="flex flex-col gap-2 p-3 lg:flex-row lg:flex-wrap lg:items-center">
                <Search className="lg:min-w-52 lg:flex-1" value={search} onChange={withReset(setSearch)} placeholder="Order no, customer, phone, consignment…" />
                <div className="inline-flex h-9 shrink-0 self-start rounded-md border border-gray-200 bg-white p-0.5 lg:self-auto" role="group" aria-label="Day">
                    {DATE_TABS.map((t) => (
                        <button key={t.value} type="button" aria-pressed={datePreset === t.value}
                            onClick={() => withReset(setDatePreset)(datePreset === t.value ? 'all' : t.value)}
                            className={cx('rounded px-3 text-sm font-medium transition',
                                datePreset === t.value ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50')}>
                            {t.label}
                        </button>
                    ))}
                </div>
                <Select ariaLabel="Date" className="lg:w-32"
                    value={DATE_TABS.some((t) => t.value === datePreset) ? '' : datePreset}
                    onChange={withReset(setDatePreset)}
                    options={DATE_TABS.some((t) => t.value === datePreset) ? [{ value: '', label: 'Other dates' }, ...DATE_RANGES] : DATE_RANGES} />
                {datePreset === 'custom' && (
                    <div className="flex items-center gap-1.5">
                        <input type="date" aria-label="From date" className={cx(PILL_INPUT, 'lg:w-40')} value={customFrom} max={customTo || undefined}
                            onChange={(e) => { setCustomFrom(e.target.value); resetPage(); }} />
                        <span className="text-gray-400">–</span>
                        <input type="date" aria-label="To date" className={cx(PILL_INPUT, 'lg:w-40')} value={customTo} min={customFrom || undefined}
                            onChange={(e) => { setCustomTo(e.target.value); resetPage(); }} />
                    </div>
                )}
                {seeMoney && (
                    <Select ariaLabel="Payment status" className="lg:w-40" value={paymentFilter} onChange={withReset(setPaymentFilter)}
                        options={[{ value: 'all', label: 'All payments' }, ...PAYMENT_OPTIONS]} />
                )}
                <Dropdown
                    ariaLabel="Vendor"
                    width={240}
                    buttonClassName="inline-flex h-9 w-full items-center justify-between gap-1.5 whitespace-nowrap rounded-md border border-transparent bg-gray-100 px-4 text-sm text-gray-800 transition lg:w-40"
                    button={<>
                        <span className="flex min-w-0 items-center gap-2"><LuStore size={14} className="shrink-0 text-gray-500" /><span className={cx('truncate', vendorPicks.length > 0 && 'font-semibold')}>{vendorPicks.length === 0 ? 'All vendors' : vendorPicks.length === 1 ? vendorLabel : `${vendorPicks.length} vendors`}</span></span>
                        <LuChevronsUpDown size={14} className="shrink-0 text-gray-500" />
                    </>}
                >
                    {() => <>
                        <MenuLabel>Show orders of</MenuLabel>
                        {VENDOR_OPTIONS.map((o) => (
                            <label key={o.value} className="flex cursor-pointer items-center gap-2.5 rounded px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50">
                                <input type="checkbox" checked={vendorPicks.includes(o.value)} onChange={() => toggleVendor(o.value)}
                                    className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]" />
                                <span className="truncate">{o.label}</span>
                            </label>
                        ))}
                        {vendorPicks.length > 0 && <>
                            <MenuDivider />
                            <MenuItem onClick={() => { setVendorFilter('all'); resetPage(); }}>Karmo + all vendors</MenuItem>
                        </>}
                    </>}
                </Dropdown>
                <div className="flex items-center gap-2 lg:ml-auto">
                    <Button
                        icon={<LuSlidersHorizontal size={15} />}
                        onClick={() => setShowFilters((s) => !s)}
                        className={cx(showFilters && 'border-gray-900! bg-gray-900! text-white! hover:bg-gray-800!')}
                    >
                        Filters
                        {advancedCount > 0 && (
                            <span className={cx('ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded px-1.5 text-[11px]', showFilters ? 'bg-white text-gray-900' : 'bg-gray-900 text-white')}>{advancedCount}</span>
                        )}
                    </Button>
                </div>
            </div>

            </div>

            {/* More filters */}
            {showFilters && (
                <div className="mb-3 rounded-md border border-gray-200 bg-white p-4">
                    <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        <LuMapPin size={13} /> Location
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <FilterField label="Division · বিভাগ">
                            <Select ariaLabel="Division" value={geoDivision} onChange={pickDivision}
                                options={[{ value: 'all', label: 'All divisions' }, ...BD_DIVISIONS.map((v) => ({ value: v.key, label: `${v.name} · ${v.bn}` }))]} />
                        </FilterField>
                        <FilterField label="District · জেলা">
                            <Select ariaLabel="District" value={geoDistrict} onChange={pickDistrict}
                                options={[{ value: 'all', label: geoDivision !== 'all' ? `All districts of ${getDivision(geoDivision)?.name}` : 'All districts' }, ...districtOptions]} />
                        </FilterField>
                        <FilterField label="Thana · থানা">
                            <Select ariaLabel="Thana" value={thana} onChange={withReset(setThana)}
                                options={geoDistrict === 'all' ? [{ value: 'all', label: 'Choose a district first' }]
                                    : [{ value: 'all', label: `All thanas of ${getDistrict(geoDistrict)?.name}` }, ...thanasOf(getDistrict(geoDistrict)?.name).map((x) => ({ value: x, label: x }))]} />
                        </FilterField>
                        <FilterField label="Zone · জোন">
                            {zones.length > 0 ? (
                                <Select ariaLabel="Zone" value={zoneFilter} onChange={withReset(setZoneFilter)}
                                    options={[{ value: 'all', label: 'All zones' }, ...zones.map((z) => ({
                                        value: z._id,
                                        label: `${z.name}${z.regions?.length ? ` (${z.regions.length} district${z.regions.length > 1 ? 's' : ''})` : ''}`,
                                    }))]} />
                            ) : (
                                <Link href="/dashboard/admin/shipping" className="flex h-9 items-center rounded-md border border-dashed border-gray-300 px-4 text-sm text-gray-500 transition hover:border-gray-400 hover:text-gray-800">
                                    No zones yet — add them in Shipping
                                </Link>
                            )}
                        </FilterField>
                    </div>
                    {zoneFilter !== 'all' && (() => {
                        const z = zones.find((zz) => zz._id === zoneFilter);
                        return z?.regions?.length ? (
                            <p className="mt-2 text-xs text-gray-400">{z.name} covers: {z.regions.join(', ')}</p>
                        ) : null;
                    })()}

                    <div className="my-4 h-px bg-gray-100" />
                    <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">Order</p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <FilterField label="Sort by">
                        <Select ariaLabel="Sort" value={sort} onChange={withReset(setSort)}
                            options={seeMoney ? SORTS : SORTS.filter((s) => !s.value.endsWith('total'))} />
                    </FilterField>
                    <FilterField label="Order status">
                        <Select ariaLabel="Order status" value={statusFilter} onChange={withReset(setStatusFilter)}
                            options={[{ value: 'all', label: 'All statuses' }, ...STATUS_OPTIONS]} />
                    </FilterField>
                    {seeMoney && (
                        <FilterField label="Payment method">
                            <Select ariaLabel="Payment method" value={methodFilter} onChange={withReset(setMethodFilter)}
                                options={[{ value: 'all', label: 'All methods' }, ...METHOD_OPTIONS]} />
                        </FilterField>
                    )}
                    <FilterField label="Product">
                        <Select ariaLabel="Product" value={productFilter} onChange={withReset(setProductFilter)}
                            options={[{ value: 'all', label: 'All products' }, ...products.map((p) => ({ value: p._id, label: p.name }))]} />
                    </FilterField>
                    <FilterField label="Product division">
                        <Select ariaLabel="Product division" value={divisionFilter} onChange={withReset(setDivisionFilter)}
                            options={[{ value: 'all', label: 'Foam, mattress, all…' }, ...DIVISION_OPTIONS]} />
                    </FilterField>
                    <FilterField label="Courier">
                        <Select ariaLabel="Courier" value={courierFilter} onChange={withReset(setCourierFilter)}
                            options={[{ value: 'all', label: 'Any' }, ...COURIER_OPTIONS]} />
                    </FilterField>
                    {can(role, 'fraud') && (
                        <FilterField label="Fake-order check">
                            <Select ariaLabel="Fake-order check" value={riskFilter} onChange={withReset(setRiskFilter)}
                                options={[{ value: 'all', label: 'Any' }, ...RISK_OPTIONS]} />
                        </FilterField>
                    )}
                    {seeMoney && (
                        <FilterField label="Amount (৳)">
                            <div className="flex items-center gap-1.5">
                                <input type="number" min={0} inputMode="numeric" placeholder="Min" aria-label="Minimum amount" className={PILL_INPUT}
                                    value={minTotal} onChange={(e) => { setMinTotal(e.target.value); resetPage(); }} />
                                <span className="text-gray-400">–</span>
                                <input type="number" min={0} inputMode="numeric" placeholder="Max" aria-label="Maximum amount" className={PILL_INPUT}
                                    value={maxTotal} onChange={(e) => { setMaxTotal(e.target.value); resetPage(); }} />
                            </div>
                        </FilterField>
                    )}
                    </div>
                </div>
            )}

            {/* Active filters */}
            {chips.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                    {chips.map((c) => (
                        <span key={c.key} className="inline-flex h-7 items-center gap-1 rounded-md border border-gray-200 bg-white pl-3 pr-1 text-xs text-gray-700">
                            {c.text}
                            <button type="button" aria-label={`Remove ${c.text}`} onClick={() => { c.clear(); resetPage(); }}
                                className="inline-flex h-5 w-5 items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                                <LuX size={12} />
                            </button>
                        </span>
                    ))}
                    <button type="button" onClick={clearAll} className="px-1 text-xs font-semibold text-[var(--color-primary)] hover:underline">Clear all</button>
                </div>
            )}

            {/* Bulk actions — appear once orders are ticked */}
            {selected.size > 0 && (
                <div className="sticky top-0 z-30 mb-4 flex flex-col gap-3 rounded-md bg-gray-900 px-4 py-3 text-white shadow-lg lg:flex-row lg:items-center">
                    <p className="flex items-center gap-2 text-sm font-medium">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-white px-2 text-xs font-semibold text-gray-900">{selected.size}</span>
                        order{selected.size > 1 ? 's' : ''} selected
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 lg:ml-auto">
                        {can(role, 'bulkStatus') && (
                            <Dropdown ariaLabel="Change status" width={210} buttonClassName={DARK_BTN}
                                button={<>Change status <LuChevronDown size={13} /></>}>
                                {(close) => STATUS_PILLS.filter((o) => can(role, 'refund') || o.value !== 'refunded').map((o, i, list) => (
                                    <React.Fragment key={o.value}>
                                        {o.group !== list[i - 1]?.group && <>{i > 0 && <MenuDivider />}<MenuLabel>{o.group}</MenuLabel></>}
                                        <MenuItem color={o.color} onClick={() => { close(); bulkStatus(o.value); }}>{o.label}</MenuItem>
                                    </React.Fragment>
                                ))}
                            </Dropdown>
                        )}
                        {can(role, 'payment') && (
                            <Dropdown ariaLabel="Payment" width={180} buttonClassName={DARK_BTN}
                                button={<><LuWallet size={14} /> Payment <LuChevronDown size={13} /></>}>
                                {(close) => PAYMENT_PILLS.filter((p) => p.value !== 'refunded' || can(role, 'refund')).map((o) => (
                                    <MenuItem key={o.value} color={o.color} onClick={() => { close(); bulkPayment(o.value); }}>Mark {o.label.toLowerCase()}</MenuItem>
                                ))}
                            </Dropdown>
                        )}
                        <Dropdown ariaLabel="Copy" width={236} buttonClassName={DARK_BTN}
                            button={<><LuCopy size={14} /> Copy <LuChevronDown size={13} /></>}>
                            {(close) => <>
                                <MenuItem icon={<LuCopy size={14} />} hint="Pending orders are skipped" onClick={() => { close(); bulkCopy('summary'); }}>Copy summaries</MenuItem>
                                <MenuItem icon={<LuClipboardList size={14} />} hint="With history · pending skipped" onClick={() => { close(); bulkCopy('details'); }}>Copy full details</MenuItem>
                            </>}
                        </Dropdown>
                        {can(role, 'viewPapers') && (
                            <Dropdown ariaLabel="Papers" width={220} buttonClassName={DARK_BTN}
                                button={<><LuFileText size={14} /> Papers <LuChevronDown size={13} /></>}>
                                {(close) => <>
                                    <MenuLabel>Papers</MenuLabel>
                                    <MenuItem icon={<LuZap size={14} />} onClick={() => { close(); bulkPapers('all'); }}>Memo + challans</MenuItem>
                                    <MenuItem icon={<LuReceiptText size={14} />} onClick={() => { close(); bulkPapers('memo'); }}>Memos only</MenuItem>
                                    <MenuItem icon={<LuFileText size={14} />} onClick={() => { close(); bulkPapers('challans'); }}>Challans only</MenuItem>
                                </>}
                            </Dropdown>
                        )}
                        {can(role, 'courier') && <button type="button" className={DARK_BTN} onClick={() => printSelected('labels')}><LuTag size={14} /> Courier labels</button>}
                        {seeMoney && <button type="button" className={DARK_BTN} onClick={() => printSelected('invoices')}><LuReceiptText size={14} /> Invoices</button>}
                        {can(role, 'export') && <DownloadMenu run={exportTicked} label="Export" className="!h-8 !bg-white/10 !px-3 !font-medium hover:!bg-white/20" />}
                        <button type="button" aria-label="Clear selection" onClick={clearSelection}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-white">
                            <LuX size={16} />
                        </button>
                    </div>
                </div>
            )}

            {/* Desktop: table */}
            <div className="-mx-1 hidden overflow-x-auto px-1 lg:block">
                <table className={cx('w-full border-separate', dense ? 'border-spacing-x-0 border-spacing-y-1.5' : 'border-spacing-x-0 border-spacing-y-3', isFetching && !isLoading && 'opacity-60')}>
                    <thead className="[&_th]:bg-gray-100/70 [&_th]:py-2.5! [&_th:first-child]:rounded-l-md [&_th:last-child]:rounded-r-md">
                        <tr>
                            <th className={`${th} w-10 pl-4`}>
                                <input
                                    type="checkbox"
                                    aria-label="Select all orders shown"
                                    ref={(el) => { if (el) el.indeterminate = someSelected; }}
                                    checked={allSelected}
                                    onChange={toggleAll}
                                    className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]"
                                />
                            </th>
                            {show('product') && <th className={th}>Product</th>}
                            {showGroup('order') && sortTh('Order', 'createdAt', { firstDesc: true })}
                            {showGroup('customer') && sortTh('Customer', 'shippingAddress.fullName')}
                            {showGroup('money') && sortTh(show('amount') ? 'Amount' : 'Payment', 'total', { firstDesc: true })}
                            {showGroup('state') && <th className={th}>{show('status') ? 'Status' : 'Next step'}</th>}
                            {show('tracking') && <th className={th}>Tracking</th>}
                            {show('statusBy') && <th className={th}>Status changed by</th>}
                            {show('editedBy') && <th className={th}>Edited by</th>}
                            <th className={`${th} w-28`} />
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? <SkeletonRows cols={colCount} /> : isError && !orders.length ? <EmptyRow colSpan={colCount}><LoadFailed onRetry={refetch} /></EmptyRow> : orders.length === 0 ? (
                            <EmptyRow colSpan={colCount}>
                                <LuPackage size={28} className="mx-auto mb-2 text-gray-300" />
                                No orders match these filters.
                                {chips.length > 0 && (
                                    <button type="button" onClick={clearAll} className="mt-2 block w-full text-sm font-semibold text-[var(--color-primary)] hover:underline">Clear filters</button>
                                )}
                            </EmptyRow>
                        ) : orders.map((o, i) => {
                            const m = money(o);
                            const isSel = selected.has(o._id);
                            return (
                                <tr key={o._id} className={cx(ROW, isSel ? '[&>td]:border-[var(--color-primary-border)] [&>td]:bg-[var(--color-primary-lightest)]' : '[&>td]:border-gray-200 [&>td]:bg-white hover:[&>td]:border-gray-300')}>
                                    <td className={cx(td, 'pl-4 text-center')}>
                                        <input
                                            type="checkbox"
                                            aria-label={`Select ${o.orderId}`}
                                            checked={isSel}
                                            onChange={() => toggleOne(o._id)}
                                            className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]"
                                        />
                                        <span className="mt-1 block text-xs tabular-nums text-gray-400">{i + 1}</span>
                                    </td>
                                    {show('product') && <td className={td}>{productLines(o)}</td>}
                                    {showGroup('order') && (
                                        <td className={td}>
                                            {show('order') && (
                                                <p className="flex items-center gap-1.5 whitespace-nowrap">
                                                    <Link href={`/dashboard/admin/orders/${o._id}`} className="font-semibold text-gray-900 hover:text-[var(--color-primary)]">{o.orderId}</Link>
                                                    {o.source === 'manual' && (
                                                        <span title={o.createdBy?.name ? `Added by ${o.createdBy.name}` : 'Added at the desk'}
                                                            className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">Manual</span>
                                                    )}
                                                </p>
                                            )}
                                            {show('date') && (
                                                <p className="mt-0.5 whitespace-nowrap text-xs text-gray-500">
                                                    {isToday(o.createdAt) ? <b className="font-semibold text-gray-700">Today</b> : fmtDay(o.createdAt)}, {fmtTime(o.createdAt)}
                                                </p>
                                            )}
                                            {show('vendor') && (
                                                <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap">
                                                    <VendorBadge name={o.vendorName} color={vendorColor(o)} />
                                                    {o.vendorOrderId && <span className="text-xs text-gray-500" title="Vendor order ID">{o.vendorOrderId}</span>}
                                                </p>
                                            )}
                                            {orderChips(o)}
                                        </td>
                                    )}
                                    {showGroup('customer') && (
                                        <td className={td}>
                                            {show('customer') && <p className="max-w-[180px] truncate font-medium text-gray-900">{customerName(o)}</p>}
                                            {show('phone') && customerPhone(o) && (
                                                <a href={`tel:${customerPhone(o)}`} className="mt-0.5 block text-xs text-gray-600 hover:text-[var(--color-primary)]">{customerPhone(o)}</a>
                                            )}
                                            {show('place') && customerPlace(o) && <p className="mt-0.5 max-w-[180px] truncate text-xs text-gray-400" title={customerPlace(o)}>{customerPlace(o)}</p>}
                                        </td>
                                    )}
                                    {showGroup('money') && (
                                        <td className={cx(td, 'whitespace-nowrap')}>
                                            {show('amount') && (
                                                <p className="tabular-nums">
                                                    <b className="font-semibold text-gray-900">{taka(o.total)}</b>
                                                    <span className="ml-1.5 text-xs">
                                                        {m.refunded ? <span className="text-gray-400">Refunded</span>
                                                            : m.due > 0 ? <span className="text-amber-600">Due {taka(m.due)}</span>
                                                                : m.short > 0 ? <span className="text-amber-600">{m.shortNote}</span>
                                                                    : <span className="text-gray-400">Settled</span>}
                                                    </span>
                                                </p>
                                            )}
                                            {show('amount') && o.paymentStatus !== 'paid' && Number(o.advancePaid) > 0 && (
                                                <p className="mt-0.5 text-xs font-medium text-emerald-700">Advance {taka(o.advancePaid)}</p>
                                            )}
                                            {show('payment') && <>
                                                <p className={cx('flex items-center gap-1.5', show('amount') && 'mt-1.5')}>
                                                    {paymentPill(o)}<DemoMark order={o} />
                                                    <span className="text-xs text-gray-400">{o.paymentMethod ? paymentMethodLabel(o.paymentMethod) : ''}</span>
                                                </p>
                                                <UnfinishedPayment order={o} className="mt-1 max-w-[180px] whitespace-normal" />
                                            </>}
                                        </td>
                                    )}
                                    {showGroup('state') && (
                                        <td className={td}>
                                            {show('status') && statusPill(o)}
                                            {show('next') && !NO_NEXT.includes(o.status) && <div className={cx(show('status') && 'mt-1.5')}>{nextStep(o)}</div>}
                                        </td>
                                    )}
                                    {show('tracking') && <td className={td}>{trackingCell(o)}</td>}
                                    {show('statusBy') && <td className={td}>{byCell(statusChange(o), true)}</td>}
                                    {show('editedBy') && <td className={td}>{byCell(lastEdit(o), false)}</td>}
                                    <td className={cx(td, 'whitespace-nowrap pl-0! pr-2! text-right')}>
                                        <Link href={`/dashboard/admin/orders/${o._id}`} aria-label="View order" title="View order" className={ICON_BTN}>
                                            <LuEye size={16} />
                                        </Link>
                                        {copyMenu(o)}
                                        {rowMenu(o)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Phones & tablets: cards */}
            <div className="space-y-3 lg:hidden">
                {orders.length > 0 && (
                    <label className="flex items-center gap-2.5 px-1 text-sm text-gray-600">
                        <input type="checkbox" checked={allSelected} onChange={toggleAll}
                            ref={(el) => { if (el) el.indeterminate = someSelected; }}
                            className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]" />
                        Select all shown
                    </label>
                )}
                {isLoading ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-md bg-gray-100" />)
                    : orders.length === 0 ? (
                        <div className="rounded-md border border-gray-200 px-4 py-12 text-center text-sm text-gray-500">{isError ? <LoadFailed onRetry={refetch} /> : 'No orders match these filters.'}</div>
                    ) : orders.map((o, i) => {
                        const m = money(o);
                        const isSel = selected.has(o._id);
                        return (
                            <div key={o._id} className={cx('rounded-md border bg-white p-4', isSel ? 'border-[var(--color-primary-border)] bg-[var(--color-primary-lightest)]' : 'border-gray-200')}>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-start gap-2.5">
                                        <input type="checkbox" aria-label={`Select ${o.orderId}`} checked={isSel} onChange={() => toggleOne(o._id)}
                                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 accent-[var(--color-primary)]" />
                                        <div className="min-w-0">
                                            <p className="text-xs text-gray-400">#{i + 1}{show('date') && ` · ${fmtDay(o.createdAt)}, ${fmtTime(o.createdAt)}`}</p>
                                            {show('order') && <Link href={`/dashboard/admin/orders/${o._id}`} className="font-semibold text-gray-900">{o.orderId}</Link>}
                                            {orderChips(o)}
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center">
                                        <Link href={`/dashboard/admin/orders/${o._id}`} aria-label="View order" className={ICON_BTN}><LuEye size={16} /></Link>
                                        {copyMenu(o)}
                                        {rowMenu(o)}
                                    </div>
                                </div>
                                {show('product') && <div className="mt-3">{productLines(o)}</div>}
                                <div className="mt-3 flex items-end justify-between gap-3">
                                    <div className="min-w-0">
                                        {show('customer') && <p className="truncate text-sm font-medium text-gray-900">{customerName(o)}</p>}
                                        <p className="truncate text-xs text-gray-400">
                                            {show('phone') && customerPhone(o) && <a href={`tel:${customerPhone(o)}`} className="text-gray-500">{customerPhone(o)}</a>}
                                            {show('place') && customerPlace(o) && `${show('phone') && customerPhone(o) ? ' · ' : ''}${customerPlace(o)}`}
                                        </p>
                                    </div>
                                    {show('amount') && (
                                        <div className="shrink-0 text-right">
                                            <p className="font-semibold text-gray-900">{taka(o.total)}</p>
                                            {!m.refunded && <p className={cx('text-xs', m.due > 0 || m.short > 0 ? 'text-amber-600' : 'text-gray-400')}>{m.due > 0 ? `Due ${taka(m.due)}` : m.short > 0 ? m.shortNote : 'Settled'}</p>}
                                        </div>
                                    )}
                                </div>
                                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                                    {show('status') && statusPill(o)}
                                    {show('vendor') && o.vendorName && <VendorBadge name={`${o.vendorName}${o.vendorOrderId ? ` · ${o.vendorOrderId}` : ''}`} color={vendorColor(o)} />}
                                    {show('payment') && paymentPill(o)}
                                    {show('payment') && <DemoMark order={o} />}
                                    {show('payment') && <span className="text-xs text-gray-400">{o.paymentMethod ? paymentMethodLabel(o.paymentMethod) : ''}</span>}
                                    {show('payment') && <UnfinishedPayment order={o} />}
                                    {show('tracking') && trackingLink(o) && trackingCell(o)}
                                    {show('next') && <div className="ml-auto">{nextStep(o)}</div>}
                                </div>
                            </div>
                        );
                    })}
            </div>

            {/* Footer */}
            <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p className="text-sm text-gray-500">
                    {meta.total === 0 ? 'No orders' : (<>
                        Showing <b className="font-semibold text-gray-800">{orders.length}</b> of <b className="font-semibold text-gray-800">{(meta.total || 0).toLocaleString('en-IN')}</b> orders
                        {seeMoney && <>
                            <span className="mx-2 text-gray-300">|</span>Value <b className="font-semibold text-gray-800">{taka(shownTotals.value)}</b>
                            <span className="mx-2 text-gray-300">|</span>Due <b className="font-semibold text-amber-600">{taka(shownTotals.due)}</b>
                        </>}
                    </>)}
                </p>
                <div className="flex items-center gap-2">
                    <Select ariaLabel="Orders per load" className="w-32" value={String(pageSize)}
                        onChange={(v) => { saveView({ pageSize: Number(v) }); resetPage(); }}
                        options={PAGE_SIZES.map((n) => ({ value: String(n), label: `${n} per load` }))} />
                    {hasMore && (
                        <Button onClick={() => setExtraPages((n) => n + 1)} disabled={isFetching}>
                            {isFetching ? 'Loading…' : `See more (${Math.min(pageSize, (meta.total || 0) - orders.length)})`}
                        </Button>
                    )}
                </div>
            </div>

            <Modal
                open={!!noteFor}
                onClose={() => setNoteFor(null)}
                title="Add note"
                subtitle={noteFor ? `${noteFor.orderId} · ${customerName(noteFor)}` : ''}
                width="max-w-md"
                footer={<>
                    <Button onClick={() => setNoteFor(null)}>Cancel</Button>
                    <Button variant="primary" onClick={saveNote} disabled={isSavingNote}>{isSavingNote ? 'Saving…' : 'Add note'}</Button>
                </>}
            >
                <textarea
                    className={TEXTAREA}
                    rows={4}
                    autoFocus
                    placeholder="e.g. Customer asked for delivery after 5 pm"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                />
                <p className="mt-2 text-xs text-gray-400">Staff-only. It is added to the order’s timeline.</p>
            </Modal>

            {cancelFor && <CancelOrderModal order={cancelFor} open onClose={() => setCancelFor(null)} />}

            <Modal
                open={bulkCancel}
                onClose={() => setBulkCancel(false)}
                title={`Cancel ${selected.size} order${selected.size > 1 ? 's' : ''}`}
                subtitle="The reason is saved on each order's timeline."
                width="max-w-md"
                footer={<>
                    <Button onClick={() => setBulkCancel(false)}>Keep orders</Button>
                    <Button variant="danger" onClick={confirmBulkCancel}>Cancel orders</Button>
                </>}
            >
                <div className="space-y-2">
                    {CANCEL_REASONS.filter((r) => r !== 'Other').map((r) => (
                        <label key={r} className={cx('flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm transition',
                            bulkReason === r ? 'border-red-300 bg-red-50 text-red-800' : 'border-gray-200 text-gray-700 hover:bg-gray-50')}>
                            <input type="radio" name="bulk-cancel-reason" checked={bulkReason === r} onChange={() => setBulkReason(r)} className="accent-red-600" />
                            {r}
                        </label>
                    ))}
                </div>
            </Modal>

            <PrintOrdersModal job={printJob} onClose={() => setPrintJob(null)} />
        </div>
    );
}
