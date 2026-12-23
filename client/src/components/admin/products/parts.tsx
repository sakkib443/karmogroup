/* eslint-disable @next/next/no-img-element */
"use client";

/** Building blocks shared by the admin product pages. */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LuExternalLink, LuInfo, LuPackage, LuCalculator, LuPencil, LuEye, LuLayers } from 'react-icons/lu';
import { Badge, cx, taka, fmtDate, INPUT } from '@/components/admin/ui';
import { useViewRole } from '@/components/admin/viewRole';
import { canOpen } from '@/components/admin/access';
import { useGetCatalogueOrdersQuery, type CatalogueOrderRow } from '@/redux/api/productApi';
import { useGetEditedProductsQuery, useGetProductOverridesQuery } from '@/redux/api/productContentApi';
import { AVAILABILITY, discountOf, editHref, type Availability, type CatalogueRow, type Overrides, type Quote, type SizePreset } from './catalogue';

const A = '/dashboard/admin/products';

/** The tabs over every product page: one per category, then approval. */
export function ProductsTabs() {
    const path = usePathname() || '';
    const { role } = useViewRole();
    const tabs = [
        { name: 'All products', href: A },
        { name: 'Mattress', href: `${A}/mattress` },
        { name: 'Foam', href: `${A}/foam` },
        { name: 'Pillow', href: `${A}/pillow` },
        { name: 'HomeTex', href: `${A}/hometex` },
        { name: 'Chemicals', href: `${A}/chemicals` },
        { name: 'Uploaded', href: `${A}/uploaded` },
        { name: 'Product approval', href: `${A}/moderation` },
    ].filter((t) => canOpen(role, t.href));
    return (
        <nav className="-mx-1 mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-gray-200 px-1" aria-label="Product pages">
            {tabs.map((t) => {
                const on = t.href === A ? path === A : path === t.href || path.startsWith(`${t.href}/`);
                return (
                    <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined}
                        className={cx('-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition',
                            on ? 'border-[var(--color-primary)] text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800')}>
                        {t.name}
                    </Link>
                );
            })}
        </nav>
    );
}

export function Thumb({ src, size = 40 }: { src?: string; size?: number }) {
    return (
        <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-gray-50" style={{ width: size, height: size }}>
            {src ? <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" /> : <LuPackage className="text-gray-300" />}
        </span>
    );
}

export function AvailabilityBadge({ value }: { value: Availability }) {
    const a = AVAILABILITY[value];
    return <span title={a.hint}><Badge tone={a.tone}>{a.label}</Badge></span>;
}

/** ৳ now, crossed-out MRP and the discount, as the product card shows them. */
export function PriceCell({ row, align = 'right' }: { row: Pick<CatalogueRow, 'price' | 'mrp' | 'priceFor'>; align?: 'left' | 'right' }) {
    if (!row.price) return <span className="text-gray-400">—</span>;
    const off = discountOf(row);
    return (
        <span className={cx('block whitespace-nowrap', align === 'right' && 'text-right')}>
            <span className="font-semibold text-gray-900">{taka(row.price)}</span>
            {off > 0 && <span className="ml-1.5 text-xs text-gray-400 line-through">{taka(row.mrp)}</span>}
            {off > 0 && <span className="ml-1 text-xs font-medium text-emerald-600">−{off}%</span>}
            {row.priceFor && row.priceFor !== '—' && <span className="block text-xs text-gray-400">{row.priceFor}</span>}
        </span>
    );
}

export function SiteLink({ href, label = 'View on website' }: { href?: string; label?: string }) {
    if (!href) return null;
    return (
        <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-[var(--color-primary)] hover:underline">
            {label} <LuExternalLink size={12} />
        </a>
    );
}

/** Orders per website product, keyed `division:slug` and `slug`. */
export function useOrderStats() {
    const { data, isLoading, isError } = useGetCatalogueOrdersQuery();
    const map = useMemo(() => {
        const m = new Map<string, CatalogueOrderRow>();
        for (const r of data?.data || []) {
            m.set(`${r.division}:${r.slug}`, r);
            const prev = m.get(r.slug);
            m.set(r.slug, prev ? { ...prev, orders: prev.orders + r.orders, quantity: prev.quantity + r.quantity, value: prev.value + r.value, soldQuantity: prev.soldQuantity + r.soldQuantity, soldValue: prev.soldValue + r.soldValue } : r);
        }
        return m;
    }, [data]);
    const of = (row: Pick<CatalogueRow, 'division' | 'slug'>) => (row.division ? map.get(`${row.division}:${row.slug}`) : undefined);
    return { of, rows: data?.data || [], isLoading, isError };
}

export function OrdersCell({ stat, loading, orderable }: { stat?: CatalogueOrderRow; loading?: boolean; orderable: boolean }) {
    if (!orderable) return <span className="text-gray-300">—</span>;
    if (loading) return <span className="inline-block h-3 w-12 animate-pulse rounded bg-gray-100" />;
    if (!stat) return <span className="text-xs text-gray-400">No orders</span>;
    return (
        <span className="block whitespace-nowrap text-right">
            <span className="font-medium text-gray-900">{stat.quantity.toLocaleString('en-IN')} pcs</span>
            <span className="block text-xs text-gray-400">{taka(stat.value)} · {stat.orders} order{stat.orders === 1 ? '' : 's'}</span>
        </span>
    );
}

/** Orders block for a detail view. */
export function OrdersSummary({ stat, loading }: { stat?: CatalogueOrderRow; loading?: boolean }) {
    const cells = [
        ['Orders', stat ? stat.orders.toLocaleString('en-IN') : '0'],
        ['Pieces ordered', stat ? stat.quantity.toLocaleString('en-IN') : '0'],
        ['Order value', taka(stat?.value || 0)],
        ['Sold (confirmed on)', `${(stat?.soldQuantity || 0).toLocaleString('en-IN')} pcs · ${taka(stat?.soldValue || 0)}`],
        ['Last ordered', stat?.lastOrderedAt ? fmtDate(stat.lastOrderedAt) : '—'],
    ];
    return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {cells.map(([k, v]) => (
                <div key={k} className="rounded-md border border-gray-200 bg-gray-50/60 px-3 py-2">
                    <p className="text-[11px] text-gray-500">{k}</p>
                    <p className="mt-0.5 text-sm font-semibold text-gray-900">{loading ? '…' : v}</p>
                </div>
            ))}
        </div>
    );
}

/** Says where a field is changed. */
export function ReadOnlyNote({ children }: { children?: React.ReactNode }) {
    return (
        <div className="mb-5 flex items-start gap-2.5 rounded-md border border-sky-100 bg-sky-50/60 px-3.5 py-2.5 text-[13px] text-sky-900">
            <LuInfo size={16} className="mt-0.5 shrink-0 text-sky-600" />
            <p>{children || <>These are the website&apos;s own products, with the same prices the product page and the order check use. Click a product to edit its details page — name, pictures, video, text, sizes and prices — with a live preview beside it. A saved edit shows on the website at once; <b>Reset to original</b> takes it back.</>}</p>
        </div>
    );
}

/**
 * The saved product edits, for the list pages: the map laid over the code's products (so the
 * rows show the edited price) and who edited what, for the "Edited" badge.
 */
export function useProductEdits() {
    const { data, isLoading } = useGetProductOverridesQuery();
    const list = useGetEditedProductsQuery();
    const overrides: Overrides = useMemo(() => data?.data || {}, [data]);
    const byKey = useMemo(() => new Map((list.data?.data || []).map((e) => [`${e.category}/${e.slug}`, e])), [list.data]);
    return { overrides, isLoading, edited: (category: string, slug: string) => byKey.get(`${category}/${slug}`) };
}

/** "Edited" with who saved it and when, on a list row. */
export function EditedBadge({ info }: { info?: { updatedAt?: string; updatedBy?: { name?: string } } }) {
    if (!info) return null;
    return (
        <span title={`Edited${info.updatedBy?.name ? ` by ${info.updatedBy.name}` : ''}${info.updatedAt ? ` · ${fmtDate(info.updatedAt)}` : ''}`}>
            <Badge tone="amber">Edited</Badge>
        </span>
    );
}

/** Opens the product's editor (view-only for a manager). */
export function EditLink({ category, slug, canEdit = true }: { category: string; slug: string; canEdit?: boolean }) {
    return (
        <Link href={editHref(category, slug)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-gray-300 hover:bg-gray-50">
            {canEdit ? <><LuPencil size={12} /> Edit</> : <><LuEye size={12} /> View</>}
        </Link>
    );
}

/**
 * "All <category> pages": the bands every details page of the category shares (promise strip,
 * layers, firmness, order & contact…), edited once for all of them, with a live preview.
 */
export function AllPagesLink({ category, label }: { category: string; label: string }) {
    const edits = useProductEdits();
    const canEdit = useCanEditProducts();
    return (
        <Link href={editHref(category, 'all')} title="The bands every details page of this category shares: change them once for all"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 shadow-sm hover:border-gray-300 hover:bg-gray-50">
            {canEdit ? <LuLayers size={15} /> : <LuEye size={15} />} {label}
            <EditedBadge info={edits.edited(category, 'all')} />
        </Link>
    );
}

/** Super admin and admin edit products; everyone else who can open the page only looks. */
export function useCanEditProducts() {
    const { role } = useViewRole();
    return role === 'superadmin' || role === 'admin';
}

export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
    return (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {rows.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => (
                <div key={k} className="flex gap-3 border-b border-gray-100 py-1.5">
                    <dt className="w-36 shrink-0 text-gray-500">{k}</dt>
                    <dd className="min-w-0 text-gray-900">{v}</dd>
                </div>
            ))}
        </dl>
    );
}

export function Gallery({ images }: { images: string[] }) {
    const list = [...new Set(images.filter(Boolean))];
    const [at, setAt] = useState(0);
    if (!list.length) return null;
    return (
        <div>
            <div className="aspect-[4/3] overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                <img src={list[Math.min(at, list.length - 1)]} alt="" className="h-full w-full object-contain" />
            </div>
            {list.length > 1 && (
                <div className="mt-2 flex gap-1.5 overflow-x-auto">
                    {list.map((src, i) => (
                        <button key={src} type="button" onClick={() => setAt(i)} className={cx('h-12 w-12 shrink-0 overflow-hidden rounded-md border', i === at ? 'border-[var(--color-primary)]' : 'border-gray-200')}>
                            <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

/**
 * Price of every preset size at every height, worked out with the website's own function.
 * `order` is how the size is read: mattress width × length, foam length × width.
 */
export function PriceGrid({ sizes, heights, quote, order }: {
    sizes: SizePreset[]; heights: number[]; quote: (d: { width: number; length: number; height: number }) => Quote; order: 'wl' | 'lw';
}) {
    if (!sizes.length) return <p className="text-sm text-gray-500">No size calculator: one price whatever the size.</p>;
    return (
        <div className="overflow-x-auto rounded-md border border-gray-200">
            <table className="w-full text-sm">
                <thead className="bg-gray-50">
                    <tr>
                        <th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-gray-900">Size (inch)</th>
                        {heights.map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 text-right font-semibold text-gray-900">{h}″ high</th>)}
                    </tr>
                </thead>
                <tbody>
                    {sizes.map((s) => (
                        <tr key={s.id} className="border-t border-gray-100">
                            <td className="whitespace-nowrap px-3 py-2 text-gray-700">
                                <span className="font-medium text-gray-900">{s.note}</span>{' '}
                                <span className="text-gray-500">{order === 'wl' ? `${s.w}×${s.l}` : `${s.l}×${s.w}`}</span>
                            </td>
                            {heights.map((h) => {
                                const q = quote({ width: s.w, length: s.l, height: h });
                                return (
                                    <td key={h} className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                                        {q.ok ? <>
                                            <span className="font-medium text-gray-900">{taka(q.total)}</span>
                                            {q.base > q.total && <span className="block text-[11px] text-gray-400 line-through">{taka(q.base)}</span>}
                                        </> : <span className="text-gray-300">—</span>}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** Type a custom size and see the website's price for it (nothing is saved). */
export function PriceChecker({ quote, heights, start, order }: {
    quote: (d: { width: number; length: number; height: number }) => Quote; heights: number[];
    start: { width: number; length: number; height: number }; order: 'wl' | 'lw';
}) {
    const [d, setD] = useState({ width: String(start.width), length: String(start.length), height: String(start.height) });
    const n = { width: Number(d.width) || 0, length: Number(d.length) || 0, height: Number(d.height) || 0 };
    const q = quote(n);
    const field = (k: 'width' | 'length' | 'height', label: string) => (
        <label className="block">
            <span className="mb-1 block text-xs text-gray-500">{label}</span>
            {k === 'height' && heights.length <= 3 ? (
                <select value={d.height} onChange={(e) => setD({ ...d, height: e.target.value })} className={cx(INPUT, 'h-9 rounded-md')}>
                    {heights.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
            ) : (
                <input type="number" min={1} inputMode="decimal" value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} className={cx(INPUT, 'h-9 rounded-md')} />
            )}
        </label>
    );
    const first = order === 'wl' ? field('width', 'Width (inch)') : field('length', 'Length (inch)');
    const second = order === 'wl' ? field('length', 'Length (inch)') : field('width', 'Width (inch)');
    return (
        <div className="rounded-md border border-gray-200 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-gray-900"><LuCalculator size={15} className="text-gray-400" /> Price check for a custom size</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {first}{second}{field('height', heights.length > 1 ? `Height (${heights[0]}–${heights[heights.length - 1]})` : 'Height (inch)')}
                <div className="col-span-3 flex items-end sm:col-span-1">
                    <p className="text-sm">
                        {q.ok ? <>
                            <span className="text-lg font-semibold text-gray-900">{taka(q.total)}</span>
                            {q.base > q.total && <span className="ml-1.5 text-xs text-gray-400 line-through">{taka(q.base)}</span>}
                        </> : <span className="text-gray-400">No price for this size</span>}
                    </p>
                </div>
            </div>
            <p className="mt-2 text-xs text-gray-400">The same sum the product page and the order check do. Nothing is saved.</p>
        </div>
    );
}

/** Small light count card for a page's top row. */
export function MiniCount({ label, value, hint, active, onClick }: { label: string; value: React.ReactNode; hint?: string; active?: boolean; onClick?: () => void }) {
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag type={onClick ? 'button' : undefined} onClick={onClick}
            className={cx('rounded-md border bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition',
                active ? 'border-[var(--color-primary)] shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.10)]' : 'border-gray-200', onClick && !active && 'hover:border-gray-300')}>
            <p className="text-[13px] text-gray-500">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900">{value}</p>
            {hint && <p className="mt-0.5 text-xs text-gray-400">{hint}</p>}
        </Tag>
    );
}

/**
 * The product to open from `?open=<slug>` (links from All products), and a setter that keeps
 * the address in step so a detail view can be shared or reloaded.
 */
export function useOpenParam(): [string, (slug: string) => void] {
    const [open, setOpenState] = useState('');
    useEffect(() => {
        const v = new URLSearchParams(window.location.search).get('open') || '';
        // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the address after mount
        if (v) setOpenState(v);
    }, []);
    const setOpen = (slug: string) => {
        setOpenState(slug);
        const url = new URL(window.location.href);
        if (slug) url.searchParams.set('open', slug); else url.searchParams.delete('open');
        window.history.replaceState(null, '', url.toString());
    };
    return [open, setOpen];
}

export function DetailButton({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className="whitespace-nowrap rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-gray-300 hover:bg-gray-50">
            Details
        </button>
    );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
    return (
        <section className="mt-5 first:mt-0">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
                {aside}
            </div>
            {children}
        </section>
    );
}

/** Rule notes as the product page lists them. */
export function Notes({ items }: { items?: string[] }) {
    if (!items?.length) return null;
    return (
        <ul className="list-disc space-y-0.5 pl-5 text-sm text-gray-600">
            {items.map((n) => <li key={n}>{n}</li>)}
        </ul>
    );
}
