"use client";

import React, { useMemo, useState } from 'react';
import { LuTriangleAlert } from 'react-icons/lu';
import { PageHeader, SearchInput, FilterBar, TableCard, TH, TD, TR } from '@/components/admin/ui';
import { ProductsTabs, Thumb, AvailabilityBadge, PriceCell, SiteLink, ReadOnlyNote, MiniCount } from '@/components/admin/products/parts';
import { chemicalPlaceholderCards, chemicalSections } from '@/components/admin/products/catalogue';

/**
 * Chemicals: the range is the Chemicals menu — five sections, every product on quote (no
 * cart, no online price). The product cards lower on /chemicals are still the page scaffold.
 */
export default function ChemicalsProductsPage() {
    const sections = useMemo(() => chemicalSections(), []);
    const cards = useMemo(() => chemicalPlaceholderCards(), []);
    const [search, setSearch] = useState('');
    const q = search.trim().toLowerCase();
    const hit = (name: string) => !q || name.toLowerCase().includes(q);
    const total = sections.reduce((s, x) => s + x.items.length, 0);

    return (
        <div>
            <PageHeader title="Chemicals" subtitle="Karmo Chemicals & Polymers as the website lists them. Sold on quote: buyers call or send an enquiry." />
            <ProductsTabs />
            <ReadOnlyNote>The range comes from the website&apos;s Chemicals menu and section pages. None of these can be put in the cart, so they never reach an order. Changes are made in the website files by the developer.</ReadOnlyNote>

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
                                <p className="font-semibold text-gray-900">{s.label} <span className="font-normal text-gray-400">· {items.length}</span></p>
                                <SiteLink href={s.href} label="Section page" />
                            </div>
                            <ul>
                                {items.map((i) => (
                                    <li key={i.key} className="flex items-center gap-3 border-t border-gray-50 px-4 py-2 first:border-t-0">
                                        <Thumb src={i.image} size={32} />
                                        <span className="flex-1 text-sm text-gray-800">{i.name}</span>
                                        <AvailabilityBadge value={i.availability} />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </div>

            {cards.some((c) => hit(c.name)) && (
                <div className="mt-6">
                    <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-gray-900"><LuTriangleAlert size={15} className="text-amber-600" /> Sample cards on the /chemicals page</p>
                    <p className="mb-3 text-xs text-gray-500">The page scaffold&apos;s names and prices (data/divisions/chemicals.js). They are not real Karmo products and cannot be ordered; replace them with the Karmo Adhesive catalogue or hide the section.</p>
                    <TableCard>
                        <table className="w-full">
                            <thead><tr><th className={TH}>Card</th><th className={TH}>Group</th><th className={`${TH} text-right`}>Price shown</th><th className={TH}>Status</th></tr></thead>
                            <tbody>
                                {cards.filter((c) => hit(c.name)).map((c) => (
                                    <tr key={c.key} className={TR}>
                                        <td className={TD}><span className="flex items-center gap-3"><Thumb src={c.image} /><span className="font-medium text-gray-900">{c.name}</span></span></td>
                                        <td className={`${TD} capitalize`}>{c.facts[0]}</td>
                                        <td className={TD}><PriceCell row={{ ...c, priceFor: '' }} /></td>
                                        <td className={TD}><AvailabilityBadge value={c.availability} /></td>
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
