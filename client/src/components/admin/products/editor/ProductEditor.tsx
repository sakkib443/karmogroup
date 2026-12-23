/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * Admin → Products → edit one product. Left: every part of its details page, section by
 * section. Right: the real details page in an <iframe> (?productPreview=1) that updates as you
 * type — before anything is saved (postMessage to useLiveProduct on the page).
 *
 * Save stores only what differs from the original (backend /api/products/content) and the
 * website shows it at once: page, category card and the checkout price. "Reset to original"
 * drops the edit; "Discard" throws away the unsaved changes. Managers can look, not change.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
    LuChevronLeft, LuMonitor, LuTablet, LuSmartphone, LuExternalLink, LuRefreshCw, LuEye, LuPencil, LuChevronDown,
    LuRotateCcw, LuSave, LuUndo2, LuTriangleAlert, LuLock, LuHistory,
} from 'react-icons/lu';
import { deepMerge } from '@/cms/core';
import { ALL_PAGES, applyProductOverride, overrideKey, withPillowSizePrices } from '@/components/karmo/product/productOverrides';
import { footwearContent } from '@/data/divisions/foamFootwear';
import { pricingRuleOf, quoteFoamPiece, quoteFoamUnit, quoteMattressUnit, hasFoamParts } from '@/components/karmo/product/catalogueQuote';
import { useGetProductContentQuery, useGetProductOverridesQuery, useResetProductContentMutation, useSaveProductContentMutation } from '@/redux/api/productContentApi';
import { Badge, Btn, cx, fmtDateTime, taka } from '@/components/admin/ui';
import { PriceGrid, useCanEditProducts } from '../parts';
import { heightsOf, type Quote } from '../catalogue';
import { Fields } from './fields';
import { diffProduct, editorProduct, getAt, problemsOf, type EditorProduct } from './schema';

const DEVICES = {
    desktop: { width: 1440, icon: LuMonitor, label: 'Desktop' },
    tablet: { width: 834, icon: LuTablet, label: 'Tablet' },
    mobile: { width: 390, icon: LuSmartphone, label: 'Mobile' },
} as const;
type Device = keyof typeof DEVICES;

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? {}));
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
const apiError = (e: unknown, fallback: string) => (e as { data?: { message?: string } })?.data?.message || fallback;
const CATEGORY_PAGE: Record<string, string> = { mattress: 'mattress', foam: 'foam', pillow: 'pillow', comforter: 'hometex', chemicals: 'chemicals' };
const backHref = (ep: EditorProduct) => `/dashboard/admin/products/${CATEGORY_PAGE[ep.category]}${ep.kind === 'footwear' ? `?open=${footwearContent.range[0]?.id || ''}` : ''}`;
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);

function revalidateSite() {
    let token = '';
    try { token = localStorage.getItem('token') || ''; } catch { /* none */ }
    return fetch('/api/product-revalidate', { method: 'POST', headers: { authorization: `Bearer ${token}` } }).catch(() => null);
}

export default function ProductEditor({ category, slug }: { category: string; slug: string }) {
    const ep = useMemo(() => editorProduct(category, slug), [category, slug]);
    if (!ep) {
        return (
            <div className="rounded-md border border-gray-200 bg-white p-10 text-center">
                <p className="text-sm text-gray-500">This product is not on the website (or cannot be edited here yet).</p>
                <Link href="/dashboard/admin/products" className="mt-3 inline-block text-sm font-medium text-[var(--color-primary)]">Back to products</Link>
            </div>
        );
    }
    return <Editor key={`${category}/${slug}`} ep={ep} />;
}

function Editor({ ep }: { ep: EditorProduct }) {
    const canEdit = useCanEditProducts();
    const { data, isLoading, isError } = useGetProductContentQuery({ category: ep.category, slug: ep.slug }, { refetchOnMountOrArgChange: true });
    /* Every saved edit: the category's shared bands (laid under this product) and, for the preview, the other products' own edits. */
    const all = useGetProductOverridesQuery(undefined, { refetchOnMountOrArgChange: true });
    const overrides: Record<string, any> = useMemo(() => all.data?.data || {}, [all.data]);
    const [saveContent, { isLoading: saving }] = useSaveProductContentMutation();
    const [resetContent, { isLoading: resetting }] = useResetProductContentMutation();

    const [saved, setSaved] = useState<Record<string, any>>({});
    const [draft, setDraft] = useState<any>(() => clone(ep.original));
    const [meta, setMeta] = useState<{ at?: string | null; by?: string; versions: number }>({ versions: 0 });
    const [loaded, setLoaded] = useState(false);
    const [openKey, setOpenKey] = useState<string | null>(ep.sections[0]?.key || null);
    const [device, setDevice] = useState<Device>('desktop');
    const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
    const [offer, setOffer] = useState<'set' | 'combo'>('set');
    const [frameKey, setFrameKey] = useState(0);
    /* "All <category> pages": which product's page the preview shows. */
    const [previewSlug, setPreviewSlug] = useState(ep.previews?.[0]?.slug || ep.base.slug);
    /* The category's shared bands when the editor opened (a product's own band edits go over them). */
    const [catBands, setCatBands] = useState<Record<string, any> | null>(null);

    // Load what is saved once — the editor owns the form after that.
    const d = data?.data;
    const ready = Boolean(d) && (!ep.bands || all.isSuccess || all.isError);
    if (d && ready && !loaded) {
        setLoaded(true);
        const ov = clone(d.override || {});
        const cb = ep.bands ? overrides[overrideKey(ep.category, ALL_PAGES)]?.bands : null;
        const start = isObj(cb) && Object.keys(cb).length ? deepMerge(clone(ep.original), { bands: clone(cb) }) : clone(ep.original);
        setCatBands(isObj(cb) && Object.keys(cb).length ? clone(cb) : null);
        setSaved(ov);
        setDraft(deepMerge(start, ov));
        setMeta({ at: d.updatedAt, by: d.updatedBy?.name, versions: d.versions?.length || 0 });
    }

    /* What "original" means in the form: the code's product, with the category's shared bands for a product. */
    const original = useMemo(() => (catBands ? deepMerge(clone(ep.original), { bands: clone(catBands) }) : ep.original), [ep.original, catBands]);
    const override = useMemo(() => diffProduct(original, draft), [original, draft]);
    const dirty = !same(override, saved);
    const edited = Object.keys(saved).length > 0;
    const choice = ep.previews?.find((c) => c.slug === previewSlug) || null;
    const previewPath = choice?.path || ep.path;
    const previewBase = choice?.base || ep.base;
    const preview = useMemo(() => {
        if (ep.kind === 'all') {
            // The chosen page as the website would show it with this category edit: shared bands, then that product's own saved edit.
            const shared = applyProductOverride(previewBase, { bands: override.bands || {} });
            return applyProductOverride(shared, overrides[overrideKey(ep.category, previewBase.slug)]);
        }
        const base = catBands ? applyProductOverride(ep.base, { bands: catBands }) : ep.base;
        const page = applyProductOverride(base, override);
        // A pillow's size chips show each size's price, this one's as it is being typed.
        return ep.category === 'pillow' ? withPillowSizePrices(page, { ...overrides, [overrideKey('pillow', ep.slug)]: override }) : page;
    }, [ep, previewBase, override, overrides, catBands]);
    const problems = useMemo(() => problemsOf(override, draft), [override, draft]);

    // Leaving with unsaved changes? Ask first.
    const dirtyRef = useRef(dirty);
    useEffect(() => { dirtyRef.current = dirty; }, [dirty]);
    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = ''; } };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    /* ── Live preview ── */
    const frame = useRef<HTMLIFrameElement>(null);
    const latest = useRef(preview);
    useEffect(() => { latest.current = preview; }, [preview]);
    const frameSlug = previewBase.slug;
    const post = useCallback((product: any) => {
        frame.current?.contentWindow?.postMessage({ type: 'karmo-product:data', slug: frameSlug, product }, window.location.origin);
    }, [frameSlug]);
    useEffect(() => {
        const onMessage = (e: MessageEvent) => {
            if (e.origin !== window.location.origin) return;
            if (e.data?.type === 'karmo-product:ready' && e.data.slug === frameSlug) post(latest.current);
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [frameSlug, post]);
    useEffect(() => {
        const t = setTimeout(() => post(preview), 150);
        return () => clearTimeout(t);
    }, [preview, post]);

    const stage = useRef<HTMLDivElement>(null);
    const [box, setBox] = useState({ w: 0, h: 0 });
    useEffect(() => {
        const el = stage.current;
        if (!el) return;
        const ro = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const devWidth = DEVICES[device].width;
    const scale = box.w ? Math.min(1, box.w / devWidth) : 1;
    const [pathOnly, hash] = previewPath.split('#');
    const frameSrc = `${pathOnly}?productPreview=1${previewBase.offers && offer === 'combo' ? '&offer=combo' : ''}${hash ? `#${hash}` : ''}`;

    /* ── Save, reset, discard ── */
    const save = async () => {
        if (problems.length) { toast.error(problems[0]); return; }
        try {
            const res = await saveContent({ category: ep.category, slug: ep.slug, override }).unwrap();
            setSaved(clone(override));
            setMeta({ at: res.data?.updatedAt, by: res.data?.updatedBy?.name, versions: res.data?.versions?.length || 0 });
            await revalidateSite();
            toast.success('Saved — the website shows it now');
        } catch (e) {
            toast.error(apiError(e, 'Could not save'));
        }
    };
    const reset = async () => {
        if (!window.confirm(`Put “${ep.title}” back to the original? Every saved change to this product is dropped (the last ones are kept in history).`)) return;
        try {
            const res = await resetContent({ category: ep.category, slug: ep.slug }).unwrap();
            setSaved({});
            setDraft(clone(original));
            setMeta({ at: res.data?.updatedAt, by: res.data?.updatedBy?.name, versions: res.data?.versions?.length || 0 });
            await revalidateSite();
            toast.success('Back to the original product');
        } catch (e) {
            toast.error(apiError(e, 'Could not reset'));
        }
    };
    const discard = () => {
        if (!window.confirm('Throw away the changes you have not saved?')) return;
        setDraft(deepMerge(clone(original), clone(saved)));
    };

    const status = !canEdit ? { text: 'View only — a super admin or admin can change products', tone: 'text-gray-500' }
        : dirty ? { text: 'Unsaved changes — the website does not show them yet', tone: 'text-amber-600' }
            : edited ? { text: `Edited${meta.at ? ` · saved ${fmtDateTime(meta.at)}` : ''}${meta.by ? ` by ${meta.by}` : ''}`, tone: 'text-emerald-700' }
                : { text: 'Original — as the website was built', tone: 'text-gray-500' };

    const sectionEdited = (fields: { path: string }[]) => fields.some((f) => getAt(override, f.path) !== undefined);

    return (
        <div className="flex h-[calc(100vh-7.5rem)] min-h-[620px] flex-col">
            {/* Top bar */}
            <div className="mb-3 flex flex-wrap items-center gap-3">
                <Link href={backHref(ep)} className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50" aria-label="Back to the list">
                    <LuChevronLeft size={18} />
                </Link>
                <div className="min-w-0">
                    <h1 className="flex items-center gap-2 truncate text-lg font-semibold text-gray-900">
                        {ep.title}
                        {edited ? <Badge tone="amber">Edited</Badge> : null}
                        {!canEdit ? <Badge tone="gray"><LuLock size={11} className="mr-1 inline" />View only</Badge> : null}
                    </h1>
                    <p className={cx('truncate text-xs', status.tone)}>{status.text}</p>
                </div>

                <div className="ml-auto flex flex-wrap items-center gap-2">
                    {ep.previews ? (
                        <select value={previewSlug} onChange={(e) => setPreviewSlug(e.target.value)} title="Which page to preview"
                            className="h-9 max-w-[220px] rounded-md border border-gray-200 bg-white px-2 text-sm text-gray-700">
                            {ep.previews.map((c) => <option key={c.slug} value={c.slug}>Preview: {c.title}</option>)}
                        </select>
                    ) : null}
                    {previewBase.offers ? (
                        <div className="inline-flex rounded-md bg-gray-100 p-0.5" title="Which page to preview">
                            {(['set', 'combo'] as const).map((o) => (
                                <button key={o} type="button" onClick={() => setOffer(o)} className={cx('rounded px-2.5 py-1 text-xs font-medium', offer === o ? 'bg-white shadow-sm' : 'text-gray-500')}>
                                    {o === 'set' ? 'Set Foam' : 'Combo offer'}
                                </button>
                            ))}
                        </div>
                    ) : null}
                    <div className="hidden rounded-md bg-gray-100 p-0.5 md:inline-flex">
                        {(Object.keys(DEVICES) as Device[]).map((k) => {
                            const D = DEVICES[k];
                            return (
                                <button key={k} type="button" onClick={() => setDevice(k)} title={D.label}
                                    className={cx('inline-flex h-8 w-9 items-center justify-center rounded transition', device === k ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800')}>
                                    <D.icon size={16} />
                                </button>
                            );
                        })}
                    </div>
                    <button type="button" onClick={() => setFrameKey((k) => k + 1)} title="Reload preview" className="hidden h-9 w-9 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 md:inline-flex">
                        <LuRefreshCw size={15} />
                    </button>
                    <a href={previewPath} target="_blank" rel="noreferrer" title="Open the live page" className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50">
                        <LuExternalLink size={15} />
                    </a>
                    {canEdit ? (
                        <>
                            {dirty ? <Btn icon={<LuUndo2 size={15} />} onClick={discard}>Discard</Btn> : null}
                            {edited ? <Btn icon={<LuRotateCcw size={15} />} onClick={reset} disabled={resetting}>Reset to original</Btn> : null}
                            <Btn variant="primary" icon={<LuSave size={15} />} onClick={save} disabled={saving || !dirty || !loaded}>
                                {saving ? 'Saving…' : 'Save'}
                            </Btn>
                        </>
                    ) : null}
                </div>
            </div>

            {problems.length && dirty ? (
                <div className="mb-3 flex items-start gap-2 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <LuTriangleAlert size={14} className="mt-0.5 shrink-0" />
                    <span>Fix before saving: {problems.slice(0, 3).join(' · ')}{problems.length > 3 ? ` · and ${problems.length - 3} more` : ''}</span>
                </div>
            ) : null}

            {/* Phones: switch between the form and the preview */}
            <div className="mb-3 inline-flex self-start rounded-md bg-gray-100 p-0.5 lg:hidden">
                {(['edit', 'preview'] as const).map((v) => (
                    <button key={v} type="button" onClick={() => setMobileView(v)}
                        className={cx('inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium', mobileView === v ? 'bg-white shadow-sm' : 'text-gray-500')}>
                        {v === 'edit' ? <><LuPencil size={14} /> Edit</> : <><LuEye size={14} /> Preview</>}
                    </button>
                ))}
            </div>

            <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[440px_minmax(0,1fr)]">
                {/* Sections */}
                <div className={cx('min-h-0 overflow-y-auto pr-1', mobileView === 'preview' && 'hidden lg:block')}>
                    {isLoading || (!loaded && !isError) ? (
                        <div className="space-y-2.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-md bg-gray-100" />)}</div>
                    ) : isError ? (
                        <p className="rounded-md border border-red-100 bg-red-50 p-6 text-center text-sm text-red-600">Could not load this product&apos;s saved edits. Is the server running?</p>
                    ) : (
                        <div className="space-y-2.5 pb-6">
                            {ep.sections.map((s) => {
                                const open = openKey === s.key;
                                const changed = sectionEdited(s.fields);
                                return (
                                    <div key={s.key} className={cx('rounded-md border bg-white shadow-sm transition', open ? 'border-gray-300' : 'border-gray-200')}>
                                        <button type="button" onClick={() => setOpenKey(open ? null : s.key)} className="flex w-full items-center gap-2 px-4 py-3 text-left">
                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-center gap-2 text-[15px] font-semibold text-gray-900">
                                                    {s.label}
                                                    {changed ? <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">Edited</span> : null}
                                                </span>
                                                {s.description ? <span className="mt-0.5 block truncate text-xs text-gray-500">{s.description}</span> : null}
                                            </span>
                                            <LuChevronDown size={16} className={cx('shrink-0 text-gray-400 transition', open && 'rotate-180')} />
                                        </button>
                                        {open ? (
                                            <div className="border-t border-gray-100 px-4 pb-4 pt-4">
                                                <Fields fields={s.fields} value={draft} defaults={original} product={draft} disabled={!canEdit} onChange={setDraft} />
                                                {s.key === 'price' ? <PricePreview ep={ep} product={preview} /> : null}
                                            </div>
                                        ) : null}
                                    </div>
                                );
                            })}
                            <p className="flex items-start gap-1.5 px-1 pt-2 text-xs text-gray-400">
                                <LuHistory size={13} className="mt-0.5 shrink-0" />
                                The preview shows your changes straight away; the website changes only when you press Save.
                                {meta.versions ? ` ${meta.versions} earlier version${meta.versions > 1 ? 's' : ''} kept.` : ''}
                            </p>
                        </div>
                    )}
                </div>

                {/* Preview */}
                <div className={cx('min-h-0 overflow-hidden rounded-md border border-gray-200 bg-[#e9ebee]', mobileView === 'edit' && 'hidden lg:block')}>
                    <div ref={stage} className="relative h-full w-full overflow-hidden">
                        {box.w > 0 ? (
                            <div className="absolute top-0" style={{ left: Math.max(0, (box.w - devWidth * scale) / 2), width: devWidth * scale, height: box.h }}>
                                <iframe
                                    key={`${frameSrc}-${frameKey}`}
                                    ref={frame}
                                    title={`${choice?.title || ep.title} preview`}
                                    src={frameSrc}
                                    className="origin-top-left border-0 bg-white"
                                    style={{ width: devWidth, height: box.h / scale, transform: `scale(${scale})` }}
                                />
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
}

/** The prices the edited product charges, worked out live with the website's own sums. */
function PricePreview({ ep, product }: { ep: EditorProduct; product: any }) {
    if (ep.kind === 'soon' || ep.kind === 'all' || ep.kind === 'chemical' || ep.kind === 'offers' || ep.kind === 'footwear') return null;
    if (ep.category === 'pillow' || ep.category === 'comforter') {
        return (
            <p className="mt-4 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
                The page, the card and the checkout charge <b>{taka(Number(product.price) || 0)}</b>
                {Number(product.mrp) > Number(product.price) ? <> (MRP {taka(Number(product.mrp))})</> : null}.
            </p>
        );
    }
    const rule = pricingRuleOf(product);
    const isFoam = ep.category === 'foam';
    const quote = (d: { width: number; length: number; height: number }) => (isFoam ? quoteFoamUnit(product, d) : quoteMattressUnit(product, d)) as Quote;
    const sizes = (product.sizes || []).filter((s: any) => s.id !== 'custom' && s.w > 0 && s.l > 0);
    const heights = heightsOf(rule, product.defaultHeight || 4);
    const pieces = isFoam && hasFoamParts(product) ? (['sit_pc', 'back_pc'] as const).map((id) => ({ id, total: (quoteFoamPiece(product, id) as Quote).total })) : [];
    return (
        <div className="mt-5 space-y-3">
            <p className="text-[13px] font-medium text-gray-700">Price the page and the checkout charge{rule ? ` · ${rule.notes?.[0] || ''}` : ''}</p>
            {rule ? <PriceGrid sizes={sizes} heights={heights.length > 12 ? heights.filter((_, i) => i % 2 === 0) : heights} quote={quote} order={isFoam ? 'lw' : 'wl'} />
                : <p className="text-sm text-gray-700">One price: <b>{taka((quote({ width: 0, length: 0, height: 0 }) as Quote).total)}</b></p>}
            {pieces.length ? (
                <div className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
                    Single pieces: sit <b>{pieces[0].total > 0 ? taka(pieces[0].total) : "on call"}</b> · back <b>{pieces[1].total > 0 ? taka(pieces[1].total) : "on call"}</b>
                    {pieces.some((p) => !(p.total > 0)) ? (
                        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-700"><LuTriangleAlert size={13} className="mt-0.5 shrink-0" /> No price yet, so the page says "Price on call" for a single piece. It sells online once the real piece prices are in.</p>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
