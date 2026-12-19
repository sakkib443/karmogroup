"use client";

/** A count with its icon; click it to see only those. */
import React from 'react';
import { cx } from '@/components/admin/ui';
import { toneOf } from '@/components/admin/tones';

export default function CountCard({ label, value, hint, icon, tone, active, onClick }: {
    label: string; value: number | undefined; hint?: string; icon: React.ReactNode; tone: string; active: boolean; onClick: () => void;
}) {
    const [from, to, ground, edge] = toneOf(tone);
    return (
        <button type="button" onClick={onClick} aria-pressed={active} style={{ backgroundColor: ground, borderColor: active ? undefined : edge }}
            className={cx('flex items-start justify-between gap-2 rounded-md border p-4 text-left transition',
                active ? 'border-[var(--color-primary)] shadow-[0_0_0_3px_rgba(var(--color-primary-rgb),0.10)]' : 'shadow-[0_1px_2px_rgba(16,24,40,0.04),0_6px_16px_-10px_rgba(16,24,40,0.10)] hover:shadow-[0_2px_4px_rgba(16,24,40,0.05),0_12px_24px_-14px_rgba(16,24,40,0.18)]')}>
            <span className="min-w-0">
                <span className="block text-[13px] font-medium text-gray-700">{label}</span>
                <span className="mt-1.5 block text-[26px] font-semibold leading-none tabular-nums tracking-tight text-gray-900">{value === undefined ? '…' : value.toLocaleString('en-IN')}</span>
                {hint && <span className="mt-2 block text-xs text-gray-500">{hint}</span>}
            </span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>{icon}</span>
        </button>
    );
}
