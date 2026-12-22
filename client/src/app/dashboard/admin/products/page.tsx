"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuBedDouble, LuLayers, LuCloud, LuShirt, LuFlaskConical, LuPackage } from 'react-icons/lu';
import CountCard from '@/components/admin/CountCard';
import { PageHeader, SearchInput, SelectPill, FilterBar, TableCard, TH, TD, TR, EmptyRow, taka } from '@/components/admin/ui';
import { ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, useOrderStats, OrdersCell, ReadOnlyNote, useProductEdits, EditedBadge } from '@/components/admin/products/parts';
import { AVAILABILITY, CATEGORIES, allProducts, catName, editHref, plain, type Availability, type CatKey, type CatalogueRow } from '@/components/admin/products/catalogue';

/** The editor a row opens: mattress, foam (not footwear), pillow, comforter; chemicals have none yet. */
const editorOf = (r: CatalogueRow): string | null =>
    r.cat === 'mattress' ? 'mattress' : r.cat === 'foam' && r.group !== 'Footwear' ? 'foam' : r.cat === 'pillow' ? 'pillow' : r.cat === 'hometex' ? 'comforter' : null;

const ICON: Record<CatKey, React.ReactNode> = {
    mattress: <LuBedDouble size={18} />, foam: <LuLayers size={18} />, pillow: <LuCloud size={18} />,
    hometex: <LuShirt size={18} />, chemicals: <LuFlaskConical size={18} />,
};
const TONE: Record<CatKey, string> = {
    mattress: 'bg-[#d44348]', foam: 'bg-amber-500', pillow: 'bg-violet-500', hometex: 'bg-emerald-500', chemicals: 'bg-sky-500',
};

/** Every product the website shows, in one list: counts per category, search and filters. */
export default function ProductsOverviewPage() {
    const edits = useProductEdits();
    const rows = useMemo(() => allProducts(edits.overrides).map(plain), [edits.overrides]);
    const [cat, setCat] = useState<'all' | CatKey>('all');
    const [avail, setAvail] = useState<'all' | Availability>('all');
    const [search, setSearch] = useState('');
    const stats = useOrderStats();

    const q = search.trim().toLowerCase();
    const shown = rows.filter((r) => (cat === 'all' || r.cat === cat)
        && (avail === 'all' || r.availability === avail)
        && (!q || [r.name, r.slug, r.sku, r.group, ...r.facts].join(' ').toLowerCase().includes(q)));

    const count = (k: CatKey) => rows.filter((r) => r.cat === k);
    const onSale = rows.filter((r) => r.availability === 'on_sale').length;
    const orderedValue = shown.reduce((s, r) => s + (stats.of(r)?.value || 0), 0);
    // Order lines whose product is not on the website any more (renamed, or the sample orders).
    const known = new Set(rows.map((r) => `${r.division}:${r.slug}`));
    const unknown = stats.rows.filter((r) => !known.has(`${r.division}:${r.slug}`));

    return (
        <div>
            <PageHeader
                title="Products"
                subtitle={`${rows.length} products on the website · ${onSale} can be ordered online`}
            />
            <ProductsTabs />
            <ReadOnlyNote />

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {CATEGORIES.map((c) => {
                    const list = count(c.key);
                    const sale = list.filter((r) => r.availability === 'on_sale').length;
                    return (
                        <CountCard key={c.key} label={c.name} value={list.length} icon={ICON[c.key]} tone={TONE[c.key]}
                            hint={c.key === 'chemicals' ? 'On quote' : `${sale} on sale`}
                            active={cat === c.key} onClick={() => setCat(cat === c.key ? 'all' : c.key)} />
                    );
                })}
            </div>

            <FilterBar>
                <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU, size, colour…" />
                <SelectPill ariaLabel="Category" value={cat} onChange={(v) => setCat(v as 'all' | CatKey)} className="sm:w-44"
                    options={[{ value: 'all', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c.key, label: c.name }))]} />
                <SelectPill ariaLabel="Availability" value={avail} onChange={(v) => setAvail(v as 'all' | Availability)} className="sm:w-44"
                    options={[{ value: 'all', label: 'Any availability' }, ...(Object.keys(AVAILABILITY) as Availability[]).map((k) => ({ value: k, label: AVAILABILITY[k].label }))]} />
                {cat !== 'all' && (
                    <Link href={CATEGORIES.find((c) => c.key === cat)!.href} className="text-sm font-medium text-[var(--color-primary)] hover:underline sm:ml-auto">
                        Open the {catName(cat)} page →
                    </Link>
                )}
            </FilterBar>

            <TableCard footer={
                <p className="mt-3 text-sm text-gray-500">
                    Showing {shown.length} of {rows.length}
                    {orderedValue > 0 && <> · ordered so far: <span className="font-medium text-gray-800">{taka(orderedValue)}</span></>}
                    {stats.isError && <span className="ml-2 text-red-600">Order numbers could not be loaded.</span>}
                    {unknown.length > 0 && (
                        <span className="mt-1 block text-xs text-gray-400" title={unknown.map((u) => `${u.division}:${u.slug}`).join(', ')}>
                            {unknown.reduce((n, u) => n + u.quantity, 0).toLocaleString('en-IN')} more pieces on orders are for {unknown.length} products not on the website (old names or sample orders), so they are not counted above.
                        </span>
                    )}
                </p>
            }>
                <table className="w-full">
                    <thead>
                        <tr>
                            <th className={`${TH} w-10`}>#</th>
                            <th className={TH}>Product</th>
                            <th className={TH}>Category</th>
                            <th className={`${TH} text-right`}>Website price</th>
                            <th className={TH}>Availability</th>
                            <th className={`${TH} text-right`}>Ordered</th>
                            <th className={TH} />
                        </tr>
                    </thead>
                    <tbody>
                        {shown.length === 0 ? (
                            <EmptyRow colSpan={7}>
                                <LuPackage size={28} className="mx-auto mb-2 text-gray-300" />
                                No product matches these filters.
                            </EmptyRow>
                        ) : shown.map((r, i) => {
                            const page = CATEGORIES.find((c) => c.key === r.cat)!.href;
                            const editor = editorOf(r);
                            return (
                                <tr key={r.key} className={TR}>
                                    <td className={`${TD} text-gray-400`}>{i + 1}</td>
                                    <td className={TD}>
                                        <div className="flex min-w-[260px] items-center gap-3">
                                            <Thumb src={r.image} />
                                            <div className="min-w-0">
                                                <span className="flex items-center gap-1.5">
                                                    <Link href={editor ? editHref(editor, r.slug) : `${page}?open=${encodeURIComponent(r.slug)}`} className="line-clamp-1 font-medium text-gray-900 hover:text-[var(--color-primary)]">{r.name}</Link>
                                                    {editor ? <EditedBadge info={edits.edited(editor, r.slug)} /> : null}
                                                </span>
                                                <p className="mt-0.5 line-clamp-1 text-xs text-gray-400">{[r.sku, ...r.facts.slice(0, 2)].filter(Boolean).join(' · ')}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className={TD}>
                                        <span className="whitespace-nowrap">{catName(r.cat)}</span>
                                        <span className="block whitespace-nowrap text-xs text-gray-400">{r.group}</span>
                                    </td>
                                    <td className={TD}><PriceCell row={r} /></td>
                                    <td className={TD}><AvailabilityBadge value={r.availability} /></td>
                                    <td className={TD}><OrdersCell stat={stats.of(r)} loading={stats.isLoading} orderable={Boolean(r.division)} /></td>
                                    <td className={`${TD} text-right`}><SiteLink href={r.href} label="Website" /></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </TableCard>
        </div>
    );
}
