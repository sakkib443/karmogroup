import config from '../../config';
import AppError from '../../utils/AppError';

// ── Steadfast Courier (Packzy) API wrapper ───────────────────────────
// Docs: https://docs.google.com/document/d/1Pn... (Steadfast merchant API / Packzy)
// Every request needs both `Api-Key` and `Secret-Key` headers.

const { api_key, secret_key, base_url } = config.steadfast;

function ensureConfigured(): void {
    if (!api_key || !secret_key) {
        throw new AppError(
            503,
            'Steadfast courier is not configured. Add STEADFAST_API_KEY and STEADFAST_SECRET_KEY to the server .env, then restart.'
        );
    }
}

/** A read from Steadfast that gives up after `ms` (it never hangs a request or a sync). */
async function get(path: string, what: string, ms = 20_000): Promise<{ res: Response; data: any }> {
    let res: Response;
    try {
        res = await fetch(`${base_url}${path}`, { headers: headers(), signal: AbortSignal.timeout(ms) });
    } catch {
        throw new AppError(504, `Steadfast did not answer in time (${what}). Try again in a minute.`);
    }
    const data: any = await res.json().catch(() => ({}));
    return { res, data };
}

const headers = () => ({
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'Api-Key': api_key,
    'Secret-Key': secret_key,
});

export interface CreateConsignmentInput {
    invoice: string;          // unique per parcel (e.g. ABM-0001-ab12)
    recipientName: string;
    recipientPhone: string;   // 11-digit BD number
    recipientAddress: string;
    codAmount: number;        // 0 for prepaid; collectable amount for COD
    note?: string;
}

const SteadfastService = {
    // POST /create_order → { status, message, consignment: { consignment_id, tracking_code, status, ... } }
    async createConsignment(input: CreateConsignmentInput) {
        ensureConfigured();
        let res: Response;
        try {
            res = await fetch(`${base_url}/create_order`, {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({
                    invoice: input.invoice,
                    recipient_name: input.recipientName,
                    recipient_phone: input.recipientPhone,
                    recipient_address: input.recipientAddress,
                    cod_amount: input.codAmount,
                    note: input.note || '',
                }),
                signal: AbortSignal.timeout(30_000),
            });
        } catch {
            // No answer: Steadfast may or may not have made the parcel.
            throw Object.assign(new AppError(504, 'Steadfast did not answer. Check the Steadfast panel for this invoice before trying again — it may already be booked.'), { unsure: true });
        }
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok || !data?.consignment) {
            throw new AppError(res.status || 502, data?.message || 'Steadfast: failed to create the consignment.');
        }
        return data.consignment as {
            consignment_id: number | string;
            invoice: string;
            tracking_code: string;
            status: string;
            cod_amount: number;
        };
    },

    // GET /status_by_trackingcode/{code} → { status, delivery_status }
    async getStatusByTrackingCode(trackingCode: string) {
        ensureConfigured();
        const { res, data } = await get(`/status_by_trackingcode/${encodeURIComponent(trackingCode)}`, 'parcel status');
        if (!res.ok) throw new AppError(res.status || 502, data?.message || 'Steadfast: failed to fetch status.');
        return data as { status: number; delivery_status: string };
    },

    // GET /status_by_cid/{consignment_id}
    async getStatusByCid(cid: string) {
        ensureConfigured();
        const { res, data } = await get(`/status_by_cid/${encodeURIComponent(cid)}`, 'parcel status');
        if (!res.ok) throw new AppError(res.status || 502, data?.message || 'Steadfast: failed to fetch status.');
        return data as { status: number; delivery_status: string };
    },

    /**
     * GET /payments?page=N → one page of the payouts Steadfast has made. The list comes either
     * bare or Laravel-paged ({ data: { data: [...], current_page, last_page, next_page_url } });
     * hasMore is true only when the answer itself says there is a next page.
     */
    async getPaymentsPage(page = 1): Promise<{ list: any[]; hasMore: boolean }> {
        ensureConfigured();
        const { res, data } = await get(`/payments${page > 1 ? `?page=${page}` : ''}`, 'payouts');
        if (!res.ok) throw new AppError(res.status || 502, data?.message || 'Steadfast: failed to fetch payments.');
        const paged = data?.data && !Array.isArray(data.data) && typeof data.data === 'object' ? data.data : data;
        const raw = Array.isArray(data) ? data : Array.isArray(paged?.data) ? paged.data : Array.isArray(data?.data) ? data.data : data?.payments || [];
        const list = Array.isArray(raw) ? raw : [];
        const cur = Number(paged?.current_page) || page;
        const last = Number(paged?.last_page) || 0;
        const hasMore = !!list.length && (!!paged?.next_page_url || (last > 0 && cur < last));
        return { list, hasMore };
    },

    // GET /payments/{id} → one payout with the consignments it settled
    async getPayment(id: string | number): Promise<{ payment: any; consignments: any[] }> {
        ensureConfigured();
        const { res, data } = await get(`/payments/${encodeURIComponent(String(id))}`, 'one payout');
        if (!res.ok) throw new AppError(res.status || 502, data?.message || 'Steadfast: failed to fetch the payment.');
        const body = data?.data && !Array.isArray(data.data) ? data.data : data;
        const consignments = body?.consignments || body?.consignment || (Array.isArray(data?.data) ? data.data : []) || [];
        return { payment: body?.payment || body, consignments: Array.isArray(consignments) ? consignments : [] };
    },

    // GET /get_balance → { status, current_balance }
    async getBalance() {
        ensureConfigured();
        const { res, data } = await get('/get_balance', 'balance');
        if (!res.ok) throw new AppError(res.status || 502, data?.message || 'Steadfast: failed to fetch balance.');
        return data as { status: number; current_balance: number };
    },
};

export default SteadfastService;
