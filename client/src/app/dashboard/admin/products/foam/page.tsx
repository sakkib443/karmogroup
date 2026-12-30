"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuTriangleAlert } from 'react-icons/lu';
import { PageHeader, SearchInput, FilterBar, TableCard, TH, TD, TR, EmptyRow, Modal, Badge, Segmented, taka } from '@/components/admin/ui';
import {
    AllPagesLink, ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, useOrderStats, OrdersCell, OrdersSummary, ReadOnlyNote,
    Facts, Gallery, PriceGrid, PriceChecker, MiniCount, useOpenParam, DetailButton, Section, Notes, useProductEdits, EditedBadge, EditLink, useCanEditProducts,
} from '@/components/admin/products/parts';
import {
    editHref,
    OFFER_PCT, comingSoon, contourFoamGroups, footwearFoams, footwearGrades, footwearSizes, furnitureFoams, heightText, rateText, type FoamProduct,
} from '@/components/admin/products/catalogue';

type Tab = 'furniture' | 'contour' | 'footwear' | 'soon';

/** Foam: the three menu columns (Furniture & Upholstery, Bed & Automotive, Footwear), each in its own shape. */
export default function FoamProductsPage() {
    const edits = useProductEdits();
    const canEdit = useCanEditProducts();
    const furniture = useMemo(() => furnitureFoams(edits.overrides), [edits.overrides]);
    const contour = useMemo(() => contourFoamGroups(edits.overrides), [edits.overrides]);
    const footwear = useMemo(() => footwearFoams(edits.overrides), [edits.overrides]);
    const grades = useMemo(() => footwearGrades(edits.overrides), [edits.overrides]);
    const rolls = useMemo(() => footwearSizes(edits.overrides), [edits.overrides]);
    const footwearEdited = edits.edited('foam', 'footwear');
    const soon = useMemo(() => comingSoon(edits.overrides), [edits.overrides]);
    const all = useMemo(() => [...furniture, ...contour.flatMap((g) => g.items)], [furniture, contour]);
    const [open, setOpen] = useOpenParam();
    const initialTab: Tab = footwear.some((f) => f.slug === open) ? 'footwear' : soon.some((f) => f.slug === open) ? 'soon' : contour.some((g) => g.items.some((i) => i.slug === open)) ? 'contour' : 'furniture';
    const [tab, setTab] = useState<Tab | null>(null);
    const active = tab || initialTab;
    const [search, setSearch] = useState('');
    const stats = useOrderStats();
    const q = search.trim().toLowerCase();
    const match = (r: { name: string; slug: string; sku?: string; facts: string[] }) => !q || [r.name, r.slug, r.sku, ...r.facts].join(' ').toLowerCase().includes(q);
    const current = all.find((r) => r.slug === open);
    const contourCount = contour.reduce((s, g) => s + g.items.length, 0);

    return (
        <div>
            <PageHeader title="Foam" subtitle="Karmo Foam as the website sells it: furniture grades cut to size, contour sets, footwear foams and coming-soon pages." actions={<AllPagesLink category="foam" label="All foam pages" />} />
            <ProductsTabs />
            <ReadOnlyNote />

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                <MiniCount label="Furniture & Upholstery" value={furniture.length} hint="Cut to size, by CFT" active={active === 'furniture'} onClick={() => setTab('furniture')} />
                <MiniCount label="Contour design foams" value={contourCount} hint={`${contour.length} designs · price on call`} active={active === 'contour'} onClick={() => setTab('contour')} />
                <MiniCount label="Footwear" value={footwear.length} hint={`${grades.length} density grades · on quote`} active={active === 'footwear'} onClick={() => setTab('footwear')} />
                <MiniCount label="Coming soon" value={soon.length} hint="Acoustic, rebonded, bed foam" active={active === 'soon'} onClick={() => setTab('soon')} />
            </div>

            <FilterBar>
                <Segmented value={active} onChange={(v) => setTab(v)} options={[
                    { value: 'furniture', label: 'Furniture' }, { value: 'contour', label: 'Bed & Automotive' },
                    { value: 'footwear', label: 'Footwear' }, { value: 'soon', label: 'Coming soon' },
                ]} />
                {(active === 'furniture' || active === 'contour') && <SearchInput value={search} onChange={setSearch} placeholder="Search foam…" className="sm:ml-auto sm:w-64" />}
            </FilterBar>

            {active === 'furniture' && (
                <TableCard>
                    <table className="w-full">
                        <thead>
                            <tr>
                                <th className={TH}>Grade</th>
                                <th className={TH}>Density · colour</th>
                                <th className={TH}>Pricing</th>
                                <th className={`${TH} text-right`}>Website price</th>
                                <th className={TH}>Sit / back piece</th>
                                <th className={`${TH} text-right`}>Ordered</th>
                                <th className={TH} />
                            </tr>
                        </thead>
                        <tbody>
                            {furniture.filter(match).length === 0 ? <EmptyRow colSpan={7}>No foam matches.</EmptyRow> : furniture.filter(match).map((r) => (
                                <tr key={r.key} className={TR}>
                                    <td className={TD}><NameCell r={r} edited={edits.edited('foam', r.slug)} /></td>
                                    <td className={TD}>
                                        <span className="whitespace-nowrap">{r.facts[0] || '—'}</span>
                                        <span className="block whitespace-nowrap text-xs text-gray-400">{[r.facts[1], r.facts[2]].filter(Boolean).join(' · ')}</span>
                                    </td>
                                    <td className={TD}>
                                        <span className="whitespace-nowrap">{rateText(r.rule, r.heights)}</span>
                                        <span className="block whitespace-nowrap text-xs text-gray-400">Height {heightText(r.rule, r.detail.defaultHeight)}</span>
                                    </td>
                                    <td className={TD}><PriceCell row={r} /></td>
                                    <td className={TD}><PieceCell r={r} /></td>
                                    <td className={TD}><OrdersCell stat={stats.of(r)} loading={stats.isLoading} orderable /></td>
                                    <td className={`${TD} text-right`}><span className="inline-flex gap-1.5"><EditLink category="foam" slug={r.slug} canEdit={canEdit} /><DetailButton onClick={() => setOpen(r.slug)} /></span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </TableCard>
            )}

            {active === 'contour' && (
                <div className="space-y-5">
                    {contour.map((g) => {
                        const items = g.items.filter(match);
                        if (!items.length) return null;
                        return (
                            <div key={g.id}>
                                <h3 className="mb-2 text-sm font-semibold text-gray-900">{g.name} design <span className="font-normal text-gray-400">· {items.length}</span></h3>
                                <TableCard>
                                    <table className="w-full">
                                        <thead>
                                            <tr>
                                                <th className={TH}>Foam</th>
                                                <th className={TH}>Grade · colour</th>
                                                <th className={TH}>Facts from</th>
                                                <th className={`${TH} text-right`}>Website price</th>
                                                <th className={TH}>Availability</th>
                                                <th className={`${TH} text-right`}>Ordered</th>
                                                <th className={TH} />
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {items.map((r) => (
                                                <tr key={r.key} className={TR}>
                                                    <td className={TD}><NameCell r={r} edited={edits.edited('foam', r.slug)} /></td>
                                                    <td className={`${TD} whitespace-nowrap`}>{r.detail.contour.grade} · {r.detail.contour.colour}</td>
                                                    <td className={`${TD} whitespace-nowrap text-gray-500`}>{furniture.find((f) => f.slug === r.detail.contour.base)?.name || r.detail.contour.base}</td>
                                                    <td className={TD}><PriceCell row={r} /></td>
                                                    <td className={TD}><AvailabilityBadge value={r.availability} /></td>
                                                    <td className={TD}><OrdersCell stat={stats.of(r)} loading={stats.isLoading} orderable /></td>
                                                    <td className={`${TD} text-right`}><span className="inline-flex gap-1.5"><EditLink category="foam" slug={r.slug} canEdit={canEdit} /><DetailButton onClick={() => setOpen(r.slug)} /></span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </TableCard>
                            </div>
                        );
                    })}
                    <p className="text-xs text-gray-500">Prices are the client&apos;s list of 30 Dec 2026: one set (5 seat + 5 back), one seat piece, one back piece. They are in data/divisions/foamContour.js (PRICES). A foam left out there says &quot;Price on call&quot;.</p>
                </div>
            )}

            {active === 'footwear' && (
                <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-4 py-3">
                        <p className="text-sm text-gray-700">
                            One page, <span className="font-medium">/foam/footwear</span>: the four foams, the shoe cut-away, the density chart, roll sizes and partner logos are edited together.
                        </p>
                        <span className="inline-flex items-center gap-1.5"><EditedBadge info={footwearEdited} /><EditLink category="foam" slug="footwear" canEdit={canEdit} /></span>
                    </div>
                    <TableCard>
                        <table className="w-full">
                            <thead><tr><th className={TH}>Footwear foam</th><th className={TH}>Availability</th><th className={TH} /></tr></thead>
                            <tbody>
                                {footwear.map((r) => (
                                    <tr key={r.key} className={TR}>
                                        <td className={TD}>
                                            <Link href={editHref('foam', 'footwear')} className="flex items-center gap-3">
                                                <Thumb src={r.image} />
                                                <span className="font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.name}</span>
                                                <EditedBadge info={footwearEdited} />
                                            </Link>
                                        </td>
                                        <td className={TD}><AvailabilityBadge value={r.availability} /></td>
                                        <td className={`${TD} text-right`}><span className="inline-flex items-center gap-2"><SiteLink href={r.href} /><EditLink category="foam" slug="footwear" canEdit={canEdit} /></span></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableCard>
                    <div>
                        <h3 className="mb-2 text-sm font-semibold text-gray-900">Density chart on the footwear page <span className="font-normal text-gray-400">· {grades.length} grades</span></h3>
                        <TableCard>
                            <table className="w-full">
                                <thead><tr><th className={TH}>Code</th><th className={TH}>Grade</th><th className={`${TH} text-right`}>Density</th><th className={`${TH} text-right`}>Hardness</th><th className={TH}>Range</th><th className={TH}>Colour</th></tr></thead>
                                <tbody>
                                    {grades.map((g, i) => (
                                        <tr key={`${g.code}-${i}`} className={TR}>
                                            <td className={`${TD} font-mono text-xs`}>{g.code}</td>
                                            <td className={TD}><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: g.chart }} />{g.grade}</td>
                                            <td className={`${TD} text-right tabular-nums`}>{g.density}</td>
                                            <td className={`${TD} text-right tabular-nums`}>{g.hardness}</td>
                                            <td className={TD}>{g.range}</td>
                                            <td className={TD}>{g.colour}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </TableCard>
                        <p className="mt-2 text-xs text-gray-500">
                            Roll widths: {rolls.widths.map(([g, w]) => `${g} ${w}`).join(' · ')}. Thickness (mm): {rolls.thickness.join(', ')}. Change them in <Link href={editHref('foam', 'footwear')} className="font-medium text-[var(--color-primary)] hover:underline">the footwear page editor</Link>.
                        </p>
                    </div>
                </div>
            )}

            {active === 'soon' && (
                <div className="grid gap-3 sm:grid-cols-3">
                    {soon.map((r) => (
                        <div key={r.key} className="overflow-hidden rounded-md border border-gray-200 bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={r.image} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
                            <div className="p-3">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="font-medium text-gray-900">{r.name}</p>
                                    <AvailabilityBadge value={r.availability} />
                                </div>
                                <p className="mt-1 text-xs text-gray-500">{r.facts[0]}</p>
                                <div className="mt-2 flex items-center justify-between gap-2"><SiteLink href={r.href} /><span className="inline-flex items-center gap-1.5"><EditedBadge info={edits.edited('foam', r.slug)} /><EditLink category="foam" slug={r.slug} canEdit={canEdit} /></span></div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {current && <FoamDetail r={current} onClose={() => setOpen('')} stat={stats.of(current)} loading={stats.isLoading} />}
        </div>
    );
}

/** The product's name; opens its editor. */
function NameCell({ r, edited }: { r: FoamProduct; edited?: Parameters<typeof EditedBadge>[0]['info'] }) {
    return (
        <Link href={editHref('foam', r.slug)} className="flex min-w-[240px] items-center gap-3 text-left">
            <Thumb src={r.image} />
            <span className="min-w-0">
                <span className="flex items-center gap-1.5"><span className="line-clamp-1 font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.name}</span><EditedBadge info={edited} /></span>
                <span className="block text-xs text-gray-400">{r.sku}</span>
            </span>
        </Link>
    );
}

function PieceCell({ r }: { r: FoamProduct }) {
    if (!r.pieces.length) return <span className="text-gray-300">—</span>;
    return (
        <span className="block whitespace-nowrap text-sm">
            {r.pieces.map((p) => <span key={p.id} className="block">{p.label} {p.price > 0 ? taka(p.price) : "on call"}</span>)}
            {r.piecePlaceholder && <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-700"><LuTriangleAlert size={12} /> Placeholder price</span>}
        </span>
    );
}

function FoamDetail({ r, onClose, stat, loading }: { r: FoamProduct; onClose: () => void; stat?: Parameters<typeof OrdersSummary>[0]['stat']; loading: boolean }) {
    const d = r.detail;
    const ref = r.sizes.find((s) => s.id === 'queen') || r.sizes[0];
    const tech: { label: string; value: string }[] = d.catalogue?.technical || [];
    return (
        <Modal open onClose={onClose} width="max-w-5xl" title={r.name} subtitle={<>{r.sku} · <SiteLink href={r.href} /></>}>
            <div className="grid gap-5 md:grid-cols-[280px_1fr]">
                <Gallery images={[d.offers?.set?.cover, d.offers?.combo?.cover, d.cover, ...(d.letterGallery || [])].filter(Boolean)} />
                <div>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                        <AvailabilityBadge value={r.availability} />
                        {d.contour && <Badge tone="purple">Contour · {d.contour.design} design</Badge>}
                        {d.noFiller && <Badge tone="green">No filler</Badge>}
                    </div>
                    <PriceCell row={r} align="left" />
                    <div className="mt-4">
                        <Facts rows={[
                            ['Sold as', d.offers ? `${d.offers.set.title} · or as ${d.offers.combo.title}` : d.contour ? 'One contour set (seat + back)' : r.name],
                            ['Grade', d.catalogue?.grade],
                            ['Colour', d.catalogue?.color],
                            ['Rate', rateText(r.rule, r.heights)],
                            ['Height', r.rule ? heightText(r.rule, d.defaultHeight) : undefined],
                            ['Shipping weight', `${r.weightKg.toFixed(1)} kg at the opening size (estimate)`],
                            ['Features', (d.catalogue?.features || []).join(' · ')],
                            ['Address', r.href],
                        ]} />
                    </div>
                </div>
            </div>

            {tech.length > 0 && (
                <Section title="Technical data (Karmo Foam Catalogue)">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                        {tech.map((t) => (
                            <div key={t.label} className="rounded-md border border-gray-200 bg-gray-50/60 px-3 py-2">
                                <p className="text-[11px] text-gray-500">{t.label}</p>
                                <p className="mt-0.5 text-sm font-semibold text-gray-900">{t.value}</p>
                            </div>
                        ))}
                    </div>
                </Section>
            )}

            {r.rule && (
                <>
                    <Section title="Price by size and height" aside={<span className="text-xs text-gray-400">Website offer: {OFFER_PCT}% off MRP</span>}>
                        <PriceGrid sizes={r.sizes} heights={r.heights} quote={r.quote} order="lw" />
                    </Section>
                    {ref && (
                        <Section title="Custom size">
                            <PriceChecker quote={r.quote} heights={r.heights} start={{ width: ref.w, length: ref.l, height: ref.h }} order="lw" />
                            <div className="mt-3"><Notes items={r.rule.notes} /></div>
                        </Section>
                    )}
                </>
            )}

            {r.pieces.length > 0 && (
                <Section title="Sit and back, one piece at a time">
                    <div className="grid gap-2 sm:grid-cols-2">
                        {r.pieces.map((p) => (
                            <div key={p.id} className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm">
                                <span>{p.label} <span className="text-gray-400">{p.size}</span></span>
                                <span className="font-semibold text-gray-900">{p.price > 0 ? taka(p.price) : "On call"}</span>
                            </div>
                        ))}
                    </div>
                    {r.piecePlaceholder && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700"><LuTriangleAlert size={13} className="mt-0.5 shrink-0" /> No price yet, so the page says &ldquo;Price on call&rdquo; for a single piece. It sells online once the real piece prices are in (catalogueQuote.js, FOAM_PIECE_PRICE).</p>
                    )}
                </Section>
            )}

            {d.contour && !r.price && (
                <Section title="Price">
                    <p className="text-sm text-gray-600">No price from the client yet: the website shows &quot;Price on call&quot; and Order Now sends a request to the desk.</p>
                </Section>
            )}

            <Section title="Orders"><OrdersSummary stat={stat} loading={loading} /></Section>
        </Modal>
    );
}
