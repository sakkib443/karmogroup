/* eslint-disable @next/next/no-img-element */
"use client";

/** One review in full: photos, who/when, the shop's reply, and approve / hide / delete. */
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { LuBadgeCheck, LuCheck, LuEyeOff, LuPencil, LuTrash2 } from 'react-icons/lu';
import { Modal, Btn, Badge, Field, TEXTAREA, fmtDateTime, fmtDate } from '@/components/admin/ui';
import { useAdminUpdateReviewMutation, useDeleteReviewMutation } from '@/redux/api/reviewApi';
import { findReviewProduct, divisionLabel } from './reviewProducts';
import { Stars, STATUS, errMsg, reviewerName, type AdminReview, type ReviewStatus } from './shared';

export default function ReviewViewModal({ review, onClose, onEdit, canDelete }: {
    review: AdminReview | null; onClose: () => void; onEdit: (r: AdminReview) => void; canDelete: boolean;
}) {
    if (!review) return null;
    return <Body key={review._id} review={review} onClose={onClose} onEdit={onEdit} canDelete={canDelete} />;
}

function Body({ review: r, onClose, onEdit, canDelete }: { review: AdminReview; onClose: () => void; onEdit: (r: AdminReview) => void; canDelete: boolean }) {
    const [reply, setReply] = useState(r.adminReply || '');
    const [update, { isLoading: saving }] = useAdminUpdateReviewMutation();
    const [remove, { isLoading: deleting }] = useDeleteReviewMutation();
    const product = findReviewProduct(r.productSlug);
    const productName = product?.name || r.productName || r.product?.name || r.productSlug || '—';
    const image = product?.image || r.product?.thumbnail;

    const setStatus = async (status: ReviewStatus) => {
        try { await update({ id: r._id, status }).unwrap(); toast.success(`Review ${STATUS[status].label.toLowerCase()}`); onClose(); }
        catch (e) { toast.error(errMsg(e, 'Could not save')); }
    };
    const saveReply = async () => {
        try { await update({ id: r._id, adminReply: reply.trim() }).unwrap(); toast.success(reply.trim() ? 'Reply saved' : 'Reply removed'); onClose(); }
        catch (e) { toast.error(errMsg(e, 'Could not save the reply')); }
    };
    const del = async () => {
        if (!window.confirm(`Delete ${reviewerName(r)}'s ${r.rating}-star review of ${productName}? This cannot be undone.`)) return;
        try { await remove(r._id).unwrap(); toast.success('Review deleted'); onClose(); }
        catch (e) { toast.error(errMsg(e, 'Could not delete')); }
    };
    const busy = saving || deleting;

    return (
        <Modal open onClose={onClose} width="max-w-2xl"
            title={<span className="flex items-center gap-2">{reviewerName(r)} <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></span>}
            subtitle={`${fmtDate(r.reviewedAt || r.createdAt)} · ${r.source === 'admin' ? `added by ${r.addedBy?.name || 'staff'}` : 'from the website'}`}
            footer={<>
                {canDelete && <Btn variant="ghost" className="mr-auto text-red-600" icon={<LuTrash2 size={14} />} onClick={del} disabled={busy}>Delete</Btn>}
                <Btn icon={<LuPencil size={14} />} onClick={() => onEdit(r)} disabled={busy}>Edit</Btn>
                {r.status !== 'hidden' && <Btn icon={<LuEyeOff size={14} />} onClick={() => setStatus('hidden')} disabled={busy}>Hide</Btn>}
                {r.status !== 'approved' && <Btn variant="primary" icon={<LuCheck size={14} />} onClick={() => setStatus('approved')} disabled={busy}>Approve</Btn>}
            </>}>
            <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-md border border-gray-200 p-3">
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded bg-gray-100">{image && <img src={image} alt="" className="h-full w-full object-cover" />}</span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">{productName}</p>
                        <p className="text-xs text-gray-500">{divisionLabel(r.division || product?.division)}{!product && r.productSlug ? ' · not on the website any more' : ''}</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Stars value={r.rating} size={18} />
                    <span className="text-sm text-gray-600">{r.rating} / 5</span>
                    {r.isVerifiedPurchase && <Badge tone="green"><LuBadgeCheck size={12} className="mr-1" />Verified buyer{r.orderNumber ? ` · ${r.orderNumber}` : ''}</Badge>}
                </div>
                {r.title && <p className="font-semibold text-gray-900">{r.title}</p>}
                <p className="whitespace-pre-line rounded-md bg-gray-50 px-4 py-3 text-sm text-gray-800">{r.comment}</p>

                {!!r.images?.length && (
                    <div className="flex flex-wrap gap-2">
                        {r.images.map((src) => (
                            <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="h-24 w-24 overflow-hidden rounded-md border border-gray-200">
                                <img src={src} alt="Review photo" className="h-full w-full object-cover" />
                            </a>
                        ))}
                    </div>
                )}

                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-500">
                    {(r.customerPhone || r.user?.phone) && <><dt>Phone</dt><dd className="text-gray-700">{r.customerPhone || r.user?.phone}</dd></>}
                    {r.user?.email && <><dt>Account</dt><dd className="text-gray-700">{r.user.email}</dd></>}
                    <dt>Entered</dt><dd className="text-gray-700">{fmtDateTime(r.createdAt)}</dd>
                    {r.moderatedBy && <><dt>Last status change</dt><dd className="text-gray-700">{r.moderatedBy}{r.moderatedAt ? ` · ${fmtDateTime(r.moderatedAt)}` : ''}</dd></>}
                </dl>

                {!!r.replies?.length && (
                    <div>
                        <p className="mb-1 text-xs font-semibold text-gray-500">Replies from visitors</p>
                        <ul className="space-y-1">{r.replies.map((x) => <li key={x._id} className="text-sm text-gray-700"><b>{x.userName || 'Anonymous'}:</b> {x.text}</li>)}</ul>
                    </div>
                )}

                <Field label="Shop's reply" hint={r.adminReplyBy ? `Last by ${r.adminReplyBy}${r.adminReplyAt ? ` · ${fmtDateTime(r.adminReplyAt)}` : ''}. Shown under the review on the site.` : 'Shown under the review on the site. Leave empty for none.'}>
                    <textarea rows={3} maxLength={1000} className={TEXTAREA} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Thank you for choosing Karmo…" />
                </Field>
                <div className="-mt-2 flex justify-end">
                    <Btn onClick={saveReply} disabled={busy || reply.trim() === (r.adminReply || '')}>Save reply</Btn>
                </div>
            </div>
        </Modal>
    );
}
