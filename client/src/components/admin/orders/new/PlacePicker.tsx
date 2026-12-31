'use client';

/**
 * Area (thana, district) for a hand-made order, the way Steadfast and Pathao take it (owner, 31 Dec 2026):
 * the staff paste the whole address, the thana and district are read from it and shown here, and they can
 * search and pick another. The lists are the website's own (lib/bdGeo, lib/bdThanas).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LuMapPin, LuX } from 'react-icons/lu';
import { BD_DISTRICTS, districtTerms } from '@/lib/bdGeo';
import { thanasOf } from '@/lib/bdThanas';
import { cx } from '@/components/admin/ui';

export type Place = { thana: string; district: string };

type Entry = Place & { label: string; key: string };

/** Every thana with its district, then every district on its own. */
const ENTRIES: Entry[] = [
    ...BD_DISTRICTS.flatMap((d) => thanasOf(d.name).map((t) => ({ thana: t, district: d.name, label: `${t}, ${d.name}`, key: `${d.name}/${t}` }))),
    ...BD_DISTRICTS.map((d) => ({ thana: '', district: d.name, label: d.name, key: d.name })),
];

const low = (s: string) => s.toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The word on its own, not inside another word ("Badda" but not "Baddanagar"). */
const has = (text: string, word: string) => new RegExp(`(^|[^a-z\\u0980-\\u09ff])${esc(low(word))}($|[^a-z\\u0980-\\u09ff])`).test(text);

/** The thana and district an address names. A thana in the named district wins; the longest name wins a tie. */
export function guessPlace(address: string): Place | null {
    const text = low(address || '');
    if (text.trim().length < 3) return null;
    const district = BD_DISTRICTS.find((d) => districtTerms(d).some((t) => t && has(text, t)));
    const thanas = ENTRIES.filter((e) => e.thana && has(text, e.thana));
    const pick = (list: Entry[]) => list.sort((a, b) => b.thana.length - a.thana.length)[0];
    const inDistrict = district ? pick(thanas.filter((e) => e.district === district.name)) : undefined;
    const best = inDistrict || (district ? undefined : pick(thanas));
    if (best) return { thana: best.thana, district: best.district };
    return district ? { thana: '', district: district.name } : null;
}

export const placeLabel = (p?: Place | null) => (p ? [p.thana, p.district].filter(Boolean).join(', ') : '');

export default function PlacePicker({ value, auto, onPick, onClear, className }: {
    value: Place | null;
    /** Read from the address, not picked by hand. */
    auto: boolean;
    onPick: (p: Place) => void;
    onClear: () => void;
    className?: string;
}) {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const [at, setAt] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);

    const list = useMemo(() => {
        const n = low(q.trim());
        if (!n) return [];
        const starts = ENTRIES.filter((e) => low(e.label).startsWith(n));
        const inside = ENTRIES.filter((e) => !low(e.label).startsWith(n) && low(e.label).includes(n));
        return [...starts, ...inside].slice(0, 8);
    }, [q]);

    useEffect(() => {
        if (!open) return undefined;
        const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', off);
        return () => document.removeEventListener('mousedown', off);
    }, [open]);

    const choose = (e: Entry) => { onPick({ thana: e.thana, district: e.district }); setQ(''); setOpen(false); };

    if (value && !open) {
        return (
            <div className={cx('flex h-10 items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50/60 pl-3 pr-1.5 text-sm', className)}>
                <LuMapPin size={15} className="shrink-0 text-emerald-600" />
                <span className="min-w-0 flex-1 truncate font-medium text-gray-900">
                    {value.thana && <>{value.thana}<span className="text-gray-400">, </span></>}{value.district}
                </span>
                {auto && <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">From address</span>}
                <button type="button" onClick={() => { setOpen(true); setTimeout(() => input.current?.focus(), 0); }}
                    className="shrink-0 rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-white">Change</button>
                <button type="button" aria-label="Clear area" onClick={onClear}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-white hover:text-red-600"><LuX size={14} /></button>
            </div>
        );
    }

    return (
        <div ref={box} className={cx('relative', className)}>
            <LuMapPin size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input ref={input} value={q} placeholder="Search thana or district" aria-label="Area (thana, district)" role="combobox" aria-expanded={open && list.length > 0}
                onChange={(e) => { setQ(e.target.value); setOpen(true); setAt(0); }}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(i + 1, list.length - 1)); }
                    if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
                    if (e.key === 'Enter' && list[at]) { e.preventDefault(); choose(list[at]); }
                    if (e.key === 'Escape') setOpen(false);
                }}
                className="h-10 w-full rounded-md border border-gray-300 bg-white pl-9 pr-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.12)]" />
            {open && list.length > 0 && (
                <ul role="listbox" className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg">
                    {list.map((e, i) => (
                        <li key={e.key}>
                            <button type="button" role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => choose(e)}
                                className={cx('flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm', i === at ? 'bg-gray-100' : '')}>
                                <LuMapPin size={13} className="shrink-0 text-gray-400" />
                                {e.thana ? <span><span className="font-medium text-gray-900">{e.thana}</span><span className="text-gray-500">, {e.district}</span></span>
                                    : <span><span className="font-medium text-gray-900">{e.district}</span><span className="text-gray-400"> · district</span></span>}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {open && q.trim().length > 1 && list.length === 0 && (
                <p className="absolute left-0 right-0 z-30 mt-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-500 shadow-lg">No thana or district by that name.</p>
            )}
        </div>
    );
}
