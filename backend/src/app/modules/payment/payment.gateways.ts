import config from '../../config';
import AppError from '../../utils/AppError';

/**
 * The two real gateways, SSLCommerz and bKash (tokenized checkout). Every function here
 * only talks to the gateway and says what it answered; what that means for the order is
 * decided in payment.service.ts. Keys come from the server's environment only.
 */

/** What the gateway says about a payment. "unknown" = no clear answer, ask again later. */
export type Verdict = {
    state: 'paid' | 'failed' | 'unpaid' | 'unknown';
    ref?: string;          // bank_tran_id / trxID
    reason?: string;       // why it failed
    mismatch?: boolean;    // money moved, but not the amount we asked for
    risky?: boolean;       // SSLCommerz asks for a closer look
    raw?: unknown;
};

const trim = (u: string) => u.replace(/\/+$/, '');

/** null = no readable answer (network, timeout, not JSON). Never throws. */
async function fetchJson(url: string, init: Record<string, any> = {}, ms = 25_000): Promise<any | null> {
    try {
        const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
        return await res.json();
    } catch {
        return null;
    }
}

/** The gateway must report the full amount. */
const amountOk = (got: unknown, want: number) => Math.abs(Number(got) - want) < 1;

/* ─── SSLCommerz ─────────────────────────────────────────── */

export const sslcommerzReady = () => Boolean(config.sslcommerz.store_id && config.sslcommerz.store_passwd);
const sslBase = () => trim(config.sslcommerz.base_url)
    || (config.sslcommerz.sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com');
const sslAuth = () => ({ store_id: config.sslcommerz.store_id, store_passwd: config.sslcommerz.store_passwd, format: 'json' });
const sslGet = (path: string, q: Record<string, string>) => fetchJson(`${sslBase()}${path}?${new URLSearchParams({ ...q, ...sslAuth() })}`);

export async function sslcommerzCreate(order: any, txnId: string, amount: number): Promise<string> {
    const a = order.shippingAddress || {};
    const callback = (name: string) => `${trim(config.payment.backend_url)}/api/payments/sslcommerz/${name}`;
    const form: Record<string, string> = {
        store_id: config.sslcommerz.store_id,
        store_passwd: config.sslcommerz.store_passwd,
        total_amount: amount.toFixed(2),
        currency: 'BDT',
        tran_id: txnId,
        success_url: callback('success'),
        fail_url: callback('fail'),
        cancel_url: callback('cancel'),
        ipn_url: callback('ipn'),
        shipping_method: 'NO',
        num_of_item: String((order.items || []).reduce((n: number, i: any) => n + (i.quantity || 0), 0) || 1),
        product_name: `Order ${order.orderId || order._id}`,
        product_category: 'Home goods',
        product_profile: 'physical-goods',
        cus_name: a.fullName || 'Customer',
        cus_email: a.email || config.email.from,
        cus_add1: a.address || 'N/A',
        cus_city: a.city || 'Dhaka',
        cus_postcode: a.postalCode || '1000',
        cus_country: 'Bangladesh',
        cus_phone: a.phone || '',
        value_a: String(order.orderId || ''),
    };
    const data = await fetchJson(`${sslBase()}/gwprocess/v4/api.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(form).toString(),
    });
    if (data?.GatewayPageURL && data.status !== 'FAILED') return String(data.GatewayPageURL);
    console.error('[payments] SSLCommerz refused the session:', data?.failedreason || 'no answer');
    throw new AppError(502, 'Could not open the SSLCommerz payment page. Please try again, or choose another way to pay.');
}

/** One SSLCommerz record against what we asked for: right payment, right amount, in taka. */
function sslVerdict(d: any, txnId: string, amount: number): Verdict {
    const status = String(d?.status || '').toUpperCase();
    if (!d || d.tran_id !== txnId) return { state: 'unknown', raw: d };
    if (status === 'VALID' || status === 'VALIDATED') {
        const currency = d.currency_type || d.currency || 'BDT';
        if (currency !== 'BDT' || !amountOk(d.currency_amount || d.amount, amount)) {
            return { state: 'failed', mismatch: true, reason: `The gateway reported a different amount (${d.amount} ${currency})`, raw: d };
        }
        return { state: 'paid', ref: d.bank_tran_id || d.val_id, risky: String(d.risk_level) === '1', raw: d };
    }
    if (['FAILED', 'CANCELLED', 'EXPIRED'].includes(status)) return { state: 'failed', reason: d.error || `The gateway says: ${status.toLowerCase()}`, raw: d };
    if (status === 'UNATTEMPTED') return { state: 'unpaid', raw: d };
    return { state: 'unknown', raw: d };
}

/**
 * Ask SSLCommerz itself whether this payment is good. Nothing that arrives on the
 * callback is believed: val_id is checked with the validator, and without a usable one
 * the payment is looked up by our own transaction id.
 */
export async function sslcommerzCheck(txnId: string, amount: number, valId?: string): Promise<Verdict> {
    if (valId) {
        const v = sslVerdict(await sslGet('/validator/api/validationserverAPI.php', { val_id: valId }), txnId, amount);
        if (v.state !== 'unknown') return v;
    }
    const q = await sslGet('/validator/api/merchantTransIDvalidationAPI.php', { tran_id: txnId });
    if (q?.APIConnect !== 'DONE') return { state: 'unknown', raw: q };
    const rows: any[] = Array.isArray(q.element) ? q.element : [];
    const verdicts = rows.map((r) => sslVerdict(r, txnId, amount));
    return ['paid', 'failed', 'unpaid', 'unknown'].map((s) => verdicts.find((v) => v.state === s)).find(Boolean)
        || { state: 'unpaid', raw: q };
}

/* ─── bKash tokenized checkout ───────────────────────────── */

export const bkashReady = () => Boolean(config.bkash.app_key && config.bkash.app_secret && config.bkash.username && config.bkash.password);
const bkashUrl = (path: string) => `${trim(config.bkash.base_url)}/tokenized/checkout${path}`;
const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };

// bKash limits how often a token may be asked for, so one is kept until shortly before it ends.
let token = { value: '', until: 0 };
async function bkashToken(fresh = false): Promise<string> {
    if (!fresh && token.value && Date.now() < token.until) return token.value;
    const d = await fetchJson(bkashUrl('/token/grant'), {
        method: 'POST',
        headers: { ...JSON_HEADERS, username: config.bkash.username, password: config.bkash.password },
        body: JSON.stringify({ app_key: config.bkash.app_key, app_secret: config.bkash.app_secret }),
    });
    if (!d?.id_token) {
        console.error('[payments] bKash gave no token:', d?.statusMessage || 'no answer');
        return '';
    }
    token = { value: d.id_token, until: Date.now() + Math.max(60, (Number(d.expires_in) || 3600) - 300) * 1000 };
    return token.value;
}

async function bkashCall(path: string, body: unknown, ms = 30_000): Promise<any | null> {
    for (const fresh of [false, true]) {
        const t = await bkashToken(fresh);
        if (!t) return null;
        const d = await fetchJson(bkashUrl(path), {
            method: 'POST',
            headers: { ...JSON_HEADERS, Authorization: t, 'X-APP-Key': config.bkash.app_key },
            body: JSON.stringify(body),
        }, ms);
        // An ended token answers { message: "The incoming token has expired" } with no statusCode.
        if (d && !d.statusCode && /token|unauthori/i.test(String(d.message || ''))) continue;
        return d;
    }
    return null;
}

export async function bkashCreate(order: any, txnId: string, amount: number, returnBase: string): Promise<{ url: string; paymentID: string }> {
    const d = await bkashCall('/create', {
        mode: '0011',
        payerReference: String(order.shippingAddress?.phone || order.orderId || order._id),
        callbackURL: `${returnBase}/payment/bkash/callback`,
        amount: amount.toFixed(2),
        currency: 'BDT',
        intent: 'sale',
        merchantInvoiceNumber: txnId,
    });
    if (d?.bkashURL && d?.paymentID) return { url: String(d.bkashURL), paymentID: String(d.paymentID) };
    console.error('[payments] bKash refused the payment:', d?.statusMessage || 'no answer');
    throw new AppError(502, 'Could not open the bKash payment page. Please try again, or choose another way to pay.');
}

function bkashVerdict(d: any, txnId: string, amount: number): Verdict {
    if (!d) return { state: 'unknown' };
    if (d.transactionStatus === 'Completed' && d.trxID) {
        const invoice = d.merchantInvoiceNumber || d.merchantInvoice;
        if (invoice && invoice !== txnId) return { state: 'unknown', raw: d };
        if (!amountOk(d.amount, amount)) return { state: 'failed', mismatch: true, reason: `bKash reported a different amount (${d.amount})`, raw: d };
        return { state: 'paid', ref: d.trxID, raw: d };
    }
    if (d.transactionStatus === 'Initiated') return { state: 'unpaid', raw: d };
    return { state: 'unknown', raw: d };
}

export const bkashCheck = async (txnId: string, paymentID: string, amount: number): Promise<Verdict> =>
    bkashVerdict(await bkashCall('/payment/status', { paymentID }), txnId, amount);

/**
 * Take the money the customer agreed to. If the answer is lost or says "already done",
 * bKash is asked for the real state, so a paid customer is never told it failed.
 */
export async function bkashExecute(txnId: string, paymentID: string, amount: number): Promise<Verdict> {
    const d = await bkashCall('/execute', { paymentID });
    const v = bkashVerdict(d, txnId, amount);
    if (v.state === 'paid' || v.state === 'failed') return v;
    const now = await bkashCheck(txnId, paymentID, amount);
    if (now.state === 'paid' || now.state === 'failed') return now;
    // bKash answered clearly and the money did not move: declined, wrong PIN, no balance…
    if (d?.statusCode && d.statusCode !== '0000') return { state: 'failed', reason: d.statusMessage || 'bKash declined the payment', raw: d };
    return { state: 'unknown', raw: d || now.raw };
}

/* ─── Money back ─────────────────────────────────────────── */

/** done · failed (nothing moved) · unknown (no answer: look in the merchant panel first). */
export type RefundResult = { state: 'done' | 'failed' | 'unknown'; refId?: string; reason?: string };

export async function sslcommerzRefund(txnId: string, bankTranId: string, amount: number, why: string): Promise<RefundResult> {
    const d = await sslGet('/validator/api/merchantTransIDvalidationAPI.php', {
        bank_tran_id: bankTranId,
        refund_trans_id: `R${txnId}`,
        refund_amount: amount.toFixed(2),
        refund_remarks: why.slice(0, 250),
        refe_id: txnId,
        v: '1',
    });
    if (!d) return { state: 'unknown' };
    if (d.APIConnect === 'DONE' && ['success', 'processing'].includes(String(d.status).toLowerCase())) return { state: 'done', refId: d.refund_ref_id };
    return { state: 'failed', reason: d.errorReason || `SSLCommerz answered: ${d.status || d.APIConnect}` };
}

export async function bkashRefund(paymentID: string, trxID: string, amount: number, orderNo: string, why: string): Promise<RefundResult> {
    const d = await bkashCall('/payment/refund', { paymentID, trxID, amount: amount.toFixed(2), sku: orderNo, reason: why.slice(0, 250) });
    if (!d) return { state: 'unknown' };
    if (d.refundTrxID && d.transactionStatus === 'Completed') return { state: 'done', refId: d.refundTrxID };
    return { state: 'failed', reason: d.statusMessage || 'bKash refused the refund' };
}
