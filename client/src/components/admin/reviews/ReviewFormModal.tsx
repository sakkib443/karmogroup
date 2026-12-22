/* eslint-disable @next/next/no-img-element */
"use client";

/**
 * Add a review by hand (the client's existing reviews from Facebook, WhatsApp, the shop…)
 * or edit one. The product comes from the website's own list, by category. An order
 * number, if given, is checked: the order must exist and hold the product — that is what
 * makes the review "Verified buyer".
 */
import React, { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { LuBadgeCheck, LuSearch, LuCircleAlert } from 'react-icons/lu';
import { Modal, Btn, Field, INPUT, TEXTAREA, Segmented, cx } from '@/components/admin/ui';
import { useAdminCreateReviewMutation, useAdminUpdateReviewMutation, useLazyCheckReviewOrderQuery } from '@/redux/api/reviewApi';
import { reviewProducts, REVIEW_DIVISIONS, findReviewProduct } from './reviewProducts';
import { Stars, ImagesField, errMsg, type AdminReview, type ReviewStatus } from './shared';

const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const toDateInput = (iso?: string) => {
    if (!iso) return today();
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

type OrderCheck = { found: boolean; hasProduct?: boolean; orderNumber?: string; customerName?: string; status?: string } | null;

export default function ReviewFormModal({ open, onClose, review }: { open: boolean; onClose: () => void; review?: AdminReview | null }) {
    if (!open) return null;
    return <FormBody key={review?._id || 'new'} onClose={onClose} review={review || null} />;
}

function FormBody({ onClose, review }: { onClose: () => void; review: AdminReview | null }) {
    const editing = !!review;
    const initialProduct = findReviewProduct(review?.productSlug);
    const [division, setDivision] = useState(initialProduct?.division || review?.division || 'mattress');
    const [slug, setSlug] = useState(review?.productSlug || '');
    const [productSearch, setProductSearch] = useState('');
    const [userName, setUserName] = useState(review?.userName || '');
    const [phone, setPhone] = useState(review?.customerPhone || '');
    const [rating, setRating] = useState(review?.rating || 5);
    const [title, setTitle] = useState(review?.title || '');
    const [comment, setComment] = useState(review?.comment || '');
    const [date, setDate] = useState(toDateInput(review?.reviewedAt || review?.createdAt));
    const [images, setImages] = useState<string[]>(review?.images || []);
    const [orderNumber, setOrderNumber] = useState(review?.orderNumber || '');
    const [status, setStatus] = useState<ReviewStatus>(review?.status || 'approved');
    const [check, setCheck] = useState<OrderCheck>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    // A field's message goes away as soon as it is fixed.
    const clearErr = (key: string) => setErrors((e) => {
        if (!e[key]) return e;
        const next = { ...e };
        delete next[key];
        return next;
    });

    const [create, { isLoading: creating }] = useAdminCreateReviewMutation();
    const [update, { isLoading: updating }] = useAdminUpdateReviewMutation();
    const [runCheck, { isFetching: checking }] = useLazyCheckReviewOrderQuery();
    const saving = creating || updating;

    const all = reviewProducts();
    const list = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        return all.filter((p) => p.division === division && (!q || p.name.toLowerCase().includes(q) || p.slug.includes(q)));
    }, [all, division, productSearch]);
    const product = findReviewProduct(slug);

    const checkOrder = async () => {
        if (!orderNumber.trim()) return setCheck(null);
        if (!slug) return toast.error('Choose the product first');
        try {
            const res = await runCheck({ orderNumber: orderNumber.trim(), productSlug: slug }).unwrap();
            setCheck(res.data);
            if (res.data.found && !userName.trim() && res.data.customerName) { setUserName(res.data.customerName); clearErr('userName'); }
        } catch (e) {
            toast.error(errMsg(e, 'Could not check the order'));
        }
    };

    const submit = async () => {
        const errs: Record<string, string> = {};
        if (!slug) errs.product = 'Choose a product';
        if (!userName.trim()) errs.userName = 'Customer name is required';
        if (!comment.trim()) errs.comment = 'Review text is required';
        if (date > today()) errs.date = 'The date cannot be in the future';
        setErrors(errs);
        if (Object.keys(errs).length) return;

        const body = {
            productSlug: slug,
            division: product?.division || division,
            productName: product?.name || review?.productName || slug,
            userName: userName.trim(),
            customerPhone: phone.trim(),
            rating,
            title: title.trim(),
            comment: comment.trim(),
            images,
            reviewedAt: new Date(`${date}T12:00:00`).toISOString(),
            orderNumber: orderNumber.trim(),
            status,
        };
        try {
            if (editing) await update({ id: review!._id, ...body }).unwrap();
            else await create(body).unwrap();
            toast.success(editing ? 'Review saved' : 'Review added');
            onClose();
        } catch (e) {
            toast.error(errMsg(e, 'Could not save the review'));
        }
    };

    return (
        <Modal open onClose={onClose} width="max-w-2xl"
            title={editing ? 'Edit review' : 'Add review'}
            subtitle={editing ? `${review?.productName || review?.productSlug || ''}` : 'Write in a review the customer already gave — it shows on the product once approved.'}
            footer={<>
                <Btn onClick={onClose} disabled={saving}>Cancel</Btn>
                <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save' : 'Add review'}</Btn>
            </>}>
            <div className="space-y-5">
                {/* Product */}
                <div>
                    <p className="mb-1.5 text-sm font-medium text-gray-700">Product<span className="text-red-500"> *</span></p>
                    <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Segmented value={division} onChange={(v) => { setDivision(v); setProductSearch(''); }}
                            options={REVIEW_DIVISIONS.map((d) => ({ value: d.value, label: d.label }))} />
                        <div className="relative flex-1">
                            <LuSearch size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Find product…" className={cx(INPUT, 'h-9 pl-8')} />
                        </div>
                    </div>
                    <div className="max-h-56 overflow-y-auto rounded-md border border-gray-200">
                        {list.length === 0 ? (
                            <p className="px-3 py-6 text-center text-sm text-gray-400">No product in this category.</p>
                        ) : list.map((p) => (
                            <button key={p.slug} type="button" onClick={() => { setSlug(p.slug); setCheck(null); clearErr('product'); }}
                                className={cx('flex w-full items-center gap-3 border-b border-gray-100 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-gray-50',
                                    slug === p.slug && 'bg-[var(--color-primary-light,#eef6ff)]')}>
                                <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-gray-100">
                                    {p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-gray-800">{p.name}</span>
                                {slug === p.slug && <LuBadgeCheck size={16} className="shrink-0 text-[var(--color-primary)]" />}
                            </button>
                        ))}
                    </div>
                    {product ? <p className="mt-1 text-xs text-gray-500">Chosen: <b>{product.divisionLabel} · {product.name}</b></p>
                        : slug ? <p className="mt-1 text-xs text-amber-600">Chosen: {review?.productName || slug} (no longer on the website)</p> : null}
                    {errors.product && <p className="mt-1 text-xs text-red-600">{errors.product}</p>}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Customer name" required error={errors.userName}>
                        <input value={userName} onChange={(e) => { setUserName(e.target.value); if (e.target.value.trim()) clearErr('userName'); }} maxLength={50} className={INPUT} placeholder="e.g. Nusrat Jahan" />
                    </Field>
                    <Field label="Phone" hint="Kept inside the admin, never shown on the site.">
                        <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} className={INPUT} placeholder="01XXXXXXXXX" />
                    </Field>
                    <div>
                        <p className="mb-1.5 text-sm font-medium text-gray-700">Rating<span className="text-red-500"> *</span></p>
                        <div className="flex h-10 items-center gap-2"><Stars value={rating} size={22} onChange={setRating} /><span className="text-sm text-gray-500">{rating} / 5</span></div>
                    </div>
                    <Field label="Review date" error={errors.date} hint="When the customer gave it.">
                        <input type="date" value={date} max={today()} onChange={(e) => { setDate(e.target.value); if (e.target.value <= today()) clearErr('date'); }} className={INPUT} />
                    </Field>
                </div>

                <Field label="Title" hint="Optional, one line.">
                    <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className={INPUT} />
                </Field>
                <Field label="Review" required error={errors.comment} hint={`${comment.length}/2000`}>
                    <textarea rows={4} value={comment} onChange={(e) => { setComment(e.target.value); if (e.target.value.trim()) clearErr('comment'); }} maxLength={2000} className={TEXTAREA} />
                </Field>

                <div>
                    <p className="mb-1.5 text-sm font-medium text-gray-700">Photos <span className="font-normal text-gray-400">(up to 6)</span></p>
                    <ImagesField value={images} onChange={setImages} />
                </div>

                <Field label="Order number" hint="Optional. If the order has this product the review shows “Verified buyer”.">
                    <div className="flex gap-2">
                        <input value={orderNumber} onChange={(e) => { setOrderNumber(e.target.value.toUpperCase()); setCheck(null); }} onBlur={checkOrder} maxLength={40} className={INPUT} placeholder="KRM-1234" />
                        <Btn onClick={checkOrder} disabled={checking || !orderNumber.trim()}>{checking ? 'Checking…' : 'Check'}</Btn>
                    </div>
                </Field>
                {check && (
                    check.found && check.hasProduct ? (
                        <p className="-mt-3 flex items-center gap-1.5 text-xs text-emerald-700"><LuBadgeCheck size={14} /> {check.orderNumber} · {check.customerName} · {check.status} — verified buyer</p>
                    ) : (
                        <p className="-mt-3 flex items-center gap-1.5 text-xs text-red-600"><LuCircleAlert size={14} />
                            {check.found ? `${check.orderNumber} does not have this product — the review cannot be saved with it.` : 'No order with this number — clear it or fix it.'}
                        </p>
                    )
                )}

                <div>
                    <p className="mb-1.5 text-sm font-medium text-gray-700">Status</p>
                    <Segmented value={status} onChange={setStatus} options={[
                        { value: 'approved', label: 'Approved (on site)' }, { value: 'pending', label: 'Pending' }, { value: 'hidden', label: 'Hidden' },
                    ]} />
                </div>
            </div>
        </Modal>
    );
}
