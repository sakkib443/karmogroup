/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { LuCheck, LuX, LuPackageCheck } from 'react-icons/lu';
import { useGetPendingProductsQuery, useApproveProductMutation, useRejectProductMutation } from '@/redux/api/productApi';
import { PageHeader, TableCard, TH, TD, TR, EmptyRow, SkeletonRows, Badge, Btn, Modal, Field, TEXTAREA, taka, fmtDateTime, type Tone } from '@/components/admin/ui';
import { ProductsTabs, Thumb, MiniCount } from '@/components/admin/products/parts';

type Status = 'pending' | 'rejected' | 'approved' | 'all';
const BADGE: Record<string, { label: string; tone: Tone }> = {
    pending: { label: 'Waiting', tone: 'amber' },
    rejected: { label: 'Rejected', tone: 'red' },
    approved: { label: 'Approved', tone: 'green' },
};

/**
 * Product approval: a product a manager uploads (Uploaded → Add product) waits here, off the
 * shop, until an admin approves it. An admin's own products go live at once. The website's
 * catalogue products (mattress, foam, pillow, HomeTex) are not uploaded, so they never come here.
 */
export default function ProductApprovalPage() {
    const [tab, setTab] = useState<Status>('pending');
    const [reject, setReject] = useState<{ id: string; name: string } | null>(null);
    const [reason, setReason] = useState('');
    const { data, isLoading, isFetching, isError } = useGetPendingProductsQuery({ status: tab, limit: 100 });
    const [approve, { isLoading: approving }] = useApproveProductMutation();
    const [rejectProduct, { isLoading: rejecting }] = useRejectProductMutation();

    const products: any[] = data?.data?.products || [];
    const counts = data?.data?.counts;

    const doApprove = async (p: any) => {
        try {
            await approve(p._id).unwrap();
            toast.success(`"${p.name}" approved — it is on the shop now`);
        } catch (e: any) {
            toast.error(e?.data?.message || 'Could not approve the product');
        }
    };

    const doReject = async () => {
        if (!reject || !reason.trim()) return;
        try {
            await rejectProduct({ id: reject.id, reason: reason.trim() }).unwrap();
            toast.success(`"${reject.name}" rejected`);
            setReject(null);
            setReason('');
        } catch (e: any) {
            toast.error(e?.data?.message || 'Could not reject the product');
        }
    };

    return (
        <div>
            <PageHeader title="Product approval" subtitle="Products uploaded by managers wait here until an admin approves them." />
            <ProductsTabs />

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                <MiniCount label="Waiting" value={counts?.pending ?? '…'} hint="Not on the shop yet" active={tab === 'pending'} onClick={() => setTab('pending')} />
                <MiniCount label="Rejected" value={counts?.rejected ?? '…'} hint="With the reason" active={tab === 'rejected'} onClick={() => setTab('rejected')} />
                <MiniCount label="Approved" value={counts?.approved ?? '…'} hint="On the shop" active={tab === 'approved'} onClick={() => setTab('approved')} />
                <MiniCount label="All uploaded" value={counts?.all ?? '…'} active={tab === 'all'} onClick={() => setTab('all')} />
            </div>

            <TableCard>
                <table className={`w-full ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
                    <thead>
                        <tr>
                            <th className={TH}>Product</th>
                            <th className={TH}>Category</th>
                            <th className={`${TH} text-right`}>Price</th>
                            <th className={TH}>Approval</th>
                            <th className={TH}>Uploaded by</th>
                            <th className={TH}>Reviewed</th>
                            <th className={`${TH} text-right`}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? <SkeletonRows cols={7} /> : isError ? (
                            <EmptyRow colSpan={7}><span className="text-red-600">The list could not be loaded. Try again in a minute.</span></EmptyRow>
                        ) : products.length === 0 ? (
                            <EmptyRow colSpan={7}>
                                <LuPackageCheck size={28} className="mx-auto mb-2 text-gray-300" />
                                {tab === 'pending' ? 'Nothing is waiting for approval.' : 'No products here.'}
                            </EmptyRow>
                        ) : products.map((p) => {
                            const st = p.approvalStatus === 'pending' || p.approvalStatus === 'rejected' ? p.approvalStatus : 'approved';
                            const b = BADGE[st];
                            return (
                                <tr key={p._id} className={TR}>
                                    <td className={TD}>
                                        <div className="flex min-w-[220px] items-center gap-3">
                                            <Thumb src={p.thumbnail} />
                                            <div className="min-w-0">
                                                <Link href={`/dashboard/admin/products/new?id=${p._id}`} className="line-clamp-1 font-medium text-gray-900 hover:text-[var(--color-primary)]">{p.name}</Link>
                                                <p className="text-xs text-gray-400">{p.sku || 'No SKU'} · {fmtDateTime(p.createdAt)}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className={TD}>{p.category?.name || '—'}</td>
                                    <td className={`${TD} whitespace-nowrap text-right font-medium text-gray-900`}>{taka(p.price)}</td>
                                    <td className={TD}>
                                        <Badge tone={b.tone}>{b.label}</Badge>
                                        {st === 'rejected' && p.rejectionReason && <p className="mt-1 max-w-[200px] truncate text-xs text-red-500" title={p.rejectionReason}>{p.rejectionReason}</p>}
                                    </td>
                                    <td className={TD}>{p.submittedBy?.name || '—'}{p.submittedBy?.role && <span className="block text-xs capitalize text-gray-400">{String(p.submittedBy.role).replace('_', ' ')}</span>}</td>
                                    <td className={`${TD} whitespace-nowrap text-gray-500`}>{p.reviewedAt ? <>{fmtDateTime(p.reviewedAt)}<span className="block text-xs text-gray-400">{p.reviewedBy?.name}</span></> : '—'}</td>
                                    <td className={`${TD} text-right`}>
                                        <div className="flex justify-end gap-2">
                                            {st !== 'approved' && (
                                                <button type="button" onClick={() => doApprove(p)} disabled={approving || rejecting}
                                                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                                                    <LuCheck size={13} /> Approve
                                                </button>
                                            )}
                                            {st !== 'rejected' && (
                                                <button type="button" onClick={() => setReject({ id: p._id, name: p.name })} disabled={approving || rejecting}
                                                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50">
                                                    <LuX size={13} /> Reject
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </TableCard>

            <Modal
                open={Boolean(reject)}
                onClose={() => { setReject(null); setReason(''); }}
                title="Reject product"
                subtitle={reject ? `"${reject.name}" stays off the shop. The reason is kept with it.` : undefined}
                footer={<>
                    <Btn onClick={() => { setReject(null); setReason(''); }}>Cancel</Btn>
                    <Btn variant="danger" onClick={doReject} disabled={rejecting || !reason.trim()}>{rejecting ? 'Rejecting…' : 'Reject'}</Btn>
                </>}
            >
                <Field label="Why is it rejected?" required>
                    <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} className={TEXTAREA}
                        placeholder="e.g. wrong price, picture missing, details incomplete" />
                </Field>
            </Modal>
        </div>
    );
}
