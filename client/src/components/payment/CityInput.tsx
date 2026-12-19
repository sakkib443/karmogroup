"use client";

import React, { useId, useState } from 'react';
import { LuChevronDown, LuMapPin } from 'react-icons/lu';
import { BD_DIVISIONS, findDistrict } from '@/lib/bdGeo';
import { thanasOf } from '@/lib/bdThanas';

interface Option { city: string; bn: string; division: string; area?: string }

const ALL = BD_DIVISIONS.flatMap((v) => v.districts.map((d) => ({ ...d, division: v.name })));
const BIG = ['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh', 'Gazipur', 'Narayanganj', 'Cumilla'];
/** The big cities first, the rest by name. */
const SORTED = [...ALL].sort((a, b) => {
    const x = BIG.indexOf(a.name), y = BIG.indexOf(b.name);
    return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.name.localeCompare(b.name);
});

/** Parts of a city a customer may type instead of the district ("Mirpur" → Dhaka). */
const AREA_CITIES = ['Dhaka', 'Chattogram', 'Gazipur', 'Narayanganj'];
const OLD_NAMES = ['Chittagong', 'Ctg'];

function search(text: string): Option[] {
    const q = text.trim().toLowerCase();
    const plain = (d: (typeof ALL)[number]): Option => ({ city: d.name, bn: d.bn, division: d.division });
    if (!q) return SORTED.map(plain);
    const starts: Option[] = [], inside: Option[] = [], areas: Option[] = [];
    for (const d of SORTED) {
        const names = [d.name, d.bn].map((n) => n.toLowerCase());
        if (names.some((n) => n.startsWith(q))) { starts.push(plain(d)); continue; }
        if (names.some((n) => n.includes(q))) { inside.push(plain(d)); continue; }
        const hit = (d.aliases || []).find((a) => a.toLowerCase().startsWith(q));
        if (!hit) continue;
        const isArea = AREA_CITIES.includes(d.name) && !OLD_NAMES.includes(hit);
        areas.push({ ...plain(d), area: isArea ? hit : undefined });
    }
    return [...starts, ...inside, ...areas];
}

interface Choice { key: string; label: string; second?: string; right?: string }

/** A text box with a list under it: click to see all, type to narrow, arrows + Enter to pick. */
function SuggestBox({ name, value, placeholder, className, find, onType, onPick, empty }: {
    name: string; value: string; placeholder: string; className: string;
    /** What to list for the text typed; '' = everything. */
    find: (text: string) => Choice[];
    onType: (text: string) => void;
    onPick: (choice: Choice) => void;
    /** Shown in place of the list when there is nothing to choose from yet. */
    empty?: string;
}) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const [typed, setTyped] = useState(false); // until they type, the whole list shows
    const [at, setAt] = useState(-1);
    const options = open ? find(typed ? value : '') : [];

    const show = () => { setTyped(false); setAt(-1); setOpen(true); };
    const pick = (o: Choice) => { onPick(o); setOpen(false); };
    const move = (to: number) => {
        setAt(to);
        document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: 'nearest' });
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') setOpen(false);
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return show();
            if (options.length) move(e.key === 'ArrowDown' ? (at + 1) % options.length : at <= 0 ? options.length - 1 : at - 1);
        } else if (e.key === 'Enter' && options.length && (at >= 0 || (typed && value.trim()))) {
            e.preventDefault(); // pick from the list, do not place the order
            pick(options[Math.max(at, 0)]);
        }
    };

    const panel = 'absolute inset-x-0 top-full z-30 mt-1 block rounded-sm border border-ink/15 bg-white shadow-[0_10px_28px_rgba(34,34,34,0.14)]';

    return (
        <>
            <input type="text" name={name} value={value} placeholder={placeholder} autoComplete="off"
                role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
                aria-activedescendant={open && at >= 0 ? `${id}-${at}` : undefined}
                onFocus={show} onClick={() => { if (!open) show(); }} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
                onChange={(e) => { onType(e.target.value); setTyped(true); setAt(-1); setOpen(true); }}
                className={`${className} pr-10`} />
            <LuChevronDown size={18} aria-hidden className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink/45 transition-transform ${open ? 'rotate-180' : ''}`} />
            {open && options.length > 0 && (
                <span id={`${id}-list`} role="listbox" data-lenis-prevent onMouseDown={(e) => e.preventDefault()}
                    className={`${panel} max-h-[280px] overflow-y-auto overscroll-contain py-1`}>
                    {options.map((o, i) => (
                        <button key={o.key} id={`${id}-${i}`} type="button" role="option" tabIndex={-1} aria-selected={i === at}
                            onClick={() => pick(o)} onMouseEnter={() => setAt(i)}
                            className={`flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[15px] ${i === at ? 'bg-brand/[0.07]' : ''}`}>
                            <LuMapPin size={16} className={`shrink-0 ${i === at ? 'text-brand' : 'text-ink/40'}`} />
                            <span className="truncate font-medium text-ink">{o.label}</span>
                            {o.second && <span className="truncate text-[13px] text-ink/50">{o.second}</span>}
                            {o.right && <span className="ml-auto shrink-0 text-[12px] text-ink/45">{o.right}</span>}
                        </button>
                    ))}
                </span>
            )}
            {open && options.length === 0 && empty && !value.trim() && (
                <span className={`${panel} px-3.5 py-3 text-sm text-ink/60`}>{empty}</span>
            )}
        </>
    );
}

/**
 * The city box with the 64 districts (English, Bangla, old spellings and city areas all
 * find them). Anything else typed is kept.
 */
export default function CityInput({ value, onType, onPick, className }: {
    value: string; className: string;
    onType: (text: string) => void;
    onPick: (city: string, area?: string) => void;
}) {
    const find = (text: string) => search(text).map((o) => ({
        key: o.city, label: o.area ? `${o.area}, ${o.city}` : o.city, second: o.bn, right: o.division, city: o.city, area: o.area,
    }));
    return (
        <SuggestBox name="city" value={value} placeholder="Choose or type" className={className} find={find} onType={onType}
            onPick={(c) => { const o = c as ReturnType<typeof find>[number]; onPick(o.city, o.area); }} />
    );
}

/** The thanas and upazilas of the district in the city box. */
export function AreaInput({ city, value, onChange, className }: {
    city: string; value: string; className: string; onChange: (area: string) => void;
}) {
    const thanas = thanasOf(findDistrict(city)?.name);
    const find = (text: string): Choice[] => {
        const q = text.trim().toLowerCase();
        const starts = thanas.filter((t) => t.toLowerCase().startsWith(q));
        const inside = thanas.filter((t) => !t.toLowerCase().startsWith(q) && t.toLowerCase().includes(q));
        return [...starts, ...inside].map((t) => ({ key: t, label: t }));
    };
    return (
        <SuggestBox name="area" value={value} placeholder="Choose or type" className={className} find={find}
            onType={onChange} onPick={(c) => onChange(c.label)} empty={city.trim() ? undefined : 'Choose your city / district first'} />
    );
}
