/* eslint-disable @next/next/no-img-element */
"use client";

/**
 * Reviews — what customers said about the website's products. New ones from the site wait
 * as Pending until approved; staff can also add the client's existing reviews by hand.
 * Only Approved reviews count towards a product's rating on the site.
 */
import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { LuPlus, LuStar, LuCheck, LuEyeOff, LuBadgeCheck, LuImage, LuMessageSquareReply, LuEye, LuPencil, LuTrash2 } from 'react-icons/lu';
import {
    PageHeader, StatTile, Segmented, SearchInput, SelectPill, FilterBar, TableCard, TH, TD, TR, EmptyRow, SkeletonRows,
    Pager, Badge, Btn, RowMenu, INPUT, fmtDate, cx,
} from '@/components/admin/ui';
import { useViewRole } from '@/components/admin/viewRole';
import { useGetAllReviewsQuery, useAdminUpdateReviewMutation, useDeleteReviewMutation } from '@/redux/api/reviewApi';
import { reviewProducts, REVIEW_DIVISIONS, findReviewProduct, divisionLabel } from '@/components/admin/reviews/reviewProducts';
import { Stars, STATUS, errMsg, reviewerName, type AdminReview, type ReviewStatus } from '@/components/admin/reviews/shared';
import ReviewFormModal from '@/components/admin/reviews/ReviewFormModal';
import ReviewViewModal from '@/components/admin/reviews/ReviewViewModal';

const PAGE_SIZE = 20;
type StatusTab = ReviewStatus | 'all';
const TABS: StatusTab[] = ['pending', 'approved', 'hidden', 'all'];

export default function ReviewsPage() {
    return <Suspense fallback={null}><ReviewsInner /></Suspense>;
}

function ReviewsInner() {
    // ?status=pending (the Dashboard's "Reviews awaiting moderation" link) pre-selects the tab.
    const param = useSearchParams().get('status') as StatusTab | null;
    const [status, setStatus] = useState<StatusTab>(param && TABS.includes(param) ? param : 'all');
    const [search, setSearch] = useState('');
    const [rating, setRating] = useState('');
    const [division, setDivision] = useState('');
    const [slug, setSlug] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [sort, setSort] = useState('-reviewedAt');
    const [page, setPage] = useState(1);
    const [viewing, setViewing] = useState<AdminReview | null>(null);
    const [editing, setEditing] = useState<AdminReview | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const { role } = useViewRole();
    const canDelete = role === 'superadmin' || role === 'admin';

    const { data, isLoading, isFetching, isError, refetch } = useGetAllReviewsQuery({
        status: status !== 'all' ? status : undefined,
        searchTerm: search.trim() || undefined,
        rating: rating || undefined,
        division: division || undefined,
        productSlug: slug || undefined,
        from: from || undefined,
        to: to || undefined,
        sort, page, limit: PAGE_SIZE,
    });
    const [update] = useAdminUpdateReviewMutation();
    const [remove] = useDeleteReviewMutation();

    const rows: AdminReview[] = data?.data || [];
    const meta = data?.meta || { total: 0, totalPages: 1 };
    const sum = meta.summary || { pending: 0, approved: 0, hidden: 0, total: 0, average: 0 };
    const products = useMemo(() => reviewProducts().filter((p) => !division || p.division === division), [division]);
    const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
    const filtered = !!(search || rating || division || slug || from || to);

    const quick = async (r: AdminReview, next: ReviewStatus) => {
        try { await update({ id: r._id, status: next }).unwrap(); toast.success(`Review ${STATUS[next].label.toLowerCase()}`); }
        catch (e) { toast.error(errMsg(e, 'Could not save')); }
    };
    const del = async (r: AdminReview) => {
        if (!window.confirm(`Delete ${reviewerName(r)}'s ${r.rating}-star review? This cannot be undone.`)) return;
        try { await remove(r._id).unwrap(); toast.success('Review deleted'); }
        catch (e) { toast.error(errMsg(e, 'Could not delete')); }
    };
    const openEdit = (r: AdminReview) => { setViewing(null); setEditing(r); setFormOpen(true); };
    const clearFilters = () => { setSearch(''); setRating(''); setDivision(''); setSlug(''); setFrom(''); setTo(''); setPage(1); };

    return (
        <div className={cx('transition-opacity', isFetching && !isLoading && 'opacity-70')}>
            <PageHeader title="Reviews" subtitle="Approve what customers wrote, reply, or add the client's existing reviews."
                actions={<Btn variant="primary" icon={<LuPlus size={15} />} onClick={() => { setEditing(null); setFormOpen(true); }}>Add review</Btn>} />

            <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StatTile label="Pending" value={sum.pending} hint="Waiting for approval" active={status === 'pending'} onClick={() => reset(setStatus)('pending')} />
                <StatTile label="Approved" value={sum.approved} hint="Shown on the site" active={status === 'approved'} onClick={() => reset(setStatus)('approved')} />
                <StatTile label="Hidden" value={sum.hidden} active={status === 'hidden'} onClick={() => reset(setStatus)('hidden')} />
                <StatTile label="All" value={sum.total} active={status === 'all'} onClick={() => reset(setStatus)('all')} />
                <StatTile label="Average rating" icon={<LuStar size={16} />} value={sum.approved ? `${Number(sum.average).toFixed(1)} / 5` : '—'} hint="Approved reviews only" />
            </div>

            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="overflow-x-auto">
                    <Segmented value={status} onChange={reset(setStatus)} options={TABS.map((t) => ({ value: t, label: t === 'all' ? 'All' : STATUS[t].label }))} />
                </div>
                <SearchInput value={search} onChange={reset(setSearch)} placeholder="Search name, text, order no…" className="sm:w-72" />
            </div>
            <FilterBar>
                <SelectPill ariaLabel="Category" value={division} onChange={(v) => { setDivision(v); setSlug(''); setPage(1); }} className="sm:w-40"
                    options={[{ value: '', label: 'All categories' }, ...REVIEW_DIVISIONS]} />
                <SelectPill ariaLabel="Product" value={slug} onChange={reset(setSlug)} className="sm:w-64"
                    options={[{ value: '', label: 'All products' }, ...products.map((p) => ({ value: p.slug, label: division ? p.name : `${p.divisionLabel} · ${p.name}` }))]} />
                <SelectPill ariaLabel="Rating" value={rating} onChange={reset(setRating)} className="sm:w-36"
                    options={[{ value: '', label: 'Any rating' }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star` }))]} />
                <div className="flex min-w-0 items-center gap-2">
                    <input type="date" aria-label="From" value={from} onChange={(e) => reset(setFrom)(e.target.value)} className={cx(INPUT, 'h-9 min-w-0 flex-1 rounded-full sm:w-[9.5rem] sm:flex-none')} />
                    <span className="text-sm text-gray-400">to</span>
                    <input type="date" aria-label="To" value={to} onChange={(e) => reset(setTo)(e.target.value)} className={cx(INPUT, 'h-9 min-w-0 flex-1 rounded-full sm:w-[9.5rem] sm:flex-none')} />
                </div>
                <SelectPill ariaLabel="Sort" value={sort} onChange={reset(setSort)} className="sm:w-40"
                    options={[{ value: '-reviewedAt', label: 'Newest first' }, { value: 'reviewedAt', label: 'Oldest first' }, { value: '-rating', label: 'Highest rating' }, { value: 'rating', label: 'Lowest rating' }]} />
                {filtered && <Btn variant="ghost" onClick={clearFilters}>Clear</Btn>}
            </FilterBar>

            <TableCard footer={meta.totalPages > 1 && <Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="reviews" />}>
                <table className="w-full min-w-[960px]">
                    <thead className="bg-gray-50/70">
                        <tr>
                            <th className={TH}>Product</th>
                            <th className={TH}>Customer</th>
                            <th className={TH}>Rating</th>
                            <th className={TH}>Review</th>
                            <th className={TH}>Date</th>
                            <th className={TH}>Status</th>
                            <th className={cx(TH, 'text-right')}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? <SkeletonRows cols={7} /> : isError ? (
                            <EmptyRow colSpan={7}>Could not load the reviews. <button type="button" className="font-semibold text-[var(--color-primary)]" onClick={() => refetch()}>Try again</button></EmptyRow>
                        ) : !rows.length ? (
                            <EmptyRow colSpan={7}>{filtered ? 'No review matches these filters.' : status === 'pending' ? 'No review is waiting for approval.' : 'No reviews yet — use “Add review” to enter the client’s existing ones.'}</EmptyRow>
                        ) : rows.map((r) => {
                            const p = findReviewProduct(r.productSlug);
                            const name = p?.name || r.productName || r.product?.name || r.productSlug || '—';
                            const img = p?.image || r.product?.thumbnail;
                            return (
                                <tr key={r._id} className={cx(TR, 'cursor-pointer')} onClick={() => setViewing(r)}>
                                    <td className={TD}>
                                        <div className="flex max-w-[220px] items-center gap-2.5">
                                            <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-gray-100">{img && <img src={img} alt="" className="h-full w-full object-cover" />}</span>
                                            <div className="min-w-0">
                                                <p className="truncate font-medium text-gray-900">{name}</p>
                                                <p className="text-xs text-gray-400">{divisionLabel(r.division || p?.division)}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className={TD}>
                                        <p className="font-medium text-gray-900">{reviewerName(r)}</p>
                                        <div className="mt-0.5 flex flex-wrap gap-1">
                                            {r.isVerifiedPurchase && <Badge tone="green"><LuBadgeCheck size={11} className="mr-0.5" />Verified</Badge>}
                                            {r.source === 'admin' && <Badge tone="blue">Added by staff</Badge>}
                                        </div>
                                    </td>
                                    <td className={TD}><Stars value={r.rating} /></td>
                                    <td className={cx(TD, 'max-w-[320px]')}>
                                        {r.title && <p className="truncate font-medium text-gray-900">{r.title}</p>}
                                        <p className="line-clamp-2 text-gray-600">{r.comment}</p>
                                        <div className="mt-1 flex gap-3 text-xs text-gray-400">
                                            {!!r.images?.length && <span className="inline-flex items-center gap-1"><LuImage size={12} />{r.images.length}</span>}
                                            {r.adminReply && <span className="inline-flex items-center gap-1 text-sky-600"><LuMessageSquareReply size={12} />Replied</span>}
                                        </div>
                                    </td>
                                    <td className={cx(TD, 'whitespace-nowrap')}>{fmtDate(r.reviewedAt || r.createdAt)}</td>
                                    <td className={TD}><Badge tone={STATUS[r.status]?.tone || 'gray'}>{STATUS[r.status]?.label || r.status}</Badge></td>
                                    <td className={cx(TD, 'text-right')} onClick={(e) => e.stopPropagation()}>
                                        <div className="flex items-center justify-end gap-1">
                                            {r.status !== 'approved' && (
                                                <button type="button" title="Approve" aria-label="Approve" onClick={() => quick(r, 'approved')}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-emerald-600 hover:bg-emerald-50"><LuCheck size={16} /></button>
                                            )}
                                            {r.status !== 'hidden' && (
                                                <button type="button" title="Hide" aria-label="Hide" onClick={() => quick(r, 'hidden')}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"><LuEyeOff size={16} /></button>
                                            )}
                                            <RowMenu items={[
                                                { label: 'View & reply', icon: <LuEye size={14} />, onClick: () => setViewing(r) },
                                                { label: 'Edit', icon: <LuPencil size={14} />, onClick: () => openEdit(r) },
                                                { label: 'Delete', icon: <LuTrash2 size={14} />, onClick: () => del(r), danger: true, hidden: !canDelete },
                                            ]} />
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </TableCard>

            <ReviewViewModal review={viewing} onClose={() => setViewing(null)} onEdit={openEdit} canDelete={canDelete} />
            <ReviewFormModal open={formOpen} review={editing} onClose={() => { setFormOpen(false); setEditing(null); }} />
        </div>
    );
}
