"use client";

/** All couriers / Pathao / Steadfast, at the top of the courier pages. */
import React from 'react';
import { LuLayers, LuTruck } from 'react-icons/lu';
import { cx } from '@/components/admin/ui';
import type { Carrier } from '@/redux/api/courierApi';

export type CarrierTab = Carrier | 'all';
export const CARRIER_NAME: Record<Carrier, string> = { pathao: 'Pathao', steadfast: 'Steadfast' };
/** ?courier=… in the address → its tab. */
export const carrierTab = (v?: string | null): CarrierTab => (v === 'pathao' || v === 'steadfast' ? v : 'all');

export default function CarrierTabs({ value, onChange, status, className }: {
    value: CarrierTab; onChange: (v: CarrierTab) => void;
    /** Which couriers have their keys on the server. */
    status?: { pathao: boolean; steadfast: boolean };
    className?: string;
}) {
    return (
        <div role="tablist" aria-label="Courier" className={cx('flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_#e5e7eb] [scrollbar-width:none]', className)}>
            {(['all', 'pathao', 'steadfast'] as const).map((k) => {
                const on = value === k;
                const live = k !== 'all' && status?.[k];
                return (
                    <button key={k} type="button" role="tab" aria-selected={on} onClick={() => onChange(k)}
                        className={cx('inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition',
                            on ? 'border-[var(--color-primary)] text-[var(--color-primary)]' : 'border-transparent text-gray-500 hover:text-gray-900')}>
                        {k === 'all' ? <LuLayers size={16} /> : <LuTruck size={16} />} {k === 'all' ? 'All' : CARRIER_NAME[k]}
                        {k !== 'all' && status && <span title={live ? 'Connected' : 'Not connected yet'} className={cx('h-2 w-2 rounded-full', live ? 'bg-emerald-500' : 'bg-gray-300')} />}
                    </button>
                );
            })}
        </div>
    );
}
