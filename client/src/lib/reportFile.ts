import { store } from '@/redux/store';
import { API_URL } from '@/config/api';

/**
 * Every report download: Excel or PDF in Karmo's one look. The server draws the file
 * (backend utils/reportFile.ts) from exactly the rows the page shows, so the two always agree.
 */

export type FileFormat = 'xlsx' | 'pdf';
export type CellType = 'text' | 'num' | 'money' | 'date' | 'pct';
export type Cell = string | number | null | undefined;
export type ReportColumn = { label: string; type?: CellType; /** Excel has it, the PDF page is too narrow */ excelOnly?: boolean };
export type ReportSection = { title: string; note?: string; columns: ReportColumn[]; rows: Cell[][]; total?: Cell[] };
export type ReportSpec = {
    /** file name without its ending */
    name: string;
    title: string;
    period: string;
    filters?: (string | false | null | undefined)[];
    cards?: { label: string; value: Cell; type?: CellType }[];
    sections: ReportSection[];
    notes?: (string | false | null | undefined)[];
};

/** Hands a file to the browser. */
export function saveBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name.replace(/[^\p{L}\p{M}\p{N}.-]+/gu, '-');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A request with the staff member's token; throws with the server's own message. */
export async function fetchFile(path: string, init: RequestInit = {}): Promise<Response> {
    const token = store.getState().auth.token || localStorage.getItem('token');
    const res = await fetch(`${API_URL}${path}`, { ...init, headers: { ...(init.headers || {}), ...(token ? { authorization: `Bearer ${token}` } : {}) } });
    if (!res.ok) {
        let message = `Could not prepare the file (status ${res.status})`;
        try { message = (await res.json())?.message || message; } catch { /* not JSON */ }
        throw new Error(message);
    }
    return res;
}

const cell = (v: Cell) => (v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? null : v);

export async function downloadReport(format: FileFormat, spec: ReportSpec) {
    const body = {
        ...spec, format,
        filters: (spec.filters || []).filter(Boolean),
        notes: (spec.notes || []).filter(Boolean),
        cards: spec.cards?.map((c) => ({ ...c, value: cell(c.value) })),
        sections: spec.sections.map((s) => ({ ...s, rows: s.rows.map((r) => r.map(cell)), total: s.total?.map(cell) })),
    };
    const res = await fetchFile('/reports/file', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    saveBlob(await res.blob(), `${spec.name}.${format}`);
}

/** Adds a column up, for a list whose total row is just that. */
export const sumOf = <T,>(rows: T[], get: (x: T) => number | undefined) => rows.reduce((a, x) => a + (Number(get(x)) || 0), 0);
