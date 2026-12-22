"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuCircleCheck, LuTriangleAlert } from 'react-icons/lu';
import { PageHeader, SearchInput, FilterBar, TableCard, TH, TD, TR, EmptyRow, Modal, Badge, taka } from '@/components/admin/ui';
import {
    AllPagesLink, ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, useOrderStats, OrdersCell, OrdersSummary, ReadOnlyNote,
    Facts, Gallery, PriceGrid, PriceChecker, MiniCount, useOpenParam, DetailButton, Section, Notes, useProductEdits, EditedBadge, EditLink, useCanEditProducts,
} from '@/components/admin/products/parts';
import { OFFER_PCT, editHref, heightText, mattressProducts, rateText, type MattressProduct } from '@/components/admin/products/catalogue';

/** Mattress: every SKU with its sizing rule, its price at each size and height, and its orders. */
export default function MattressProductsPage() {
    const edits = useProductEdits();
    const canEdit = useCanEditProducts();
    const rows = useMemo(() => mattressProducts(edits.overrides), [edits.overrides]);
    const [search, setSearch] = useState('');
    const [open, setOpen] = useOpenParam();
    const stats = useOrderStats();
    const q = search.trim().toLowerCase();
    const shown = rows.filter((r) => !q || [r.name, r.slug, r.sku, ...r.facts].join(' ').toLowerCase().includes(q));
    const current = rows.find((r) => r.slug === open);

    const byMode = (m: string | null) => rows.filter((r) => (r.rule?.mode || null) === m).length;
    const ordered = rows.reduce((s, r) => s + (stats.of(r)?.quantity || 0), 0);

    return (
        <div>
            <PageHeader title="Mattress" subtitle="Karmo Matrexx mattresses as the website sells them: priced by size from the sales calculator." actions={<AllPagesLink category="mattress" label="All mattress pages" />} />
            <ProductsTabs />
            <ReadOnlyNote />

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                <MiniCount label="Mattresses" value={rows.length} hint="On the mattress page" />
                <MiniCount label="Priced by SFT" value={byMode('sft')} hint="Length × width" />
                <MiniCount label="Priced by CFT" value={byMode('cft')} hint="Length × width × height" />
                <MiniCount label="Pieces ordered" value={stats.isLoading ? '…' : ordered.toLocaleString('en-IN')} hint="Not cancelled or returned" />
            </div>

            <FilterBar><SearchInput value={search} onChange={setSearch} placeholder="Search mattress…" /></FilterBar>

            <TableCard>
                <table className="w-full">
                    <thead>
                        <tr>
                            <th className={TH}>Mattress</th>
                            <th className={TH}>Pricing</th>
                            <th className={TH}>Height</th>
                            <th className={`${TH} text-right`}>Website price</th>
                            <th className={TH}>Card</th>
                            <th className={TH}>Availability</th>
                            <th className={`${TH} text-right`}>Ordered</th>
                            <th className={TH} />
                        </tr>
                    </thead>
                    <tbody>
                        {shown.length === 0 ? <EmptyRow colSpan={8}>No mattress matches.</EmptyRow> : shown.map((r) => (
                            <tr key={r.key} className={TR}>
                                <td className={TD}>
                                    <Link href={editHref('mattress', r.slug)} className="flex min-w-[240px] items-center gap-3 text-left">
                                        <Thumb src={r.image} />
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1.5"><span className="line-clamp-1 font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.name}</span><EditedBadge info={edits.edited('mattress', r.slug)} /></span>
                                            <span className="block text-xs text-gray-400">{r.sku} · {r.facts[0]}</span>
                                        </span>
                                    </Link>
                                </td>
                                <td className={TD}>
                                    <span className="whitespace-nowrap">{r.rule ? r.rule.mode.toUpperCase() : 'By the piece'}</span>
                                    <span className="block whitespace-nowrap text-xs text-gray-400">{rateText(r.rule, r.heights)}</span>
                                </td>
                                <td className={`${TD} whitespace-nowrap`}>{heightText(r.rule, r.detail.defaultHeight)}</td>
                                <td className={TD}><PriceCell row={r} /></td>
                                <td className={TD}><CardCheck r={r} /></td>
                                <td className={TD}><AvailabilityBadge value={r.availability} /></td>
                                <td className={TD}><OrdersCell stat={stats.of(r)} loading={stats.isLoading} orderable /></td>
                                <td className={`${TD} text-right`}><span className="inline-flex gap-1.5"><EditLink category="mattress" slug={r.slug} canEdit={canEdit} /><DetailButton onClick={() => setOpen(r.slug)} /></span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </TableCard>

            {current && <MattressDetail r={current} onClose={() => setOpen('')} stat={stats.of(current)} loading={stats.isLoading} />}
        </div>
    );
}

/** Does the product card's price match what the buy box charges at its opening size? */
function CardCheck({ r }: { r: MattressProduct }) {
    const card = r.detail.price;
    if (!card) return <span className="text-gray-300">—</span>;
    const same = card === r.price;
    return (
        <span className="flex items-center gap-1 whitespace-nowrap text-xs" title={same ? 'The card and the buy box show the same price' : 'The card shows a different price from the buy box at its opening size'}>
            {same ? <LuCircleCheck size={14} className="text-emerald-600" /> : <LuTriangleAlert size={14} className="text-amber-600" />}
            {taka(card)}{r.detail.mrp > card && <span className="text-gray-400 line-through">{taka(r.detail.mrp)}</span>}
        </span>
    );
}

function MattressDetail({ r, onClose, stat, loading }: { r: MattressProduct; onClose: () => void; stat?: Parameters<typeof OrdersSummary>[0]['stat']; loading: boolean }) {
    const d = r.detail;
    const ref = r.sizes.find((s) => s.id === 'queen') || r.sizes[0];
    return (
        <Modal open onClose={onClose} width="max-w-5xl" title={r.name} subtitle={<>{r.sku} · <SiteLink href={r.href} /></>}>
            <div className="grid gap-5 md:grid-cols-[280px_1fr]">
                <Gallery images={[d.cover, ...(d.realGallery || [])]} />
                <div>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <AvailabilityBadge value={r.availability} />
                        <Badge tone="gray">{r.rule ? `Sized · ${r.rule.mode.toUpperCase()}` : 'One price, any size'}</Badge>
                    </div>
                    <PriceCell row={r} align="left" />
                    <div className="mt-4">
                        <Facts rows={[
                            ['Brand', d.brand],
                            ['Line', d.line],
                            ['Firmness', d.firmness],
                            ['Build', (d.specs || []).join(' · ')],
                            ['Rate', rateText(r.rule, r.heights)],
                            ['Height', heightText(r.rule, d.defaultHeight)],
                            ['Card price', d.price ? `${taka(d.price)}${d.mrp > d.price ? ` (was ${taka(d.mrp)})` : ''}` : '—'],
                            ['Cover fabrics', `${(d.fabrics || []).length} to choose from`],
                            ['Product film', d.film ? d.film.heading : 'None'],
                            ['Address', d.href],
                        ]} />
                    </div>
                </div>
            </div>

            <Section title="Price by size and height" aside={<span className="text-xs text-gray-400">Website offer: {OFFER_PCT}% off MRP</span>}>
                <PriceGrid sizes={r.rule ? r.sizes : []} heights={r.heights} quote={r.quote} order="wl" />
            </Section>
            {r.rule && ref && (
                <Section title="Custom size">
                    <PriceChecker quote={r.quote} heights={r.heights} start={{ width: ref.w, length: ref.l, height: ref.h }} order="wl" />
                    <div className="mt-3"><Notes items={r.rule.notes} /></div>
                </Section>
            )}
            <Section title="Orders"><OrdersSummary stat={stat} loading={loading} /></Section>
        </Modal>
    );
}
