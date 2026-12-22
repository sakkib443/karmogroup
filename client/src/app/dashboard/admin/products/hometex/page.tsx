"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { PageHeader, SearchInput, FilterBar, Modal, Badge, taka, cx } from '@/components/admin/ui';
import {
    AllPagesLink, ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, useOrderStats, OrdersSummary, ReadOnlyNote,
    Facts, Gallery, MiniCount, useOpenParam, Section, useProductEdits, EditedBadge, useCanEditProducts,
} from '@/components/admin/products/parts';
import { comforterProducts, discountOf, editHref, hometexMenuWithoutProducts, type ComforterProduct } from '@/components/admin/products/catalogue';

/** HomeTex: the comforter prints — one size, one price each — and the menu rows still waiting for products. */
export default function HometexProductsPage() {
    const edits = useProductEdits();
    const canEdit = useCanEditProducts();
    const rows = useMemo(() => comforterProducts(edits.overrides), [edits.overrides]);
    const waiting = useMemo(() => hometexMenuWithoutProducts(), []);
    const [search, setSearch] = useState('');
    const [open, setOpen] = useOpenParam();
    const stats = useOrderStats();
    const q = search.trim().toLowerCase();
    const shown = rows.filter((r) => !q || [r.name, r.print, r.look, r.slug].join(' ').toLowerCase().includes(q));
    const current = rows.find((r) => r.slug === open);
    const prices = [...new Set(rows.map((r) => r.price))];
    const ordered = rows.reduce((s, r) => s + (stats.of(r)?.quantity || 0), 0);

    return (
        <div>
            <PageHeader title="HomeTex" subtitle="Karmo comforters as the comforter page sells them." actions={<AllPagesLink category="comforter" label="All comforter pages" />} />
            <ProductsTabs />
            <ReadOnlyNote />

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                <MiniCount label="Comforter prints" value={rows.length} hint="One piece each" />
                <MiniCount label="Price" value={prices.length === 1 ? taka(prices[0]) : `${prices.length} prices`} hint={rows[0] ? `MRP ${taka(rows[0].mrp)} · −${discountOf(rows[0])}%` : undefined} />
                <MiniCount label="With 3-angle photos" value={rows.filter((r) => r.gallery.length > 1).length} hint="Bed, bag and folded" />
                <MiniCount label="Pieces ordered" value={stats.isLoading ? '…' : ordered.toLocaleString('en-IN')} />
            </div>

            <FilterBar><SearchInput value={search} onChange={setSearch} placeholder="Search print or colour…" /></FilterBar>

            {shown.length === 0 ? (
                <p className="rounded-md border border-gray-200 bg-white px-4 py-12 text-center text-sm text-gray-500">No comforter matches.</p>
            ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {shown.map((r) => {
                        const st = stats.of(r);
                        return (
                            <div key={r.key} className="relative flex items-center gap-3 rounded-md border border-gray-200 bg-white p-3 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition hover:border-gray-300">
                                <Thumb src={r.image} size={64} />
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-1.5"><Link href={editHref('comforter', r.slug)} className="truncate font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.print}</Link><EditedBadge info={edits.edited('comforter', r.slug)} /></span>
                                    <span className="block truncate text-xs text-gray-500">{r.look}</span>
                                    <span className="mt-1 flex items-center justify-between gap-2">
                                        <PriceCell row={{ ...r, priceFor: '' }} align="left" />
                                        <span className="whitespace-nowrap text-xs text-gray-400">{st ? `${st.quantity} pcs ordered` : stats.isLoading ? '' : 'No orders'}</span>
                                    </span>
                                    <span className="mt-2 flex gap-1.5">
                                        <Link href={editHref('comforter', r.slug)} className="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">{canEdit ? 'Edit' : 'View'}</Link>
                                        <button type="button" onClick={() => setOpen(r.slug)} className="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">Details</button>
                                    </span>
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}

            {waiting.length > 0 && (
                <div className="mt-6 rounded-md border border-gray-200 bg-white p-4">
                    <p className="text-sm font-semibold text-gray-900">In the HomeTex menu, no products yet</p>
                    <p className="mt-0.5 text-xs text-gray-500">These menu rows open the comforter page until their own products are added.</p>
                    <div className="mt-3 flex flex-wrap gap-2">{waiting.map((w) => <Badge key={w} tone="gray">{w}</Badge>)}</div>
                </div>
            )}

            {current && <ComforterDetail r={current} onClose={() => setOpen('')} stat={stats.of(current)} loading={stats.isLoading} />}
        </div>
    );
}

function ComforterDetail({ r, onClose, stat, loading }: { r: ComforterProduct; onClose: () => void; stat?: Parameters<typeof OrdersSummary>[0]['stat']; loading: boolean }) {
    const d = r.detail;
    return (
        <Modal open onClose={onClose} width="max-w-4xl" title={r.name} subtitle={<SiteLink href={r.href} />}>
            <div className="grid gap-5 md:grid-cols-[280px_1fr]">
                <Gallery images={r.gallery} />
                <div>
                    <div className="mb-3 flex items-center gap-2">
                        <AvailabilityBadge value={r.availability} />
                        <span className={cx('text-xs', r.gallery.length > 1 ? 'text-emerald-700' : 'text-gray-400')}>{r.gallery.length > 1 ? `${r.gallery.length} photos` : 'Shop photo only'}</span>
                    </div>
                    <PriceCell row={{ ...r, priceFor: 'Fixed price' }} align="left" />
                    <p className="mt-3 text-sm text-gray-600">{d?.summary}</p>
                    <div className="mt-4">
                        <Facts rows={[
                            ['Print', r.print],
                            ['Looks like', r.look],
                            ['Line', d?.line],
                            ['Size', r.facts[0]],
                            ['Shipping weight', `${r.weightKg} kg (estimate)`],
                            ['Search title', d?.seoTitle],
                            ['Address', r.href],
                        ]} />
                    </div>
                </div>
            </div>
            <Section title="Orders"><OrdersSummary stat={stat} loading={loading} /></Section>
        </Modal>
    );
}
