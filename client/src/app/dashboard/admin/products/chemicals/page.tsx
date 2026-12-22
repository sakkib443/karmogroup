"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LuTriangleAlert } from 'react-icons/lu';
import { PageHeader, SearchInput, FilterBar, TableCard, TH, TD, TR } from '@/components/admin/ui';
import { ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, ReadOnlyNote, MiniCount, useProductEdits, EditedBadge, EditLink, useCanEditProducts } from '@/components/admin/products/parts';
import { chemicalPlaceholderCards, chemicalSections, editHref } from '@/components/admin/products/catalogue';

/**
 * Chemicals: the range is the Chemicals menu — five sections, every product on quote (no
 * cart, no online price). Each section page and the cards on /chemicals open the editor
 * (left: the form, right: the live page).
 */
export default function ChemicalsProductsPage() {
    const edits = useProductEdits();
    const canEdit = useCanEditProducts();
    const sections = useMemo(() => chemicalSections(), []);
    const cards = useMemo(() => chemicalPlaceholderCards(edits.overrides), [edits.overrides]);
    const cardsEdited = edits.edited('chemicals', 'offers');
    const [search, setSearch] = useState('');
    const q = search.trim().toLowerCase();
    const hit = (name: string) => !q || name.toLowerCase().includes(q);
    const total = sections.reduce((s, x) => s + x.items.length, 0);

    return (
        <div>
            <PageHeader title="Chemicals" subtitle="Karmo Chemicals & Polymers as the website lists them. Sold on quote: buyers call or send an enquiry." />
            <ProductsTabs />
            <ReadOnlyNote>The range comes from the website&apos;s Chemicals menu. None of these can be put in the cart, so they never reach an order. Click a section to edit its page — banner picture, heading, text, product chips and Google wording — with a live preview beside it; <b>Cards on /chemicals</b> edits the sample cards. A saved edit shows on the website at once; <b>Reset to original</b> takes it back.</ReadOnlyNote>

            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3">
                <MiniCount label="Sections" value={sections.length} hint="One page each" />
                <MiniCount label="Products in the range" value={total} hint="On quote" />
                <MiniCount label="Sample cards on /chemicals" value={cards.length} hint="Placeholder prices" />
            </div>

            <FilterBar><SearchInput value={search} onChange={setSearch} placeholder="Search chemical…" /></FilterBar>

            <div className="grid gap-4 lg:grid-cols-2">
                {sections.map((s) => {
                    const items = s.items.filter((i) => hit(i.name));
                    if (!items.length) return null;
                    return (
                        <div key={s.href} className="rounded-md border border-gray-200 bg-white">
                            <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
                                <Link href={editHref('chemicals', s.slug)} className="flex items-center gap-1.5 font-semibold text-gray-900 hover:text-[var(--color-primary)]">
                                    {s.label} <span className="font-normal text-gray-400">· {items.length}</span>
                                    <EditedBadge info={edits.edited('chemicals', s.slug)} />
                                </Link>
                                <span className="inline-flex items-center gap-2"><SiteLink href={s.href} label="Section page" /><EditLink category="chemicals" slug={s.slug} canEdit={canEdit} /></span>
                            </div>
                            <ul>
                                {items.map((i) => (
                                    <li key={i.key} className="border-t border-gray-50 first:border-t-0">
                                        <Link href={editHref('chemicals', s.slug)} className="flex items-center gap-3 px-4 py-2 hover:bg-gray-50">
                                            <Thumb src={i.image} size={32} />
                                            <span className="flex-1 text-sm text-gray-800">{i.name}</span>
                                            <AvailabilityBadge value={i.availability} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </div>

            {cards.some((c) => hit(c.name)) && (
                <div className="mt-6">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><LuTriangleAlert size={15} className="text-amber-600" /> Sample cards on the /chemicals page <EditedBadge info={cardsEdited} /></p>
                        <EditLink category="chemicals" slug="offers" canEdit={canEdit} />
                    </div>
                    <p className="mb-3 text-xs text-gray-500">Names and prices from the page scaffold (data/divisions/chemicals.js) until replaced here. They cannot be ordered; put in the Karmo Adhesive catalogue&apos;s names and prices with Edit.</p>
                    <TableCard>
                        <table className="w-full">
                            <thead><tr><th className={TH}>Card</th><th className={TH}>Group</th><th className={`${TH} text-right`}>Price shown</th><th className={TH}>Status</th><th className={TH} /></tr></thead>
                            <tbody>
                                {cards.filter((c) => hit(c.name)).map((c) => (
                                    <tr key={c.key} className={TR}>
                                        <td className={TD}><Link href={editHref('chemicals', 'offers')} className="flex items-center gap-3"><Thumb src={c.image} /><span className="font-medium text-gray-900 hover:text-[var(--color-primary)]">{c.name}</span></Link></td>
                                        <td className={`${TD} capitalize`}>{c.facts[0]}</td>
                                        <td className={TD}><PriceCell row={{ ...c, priceFor: '' }} /></td>
                                        <td className={TD}><AvailabilityBadge value={c.availability} /></td>
                                        <td className={`${TD} text-right`}><EditLink category="chemicals" slug="offers" canEdit={canEdit} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableCard>
                </div>
            )}
        </div>
    );
}
