/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

/**
 * The form fields of Admin → Products → edit. Each field reads its value from the product
 * at its path ("offers.set.title", "catalogue.technical"…) and hands back a new value; the
 * editor keeps the product. Pictures and videos: type a file path from the website's public
 * folder, or Choose / Upload — an upload goes to the media library (database, GridFS) and is
 * saved as /api/media/<id>.
 */
import React, { useState } from 'react';
import { LuChevronDown, LuChevronUp, LuCopy, LuTrash2, LuPlus, LuImage, LuVideo, LuRotateCcw, LuInfo } from 'react-icons/lu';
import { resolveMedia } from '@/cms/core';
import { cx } from '@/components/admin/ui';
import MediaLibrary from '@/components/admin/cms/MediaLibrary';
import type { MediaItem } from '@/redux/api/cmsApi';
import { getAt, setAt, type FieldDef } from './schema';

const INPUT = 'h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10 disabled:bg-gray-50 disabled:text-gray-500';
const SMALL_BTN = 'inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50';
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const src = (v?: string) => (v ? (resolveMedia(v) as string) : '');
const isVideo = (v?: string) => /\.(mp4|webm)(\?|$)/i.test(v || '');

/* ─── Picture / video path ──────────────────────────────── */

function MediaPath({ value, onChange, kind, disabled }: { value: any; onChange: (v: string) => void; kind: 'image' | 'video'; disabled?: boolean }) {
    const [open, setOpen] = useState(false);
    const v = typeof value === 'string' ? value : '';
    const showVideo = kind === 'video' || isVideo(v);
    return (
        <div className="flex items-start gap-2.5">
            <span className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-gray-50">
                {v ? (showVideo ? <video src={src(v)} muted className="h-full w-full object-cover" /> : <img src={src(v)} alt="" className="h-full w-full object-cover" />)
                    : kind === 'video' ? <LuVideo className="text-gray-300" /> : <LuImage className="text-gray-300" />}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
                <input className={INPUT} value={v} disabled={disabled} placeholder={kind === 'video' ? '/products/videos/…mp4' : '/products/…webp'} onChange={(e) => onChange(e.target.value)} />
                {!disabled && (
                    <button type="button" className={SMALL_BTN} onClick={() => setOpen(true)}>
                        {kind === 'video' ? <LuVideo size={13} /> : <LuImage size={13} />} Choose or upload
                    </button>
                )}
                {v.startsWith('/api/media/') ? <p className="text-[11px] text-emerald-700">Stored in the database (media library)</p> : null}
            </div>
            {open && <MediaLibrary open kind={kind} onClose={() => setOpen(false)} onPick={(m: MediaItem) => { onChange(m.url); setOpen(false); }} />}
        </div>
    );
}

/* ─── Lists ─────────────────────────────────────────────── */

function ListField({ def, value, onChange, disabled, product }: { def: FieldDef; value: any; onChange: (v: any) => void; disabled?: boolean; product: any }) {
    const items: any[] = Array.isArray(value) ? value : [];
    const [open, setOpen] = useState<number | null>(null);
    const simple = def.type === 'strings' || def.type === 'images' || def.type === 'videos';
    const move = (i: number, d: number) => {
        const next = [...items];
        const j = i + d;
        if (j < 0 || j >= next.length) return;
        [next[i], next[j]] = [next[j], next[i]];
        onChange(next);
    };
    const add = () => {
        const blank = simple ? '' : JSON.parse(JSON.stringify(def.newItem ?? Object.fromEntries((def.fields || []).map((f) => [f.path, f.type === 'number' ? 0 : '']))));
        onChange([...items, blank]);
        if (!simple) setOpen(items.length);
    };
    const label = (it: any, i: number) => (def.itemLabel ? def.itemLabel(it, i) : typeof it === 'string' ? it : it?.title || it?.label || it?.heading || it?.name || `Item ${i + 1}`);
    return (
        <div className="space-y-1.5">
            {items.map((it, i) => (
                <div key={i} className="rounded-md border border-gray-200 bg-white">
                    <div className="flex items-center gap-1 px-2 py-1.5">
                        {simple ? (
                            <div className="min-w-0 flex-1">
                                {def.type === 'strings'
                                    ? <input className={INPUT} value={it ?? ''} disabled={disabled} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} />
                                    : <MediaPath value={it} kind={def.type === 'videos' ? 'video' : 'image'} disabled={disabled} onChange={(n) => onChange(items.map((x, k) => (k === i ? n : x)))} />}
                            </div>
                        ) : (
                            <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm text-gray-800">
                                {def.thumb && getAt(it, def.thumb) ? <img src={src(getAt(it, def.thumb))} alt="" className="h-7 w-9 shrink-0 rounded object-cover" /> : null}
                                <span className="truncate">{label(it, i)}</span>
                            </button>
                        )}
                        {!disabled && !def.fixed && (
                            <span className="flex shrink-0 items-center">
                                <button type="button" title="Up" onClick={() => move(i, -1)} className="p-1 text-gray-400 hover:text-gray-700"><LuChevronUp size={14} /></button>
                                <button type="button" title="Down" onClick={() => move(i, 1)} className="p-1 text-gray-400 hover:text-gray-700"><LuChevronDown size={14} /></button>
                                <button type="button" title="Copy" onClick={() => onChange([...items.slice(0, i + 1), JSON.parse(JSON.stringify(it)), ...items.slice(i + 1)])} className="p-1 text-gray-400 hover:text-gray-700"><LuCopy size={13} /></button>
                                <button type="button" title="Remove" onClick={() => onChange(items.filter((_, k) => k !== i))} className="p-1 text-gray-400 hover:text-red-600"><LuTrash2 size={13} /></button>
                            </span>
                        )}
                    </div>
                    {!simple && open === i ? (
                        <div className="border-t border-gray-100 p-3">
                            <Fields fields={def.fields || []} value={it} onChange={(n) => onChange(items.map((x, k) => (k === i ? n : x)))} disabled={disabled} product={product} />
                        </div>
                    ) : null}
                </div>
            ))}
            {!disabled && !def.fixed && (
                <button type="button" onClick={add} className={SMALL_BTN}><LuPlus size={13} /> Add {def.addLabel || 'one'}</button>
            )}
        </div>
    );
}

/* ─── One field ─────────────────────────────────────────── */

function Field({ def, value, onChange, disabled, product }: { def: FieldDef; value: any; onChange: (v: any) => void; disabled?: boolean; product: any }) {
    switch (def.type) {
        case 'text':
            return <input className={INPUT} value={value ?? ''} disabled={disabled} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} />;
        case 'textarea':
            return <textarea className={cx(INPUT, 'h-auto min-h-[76px] py-2 leading-relaxed')} rows={def.rows || 3} value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
        case 'number':
            return (
                <div className="flex items-center gap-2">
                    {def.prefix ? <span className="text-sm text-gray-500">{def.prefix}</span> : null}
                    <input type="number" inputMode="decimal" min={0} step={def.step || 1} className={INPUT} disabled={disabled} placeholder={def.placeholder}
                        value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
                    {def.unit ? <span className="whitespace-nowrap text-xs text-gray-500">{def.unit}</span> : null}
                </div>
            );
        case 'numbers':
            return <input className={INPUT} disabled={disabled} placeholder="8, 10" value={Array.isArray(value) ? value.join(', ') : ''}
                onChange={(e) => onChange(e.target.value.split(/[,\s]+/).filter(Boolean).map(Number))} />;
        case 'toggle':
            return (
                <button type="button" disabled={disabled} onClick={() => onChange(!value)} aria-pressed={Boolean(value)}
                    className={cx('relative inline-flex h-6 w-11 items-center rounded-full transition', value ? 'bg-[var(--color-primary)]' : 'bg-gray-200')}>
                    <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition', value ? 'translate-x-5' : 'translate-x-0.5')} />
                </button>
            );
        case 'select':
            return (
                <select className={INPUT} value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
                    {(def.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            );
        case 'image':
        case 'video':
            return <MediaPath value={value} kind={def.type} disabled={disabled} onChange={onChange} />;
        case 'group':
            return (
                <div className="rounded-md border border-gray-100 bg-gray-50/60 p-3">
                    <Fields fields={def.fields || []} value={value || {}} onChange={onChange} disabled={disabled} product={product} />
                </div>
            );
        case 'list':
        case 'strings':
        case 'images':
        case 'videos':
            return <ListField def={def} value={value} onChange={onChange} disabled={disabled} product={product} />;
        default:
            return null;
    }
}

/** A field's live note (e.g. what a CFT rate really changes), from the product as it is being edited. */
function FieldNote({ def, product }: { def: FieldDef; product: any }) {
    const n = def.note ? def.note(product) : null;
    if (!n) return null;
    return (
        <p className={cx('mt-1.5 flex items-start gap-1.5 rounded-md px-2.5 py-1.5 text-[11.5px] leading-snug', n.tone === 'warn' ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-800')}>
            <LuInfo size={12} className="mt-0.5 shrink-0" />{n.text}
        </p>
    );
}

/** A set of fields over one object (the product, or one item of a list). */
export function Fields({ fields, value, onChange, disabled, product, defaults }: {
    fields: FieldDef[]; value: any; onChange: (v: any) => void; disabled?: boolean; product: any; defaults?: any;
}) {
    return (
        <div className="space-y-4">
            {fields.filter((f) => !f.when || f.when(product)).map((def) => {
                const v = getAt(value, def.path);
                const dflt = defaults ? getAt(defaults, def.path) : undefined;
                const changed = defaults !== undefined && !same(v, dflt);
                return (
                    <div key={def.path}>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                            <span className="text-[13px] font-medium text-gray-700">
                                {def.label}
                                {changed ? <span className="ml-1.5 rounded bg-amber-50 px-1 py-0.5 text-[10px] font-semibold uppercase text-amber-700">Edited</span> : null}
                            </span>
                            {changed && !disabled ? (
                                <button type="button" title="Back to the original" onClick={() => onChange(setAt(value, def.path, JSON.parse(JSON.stringify(dflt ?? null)) ?? undefined))}
                                    className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-700"><LuRotateCcw size={11} /> Original</button>
                            ) : null}
                        </div>
                        <Field def={def} value={v} disabled={disabled || def.readOnly} product={product} onChange={(n) => onChange(setAt(value, def.path, n))} />
                        {def.help ? <p className="mt-1 text-[11px] leading-snug text-gray-400">{def.help}</p> : null}
                        <FieldNote def={def} product={product} />
                    </div>
                );
            })}
        </div>
    );
}
