/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useRef } from 'react';
import { bdPhone, isBdMobile } from '@/utils/bdPhone';
import { useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/redux';
import { loginSuccess } from '@/redux/slices/authSlice';
import { useCreateOrderMutation, useGuestCheckoutMutation } from '@/redux/api/orderApi';
import { useInitPaymentMutation, useGetPaymentMethodsQuery } from '@/redux/api/paymentApi';
import { useGetCartDeliveryQuoteQuery, type DeliveryArea } from '@/redux/api/shippingApi';
import { useGetMyAddressesQuery, useAddAddressMutation } from '@/redux/api/userApi';
import { LuChevronLeft, LuCheck, LuCopy, LuUser, LuPhone, LuMapPin, LuBuilding2, LuNavigation, LuMail, LuTruck, LuWallet, LuBanknote, LuShoppingBag, LuPhoneCall, LuShieldCheck, LuPlus, LuInfo, LuHash, LuClock, LuTag } from 'react-icons/lu';
import { LockIcon, tk } from '@/components/karmo/shop/ShopChrome';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { couponDiscountTotal, couponHasFreeShipping } from '@/lib/coupons';
import { BRAND, gatewayTag, deviceId, checkoutKeyFor, NEW_ACCOUNT_FLAG, type PayMethod } from '@/components/payment/gateways';
import { useLiveCoupons } from '@/components/payment/useLiveCoupons';
import { OrderPlaced } from '@/components/payment/OrderResult';
import { saveLastOrder } from '@/components/payment/lastOrder';
import { useFreshPrices } from '@/components/payment/useFreshPrices';
import { keepBagUntilPaid, useEmptyBag } from '@/components/payment/paidBag';
import { useCheckoutTrack } from '@/components/payment/useCheckoutTrack';
import { isStaffRole } from '@/components/admin/access';
import ResultShell from '@/components/payment/ResultShell';
import CityInput, { AreaInput } from '@/components/payment/CityInput';
import { findDistrict } from '@/lib/bdGeo';
import { isThana, thanasOf } from '@/lib/bdThanas';
import { trackBeginCheckout } from '@/lib/marketing';
import { collectAttribution } from '@/lib/attribution';

const PAY_NOTE: Record<string, string> = {
    cod: 'Pay when it arrives',
    sslcommerz: 'Card, mobile banking or net banking',
    bkash: 'Pay from your bKash wallet',
    nagad: 'Pay from your Nagad wallet',
    rocket: 'Pay from your Rocket wallet',
};

const inputClass =
    "h-12 w-full px-4 bg-white border border-ink/20 rounded-sm text-[15px] text-ink outline-none hover:border-ink/35 focus:border-brand focus:shadow-[0_0_0_3px_rgba(212,67,72,0.10)] transition-[border-color,box-shadow] placeholder:text-ink/40";

const CheckoutPage = () => {
    const allCartItems = useAppSelector((state) => state.cart.items);
    // Honor the cart's selection: only the ticked items are checked out (falls back to all).
    const items = React.useMemo(() => {
        try {
            const sel = JSON.parse(localStorage.getItem('karmogroup_selected_cart') || 'null');
            if (Array.isArray(sel) && sel.length > 0) {
                const filtered = allCartItems.filter((i: any) => sel.includes(i.id));
                if (filtered.length > 0) return filtered;
            }
        } catch {}
        return allCartItems;
    }, [allCartItems]);
    const totalPrice = items.reduce((s: number, i: any) => s + i.price * i.quantity, 0);
    const { user, isAuthenticated } = useAppSelector((state) => state.auth);
    const router = useRouter();
    const dispatch = useAppDispatch();
    const emptyBag = useEmptyBag();
    useFreshPrices();
    const [createOrder, { isLoading: isPlacingOrder }] = useCreateOrderMutation();
    const [guestCheckout, { isLoading: isGuestPlacing }] = useGuestCheckoutMutation();
    const [initPayment, { isLoading: isInitiatingPayment }] = useInitPaymentMutation();

    // The server decides what may be offered and how each method collects money.
    const { data: methodsRes, isLoading: isLoadingMethods } = useGetPaymentMethodsQuery(undefined);
    // Cash on delivery first — it is what most customers choose.
    const methods: PayMethod[] = React.useMemo(() => {
        const list: PayMethod[] = methodsRes?.data?.methods || [];
        return [...list].sort((x, y) => (x.mode === 'cod' ? -1 : y.mode === 'cod' ? 1 : 0));
    }, [methodsRes]);
    const paymentInstructions: string = methodsRes?.data?.instructions || '';
    const availableIds = methods.map(m => m.id).join(',');

    const [formData, setFormData] = useState({
        fullName: '', email: '', phone: '', address: '', city: '', area: '', postalCode: '',
    });

    const [selectedPayment, setSelectedPayment] = useState('cod');
    const [paymentDetails, setPaymentDetails] = useState({
        senderNumber: '', transactionId: '', paymentTime: '',
    });
    const [copied, setCopied] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    // Set once an order is placed → the thank-you step.
    const [placedOrder, setPlacedOrder] = useState<{ _id?: string; orderId?: string } | null>(null);
    // The gateway being opened. Nothing is ordered until the payment there is done.
    const [leavingTo, setLeavingTo] = useState('');
    // A ref, not state: emptying the bag re-renders before a state set beside it is seen.
    const orderSaved = useRef(false);
    const submitting = useRef(false);
    // The bag is read from this browser just after the first paint; before that it looks empty.
    const [cartRead, setCartRead] = useState(false);
    useEffect(() => { setCartRead(true); }, []);

    // ─── Saved shipping addresses (set in the dashboard → auto-filled here) ──
    const { data: addrRes } = useGetMyAddressesQuery(undefined, { skip: !isAuthenticated });
    const savedAddresses: any[] = addrRes?.data || [];
    const [selectedAddressId, setSelectedAddressId] = useState<string>(''); // '' = undecided · 'new' = manual entry
    const [addAddress] = useAddAddressMutation();
    // When a logged-in user types a fresh address, save it back to their account
    // (dashboard) so it auto-fills next time. Ticked by default.
    const [saveAddress, setSaveAddress] = useState(true);

    const applyAddress = (a: any) => {
        setFormData(prev => ({
            ...prev,
            fullName: a.fullName || prev.fullName,
            phone: bdPhone(a.phone) || prev.phone,
            address: a.address || '',
            area: a.area || '',
            city: a.city || '',
            postalCode: a.postalCode || '',
        }));
        setErrors({});
    };

    // Coupons from the cart page (several can be stacked), worked out again for this order.
    // The phone counts toward a coupon's per-customer limit (a guest is known by it).
    const { coupons: appliedCoupons } = useLiveCoupons(items, totalPrice, formData.phone);
    const couponDiscount = couponDiscountTotal(appliedCoupons);
    const couponFreeShipping = couponHasFreeShipping(appliedCoupons);

    // ─── Shipping quote (debounced on city; recomputes when subtotal changes) ──
    const [debouncedCity, setDebouncedCity] = useState('');
    useEffect(() => {
        const t = setTimeout(() => setDebouncedCity(formData.city.trim()), 400);
        return () => clearTimeout(t);
    }, [formData.city]);

    // Inside / outside Dhaka follows the district; the customer is never asked.
    const typedCity = debouncedCity.toLowerCase();
    const deliveryArea: DeliveryArea | '' = !typedCity ? ''
        : findDistrict(typedCity)?.key === 'dhaka' || typedCity.includes('dhaka') || typedCity.includes('ঢাকা') ? 'inside_dhaka' : 'outside_dhaka';

    const { data: shippingQuote } = useGetCartDeliveryQuoteQuery(
        { items, subtotal: totalPrice, area: deliveryArea || undefined },
        { skip: totalPrice <= 0 || items.length === 0 },
    );

    // A free-shipping coupon overrides the quote (the server applies the same rule).
    const freeShipping = couponFreeShipping || Boolean(shippingQuote?.freeShipping);
    const shippingCost = freeShipping ? 0 : (shippingQuote?.shippingCost ?? 0);
    const estimatedDays = shippingQuote?.estimatedDays ?? '3-5 days';
    const FREE_REASON_LABEL: Record<string, string> = {
        threshold: 'Order qualifies', coupon: 'Coupon applied', product: 'Free-delivery items', quantity: 'Bulk order',
    };
    const freeReasonLabel = shippingQuote?.freeReason ? FREE_REASON_LABEL[shippingQuote.freeReason] : '';

    // Fill name / email / phone from the logged-in account.
    useEffect(() => {
        if (isAuthenticated && user) {
            setFormData(prev => ({
                ...prev,
                fullName: prev.fullName || user.name || '',
                email: prev.email || user.email || '',
                phone: prev.phone || bdPhone(user.phone),
            }));
        }
    }, [isAuthenticated, user]);

    // Default-select a saved address (the default one, else the first) and auto-fill.
    useEffect(() => {
        if (savedAddresses.length > 0 && !selectedAddressId) {
            const def = savedAddresses.find(a => a.isDefault) || savedAddresses[0];
            setSelectedAddressId(def._id);
            applyAddress(def);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedAddresses.length]);

    useEffect(() => {
        // Once the order is placed the bag is emptied: stay for the thank-you step or the gateway.
        if (cartRead && items.length === 0 && !orderSaved.current) router.push('/cart');
    }, [items, router, cartRead]);

    // InitiateCheckout / begin_checkout: once, when the bag has been read and is not empty.
    const checkoutTracked = useRef(false);
    useEffect(() => {
        if (!cartRead || checkoutTracked.current || items.length === 0) return;
        checkoutTracked.current = true;
        trackBeginCheckout(items.map((i: any) => ({ id: String(i.productId || i.id), name: i.name, price: Number(i.price) || 0, quantity: Number(i.quantity) || 1, category: i.category || undefined })), totalPrice);
    }, [cartRead, items, totalPrice]);

    // Keep selected payment valid if admin hides the current method
    useEffect(() => {
        if (methods.length && !methods.some(m => m.id === selectedPayment)) {
            setSelectedPayment(methods[0].id);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [availableIds]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (errors[e.target.name]) setErrors(prev => { const n = { ...prev }; delete n[e.target.name]; return n; });
    };

    const setCity = (city: string, area?: string) => {
        setFormData(prev => {
            // A thana picked for another district no longer fits; a place they typed stays.
            const now = findDistrict(city)?.name;
            const stale = Boolean(now) && isThana(prev.area) && !thanasOf(now).includes(prev.area);
            return { ...prev, city, area: area || (stale ? '' : prev.area) };
        });
        setErrors(prev => { const n = { ...prev }; delete n.city; if (area) delete n.area; return n; });
    };

    const handlePaymentDetailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setPaymentDetails({ ...paymentDetails, [e.target.name]: e.target.value });
        if (errors[e.target.name]) setErrors(prev => { const n = { ...prev }; delete n[e.target.name]; return n; });
    };

    const validate = () => {
        const e: Record<string, string> = {};
        if (!formData.fullName.trim()) e.fullName = 'Full name is required';
        if (!formData.phone.trim()) e.phone = 'Phone number is required';
        else if (!isBdMobile(formData.phone)) e.phone = 'Enter a valid 11-digit number';
        if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) e.email = 'Enter a valid email';
        if (!formData.address.trim()) e.address = 'Address is required';
        if (!formData.city.trim()) e.city = 'City is required';
        // Orders are counted by thana, so it is asked for; a saved address may be older than that.
        if (manualForm && !formData.area.trim()) e.area = 'Area / thana is required';
        // Only a manual "Send Money" method needs receipt details. A gateway
        // collects the money itself and COD is paid on delivery — asking either
        // for a transaction id is what made the old flow contradictory.
        if (methods.find(m => m.id === selectedPayment)?.mode === 'manual') {
            if (!paymentDetails.senderNumber.trim()) e.senderNumber = 'Sender number is required';
            if (!paymentDetails.transactionId.trim()) e.transactionId = 'Transaction ID is required';
            if (!paymentDetails.paymentTime.trim()) e.paymentTime = 'Payment time is required';
        }
        return e;
    };

    const activeMethod: PayMethod | undefined = methods.find(m => m.id === selectedPayment) || methods[0];
    const activeBrand = BRAND[activeMethod?.id || ''] || { name: activeMethod?.label || '', color: '#64748b', short: '' };
    // Exactly one behaviour per method — never a manual receipt *and* a redirect.
    const isGatewayMethod = activeMethod?.mode === 'gateway';
    const isManualMethod = activeMethod?.mode === 'manual';

    const copyNumber = () => {
        if (!activeMethod?.number) return;
        navigator.clipboard.writeText(activeMethod.number);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const validationErrors = validate();
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            // A saved address that misses something: open the form with it, so it can be put right here.
            if (!manualForm && ['fullName', 'phone', 'address', 'city', 'area'].some((k) => validationErrors[k])) setSelectedAddressId('new');
            toast.error('Please fix the highlighted fields');
            const firstField = Object.keys(validationErrors)[0];
            document.querySelector<HTMLElement>(`[name="${firstField}"]`)?.focus();
            return;
        }
        setErrors({});
        if (submitting.current) return;
        submitting.current = true;

        // Persist a freshly-typed address to the logged-in user's account so it
        // auto-fills next checkout. Best-effort: a failure here never blocks the order.
        const persistAddressIfNeeded = async () => {
            const isManualEntry = selectedAddressId === 'new' || savedAddresses.length === 0;
            if (!saveAddress || !isAuthenticated || !isManualEntry) return;
            const norm = (s: string) => (s || '').trim().toLowerCase();
            const alreadySaved = savedAddresses.some(a =>
                norm(a.address) === norm(formData.address) &&
                norm(a.city) === norm(formData.city) &&
                bdPhone(a.phone) === bdPhone(formData.phone),
            );
            if (alreadySaved) return;
            try {
                await addAddress({
                    label: 'Home',
                    fullName: formData.fullName,
                    phone: bdPhone(formData.phone),
                    address: formData.address,
                    area: formData.area,
                    city: formData.city,
                    postalCode: formData.postalCode,
                    isDefault: savedAddresses.length === 0, // first address becomes the default
                }).unwrap();
            } catch {
                // best-effort only
            }
        };

        const usedCoupons = appliedCoupons.filter((c) => !c.off);
        const orderPayload = {
            items: items.map(item => ({
                product: item.productId || item.id,
                quantity: item.quantity,
                color: item.color || undefined,
                size: item.size || undefined,
                // Karmo catalogue lines (mattress, foam, pillows…) are not in the products
                // collection, so they travel with their name, price, division and size; the
                // server re-quotes the price from the size and refuses one that differs.
                name: item.name,
                price: item.price,
                image: item.image,
                division: item.category,
                dims: item.dims,
                option: item.option,
            })),
            shippingAddress: {
                fullName: formData.fullName,
                phone: bdPhone(formData.phone),
                email: formData.email,
                address: formData.address,
                area: formData.area,
                city: formData.city,
                postalCode: formData.postalCode,
            },
            deliveryArea: deliveryArea || undefined,
            paymentMethod: selectedPayment,
            // Receipt details exist only for a manual send-money method.
            paymentDetails: isManualMethod ? {
                senderNumber: paymentDetails.senderNumber,
                transactionId: paymentDetails.transactionId,
                paymentTime: paymentDetails.paymentTime,
            } : {},
            shippingCost,
            ...(usedCoupons.length > 0
                ? { couponCodes: usedCoupons.map((c) => c.code), discount: couponDiscount }
                : {}),
        };
        // What makes this the same attempt: what is bought, where it goes and what it costs.
        // Not the payment method: pressing again with another one must not make a second order.
        const checkoutKey = checkoutKeyFor(JSON.stringify([
            orderPayload.items.map((i) => [i.product, i.quantity, i.color, i.size, i.dims, i.option, i.price]),
            orderPayload.shippingAddress, orderPayload.deliveryArea, usedCoupons.map((c) => c.code),
        ]));
        // `tracking`: which ad the customer came from (click IDs, UTM tags, the ad networks'
        // cookies), so our server can report the sale to Meta, GA4 and TikTok itself.
        const body = { ...orderPayload, checkoutKey, device: deviceId(), tracking: collectAttribution((window as any).__karmoTrack?.ga4Id) };

        // Only a gateway method hands the browser off after the order is created.
        // Manual send-money and COD both land straight on the success page — the
        // customer has already paid (or will pay the rider).

        // Open the gateway for the saved order (the demo screen while there are no keys). If it
        // cannot be opened, the customer gets a page with the order number and the ways to pay.
        const goToGateway = async (order: { _id: string; orderId?: string }) => {
            try {
                const initRes = await initPayment({ orderId: order._id, method: selectedPayment }).unwrap();
                const { redirectUrl, transactionId } = initRes?.data || {};
                if (!redirectUrl) throw new Error('no redirect');
                // "Back" from the gateway should find this order's payment, not an empty bag.
                if (transactionId) window.history.replaceState(null, '', `/payment/cancel?txn=${transactionId}`);
                window.location.href = redirectUrl;
            } catch {
                router.replace(`/checkout/success?${new URLSearchParams({ order: order.orderId || '', id: order._id, pay: 'failed', method: selectedPayment })}`);
            }
        };

        // The server has it. Cash and "send money" are ordered now: leave the form and empty the
        // bag of what was ordered (lines left unticked stay). Going to a payment page is not an
        // order yet, so the bag stays until the payment is confirmed.
        const orderIsSaved = (order: any) => {
            orderSaved.current = true;
            // Keep what was ordered for the page that follows.
            if (order?.orderId) saveLastOrder({
                orderNo: order.orderId,
                items: items.map((i: any) => ({ id: String(i.productId || i.id || ''), category: i.category || undefined, name: i.name, image: i.image, detail: [i.color, i.size].filter(Boolean).join(' · '), quantity: i.quantity, price: i.price })),
                subtotal: totalPrice,
                discount: Number(order.discount ?? couponDiscount) || 0,
                delivery: Number(order.shippingCost ?? shippingCost) || 0,
                total: Number(order.total ?? orderTotal) || 0,
                method: selectedPayment,
                days: estimatedDays,
                to: { name: formData.fullName, phone: formData.phone, address: formData.address, area: formData.area, city: formData.city },
            });
            if (isGatewayMethod && order?._id) setLeavingTo(activeBrand.name);
            else {
                setPlacedOrder({ _id: order?._id, orderId: order?.orderId });
                // A refresh should show the order again, not an empty bag.
                window.history.replaceState(null, '', `/checkout/success?${new URLSearchParams({ order: order?.orderId || '', id: order?._id || '', method: selectedPayment })}`);
            }
            window.scrollTo(0, 0);
            try { sessionStorage.removeItem(NEW_ACCOUNT_FLAG); } catch {} // that note belongs to an earlier order
            const lines = items.map((i: any) => i.id);
            if (isGatewayMethod) keepBagUntilPaid(order?.orderId || '', lines);
            else emptyBag(lines);
        };

        try {
            if (isAuthenticated) {
                const result = await createOrder(body).unwrap();
                const ord = result?.data?.order || result?.data;
                orderIsSaved(ord);
                await persistAddressIfNeeded();
                if (isGatewayMethod && ord?._id) await goToGateway(ord);
            } else {
                const result = await guestCheckout(body).unwrap();
                const ord = result?.data?.order || result?.data;
                orderIsSaved(ord);

                // A new account is signed in at once; a returning customer logs in themselves.
                const userData = result?.data?.user;
                const signedIn = Boolean(result?.data?.accessToken && userData);
                if (signedIn) {
                    dispatch(loginSuccess({
                        user: {
                            id: userData._id,
                            name: `${userData.firstName} ${userData.lastName}`.trim(),
                            email: userData.email,
                            phone: userData.phone || '',
                            role: userData.role || 'user',
                        },
                        token: result.data.accessToken,
                    }));
                }

                if (isGatewayMethod && ord?._id) {
                    // A message here would be gone with the page; the one after the gateway says it.
                    if (signedIn) try { sessionStorage.setItem(NEW_ACCOUNT_FLAG, '1'); } catch {}
                    await goToGateway(ord);
                } else if (signedIn) toast.success('Your account has been created — your phone number is your password.', { duration: 6000 });
                else toast('You already have an account — log in with your password to follow this order.', { icon: 'ℹ️', duration: 7000 });
            }
        } catch (err: any) {
            const errorData = err?.data;
            if (errorData?.errorMessages?.length > 0) {
                errorData.errorMessages.forEach((er: any) => toast.error(er.message, { duration: 6000 }));
            } else {
                toast.error(errorData?.message || 'Failed to place order. Please try again.', { duration: 6000 });
            }
        } finally {
            submitting.current = false;
        }
    };

    const isSubmitting = isPlacingOrder || isGuestPlacing || isInitiatingPayment;

    // Total = (subtotal − total coupon discount, floored at 0) + shippingCost
    const baseAmount = Math.max(0, totalPrice - couponDiscount);
    const orderTotal = baseAmount + shippingCost;

    const totalQuantity = items.reduce((a, i) => a + i.quantity, 0);

    useCheckoutTrack({
        name: formData.fullName, phone: formData.phone, email: formData.email, address: formData.address, area: formData.area, city: formData.city,
        method: selectedPayment, total: orderTotal,
        items: items.map((i: any) => ({ name: i.name, image: i.image, size: i.size, color: i.color, quantity: i.quantity, price: i.price })),
    }, cartRead && items.length > 0 && !leavingTo && !placedOrder && !isSubmitting && !isStaffRole(user?.role));

    const cls = (field: string) =>
        `${inputClass} ${errors[field] ? 'border-red-400 focus:border-red-500' : ''}`;

    // ── Order placed → step 3 ──
    if (leavingTo) {
        return (
            <ResultShell heading={`Opening ${leavingTo}…`}
                icon={<span className="inline-block h-9 w-9 animate-spin rounded-full border-4 border-ink/10 border-t-brand" />}>
                <p>Finish the payment there. Your order is placed as soon as it is paid.</p>
            </ResultShell>
        );
    }
    if (placedOrder) return <OrderPlaced id={placedOrder._id} orderNo={placedOrder.orderId} cod={selectedPayment === 'cod'} />;

    if (items.length === 0) return null;

    const manualForm = !isAuthenticated || savedAddresses.length === 0 || selectedAddressId === 'new';

    return (
        <div className="bg-white pb-32 lg:pb-24">
            <form id="checkout-form" onSubmit={handleSubmit} className="mx-auto w-full max-w-[1760px] px-5 pt-8 sm:px-8 md:px-10 lg:px-12 lg:pt-10">
                <Link href="/cart" className="inline-flex items-center gap-1 text-[13px] text-ink/55 transition-colors hover:text-brand">
                    <LuChevronLeft size={15} /> Back to bag
                </Link>
                <h1 className="mt-2 text-[28px] font-bold tracking-tight text-ink sm:text-[34px]">Checkout</h1>

                <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8 2xl:grid-cols-[minmax(0,1fr)_460px]">
                    {/* ══ LEFT — delivery, then payment ══ */}
                    <div className="min-w-0 space-y-6">
                        <Section icon={<LuMapPin size={20} />} title="Delivery information" note="We call this number to confirm your order">
                            {isAuthenticated && savedAddresses.length > 0 && (
                                <div className={manualForm ? 'mb-6' : ''}>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        {savedAddresses.map((a: any) => {
                                            const active = selectedAddressId === a._id;
                                            return (
                                                <label key={a._id} className={`${cardClass(active)} flex items-start gap-3`}>
                                                    <input type="radio" name="savedAddress" className="peer sr-only" checked={active} onChange={() => { setSelectedAddressId(a._id); applyAddress(a); }} />
                                                    <Tick on={active} />
                                                    <span className={iconTile(active)}><LuMapPin size={19} /></span>
                                                    <span className="min-w-0 pr-6">
                                                        <span className="block text-[15px] font-semibold text-ink">{a.fullName}</span>
                                                        <span className="block text-[13px] text-ink/65">{a.phone}</span>
                                                        <span className="mt-1 block text-[13px] text-ink/55">{[a.address, a.area, a.city].filter(Boolean).join(', ')}</span>
                                                    </span>
                                                </label>
                                            );
                                        })}
                                        <label className={`${cardClass(selectedAddressId === 'new')} flex items-center gap-3`}>
                                            <input type="radio" name="savedAddress" className="peer sr-only" checked={selectedAddressId === 'new'}
                                                onChange={() => { setSelectedAddressId('new'); setFormData(prev => ({ ...prev, address: '', area: '', city: '', postalCode: '' })); }} />
                                            <Tick on={selectedAddressId === 'new'} />
                                            <span className={iconTile(selectedAddressId === 'new')}><LuPlus size={19} /></span>
                                            <span className="pr-6 text-[15px] font-semibold text-ink">Use a new address</span>
                                        </label>
                                    </div>
                                    <Link href="/dashboard/user/addresses" className="mt-2.5 inline-block text-[13px] text-ink/55 underline underline-offset-2 hover:text-brand">Manage addresses</Link>
                                </div>
                            )}

                            {manualForm && (
                                <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                                    <FormField label="Full name" icon={<LuUser size={18} />} error={errors.fullName}>
                                        <input type="text" name="fullName" value={formData.fullName} onChange={handleChange} placeholder="Your name" autoComplete="name" className={cls('fullName')} />
                                    </FormField>
                                    <FormField label="Mobile number" icon={<LuPhone size={18} />} error={errors.phone}>
                                        <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" className={cls('phone')} />
                                    </FormField>
                                    <FormField label="Full address" icon={<LuMapPin size={18} />} error={errors.address} className="sm:col-span-2">
                                        <input type="text" name="address" value={formData.address} onChange={handleChange} placeholder="House, road, block, nearby landmark" autoComplete="street-address" className={cls('address')} />
                                    </FormField>
                                    <FormField label="City / district" icon={<LuBuilding2 size={18} />} error={errors.city}>
                                        <CityInput value={formData.city} className={cls('city')}
                                            onType={(city) => setCity(city)}
                                            onPick={(city, area) => setCity(city, area)} />
                                    </FormField>
                                    <FormField label="Area / thana" icon={<LuNavigation size={18} />} error={errors.area}>
                                        <AreaInput city={formData.city} value={formData.area} className={cls('area')}
                                            onChange={(area) => { setFormData(prev => ({ ...prev, area })); setErrors(prev => { const n = { ...prev }; delete n.area; return n; }); }} />
                                    </FormField>
                                    <FormField label="Email" optional icon={<LuMail size={18} />} error={errors.email} className="sm:col-span-2">
                                        <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="For the order confirmation" autoComplete="email" className={cls('email')} />
                                    </FormField>
                                    {isAuthenticated && (
                                        <label className="flex cursor-pointer select-none items-center gap-2.5 sm:col-span-2">
                                            <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 cursor-pointer accent-brand" />
                                            <span className="text-sm text-ink/65">Save this address for next time</span>
                                        </label>
                                    )}
                                </div>
                            )}
                            {deliveryArea && (
                                <p className="mt-5 flex items-center gap-3 rounded-sm bg-ink/[0.035] px-4 py-3.5 text-sm text-ink/75">
                                    <LuTruck size={19} className="shrink-0 text-ink/60" />
                                    <span className="flex-1">
                                        <b className="font-semibold text-ink">{deliveryArea === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</b>
                                        {estimatedDays && <> · arrives in {estimatedDays}</>}
                                    </span>
                                    <b className="font-semibold tabular-nums text-ink">{freeShipping ? 'Free' : shippingQuote ? tk(shippingCost) : '…'}</b>
                                </p>
                            )}
                        </Section>

                        <Section icon={<LuWallet size={20} />} title="Payment information" note="Choose how you want to pay">
                            {isLoadingMethods && (
                                <div className="grid gap-3 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-[78px] animate-pulse rounded-sm bg-ink/[0.04]" />)}</div>
                            )}

                            <div className="grid gap-3 xl:grid-cols-3">
                                {methods.map((method) => {
                                    const active = activeMethod?.id === method.id;
                                    const tag = gatewayTag(method);
                                    return (
                                        <label key={method.id} className={`${cardClass(active)} flex items-center gap-4 xl:flex-col xl:items-start xl:gap-0`}>
                                            <input type="radio" name="paymentMethod" value={method.id} checked={active} onChange={() => setSelectedPayment(method.id)} className="peer sr-only" />
                                            <Tick on={active} />
                                            <span className="flex h-11 w-[110px] shrink-0 items-center gap-2.5 xl:w-auto"><PayLogo method={method} /></span>
                                            <span className="min-w-0 pr-6 xl:mt-3 xl:pr-0">
                                                <span className="block text-[15px] font-semibold text-ink">{BRAND[method.id]?.name || method.label}</span>
                                                <span className="mt-0.5 block text-[13px] leading-snug text-ink/55">{PAY_NOTE[method.id] || 'Pay online'}</span>
                                                {method.id === 'sslcommerz' && (
                                                    <span className="mt-2 flex flex-wrap items-center gap-2.5">
                                                        {CARD_LOGOS.map((l) => <img key={l.src} src={`/shared/payments/${l.src}.webp`} alt={l.alt} className={`w-auto ${l.className}`} />)}
                                                    </span>
                                                )}
                                                {tag && <span className="mt-1.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">{tag}</span>}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>

                            {activeMethod?.mode === 'cod' && (
                                <PayInfo icon={<LuBanknote size={19} />}>No advance needed. Pay the delivery person in cash when your order arrives.</PayInfo>
                            )}
                            {isGatewayMethod && activeMethod && (
                                <PayInfo icon={gatewayTag(activeMethod) ? <LuInfo size={19} /> : <LuShieldCheck size={19} />}>
                                    {!gatewayTag(activeMethod) ? `After you place the order, the secure ${activeBrand.name} page opens to finish the payment.`
                                        : activeMethod.live ? `Test mode: the ${activeBrand.name} test page opens next. No real money is taken.`
                                            : 'Demo: the next page only shows how paying will work. No money is taken.'}
                                </PayInfo>
                            )}
                            {isManualMethod && activeMethod && (
                                <div className="mt-4 space-y-5 rounded-sm border border-ink/12 p-4 sm:p-5">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-[13px] text-ink/60">Send Money to{activeMethod.accountType ? ` (${activeMethod.accountType})` : ''}</p>
                                            <p className="mt-0.5 text-xl font-bold tabular-nums tracking-wide text-ink">{activeMethod.number}</p>
                                        </div>
                                        <button type="button" onClick={copyNumber} className="inline-flex h-10 items-center gap-2 rounded-sm border border-ink/20 px-4 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand">
                                            {copied ? <><LuCheck size={16} /> Copied</> : <><LuCopy size={16} /> Copy number</>}
                                        </button>
                                    </div>
                                    <p className="text-[13px] leading-relaxed text-ink/65">
                                        {paymentInstructions || `Open your ${activeBrand.name} app, Send Money to this number, then fill in the details below.`}
                                    </p>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <FormField label={`Your ${activeBrand.name} number`} icon={<LuPhone size={18} />} error={errors.senderNumber} className="sm:col-span-2">
                                            <input type="tel" name="senderNumber" value={paymentDetails.senderNumber} onChange={handlePaymentDetailChange} placeholder="Number you sent money from" className={cls('senderNumber')} />
                                        </FormField>
                                        <FormField label="Transaction ID" icon={<LuHash size={18} />} error={errors.transactionId}>
                                            <input type="text" name="transactionId" value={paymentDetails.transactionId} onChange={handlePaymentDetailChange} className={cls('transactionId')} />
                                        </FormField>
                                        <FormField label="Payment time" icon={<LuClock size={18} />} error={errors.paymentTime}>
                                            <input type="datetime-local" name="paymentTime" value={paymentDetails.paymentTime} onChange={handlePaymentDetailChange} className={cls('paymentTime')} />
                                        </FormField>
                                    </div>
                                </div>
                            )}

                            {!isLoadingMethods && methods.length === 0 && (
                                <p className="rounded-sm border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800">No payment method is available right now. Please call us to complete your order.</p>
                            )}
                        </Section>
                    </div>

                    {/* ══ RIGHT — the order ══ */}
                    <Section icon={<LuShoppingBag size={20} />} title="Your order" note={`${totalQuantity} item${totalQuantity > 1 ? 's' : ''}`}
                        className="lg:sticky lg:top-[150px]" right={<Link href="/cart" className="text-[13px] text-ink/55 underline underline-offset-2 hover:text-brand">Edit</Link>}>
                        <ul className="mb-6 max-h-[320px] space-y-4 overflow-y-auto">
                            {items.map((item) => (
                                <li key={item.id} className="flex gap-3.5">
                                    <img src={item.image} alt={item.name} className="h-16 w-16 shrink-0 rounded-sm border border-ink/8 bg-ink/[0.03] object-contain p-1" />
                                    <span className="min-w-0 flex-1">
                                        <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{item.name}</span>
                                        <span className="mt-1 block text-[13px] text-ink/55">{[item.color, item.size, `Qty ${item.quantity}`].filter(Boolean).join(' · ')}</span>
                                    </span>
                                    <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{tk(item.price * item.quantity)}</span>
                                </li>
                            ))}
                        </ul>

                        <dl className="space-y-2.5 border-t border-ink/10 pt-5 text-sm">
                            <div className="flex justify-between"><dt className="text-ink/60">Subtotal</dt><dd className="tabular-nums text-ink">{tk(totalPrice)}</dd></div>
                            {couponDiscount > 0 && (
                                <div className="flex justify-between text-[#15803d]">
                                    <dt className="flex items-center gap-1.5"><LuTag size={14} /> Coupon{appliedCoupons.length > 1 ? `s (${appliedCoupons.length})` : ` (${appliedCoupons.find(c => c.discount > 0)?.code || ''})`}</dt>
                                    <dd className="tabular-nums">−{tk(couponDiscount)}</dd>
                                </div>
                            )}
                            {/* A coupon the shop says no to is left off the order, and the customer is told why. */}
                            {appliedCoupons.filter((c) => c.off).map((c) => (
                                <div key={c.code} className="flex items-start gap-1.5 text-[13px] text-brand">
                                    <LuTag size={14} className="mt-0.5 shrink-0" />
                                    <span>{c.code} is not applied: {c.off}</span>
                                </div>
                            ))}
                            <div className="flex justify-between gap-4">
                                <dt className="text-ink/60">Delivery{estimatedDays && ` (${estimatedDays})`}</dt>
                                <dd className={freeShipping ? 'text-right text-[#15803d]' : 'tabular-nums text-ink'}>
                                    {freeShipping ? `Free${freeReasonLabel ? ` · ${freeReasonLabel}` : ''}` : shippingQuote ? tk(shippingCost) : '…'}
                                </dd>
                            </div>
                        </dl>
                        <div className="mt-5 flex items-baseline justify-between border-t border-ink/10 pt-5">
                            <span className="text-[15px] font-semibold text-ink">Total</span>
                            <span className="text-[28px] font-bold leading-none tabular-nums tracking-tight text-brand">{tk(orderTotal)}</span>
                        </div>
                        <button type="submit" disabled={isSubmitting}
                            className="mt-5 hidden h-[52px] w-full items-center justify-center gap-2 rounded-sm bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60 lg:flex">
                            {isSubmitting
                                ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> {isGatewayMethod ? 'One moment…' : 'Placing order…'}</>
                                : <><LockIcon className="h-4 w-4" /> {isGatewayMethod ? 'Continue to payment' : 'Place order'}</>}
                        </button>
                        <p className="mt-4 text-center text-[13px] text-ink/55">
                            By placing this order you agree to our <Link href="/terms" className="underline underline-offset-2 hover:text-brand">terms</Link>.
                        </p>
                        <ul className="mt-5 space-y-2.5 border-t border-ink/10 pt-5 text-[13px] text-ink/65">
                            <li className="flex items-center gap-2.5"><LuPhoneCall size={16} className="shrink-0 text-brand" /> We call you to confirm before sending</li>
                            <li className="flex items-center gap-2.5"><LuTruck size={16} className="shrink-0 text-brand" /> Delivery all over Bangladesh</li>
                        </ul>
                    </Section>
                </div>
            </form>

            {/* Phones: total + place order always in reach */}
            <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-ink/12 bg-white px-5 py-3 lg:hidden">
                <div className="min-w-0">
                    <p className="text-[13px] text-ink/55">Total</p>
                    <p className="text-lg font-semibold leading-tight tabular-nums text-ink">{tk(orderTotal)}</p>
                </div>
                <button type="submit" form="checkout-form" disabled={isSubmitting}
                    className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-sm bg-brand px-7 text-[15px] font-semibold text-white disabled:opacity-60">
                    <LockIcon className="h-4 w-4" /> {isSubmitting ? 'One moment…' : isGatewayMethod ? 'Go to payment' : 'Place order'}
                </button>
            </div>
        </div>
    );
};

/** A choice: outlined card, red edge and a soft tint when picked. */
const cardClass = (on: boolean) =>
    `relative cursor-pointer rounded-sm border p-4 transition-[border-color,box-shadow,background-color] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${on
        ? 'border-brand bg-brand/[0.03] shadow-[inset_0_0_0_1px_var(--color-brand)]'
        : 'border-ink/15 bg-white hover:border-ink/35'}`;

const iconTile = (on: boolean) =>
    `flex h-11 w-11 shrink-0 items-center justify-center rounded-sm transition-colors ${on ? 'bg-brand/10 text-brand' : 'bg-ink/[0.05] text-ink/60'}`;

/** The round check in a card's top right corner. */
function Tick({ on }: { on: boolean }) {
    return (
        <span aria-hidden className={`absolute right-3.5 top-3.5 flex h-5 w-5 items-center justify-center rounded-full ${on ? 'bg-brand text-white' : 'border border-ink/25 bg-white'}`}>
            {on ? <LuCheck size={13} strokeWidth={3} /> : null}
        </span>
    );
}

const PAY_LOGOS: Record<string, { src: string; alt: string; className: string }[]> = {
    sslcommerz: [{ src: 'sslcommerz', alt: 'SSLCommerz', className: 'h-[20px]' }],
    bkash: [{ src: 'bkash', alt: 'bKash', className: 'h-[36px]' }],
    nagad: [{ src: 'nagad', alt: 'Nagad', className: 'h-[42px]' }],
    rocket: [{ src: 'rocket', alt: 'Rocket', className: 'h-[36px]' }],
};

/** Taken by SSLCommerz. */
const CARD_LOGOS = [
    { src: 'visa', alt: 'Visa', className: 'h-[12px]' },
    { src: 'mastercard', alt: 'Mastercard', className: 'h-[22px]' },
    { src: 'amex', alt: 'American Express', className: 'h-[20px]' },
    { src: 'nagad', alt: 'Nagad', className: 'h-[24px]' },
    { src: 'rocket', alt: 'Rocket', className: 'h-[20px]' },
];

function PayLogo({ method }: { method: PayMethod }) {
    if (method.mode === 'cod') {
        return <span className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#16a34a]/10 text-[#15803d]"><LuBanknote size={24} /></span>;
    }
    const logos = PAY_LOGOS[method.id];
    if (!logos) return <span className="flex h-11 w-11 items-center justify-center rounded-sm bg-ink/[0.05] text-ink/60"><LuWallet size={22} /></span>;
    return <>{logos.map((l) => <img key={l.src} src={`/shared/payments/${l.src}.webp`} alt={l.alt} className={`w-auto mix-blend-multiply ${l.className}`} />)}</>;
}

/** One line about the picked payment method. */
function PayInfo({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
    return (
        <p className="mt-4 flex items-start gap-3 rounded-sm bg-ink/[0.035] px-4 py-3.5 text-sm leading-relaxed text-ink/75">
            <span className="mt-0.5 shrink-0 text-ink/60">{icon}</span>
            <span>{children}</span>
        </p>
    );
}

function Section({ icon, title, note, right, className = '', children }: {
    icon: React.ReactNode; title: string; note?: string; right?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
    return (
        <section className={`flex min-w-0 flex-col rounded-sm border border-ink/10 bg-white shadow-[0_2px_16px_rgba(34,34,34,0.05)] ${className}`}>
            <header className="flex items-center gap-3 border-b border-ink/8 px-5 py-4 sm:px-6">
                <span className={iconTile(true)}>{icon}</span>
                <div className="flex-1">
                    <h2 className="text-[17px] font-semibold leading-tight text-ink">{title}</h2>
                    {note ? <p className="mt-0.5 text-[13px] text-ink/55">{note}</p> : null}
                </div>
                {right}
            </header>
            <div className="flex flex-1 flex-col p-5 sm:p-6">{children}</div>
        </section>
    );
}

/** A label, the box with its icon, and the error in red when something is wrong. */
function FormField({ label, optional, icon, error, className = '', children }: {
    label: string; optional?: boolean; icon?: React.ReactNode; error?: string; className?: string; children: React.ReactNode;
}) {
    return (
        <div className={className}>
            <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink/80">
                    {label}{optional ? <span className="font-normal text-ink/50"> (optional)</span> : <span className="text-brand"> *</span>}
                </span>
                <span className={`relative block ${icon ? '[&>input]:!pl-11' : ''}`}>
                    {icon ? <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/45">{icon}</span> : null}
                    {children}
                </span>
            </label>
            {error ? <p className="mt-1.5 text-[13px] text-red-600">{error}</p> : null}
        </div>
    );
}

export default CheckoutPage;
