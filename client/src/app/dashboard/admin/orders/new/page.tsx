/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * Add order — an order taken by phone or for a walk-in customer. Super admin, admin,
 * manager and online sales (access.ts → createOrder). Karmo's mattresses and foam are
 * priced by size exactly as on the website (karmoCatalogue.ts); any line's price can
 * be changed for this order. Save it as Pending, or Confirm it straight away.
 *
 * Layout: numbered section cards on the left (sold by, customer, products, delivery,
 * payment, notes), a sticky order summary on the right. Line logic: components/admin/orders/new/lines.tsx.
 */
import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
    LuUserCheck, LuUserPlus, LuCheck, LuUser, LuPackage, LuWallet, LuStickyNote,
    LuTriangleAlert, LuTicket, LuSave, LuPause, LuChevronLeft, LuReceipt, LuChevronDown,
} from 'react-icons/lu';
import { useViewRole } from '@/components/admin/viewRole';
import { useCreateAdminOrderMutation, type ManualOrderInput } from '@/redux/api/orderApi';
import { useLookupCustomerQuery } from '@/redux/api/userApi';
import { useGetCartDeliveryQuoteQuery, useGetShippingSettingsQuery } from '@/redux/api/shippingApi';
import { isDhakaSuburb } from '@/lib/dhakaSuburb';
import { useGetVendorsQuery, useLazyCheckVendorOrderIdQuery, useLazyGetVendorPriceForQuery, type VendorPriceLookup, ADVANCE_METHODS, type AdvanceMethod } from '@/redux/api/vendorApi';
import { todayDhaka } from '@/components/admin/vendors/vendorUi';
import { useValidateCouponMutation } from '@/redux/api/couponApi';
import { VendorBadge } from '@/components/admin/vendors/vendorUi';
import { can } from '@/components/admin/access';
import { taka, cx } from '@/components/admin/ui';
import {
    type Line, num, productKeyOf, vendorKeyOf, applyVendorPrice, lookupMrpOf, mrpForPrice, customLine, sizeOf, kgText, SMALL, MoneyInput, ProductPicker, LineRow,
} from '@/components/admin/orders/new/lines';
import PlacePicker, { guessPlace } from '@/components/admin/orders/new/PlacePicker';

/** The four ways a hand-made order is paid (owner, 31 Dec 2026). */
const PAYMENT_METHODS = [
    { id: 'cod', label: 'COD' },
    { id: 'sslcommerz', label: 'SSLCommerz' },
    { id: 'bank', label: 'Bank' },
    { id: 'bkash', label: 'bKash' },
] as const;
type PayMethod = (typeof PAYMENT_METHODS)[number]['id'];

const normalisePhone = (v: string) => {
    const d = v.replace(/\D/g, '');
    return d.startsWith('880') ? `0${d.slice(3)}` : d;
};

/* ─── Small pieces ───────────────────────────────────────── */

// Compact inputs: h-9, text-sm, rounded-md.
const IN = 'h-9 w-full rounded-md border border-gray-200 bg-white px-2.5 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.12)]';
const TA = 'w-full rounded-md border border-gray-200 bg-white px-2.5 py-2 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.12)]';
const BTN = 'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60';
const BTN_PRIMARY = `${BTN} bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-dark)]`;
const BTN_SECONDARY = `${BTN} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`;

/** One part of a tab: a thin card with a small heading. */
function Block({ icon, title, hint, children, aside }: {
    icon: React.ReactNode; title: string; hint?: string; children: React.ReactNode; aside?: React.ReactNode;
}) {
    return (
        <section className="rounded-md border border-gray-200 bg-white">
            <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 text-gray-400">{icon}</span>
                    <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                    {hint && <span className="hidden truncate text-xs text-gray-400 sm:inline">· {hint}</span>}
                </div>
                {aside}
            </header>
            <div className="p-4">{children}</div>
        </section>
    );
}

/** Label + input + message, small. */
function F({ label, required, hint, error, children, className }: {
    label: React.ReactNode; required?: boolean; hint?: React.ReactNode; error?: string; children: React.ReactNode; className?: string;
}) {
    return (
        <label className={cx('block', className)}>
            <span className="mb-1 block text-xs font-medium text-gray-600">{label}{required && <span className="text-red-500"> *</span>}</span>
            {children}
            {error ? <span className="mt-1 block text-[11px] text-red-600">{error}</span>
                : hint ? <span className="mt-1 block text-[11px] text-gray-400">{hint}</span> : null}
        </label>
    );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button type="button" role="radio" aria-checked={on} onClick={onClick}
            className={cx('inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm transition',
                on ? 'border-[var(--color-primary)] bg-[rgba(var(--color-primary-rgb),0.06)] font-medium text-[var(--color-primary)]' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50')}>
            {children}
        </button>
    );
}

function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
    return (
        <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-0.5">
            {options.map((o) => (
                <button key={o.value} type="button" onClick={() => onChange(o.value)}
                    className={cx('h-7 rounded px-3 text-sm transition', value === o.value ? 'bg-white font-medium text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900')}>
                    {o.label}
                </button>
            ))}
        </div>
    );
}

function Label({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
    return <p className="mb-1.5 text-xs font-medium text-gray-600">{children}{hint && <span className="ml-1 font-normal text-gray-400">{hint}</span>}</p>;
}

function Row({ label, value, tone, strong }: { label: React.ReactNode; value: React.ReactNode; tone?: 'green' | 'amber'; strong?: boolean }) {
    return (
        <div className="flex items-start justify-between gap-3">
            <dt className={cx(strong ? 'font-semibold text-gray-900' : 'text-gray-500')}>{label}</dt>
            <dd className={cx('text-right tabular-nums', strong && 'font-semibold', tone === 'green' ? 'text-emerald-700' : tone === 'amber' ? 'text-amber-700' : 'text-gray-900')}>{value}</dd>
        </div>
    );
}


/* ─── Page ───────────────────────────────────────────────── */

// useSearchParams needs a Suspense boundary.
export default function AddOrderPage() {
    return (
        <Suspense fallback={null}>
            <AddOrder />
        </Suspense>
    );
}

function AddOrder() {
    // ?phone=…&name=… (from an inquiry) starts the form with that customer.
    const params = useSearchParams();
    const router = useRouter();
    const { role } = useViewRole();
    const mayMarkPaid = can(role, 'payment');
    const [createOrder, { isLoading: saving }] = useCreateAdminOrderMutation();
    const [savingAs, setSavingAs] = useState<'pending' | 'confirmed' | 'hold' | null>(null);
    // After the first try to save, empty required fields show their message under the field.
    const [tried, setTried] = useState(false);

    /* Customer */
    const [cust, setCust] = useState({ phone: params.get('phone') || '', fullName: params.get('name') || '', email: '', address: '', city: '', area: '' });
    const phone = normalisePhone(cust.phone);
    const phoneOk = /^01\d{9}$/.test(phone);
    const { currentData: lookup, isFetching: lookingUp } = useLookupCustomerQuery(phone, { skip: !phoneOk });
    const existing: any = phoneOk ? lookup?.data || null : null;
    /* Area: read from the address until the staff pick one by hand (then it stays theirs). */
    const [placeBy, setPlaceBy] = useState<'' | 'auto' | 'hand'>('');
    const typeAddress = (address: string) => {
        if (placeBy === 'hand') { setCust((c) => ({ ...c, address })); return; }
        const g = guessPlace(address);
        setCust((c) => ({ ...c, address, city: g?.district || '', area: g?.thana || '' }));
        setPlaceBy(g ? 'auto' : '');
    };

    // A known number fills the empty fields once (staff's own typing is never overwritten).
    const [filledFor, setFilledFor] = useState('');
    if (existing && filledFor !== existing._id) {
        setFilledFor(existing._id);
        const addr = existing.shippingAddresses?.find((a: any) => a.isDefault) || existing.shippingAddresses?.[0];
        setCust((c) => ({
            ...c,
            fullName: c.fullName || `${existing.firstName || ''} ${existing.lastName && existing.lastName !== '.' ? existing.lastName : ''}`.trim(),
            email: c.email || (/@(guest\.|phone\.)/.test(existing.email || '') ? '' : existing.email || ''),
            address: c.address || addr?.address || '',
            area: c.area || addr?.area || '',
            city: c.city || addr?.city || '',
        }));
    }

    /* Lines */
    const [lines, setLines] = useState<Line[]>([]);
    const addLine = (l: Line) => setLines((ls) => [...ls, l]);
    const changeLine = (l: Line) => setLines((ls) => ls.map((x) => (x.key === l.key ? l : x)));
    const removeLine = (key: string) => setLines((ls) => ls.filter((x) => x.key !== key));
    const subtotal = lines.reduce((s, l) => s + (Number.isFinite(num(l.price)) ? num(l.price) * l.qty : 0), 0);
    const pieces = lines.reduce((n, l) => n + l.qty, 0);

    /* Delivery */
    const { data: ship } = useGetShippingSettingsQuery();
    const [area, setArea] = useState<'inside_dhaka' | 'outside_dhaka' | ''>('');
    // The server works out the charge by the order's own rule: a mattress pays the fixed charge,
    // other goods Pathao's weight table; a Dhaka suburb (Savar, Gazipur…) counts as outside Dhaka.
    const quoteItems = lines.map((l) => ({
        id: l.key,
        productId: l.kind === 'catalogue' ? l.item?.slug : l.kind === 'product' ? l.productId : undefined,
        quantity: l.qty,
        category: l.division,
        size: sizeOf(l) || undefined,
    }));
    const place = `${cust.area} ${cust.address}`.trim();
    const [quoteArgs, setQuoteArgs] = useState<{ items: typeof quoteItems; subtotal: number; city?: string; place?: string } | null>(null);
    const quoteKey = JSON.stringify([quoteItems, subtotal, cust.city.trim(), place]);
    useEffect(() => {
        const t = setTimeout(() => setQuoteArgs(quoteItems.length ? { items: quoteItems, subtotal, city: cust.city.trim() || undefined, place: place || undefined } : null), 400);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [quoteKey]);
    const { data: quote } = useGetCartDeliveryQuoteQuery(quoteArgs!, { skip: !quoteArgs });
    // Each line's weight, from the quote of the lines as they were sent.
    const weightOf = (key: string) => {
        const i = quoteArgs?.items.findIndex((x) => x.id === key) ?? -1;
        return i >= 0 && quoteArgs?.items.length === lines.length ? quote?.lines?.[i] : undefined;
    };
    const weighed = !!quote && !!quoteArgs && quoteArgs.items.length === lines.length;
    // Before any product is added there is no quote yet: the same suburb rule as the server's.
    const suburb = isDhakaSuburb(cust.city, place);
    const guessArea = quote?.area || (suburb ? 'outside_dhaka' : /dhaka/i.test(cust.city) ? 'inside_dhaka' : cust.city.trim() ? 'outside_dhaka' : '');
    const areaNow = area || (cust.city.trim() || place ? guessArea : '');
    const inside = quote?.areaRates.inside_dhaka ?? (ship?.fixedChargeEnabled ? ship.fixedInsideDhakaRate : ship?.defaultInsideDhakaRate) ?? 60;
    const outside = quote?.areaRates.outside_dhaka ?? (ship?.fixedChargeEnabled ? ship.fixedOutsideDhakaRate : ship?.defaultOutsideDhakaRate) ?? 120;
    const freeOver = ship?.freeShippingByThresholdEnabled !== false && !ship?.fixedChargeEnabled ? ship?.freeShippingThreshold ?? 0 : 0;
    const [shipMode, setShipMode] = useState<'auto' | 'free' | 'custom'>('auto');
    const [shipAmount, setShipAmount] = useState('');
    const autoCharge = subtotal <= 0 ? 0 : freeOver > 0 && subtotal >= freeOver ? 0 : areaNow === 'inside_dhaka' ? inside : outside;
    const delivery = shipMode === 'free' ? 0 : shipMode === 'custom' ? (Number.isFinite(num(shipAmount)) ? num(shipAmount) : 0) : autoCharge;

    /* Coupon, discount, payment, notes */
    // The customer's coupon is checked by the server on this order's lines and prices, with
    // this customer's phone (per-customer limit); the order is checked again when saved.
    const [couponCode, setCouponCode] = useState('');
    const [coupon, setCoupon] = useState<{ code: string; key: string; discount: number; freeShipping: boolean; error: string } | null>(null);
    const [validateCoupon] = useValidateCouponMutation();
    const couponLines = lines.map((l) => ({
        product: (l.kind === 'catalogue' ? l.item?.slug : l.kind === 'product' ? l.productId : '') || 'custom',
        price: Number.isFinite(num(l.price)) ? Math.max(0, num(l.price)) : 0,
        quantity: l.qty,
        ...(l.division ? { division: l.division } : {}),
    }));
    const couponKey = JSON.stringify([couponCode.trim().toUpperCase(), couponLines, subtotal, phoneOk ? phone : '']);
    useEffect(() => {
        const code = couponCode.trim().toUpperCase();
        if (!code || subtotal <= 0) return;
        const t = setTimeout(() => {
            validateCoupon({ code, orderAmount: subtotal, items: couponLines, ...(phoneOk ? { phone } : {}) }).unwrap()
                .then((r: any) => setCoupon({ code, key: couponKey, discount: r?.data?.discount || 0, freeShipping: Boolean(r?.data?.freeShipping), error: '' }))
                .catch((e: any) => setCoupon({ code, key: couponKey, discount: 0, freeShipping: false, error: e?.data?.message || 'This coupon cannot be used' }));
        }, 400);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [couponKey]);
    const couponNow = couponCode.trim() && coupon?.key === couponKey ? coupon : null;
    const couponOff = couponNow && !couponNow.error ? couponNow.discount : 0;
    const couponFree = Boolean(couponNow && !couponNow.error && couponNow.freeShipping);
    // A discount typed by hand (the server checks it too).
    const mayDiscount = can(role, 'discount');
    const [discount, setDiscount] = useState('');
    const extraOff = mayDiscount && Number.isFinite(num(discount)) ? Math.max(0, num(discount)) : 0;
    const discountNum = Math.min(subtotal, couponOff + extraOff);
    const deliveryNow = couponFree ? 0 : delivery;
    const total = Math.max(0, subtotal - discountNum) + deliveryNow;
    const [method, setMethod] = useState<PayMethod>('cod');
    const [sender, setSender] = useState('');
    const [trx, setTrx] = useState('');
    // Cash on delivery, paid in full, or part paid now and the rest at the door (admins only).
    const [plan, setPlan] = useState<'unpaid' | 'full' | 'advance'>('unpaid');
    const [advance, setAdvance] = useState('');
    // How the advance came in (Accounts cash book); until chosen, the payment way above (COD → cash).
    const [advanceWay, setAdvanceWay] = useState<AdvanceMethod | ''>('');
    const advanceMethod: AdvanceMethod = advanceWay || (method === 'cod' ? 'cash' : (method as AdvanceMethod));
    const advanceNum = plan === 'advance' && Number.isFinite(num(advance)) ? Math.max(0, num(advance)) : 0;
    const due = plan === 'full' ? 0 : Math.max(0, total - advanceNum);
    const [note, setNote] = useState('');

    /* Sold through a marketplace? Its own order number may be used only once. */
    const { data: vendors = [] } = useGetVendorsQuery({ active: true });
    const [vendor, setVendor] = useState('');
    const [vendorOrderId, setVendorOrderId] = useState('');
    const [checkId] = useLazyCheckVendorOrderIdQuery();
    // Each line takes the chosen vendor's price for today (looked up again when its product or size changes);
    // back to Karmo's website, the lines go back to their own prices.
    const [lookupVendorPrice] = useLazyGetVendorPriceForQuery();
    useEffect(() => {
        if (!vendor) return;
        const todo = lines.filter((l) => l.name.trim() && l.vendorKey !== vendorKeyOf(vendor, l));
        if (!todo.length) return;
        const t = setTimeout(() => {
            for (const l of todo) {
                const key = vendorKeyOf(vendor, l);
                const fill = (r: VendorPriceLookup | null) => setLines((ls) => ls.map((x) => (x.key === l.key && vendorKeyOf(vendor, x) === key ? applyVendorPrice(x, key, r) : x)));
                lookupVendorPrice({ id: vendor, product: productKeyOf(l) || undefined, name: l.name.trim(), size: sizeOf(l) || undefined, mrp: lookupMrpOf(l) || undefined, date: todayDhaka() }).unwrap()
                    .then(fill).catch(() => fill(null));
            }
        }, 400);
        return () => clearTimeout(t);
    }, [vendor, lines, lookupVendorPrice]);
    // The last answer from the server, for which vendor + ID; it counts only while they still match.
    const [idCheck, setIdCheck] = useState<{ key: string; order: { _id: string; orderId: string } | null }>({ key: '', order: null });
    const idKey = vendor && vendorOrderId.trim() ? `${vendor}|${vendorOrderId.trim()}` : '';
    const usedOn = idKey && idCheck.key === idKey ? idCheck.order : null;
    useEffect(() => {
        if (!idKey) return;
        const [v, ref] = idKey.split('|');
        const t = setTimeout(() => {
            checkId({ vendor: v, vendorOrderId: ref }).unwrap()
                .then((r) => setIdCheck({ key: idKey, order: r.used ? r.order : null }))
                .catch(() => setIdCheck({ key: idKey, order: null }));
        }, 350);
        return () => clearTimeout(t);
    }, [idKey, checkId]);
    const [adminNote, setAdminNote] = useState('');
    // Coupon, extra discount and the two notes sit in one closed section (owner, 31 Dec 2026).
    const [moreOpen, setMoreOpen] = useState(false);

    /* For the summary only: the chosen vendor, and an estimate of its commission. */
    const vendorObj = vendor ? vendors.find((v) => v._id === vendor) : undefined;
    const vendorLines = vendor ? lines.filter((l) => l.vendorKey?.startsWith(`${vendor}|`)) : [];
    const noVendorPrice = vendorLines.filter((l) => !l.vendorRow && !l.vendorCampaign).length;
    const commissionEst = vendor ? lines.reduce((s, l) => {
        const p = Number.isFinite(num(l.price)) ? Math.max(0, num(l.price)) : 0;
        const row = l.vendorKey?.startsWith(`${vendor}|`) ? l.vendorRow : null;
        const per = row && typeof row.commission === 'number' ? row.commission : (p * (Number(vendorObj?.defaultCommission) || 0)) / 100;
        return s + per * l.qty;
    }, 0) : 0;

    const submit = async (status: 'pending' | 'confirmed' | 'hold') => {
        setTried(true);
        if (usedOn) { toast.error(`This vendor order ID is already used on order ${usedOn.orderId}`); return; }
        if (plan === 'advance' && !(advanceNum > 0)) { toast.error('Enter the advance received'); return; }
        if (plan === 'advance' && advanceNum >= total) { toast.error('The advance covers the whole order — choose Full payment'); return; }
        if (!phoneOk) { toast.error('Enter the mobile number (01XXXXXXXXX)'); return; }
        if (!cust.fullName.trim()) { toast.error('Enter the customer’s name'); return; }
        if (!cust.address.trim()) { toast.error('Enter the delivery address'); return; }
        if (!lines.length) { toast.error('Add at least one product'); return; }
        // A product or size just changed: its vendor price is still being looked up.
        if (vendor && lines.some((l) => l.name.trim() && l.vendorKey !== vendorKeyOf(vendor, l))) { toast.error('Checking the vendor’s prices — try again in a moment'); return; }
        if (vendor && !['superadmin', 'admin'].includes(String(role)) && (couponCode.trim() || extraOff > 0)) { toast.error('A vendor’s order follows the vendor’s campaign: only an admin can add a coupon or a discount to it'); return; }
        for (const l of lines) {
            if (!l.name.trim()) { toast.error('Every line needs a product name'); return; }
            if (l.kind === 'catalogue' && !(num(l.w) > 0 && num(l.l) > 0 && num(l.h) > 0)) { toast.error(`Enter the size of “${l.name}”`); return; }
            if (!(num(l.price) >= 0)) { toast.error(`Enter the price of “${l.name}”`); return; }
        }
        if (shipMode === 'custom' && !(num(shipAmount) >= 0)) { toast.error('Enter the delivery charge'); return; }
        if (couponCode.trim() && !couponNow) { toast.error('Checking the coupon — try again in a moment'); return; }
        if (couponNow?.error) { toast.error(couponNow.error); return; }

        const body: ManualOrderInput = {
            items: lines.map((l) => ({
                ...(l.kind === 'catalogue' ? { product: l.item!.slug } : l.kind === 'product' ? { product: l.productId } : {}),
                name: l.name.trim(),
                quantity: l.qty,
                price: Math.round(num(l.price)),
                // A typed product under a vendor's campaign: the MRP its price stands for.
                ...(vendor && l.kind === 'custom' && l.vendorPct && l.vendorKey?.startsWith(`${vendor}|`) ? (mrpForPrice(num(l.price), l.vendorPct) ? { originalPrice: mrpForPrice(num(l.price), l.vendorPct) } : {})
                    : l.mrp > num(l.price) ? { originalPrice: Math.round(l.mrp) } : {}),
                division: l.division,
                size: sizeOf(l) || undefined,
                image: l.image || undefined,
            })),
            shippingAddress: {
                fullName: cust.fullName.trim(),
                phone,
                email: cust.email.trim() || undefined,
                address: cust.address.trim(),
                city: cust.city.trim() || undefined,
                area: cust.area.trim() || undefined,
            },
            paymentMethod: method,
            ...(method !== 'cod' && (sender.trim() || trx.trim()) ? { paymentDetails: { senderNumber: sender.trim() || undefined, transactionId: trx.trim() || undefined } } : {}),
            paymentStatus: mayMarkPaid && plan === 'full' ? 'paid' : 'pending',
            ...(mayMarkPaid && plan === 'advance' ? { advancePaid: Math.round(advanceNum), advanceMethod } : {}),
            ...(vendor ? { vendor, vendorOrderId: vendorOrderId.trim() || undefined } : {}),
            status,
            ...(areaNow ? { deliveryArea: areaNow } : {}),
            shipping: shipMode === 'custom' ? { mode: 'custom', amount: Math.round(num(shipAmount)) } : { mode: shipMode },
            // The coupon's own discount is worked out by the server; only the extra is sent.
            ...(extraOff > 0 ? { discount: Math.round(extraOff) } : {}),
            ...(couponNow && !couponNow.error ? { couponCode: couponNow.code } : {}),
            note: note.trim() || undefined,
            adminNote: adminNote.trim() || undefined,
        };

        setSavingAs(status);
        try {
            const res = await createOrder(body).unwrap();
            toast.success(`Order ${res?.data?.orderId || ''} ${status === 'confirmed' ? 'confirmed' : status === 'hold' ? 'put on hold' : 'saved'}`);
            router.push(res?.data?._id ? `/dashboard/admin/orders/${res.data._id}` : '/dashboard/admin/orders');
        } catch (err: any) {
            toast.error(err?.data?.errorMessages?.[0]?.message || err?.data?.message || 'Could not create the order');
        } finally {
            setSavingAs(null);
        }
    };

    /* What still needs a look, shown in the summary. */
    const warnings: string[] = [];
    if (usedOn) warnings.push(`Vendor order ID already used on ${usedOn.orderId}`);
    if (!lines.length) warnings.push('No products added yet');
    if (lines.some((l) => !l.name.trim())) warnings.push('A custom item has no name');
    if (lines.some((l) => !(num(l.price) >= 0))) warnings.push('A product has no price');
    if (noVendorPrice) warnings.push(`${noVendorPrice} product${noVendorPrice === 1 ? '' : 's'} without a vendor price today`);
    if (couponNow?.error) warnings.push(`Coupon: ${couponNow.error}`);
    if (plan === 'advance' && advanceNum > 0 && advanceNum >= total) warnings.push('The advance covers the whole order — choose Full payment');
    if (!areaNow && lines.length) warnings.push('Delivery area not chosen — Outside Dhaka is charged');

    const canSave = !saving && lines.length > 0;
    const errPhone = cust.phone && !phoneOk ? '11 digits, starting with 01' : tried && !cust.phone ? 'Enter the mobile number' : undefined;
    const errName = tried && !cust.fullName.trim() ? 'Enter the customer’s name' : undefined;
    const errAddress = tried && !cust.address.trim() ? 'Enter the delivery address' : undefined;

    const canSaveAll = canSave;

    return (
        <div>
            {/* Header */}
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div className="min-w-0">
                    <Link href="/dashboard/admin/orders" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800"><LuChevronLeft size={14} />Orders</Link>
                    <h1 className="text-lg font-semibold text-gray-900">Add order</h1>
                </div>
                <Link href="/dashboard/admin/orders" className={BTN_SECONDARY}>Cancel</Link>
            </div>

            <div className="grid items-start gap-3 xl:grid-cols-[1.3fr_1fr_0.9fr]">
                {/* ─── LEFT · Customer ─── */}
                <div className="space-y-3">
                    <Block icon={<LuUser size={15} />} title="Customer"
                        aside={phoneOk && !lookingUp ? (
                            <span className={cx('inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium', existing ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600')}>
                                {existing ? <LuUserCheck size={12} /> : <LuUserPlus size={12} />}
                                {existing ? 'Returning — filled in' : 'New customer'}
                            </span>
                        ) : undefined}>
                        <div className="space-y-3">
                            <div>
                                <Label>Sold by</Label>
                                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Vendor">
                                    <Choice on={!vendor} onClick={() => { setVendor(''); setVendorOrderId(''); setLines((ls) => ls.map((l) => (l.vendorKey ? { ...applyVendorPrice(l, '', null), vendorKey: undefined } : l))); }}>Karmo</Choice>
                                    {vendors.map((v) => (
                                        <Choice key={v._id} on={vendor === v._id} onClick={() => setVendor(v._id)}>
                                            <span className="h-2 w-2 rounded-full" style={{ background: v.color }} />{v.name}
                                        </Choice>
                                    ))}
                                    {!vendors.length && can(role, 'vendorTerms') && (
                                        <Link href="/dashboard/admin/vendors" className="self-center text-xs text-[var(--color-primary)] hover:underline">Add vendors first</Link>
                                    )}
                                </div>
                            </div>
                            {vendor && (
                                <F label="Vendor order ID" hint={`Marketplace order number, if any. Prices follow ${vendorObj?.name || 'the vendor'}'s price list or campaign of today.`} error={usedOn ? 'Already used on another order' : undefined}>
                                    <input className={cx(IN, usedOn && 'border-red-400 bg-red-50/40')} placeholder="e.g. 2761115-1" value={vendorOrderId}
                                        onChange={(e) => setVendorOrderId(e.target.value)} />
                                </F>
                            )}
                            {usedOn && (
                                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                    ⚠ এই Vendor Order ID ইতিমধ্যে ব্যবহৃত হয়েছে — order{' '}
                                    <a href={`/dashboard/admin/orders/${usedOn._id}`} target="_blank" rel="noreferrer" className="font-semibold underline">{usedOn.orderId}</a>
                                </p>
                            )}

                            <div className="grid gap-3 border-t border-gray-100 pt-3 sm:grid-cols-2 md:grid-cols-1 2xl:grid-cols-2">
                                {/* Name first, then the number (owner, 31 Dec 2026). */}
                                <F label="Name" required error={errName}>
                                    <input className={cx(IN, errName && 'border-red-300')} placeholder="Customer's name" autoFocus value={cust.fullName} onChange={(e) => setCust({ ...cust, fullName: e.target.value })} />
                                </F>
                                <F label="Mobile number" required error={errPhone}>
                                    <input className={cx(IN, errPhone && 'border-red-300')} inputMode="tel" placeholder="01XXXXXXXXX" value={cust.phone}
                                        onChange={(e) => setCust({ ...cust, phone: e.target.value })} />
                                </F>
                            </div>
                            <F label="Address" required error={errAddress}>
                                <textarea className={cx(TA, errAddress && 'border-red-300')} rows={2} placeholder="House, road, area, thana, district" value={cust.address}
                                    onChange={(e) => typeAddress(e.target.value)} />
                            </F>
                            <F label="Area (thana, district)" hint={placeBy === 'auto' ? 'Read from the address. Change it if it is wrong.' : 'Paste the address above and it fills itself, or search here.'}>
                                <PlacePicker
                                    value={cust.city ? { thana: cust.area, district: cust.city } : null}
                                    auto={placeBy === 'auto'}
                                    onPick={(p) => { setCust((c) => ({ ...c, city: p.district, area: p.thana })); setPlaceBy('hand'); }}
                                    onClear={() => { setCust((c) => ({ ...c, city: '', area: '' })); setPlaceBy('hand'); }}
                                />
                            </F>
                            <F label="Email" hint="Optional.">
                                <input className={IN} type="email" value={cust.email} onChange={(e) => setCust({ ...cust, email: e.target.value })} />
                            </F>

                            <div className="space-y-3 border-t border-gray-100 pt-3">
                                <div>
                                    <Label hint={!area && areaNow ? (guessArea === 'outside_dhaka' && /dhaka/i.test(cust.city) ? '(Dhaka suburb — outside Dhaka rate)' : '(from the district)') : undefined}>Delivery area</Label>
                                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Delivery area">
                                        <Choice on={areaNow === 'inside_dhaka'} onClick={() => setArea('inside_dhaka')}>Inside Dhaka · {taka(inside)}</Choice>
                                        <Choice on={areaNow === 'outside_dhaka'} onClick={() => setArea('outside_dhaka')}>Outside Dhaka · {taka(outside)}</Choice>
                                    </div>
                                </div>
                                <div>
                                    <Label>Delivery charge</Label>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Seg<'auto' | 'free' | 'custom'> value={shipMode} onChange={setShipMode}
                                            options={[{ value: 'auto', label: 'Normal' }, { value: 'free', label: 'Free' }, { value: 'custom', label: 'Custom' }]} />
                                        {shipMode === 'custom' && <MoneyInput className={cx('w-28', tried && !(num(shipAmount) >= 0) && 'border-red-300')} aria-label="Delivery charge" value={shipAmount} onChange={setShipAmount} />}
                                        {weighed && (
                                            <div className="ml-auto rounded-md border border-gray-200 bg-gray-50 px-3 py-1.5 text-right leading-tight">
                                                <span className="block text-[10px] font-semibold uppercase tracking-wide text-gray-400">Total weight</span>
                                                <span className="block text-sm font-semibold tabular-nums text-gray-900">
                                                    {quote!.weightKg ? kgText(quote!.weightKg!) : '—'}
                                                    {quote!.mattresses ? <span className="font-normal text-gray-500"> + {quote!.mattresses} mattress{quote!.mattresses > 1 ? 'es' : ''}</span> : null}
                                                </span>
                                                <span className="block text-[11px] text-gray-500">
                                                    {quote!.mattresses ? 'Mattress: fixed charge' : 'Pathao rate by weight'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    {shipMode === 'auto' && freeOver > 0 && <p className="mt-1 text-[11px] text-gray-400">Free over {taka(freeOver)}.</p>}
                                    {couponFree && <p className="mt-1 text-[11px] text-emerald-700">Free delivery with coupon {couponNow?.code}.</p>}
                                </div>
                            </div>
                        </div>
                    </Block>
                    <Block icon={<LuPackage size={15} />} title="Products" hint="Mattress and foam priced by size"
                        aside={lines.length > 0 ? <span className="shrink-0 text-xs text-gray-500">{lines.length} item{lines.length === 1 ? '' : 's'} · {pieces} pc{pieces === 1 ? '' : 's'} · <span className="font-semibold text-gray-900">{taka(subtotal)}</span></span> : undefined}>
                        {lines.length > 0 && (
                            <ul className="mb-3 space-y-2.5">
                                {lines.map((l, i) => <LineRow key={l.key} line={l} index={i} vendor={vendor} weight={weightOf(l.key)} lockVendorPrice={!['superadmin', 'admin'].includes(String(role))} onChange={changeLine} onRemove={() => removeLine(l.key)} />)}
                            </ul>
                        )}
                        <ProductPicker empty={!lines.length} onPick={addLine} onCustom={() => addLine(customLine())} />
                        {tried && !lines.length && <p className="mt-2 text-[11px] text-red-600">Add at least one product.</p>}
                    </Block>
                </div>

                {/* ─── MIDDLE · Payment ─── */}
                <div className="space-y-3 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
                    <Block icon={<LuWallet size={15} />} title="Payment">
                        <div className="space-y-3">
                            <div>
                                <Label>Payment method</Label>
                                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Payment method">
                                    {PAYMENT_METHODS.map((m) => <Choice key={m.id} on={method === m.id} onClick={() => setMethod(m.id)}>{m.label}</Choice>)}
                                </div>
                            </div>
                            {method !== 'cod' && (
                                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 2xl:grid-cols-2">
                                    {method === 'bkash' && <F label="Sender number"><input className={IN} inputMode="tel" placeholder="Sender number" value={sender} onChange={(e) => setSender(e.target.value)} /></F>}
                                    <F label={method === 'bank' ? 'Bank reference' : 'Transaction ID'}><input className={IN} placeholder={method === 'bank' ? 'Deposit slip or transfer ref.' : 'Transaction ID'} value={trx} onChange={(e) => setTrx(e.target.value)} /></F>
                                </div>
                            )}

                            {mayMarkPaid && (
                                <div className="border-t border-gray-100 pt-3">
                                    <Label>Money received</Label>
                                    <Seg<'unpaid' | 'full' | 'advance'> value={plan} onChange={setPlan}
                                        options={[{ value: 'unpaid', label: 'Nothing yet' }, { value: 'full', label: 'Full' }, { value: 'advance', label: 'Advance' }]} />
                                    {plan === 'advance' && (
                                        <div className="mt-2.5 flex flex-wrap items-start gap-3">
                                            <F label="Advance amount" required error={tried && !(advanceNum > 0) ? 'Enter the advance' : undefined}>
                                                <MoneyInput className={cx('w-32', tried && !(advanceNum > 0) && 'border-red-300')} aria-label="Advance amount" placeholder="Advance" value={advance} onChange={setAdvance} />
                                            </F>
                                            <F label="Advance paid by">
                                                <select className={cx(SMALL, 'w-40 cursor-pointer')} aria-label="Advance paid by" value={advanceMethod} onChange={(e) => setAdvanceWay(e.target.value as AdvanceMethod)}>
                                                    {ADVANCE_METHODS.map((m) => <option key={m.value} value={m.value}>Paid by {m.label}</option>)}
                                                </select>
                                            </F>
                                        </div>
                                    )}
                                    {plan === 'advance' && advanceNum > 0 && <p className="mt-1 text-[11px] text-gray-500">The courier collects the rest: <span className="font-semibold text-amber-700">{taka(due)}</span></p>}
                                </div>
                            )}

                            <div className="border-t border-gray-100 pt-3">
                                <button type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen}
                                    className="flex w-full items-center gap-2 rounded-md border border-gray-200 bg-gray-50/70 px-3 py-2.5 text-left text-sm font-medium text-gray-800 transition hover:bg-gray-100">
                                    <LuTicket size={14} className="shrink-0 text-gray-400" />
                                    <span className="flex-1">Coupon, discount &amp; notes</span>
                                    {(() => {
                                        const filled = [couponCode && 'Coupon', mayDiscount && discount && Number(discount) > 0 && 'Discount', note.trim() && 'Delivery note', adminNote.trim() && 'Internal note'].filter(Boolean) as string[];
                                        if (couponNow?.error) return <span className="text-xs font-medium text-red-600">Coupon problem</span>;
                                        return filled.length ? <span className="truncate text-xs font-normal text-emerald-700">{filled.join(' · ')}</span> : <span className="text-xs font-normal text-gray-400">Optional</span>;
                                    })()}
                                    <LuChevronDown size={15} className={cx('shrink-0 text-gray-400 transition-transform', moreOpen && 'rotate-180')} />
                                </button>
                            </div>
                            {moreOpen && (<>
                            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 2xl:grid-cols-2">
                                <F label={<span className="inline-flex items-center gap-1"><LuTicket size={12} className="text-gray-400" />Coupon code</span>}
                                    error={couponNow?.error || undefined}
                                    hint={couponNow && !couponNow.error ? `${couponNow.code} applied — ${taka(couponOff)} off${couponNow.freeShipping ? ' · free delivery' : ''}` : undefined}>
                                    <input className={cx(IN, 'uppercase', couponNow?.error && 'border-red-300', couponNow && !couponNow.error && 'border-emerald-300')} aria-label="Coupon code" placeholder="Code" value={couponCode}
                                        onChange={(e) => setCouponCode(e.target.value.toUpperCase().replace(/\s/g, ''))} />
                                </F>
                                {mayDiscount && (
                                    <F label="Extra discount" hint="Admins and managers only.">
                                        <span className="relative block">
                                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">−৳</span>
                                            <input className={cx(IN, 'pl-7 tabular-nums')} inputMode="numeric" aria-label="Discount" placeholder="0" value={discount}
                                                onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))} />
                                        </span>
                                    </F>
                                )}
                            </div>

                            <div className="space-y-3 border-t border-gray-100 pt-3">
                                <F label={<span className="inline-flex items-center gap-1"><LuStickyNote size={12} className="text-gray-400" />Note for delivery</span>} hint="Printed on the memo.">
                                    <textarea className={TA} rows={2} placeholder="e.g. Call before coming" value={note} onChange={(e) => setNote(e.target.value)} />
                                </F>
                                <F label="Internal note" hint="Staff only.">
                                    <textarea className={TA} rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
                                </F>
                            </div>
                            </>)}
                        </div>
                    </Block>
                </div>

                {/* ─── RIGHT · Order summary (read only) ─── */}
                <aside className="xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
                    <Block icon={<LuReceipt size={15} />} title="Order summary"
                        aside={lines.length > 0 ? <span className="shrink-0 text-xs text-gray-500">{lines.length} item{lines.length === 1 ? '' : 's'} · {pieces} pc{pieces === 1 ? '' : 's'}</span> : undefined}>
                        {lines.length ? (
                            <ul className="divide-y divide-gray-100 text-sm">
                                {lines.map((l) => {
                                    const p = num(l.price);
                                    return (
                                        <li key={l.key} className="flex items-center gap-2.5 py-2 first:pt-0">
                                            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                                                {l.image
                                                    ? <img src={l.image} alt="" className="h-full w-full object-cover" />
                                                    : <LuPackage size={22} className="text-gray-300" aria-hidden />}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-medium text-gray-900">{l.name.trim() || <span className="text-red-600">No name</span>}</p>
                                                <p className="truncate text-[11px] text-gray-500">{[sizeOf(l), `${l.qty} × ${Number.isFinite(p) ? taka(p) : '—'}`].filter(Boolean).join(' · ')}</p>
                                            </div>
                                            <span className="shrink-0 font-semibold tabular-nums text-gray-900">{taka(Number.isFinite(p) ? p * l.qty : 0)}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="rounded-md border border-dashed border-gray-300 bg-gray-50/60 px-3 py-4 text-center text-xs text-gray-500">Add products on the left — they show here.</p>
                        )}

                        <dl className="mt-3 space-y-1.5 border-t border-gray-100 pt-3 text-sm">
                            <Row label="Subtotal" value={taka(subtotal)} />
                            {couponNow && !couponNow.error && <Row label={`Coupon ${couponNow.code}`} value={`−${taka(couponOff)}`} tone="green" />}
                            {extraOff > 0 && <Row label="Extra discount" value={`−${taka(Math.min(extraOff, Math.max(0, subtotal - couponOff)))}`} tone="green" />}
                            <Row label={`Delivery${areaNow ? ` · ${areaNow === 'inside_dhaka' ? 'Inside' : 'Outside'} Dhaka` : ''}`} value={subtotal > 0 && deliveryNow === 0 ? 'Free' : taka(deliveryNow)} />
                            <div className="border-t border-gray-100 pt-1.5"><Row label="Total" value={taka(total)} strong /></div>
                            {(plan === 'full' || advanceNum > 0) && <Row label={plan === 'full' ? 'Paid' : `Advance · ${ADVANCE_METHODS.find((m) => m.value === advanceMethod)?.label || ''}`} value={taka(plan === 'full' ? total : advanceNum)} tone="green" />}
                        </dl>

                        <div className="mt-3 flex items-center justify-between rounded-md border border-amber-100 bg-amber-50/70 px-3 py-2">
                            <span className="text-sm font-medium text-amber-900">Cash to collect</span>
                            <span className="text-base font-semibold tabular-nums text-amber-800">{taka(due)}</span>
                        </div>

                        {vendor && (
                            <dl className="mt-2.5 space-y-1.5 rounded-md border border-gray-200/80 bg-gray-50 px-3 py-2 text-sm">
                                <div className="flex items-center justify-between"><VendorBadge name={vendorObj?.name} color={vendorObj?.color} /><span className="text-[11px] text-gray-400">estimate</span></div>
                                <Row label="Vendor commission" value={`−${taka(Math.round(commissionEst))}`} />
                                <Row label="Profit" value={taka(Math.max(0, Math.round(subtotal - discountNum - commissionEst)))} strong />
                            </dl>
                        )}

                        {warnings.length > 0 && (
                            <ul className="mt-2.5 space-y-1 rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
                                {warnings.map((w) => <li key={w} className="flex items-start gap-1.5"><LuTriangleAlert size={13} className="mt-0.5 shrink-0" />{w}</li>)}
                            </ul>
                        )}

                        <div className="mt-3 space-y-2">
                            <button type="button" className={cx(BTN_PRIMARY, 'w-full')} disabled={!canSaveAll} onClick={() => submit('confirmed')}>
                                <LuCheck size={15} />{savingAs === 'confirmed' ? 'Confirming…' : 'Confirm order'}
                            </button>
                            <div className={cx('grid gap-2', vendor ? 'grid-cols-1' : 'grid-cols-2')}>
                                {/* A vendor's order is confirmed already (owner, 31 Dec 2026): no Pending for it. */}
                                {!vendor && (
                                    <button type="button" className={cx(BTN_SECONDARY, 'w-full')} disabled={!canSaveAll} onClick={() => submit('pending')}>
                                        <LuSave size={14} />{savingAs === 'pending' ? 'Saving…' : 'Save as pending'}
                                    </button>
                                )}
                                <button type="button" className={cx(BTN_SECONDARY, 'w-full')} disabled={!canSaveAll} onClick={() => submit('hold')}>
                                    <LuPause size={14} />{savingAs === 'hold' ? 'Saving…' : 'Hold'}
                                </button>
                            </div>
                            <p className="text-[11px] leading-relaxed text-gray-400">{vendor ? 'A vendor order is saved as Confirmed — the factory gets it at once.' : 'A Karmo order: confirm when the customer has agreed on the phone — the factory gets it at once. Pending waits for a call.'}</p>
                        </div>
                    </Block>
                </aside>
            </div>
        </div>
    );
}
