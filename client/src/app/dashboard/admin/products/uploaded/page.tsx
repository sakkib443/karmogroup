/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LuPlus, LuUpload, LuPencil, LuPackage } from 'react-icons/lu';
import { useGetAdminProductsQuery } from '@/redux/api/productApi';
import { useGetUnitsQuery, findUnit } from '@/redux/api/unitApi';
import { useViewRole } from '@/components/admin/viewRole';
import {
    PageHeader, Btn, SearchInput, SelectPill, FilterBar, Badge, TableCard, TH, TD, TR,
    EmptyRow, SkeletonRows, Pager, taka, fmtDateTime, type Tone,
} from '@/components/admin/ui';
import { ProductsTabs, Thumb } from '@/components/admin/products/parts';
import BulkUploadModal from '../BulkUploadModal';

const PAGE_SIZE = 20;
const STATUS: Record<string, { label: string; tone: Tone }> = {
    active: { label: 'Active', tone: 'green' },
    draft: { label: 'Draft', tone: 'gray' },
    'out-of-stock': { label: 'Out of stock', tone: 'red' },
};
const APPROVAL: Record<string, { label: string; tone: Tone }> = {
    pending: { label: 'Waiting approval', tone: 'amber' },
    rejected: { label: 'Rejected', tone: 'red' },
};

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
    return v;
}

/**
 * Products added by hand in the admin (the products collection) — separate from the website's
 * own catalogue. Add and edit here; nothing is deleted from this page.
 */
export default function UploadedProductsPage() {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [approval, setApproval] = useState('all');
    const [page, setPage] = useState(1);
    const [bulk, setBulk] = useState(false);
    const q = useDebounced(search);
    const { role } = useViewRole();
    const isAdmin = role === 'superadmin' || role === 'admin';

    const { data, isLoading, isFetching, isError } = useGetAdminProductsQuery({
        searchTerm: q || undefined, status, approval, page, limit: PAGE_SIZE,
    });
    const { data: units } = useGetUnitsQuery({ scope: 'all' });
    const unitShort = (u?: string) => findUnit(units, u || 'piece')?.shortName || (u || 'piece').toUpperCase();

    const products: any[] = data?.data || [];
    const meta = data?.meta || { total: 0, totalPages: 1 };

    return (
        <div>
            <PageHeader
                title="Uploaded products"
                subtitle="Products added by hand in the admin. The website's mattress, foam, pillow and HomeTex products are on their own tabs."
                actions={<>
                    {isAdmin && <Btn icon={<LuUpload size={15} />} onClick={() => setBulk(true)}>Bulk upload</Btn>}
                    <Btn variant="primary" icon={<LuPlus size={16} />} href="/dashboard/admin/products/new">Add product</Btn>
                </>}
            />
            <ProductsTabs />
            {bulk && <BulkUploadModal onClose={() => setBulk(false)} />}

            <FilterBar>
                <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name or SKU…" />
                <SelectPill ariaLabel="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} className="sm:w-40"
                    options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'draft', label: 'Draft' }, { value: 'out-of-stock', label: 'Out of stock' }]} />
                <SelectPill ariaLabel="Approval" value={approval} onChange={(v) => { setApproval(v); setPage(1); }} className="sm:w-44"
                    options={[{ value: 'all', label: 'Any approval' }, { value: 'approved', label: 'Approved' }, { value: 'pending', label: 'Waiting approval' }, { value: 'rejected', label: 'Rejected' }]} />
            </FilterBar>

            <TableCard footer={<Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={PAGE_SIZE} count={products.length} onPage={setPage} noun="products" />}>
                <table className={`w-full ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
                    <thead>
                        <tr>
                            <th className={TH}>Product</th>
                            <th className={TH}>Category</th>
                            <th className={`${TH} text-right`}>Price</th>
                            <th className={`${TH} text-right`}>Stock</th>
                            <th className={TH}>Status</th>
                            <th className={TH}>Created</th>
                            <th className={TH} />
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? <SkeletonRows cols={7} /> : isError ? (
                            <EmptyRow colSpan={7}><span className="text-red-600">The list could not be loaded.</span></EmptyRow>
                        ) : products.length === 0 ? (
                            <EmptyRow colSpan={7}>
                                <LuPackage size={28} className="mx-auto mb-2 text-gray-300" />
                                {search || status !== 'all' || approval !== 'all' ? 'No products match these filters.' : 'No uploaded products yet.'}
                            </EmptyRow>
                        ) : products.map((p) => {
                            const st = STATUS[p.status] || { label: p.status, tone: 'gray' as Tone };
                            const ap = APPROVAL[p.approvalStatus];
                            const was = p.originalPrice && p.originalPrice > p.price ? p.originalPrice : 0;
                            const low = p.stock <= (p.lowStockThreshold ?? 5);
                            return (
                                <tr key={p._id} className={TR}>
                                    <td className={TD}>
                                        <div className="flex min-w-[240px] items-center gap-3">
                                            <Thumb src={p.thumbnail} />
                                            <div className="min-w-0">
                                                <Link href={`/dashboard/admin/products/new?id=${p._id}`} className="line-clamp-1 font-medium text-gray-900 hover:text-[var(--color-primary)]">{p.name}</Link>
                                                <p className="mt-0.5 text-xs text-gray-400">{p.sku || 'No SKU'}{p.variants?.length > 0 && <> · {p.variants.length} variant{p.variants.length > 1 ? 's' : ''}</>}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className={TD}>{p.category?.name || '—'}</td>
                                    <td className={`${TD} whitespace-nowrap text-right`}>
                                        <span className="font-medium text-gray-900">{taka(p.price)}</span>
                                        {was > 0 && <span className="block text-xs text-gray-400 line-through">{taka(was)}</span>}
                                    </td>
                                    <td className={`${TD} whitespace-nowrap text-right`}>
                                        <span className={p.stock === 0 ? 'font-medium text-red-600' : low ? 'font-medium text-amber-600' : ''}>{Number(p.stock || 0).toLocaleString('en-IN')} {unitShort(p.unit)}</span>
                                    </td>
                                    <td className={TD}>
                                        <span className="flex flex-wrap gap-1"><Badge tone={st.tone}>{st.label}</Badge>{ap && <Badge tone={ap.tone}>{ap.label}</Badge>}</span>
                                    </td>
                                    <td className={`${TD} whitespace-nowrap text-gray-500`}>{fmtDateTime(p.createdAt)}</td>
                                    <td className={`${TD} text-right`}>
                                        <Link href={`/dashboard/admin/products/new?id=${p._id}`} className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
                                            <LuPencil size={12} /> Edit
                                        </Link>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </TableCard>
        </div>
    );
}
