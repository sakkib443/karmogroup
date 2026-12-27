"use client";

/**
 * The dates and filters Analytics and Compare share. Any number of them work together, and
 * what is chosen on one page is still chosen on the other (until the browser page reloads).
 */
import { useMemo, useState } from 'react';
import { DEFAULT_ZONES, type Zone } from '@/lib/orderPlaces';
import { districtTerms, divisionTerms, getDistrict, getDivision, zoneTerms } from '@/lib/bdGeo';
import { PART_RULES, productOptions } from '@/lib/productTypes';
import { paymentMethodLabel } from '@/lib/orderStatus';
import { useGetVendorsQuery } from '@/redux/api/vendorApi';
import { useGetZonesQuery } from '@/redux/api/shippingApi';
import type { AnalyticsQuery } from '@/redux/api/reportApi';
import { startRange, type RangeState } from './RangeBar';
import { periodBefore } from './period';

export type Filters = { division: string; vendor: string; source: string; paymentMethod: string; zone: string; geoDivision: string; district: string; thana: string };
export const EMPTY_FILTERS: Filters = { division: 'all', vendor: 'all', source: 'all', paymentMethod: 'all', zone: 'all', geoDivision: 'all', district: 'all', thana: 'all' };
/** The vendor filter on every report: Karmo's own orders, every vendor's, or one vendor's (server: vendorMatch). */
export const VENDOR_ALL = 'Karmo + vendors';
export const VENDOR_GROUPS = [{ value: 'website', label: 'Karmo only' }, { value: 'any', label: 'Vendors only' }];
export const SOURCE_NAME: Record<string, string> = { website: 'Website', manual: 'Phone / walk-in' };

let saved: { range: RangeState; f: Filters } | null = null;

export function useReportFilters() {
    const [state, setState] = useState(() => saved || { range: startRange('30d'), f: EMPTY_FILTERS });
    const save = (next: typeof state) => { saved = next; setState(next); };
    const { range, f } = state;

    const { data: zonesData } = useGetZonesQuery(undefined);
    const zones = useMemo(() => {
        const list = (zonesData as { data?: Zone[] } | undefined)?.data ?? zonesData;
        return Array.isArray(list) && list.length ? (list as Zone[]) : DEFAULT_ZONES;
    }, [zonesData]);

    const d = f.district !== 'all' ? getDistrict(f.district) : undefined;
    const v = !d && f.geoDivision !== 'all' ? getDivision(f.geoDivision) : undefined;
    const zone = zones.find((z) => z._id === f.zone);
    const only = (x: string) => (x !== 'all' ? x : undefined);
    const before = periodBefore(range);
    const query: AnalyticsQuery = {
        from: range.from, to: range.to,
        beforeFrom: before?.from, beforeTo: before?.to,
        places: (d ? districtTerms(d) : v ? divisionTerms(v) : []).join('|') || undefined,
        zonePlaces: zone ? zoneTerms(zone).join('|') : undefined,
        thana: only(f.thana),
        // "foam:footwear" is one part of a division; "foam" is all of it.
        division: only(f.division)?.split(':')[0],
        part: f.division.split(':')[1],
        parts: PART_RULES,
        vendor: only(f.vendor),
        source: only(f.source),
        paymentMethod: only(f.paymentMethod),
    };
    return {
        range, f, query, zones, ownZones: zones !== DEFAULT_ZONES,
        setRange: (x: RangeState) => save({ ...state, range: x }),
        set: (patch: Partial<Filters>) => save({ ...state, f: { ...f, ...patch } }),
    };
}

/** The filters in use, in words, for the top of a downloaded file. */
export function useFilterWords(f: Filters, zones: Zone[]): string[] {
    const { data: vendors = [] } = useGetVendorsQuery({ withDeleted: true });
    const on = (key: keyof Filters, label: string, name: (v: string) => string | undefined) => (f[key] === 'all' ? '' : `${label}: ${name(f[key]) || f[key]}`);
    return [
        on('division', 'Product', (v) => productOptions().find((o) => o.value === v)?.label.trim()),
        on('vendor', 'Vendor', (v) => VENDOR_GROUPS.find((g) => g.value === v)?.label || vendors.find((x) => x._id === v)?.name),
        on('source', 'Source', (v) => SOURCE_NAME[v]),
        on('paymentMethod', 'Payment', paymentMethodLabel),
        on('zone', 'Zone', (v) => zones.find((z) => z._id === v)?.name),
        on('geoDivision', 'Division', (v) => getDivision(v)?.name),
        on('district', 'District', (v) => getDistrict(v)?.name),
        on('thana', 'Thana', (v) => v),
    ].filter(Boolean);
}
