"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { PageHeader, SearchInput, SelectPill, FilterBar, TableCard, TH, TD, TR, EmptyRow, Modal, taka } from '@/components/admin/ui';
import {
    AllPagesLink, ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, useOrderStats, OrdersCell, OrdersSummary, ReadOnlyNote,
    Facts, Gallery, MiniCount, useOpenParam, DetailButton, Section, useProductEdits, EditedBadge, EditLink, useCanEditProducts,
} from '@/components/admin/products/parts';
import { editHref, familyName, pillowProducts, type PillowProduct } from '@/components/admin/products/catalogue';

/** Pillow: head pillows, combos, side pillows and cushions — fixed prices, one row per size or pack. */
export default function PillowProductsPage() {
    const edits = useProductEdits();
    const canEdit = useCanEditProducts();
    const rows = useMemo(() => pillowProducts(edits.overrides), [edits.overrides]);
    const families = useMemo(() => [...new Set(rows.map((r) => r.family))], [rows]);
    const [family, setFamily] = useState('all');
    const [search, setSearch] = useState('');
    const [open, setOpen] = useOpenParam();
    const stats = useOrderStats();
    const q = search.trim().toLowerCase();
    const shown = rows.filter((r) => (family === 'all' || r.family === family) && (!q || [r.name, r.slug, r.line, ...r.facts].join(' ').toLowerCase().includes(q)));
    const current = rows.find((r) => r.slug === open);
    const count = (test: (family: string) => boolean) => rows.filter((r) => test(r.family)).length;

    return (
        <div>
            <PageHeader title="Pillow" subtitle="Karmo Plush and RelaxTime pillows, combos and cushions as the pillow page sells them." actions={<AllPagesLink category="pillow" label="All pillow pages" />} />
            <ProductsTabs />
            <ReadOnlyNote />

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                <MiniCount label="All pillow products" value={rows.length} hint={`${families.length} kinds`} />
                <MiniCount label="Head & side pillows" value={count((f) => f.endsWith('-head') || f === 'side')} />
                <MiniCount label="Combos & offers" value={count((f) => f.includes('combo'))} />
                <MiniCount label="Cushions" value={count((f) => f.startsWith('cushion'))} />
            </div>

            <FilterBar>
                <SearchInput value={search} onChange={setSearch} placeholder="Search pillow…" />
                <SelectPill ariaLabel="Kind" value={family} onChange={setFamily} className="sm:w-56"
                    options={[{ value: 'all', label: 'All kinds' }, ...families.map((f) => ({ value: f, label: familyName(f) }))]} />
            </FilterBar>

            <TableCard>
                <table className="w-full">
                    <thead>
                        <tr>
                            <th className={TH}>Product</th>
                            <th className={TH}>Kind</th>
                            <th className={TH}>Size / pack</th>
                            <th className={TH}>Feel · fill</th>
                            <th className={`${TH} text-right`}>Website price</th>
                            <th className={TH}>Availability</th>
                            <th className={`${TH} text-right`}>Ordered</th>
                            <th className={TH} />
                        </tr>
                    </thead>
                    <tbody>
                        {shown.length === 0 ? <EmptyRow colSpan={8}>No pillow matches.</EmptyRow> : shown.map((r) => (
                            <tr key={r.key} className={TR}>
                                <td className={TD}>
                                    <Link href={editHref('pillow', r.slug)} className="flex min-w-[240px] items-center gap-3 text-left">
                                        <Thumb src={r.image} />
                                        <span className="min-w-0">
                                            <span className="flex items-center gap-1.5"><span className="line-clamp-1 font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.name}</span><EditedBadge info={edits.edited('pillow', r.slug)} /></span>
                                            <span className="block text-xs text-gray-400">{r.line}</span>
                                        </span>
                                    </Link>
                                </td>
                                <td className={`${TD} whitespace-nowrap`}>{familyName(r.family)}</td>
                                <td className={`${TD} whitespace-nowrap`}>{r.size}{r.pieces > 1 && <span className="block text-xs text-gray-400">{r.pieces} pieces</span>}</td>
                                <td className={`${TD} whitespace-nowrap`}>{r.feel}<span className="block text-xs text-gray-400">{r.facts[2]}</span></td>
                                <td className={TD}><PriceCell row={{ ...r, priceFor: '' }} /></td>
                                <td className={TD}><AvailabilityBadge value={r.availability} /></td>
                                <td className={TD}><OrdersCell stat={stats.of(r)} loading={stats.isLoading} orderable /></td>
                                <td className={`${TD} text-right`}><span className="inline-flex gap-1.5"><EditLink category="pillow" slug={r.slug} canEdit={canEdit} /><DetailButton onClick={() => setOpen(r.slug)} /></span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </TableCard>

            {current && <PillowDetail r={current} onClose={() => setOpen('')} onPick={setOpen} stat={stats.of(current)} loading={stats.isLoading} />}
        </div>
    );
}

function PillowDetail({ r, onClose, onPick, stat, loading }: {
    r: PillowProduct; onClose: () => void; onPick: (slug: string) => void; stat?: Parameters<typeof OrdersSummary>[0]['stat']; loading: boolean;
}) {
    const d = r.detail;
    return (
        <Modal open onClose={onClose} width="max-w-4xl" title={r.name} subtitle={<SiteLink href={r.href} />}>
            <div className="grid gap-5 md:grid-cols-[260px_1fr]">
                <Gallery images={d.gallery || [r.image]} />
                <div>
                    <div className="mb-3"><AvailabilityBadge value={r.availability} /></div>
                    <PriceCell row={{ ...r, priceFor: 'Fixed price, no size calculator' }} align="left" />
                    <p className="mt-3 text-sm text-gray-600">{d.summary}</p>
                    <div className="mt-4">
                        <Facts rows={[
                            ['Line', r.line],
                            ['Kind', familyName(r.family)],
                            ['Size / pack', r.size],
                            ['Pieces', String(r.pieces)],
                            ['Feel', r.feel],
                            ['Fill', r.facts[2]],
                            ['Shipping weight', `${r.weightKg} kg (estimate)`],
                            ['Address', r.href],
                        ]} />
                    </div>
                </div>
            </div>
            {(d.sizes || []).length > 1 && (
                <Section title="Sizes in this kind (picker on the product page)">
                    <div className="flex flex-wrap gap-2">
                        {d.sizes.map((s: { slug: string; label: string; price: number }) => (
                            <button key={s.slug} type="button" onClick={() => onPick(s.slug)}
                                className={`rounded-md border px-3 py-1.5 text-sm ${s.slug === r.slug ? 'border-[var(--color-primary)] text-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                                {s.label} · <span className="font-semibold">{taka(s.price)}</span>
                            </button>
                        ))}
                    </div>
                </Section>
            )}
            <Section title="Orders"><OrdersSummary stat={stat} loading={loading} /></Section>
        </Modal>
    );
}
