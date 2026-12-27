import { fetchFile, saveBlob, type FileFormat } from './reportFile';

export type OrdersExportParams = Record<string, string | number | undefined | null>;

/**
 * The orders the filters match (all of them, not one screenful), or the ticked ones (`ids`), as
 * Excel or PDF. `filters` = the filters in words, for the top of the file. Resolves with the
 * number of orders in the file, or 0 when nothing matched (then nothing is saved). Throws on a
 * failed request so the caller can toast.
 */
export async function downloadOrders(format: FileFormat, params: OrdersExportParams, title: string, fileLabel: string, filters: string[] = []): Promise<number> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, title, format, filterText: filters.join(' · ') })) {
        if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v));
    }
    const res = await fetchFile(`/orders/admin/export?${qs}`);
    const count = Number(res.headers.get('X-Order-Count') ?? NaN);
    if (count === 0) return 0;
    const today = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10); // Dhaka
    saveBlob(await res.blob(), `Karmo-Orders-${fileLabel}-${today}.${format}`);
    return Number.isFinite(count) ? count : -1;
}
