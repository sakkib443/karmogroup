"use client";

import { unitOptions } from '@/lib/units';

/** What a product is sold by. */
export default function UnitSelect({ value, onChange, className }: {
    value: string;
    onChange: (value: string) => void;
    className?: string;
}) {
    return (
        <select className={className} value={value} onChange={(e) => onChange(e.target.value)}>
            {unitOptions(value).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
    );
}
