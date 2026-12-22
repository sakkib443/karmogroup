/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useRef } from 'react';
import { toast } from 'react-hot-toast';
import { LuStar, LuImagePlus, LuX, LuLoader } from 'react-icons/lu';
import { useUploadImagesMutation } from '@/redux/api/uploadApi';
import { cx, type Tone } from '@/components/admin/ui';

export type ReviewStatus = 'pending' | 'approved' | 'hidden';

export type AdminReview = {
    _id: string;
    product?: { _id: string; name?: string; thumbnail?: string; slug?: string } | null;
    productSlug?: string;
    division?: string;
    productName?: string;
    user?: { firstName?: string; lastName?: string; email?: string; phone?: string } | null;
    userName?: string;
    customerPhone?: string;
    rating: number;
    title?: string;
    comment: string;
    images?: string[];
    isVerifiedPurchase?: boolean;
    orderNumber?: string;
    status: ReviewStatus;
    source?: 'customer' | 'admin';
    addedBy?: { name?: string };
    reviewedAt?: string;
    createdAt: string;
    adminReply?: string;
    adminReplyAt?: string;
    adminReplyBy?: string;
    moderatedBy?: string;
    moderatedAt?: string;
    likes?: number;
    replies?: { _id: string; text: string; userName?: string; createdAt?: string }[];
};

export const STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
    pending: { label: 'Pending', tone: 'amber' },
    approved: { label: 'Approved', tone: 'green' },
    hidden: { label: 'Hidden', tone: 'gray' },
};

export const errMsg = (e: unknown, fallback: string) => {
    const d = (e as { data?: { message?: string; errorMessages?: { message?: string }[] } })?.data;
    if (d?.message === 'Validation Error' && d.errorMessages?.[0]?.message) return d.errorMessages[0].message;
    return d?.message || fallback;
};

export const reviewerName = (r: AdminReview) =>
    r.userName && r.userName !== 'Anonymous' ? r.userName
        : [r.user?.firstName, r.user?.lastName].filter(Boolean).join(' ') || r.userName || 'Anonymous';

export function Stars({ value, size = 14, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
    return (
        <span className="inline-flex items-center gap-0.5" role={onChange ? 'radiogroup' : 'img'} aria-label={`${value} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => {
                const on = n <= Math.round(value);
                const icon = <LuStar size={size} className={on ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />;
                return onChange ? (
                    <button key={n} type="button" role="radio" aria-checked={n === value} aria-label={`${n} star`} onClick={() => onChange(n)} className="rounded p-0.5 hover:bg-amber-50">
                        {icon}
                    </button>
                ) : <span key={n}>{icon}</span>;
            })}
        </span>
    );
}

/** Thumbnails with remove buttons and an "Add photos" tile that uploads to /upload/images. */
export function ImagesField({ value, onChange, max = 6 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
    const input = useRef<HTMLInputElement>(null);
    const [upload, { isLoading }] = useUploadImagesMutation();

    const pick = async (files: FileList | null) => {
        if (!files?.length) return;
        const room = max - value.length;
        const list = Array.from(files).slice(0, room);
        if (!list.length) return toast.error(`Up to ${max} photos`);
        const fd = new FormData();
        list.forEach((f) => fd.append('images', f));
        try {
            const res = await upload(fd).unwrap();
            onChange([...value, ...(res?.data?.urls || [])].slice(0, max));
        } catch (e) {
            toast.error(errMsg(e, 'Could not upload the photos'));
        } finally {
            if (input.current) input.current.value = '';
        }
    };

    return (
        <div className="flex flex-wrap gap-2">
            {value.map((src, i) => (
                <div key={src + i} className="group relative h-20 w-20 overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    <button type="button" aria-label="Remove photo" onClick={() => onChange(value.filter((_, j) => j !== i))}
                        className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                        <LuX size={12} />
                    </button>
                </div>
            ))}
            {value.length < max && (
                <button type="button" onClick={() => input.current?.click()} disabled={isLoading}
                    className={cx('flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-gray-300 text-xs text-gray-500 hover:bg-gray-50', isLoading && 'opacity-60')}>
                    {isLoading ? <LuLoader size={18} className="animate-spin" /> : <LuImagePlus size={18} />}
                    {isLoading ? 'Uploading' : 'Add photos'}
                </button>
            )}
            <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
        </div>
    );
}
