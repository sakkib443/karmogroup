import { Types } from 'mongoose';
import config from '../../config';
import AppError from '../../utils/AppError';
import { ANY_STATUS, INCOMPLETE, Order } from '../order/order.model';
import { notifyOrderPayment, placeOrder } from '../order/order.service';
import { CheckoutService } from '../checkout/checkout.service';
import { type Viewer, actorOf } from '../order/order.desk';
import { assessAndSave } from '../fraud/fraud.risk';
import { emitFinanceUpdate } from '../../utils/socket';
import { onOrderStatus } from '../tracking/tracking.events';
import { Transaction } from './payment.model';
import { ITransaction, PaymentMethod, GatewayMethod, TransactionStatus } from './payment.interface';
import {
    type RefundResult, type Verdict,
    bkashCheck, bkashCreate, bkashExecute, bkashReady, bkashRefund,
    sslcommerzCheck, sslcommerzCreate, sslcommerzReady, sslcommerzRefund,
} from './payment.gateways';
import { toCollectOf } from '../report/sales';

/**
 * Online payment. One order can have many attempts (Transaction); the order is paid when
 * one of them is, and only after the gateway itself said so — never because a browser
 * came back to the success page. Until then the order is only saved (INCOMPLETE): it is
 * placed here, in settlePaid, at the moment the money is confirmed.
 *
 * Without gateway keys a method runs on the demo screen (/payment/simulate). That marks
 * the order paid with no money, so it is off on a live server: see config.payment.demo.
 */

const DEMO = 'dev-simulation';
const LABEL: Record<string, string> = { sslcommerz: 'SSLCommerz', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket' };
const CLOSED = ['cancelled', 'returned', 'refunded'];
const NOT_FINISHED = 'The customer did not finish the payment';

const trim = (u: string) => String(u || '').replace(/\/+$/, '');
const isReady = (m: string) => (m === 'sslcommerz' ? sslcommerzReady() : m === 'bkash' ? bkashReady() : false);

/**
 * The site the browser goes back to. Locally the website may run on any port, so a
 * localhost page is sent back to itself; on a live server only the configured site is used.
 */
const returnBaseOf = (origin?: string) =>
    config.env !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '')
        ? String(origin)
        : trim(config.payment.frontend_url);

export interface InitResult {
    redirectUrl: string;
    transactionId: string;
}
type Outcome = { transactionId: string; status: TransactionStatus };
/** How to close an attempt the gateway says was not paid. */
type Ended = { status: 'failed' | 'cancelled'; reason: string };

const findTxn = async (id: string): Promise<any> => {
    if (!Types.ObjectId.isValid(id)) throw new AppError(400, 'Invalid transaction id.');
    const txn = await Transaction.findById(id);
    if (!txn) throw new AppError(404, 'Transaction not found.');
    return txn;
};

const tellAdmins = (title: string, message: string, order: any) => {
    try {
        const { NotificationService } = require('../notification/notification.service');
        NotificationService.notifyAdmins({
            type: 'payment_alert', title, message,
            link: order.status === INCOMPLETE ? '/dashboard/admin/incomplete-orders' : '/dashboard/admin/orders/' + order._id, meta: { orderId: String(order._id) },
        }).catch(() => {});
    } catch { /* never block a payment on a notification */ }
};

/* ─── What an attempt's result does to the order ──────────── */

/**
 * The money came. Safe to call many times and from two places at once (the browser and
 * the gateway's own message often arrive together): only the first call does anything.
 */
async function settlePaid(txnId: unknown, v: { ref?: string; raw?: unknown; risky?: boolean }): Promise<void> {
    const now = new Date();
    const txn: any = await Transaction.findOneAndUpdate(
        { _id: txnId, status: { $nin: ['success', 'refunded'] } },
        { $set: { status: 'success', paidAt: now, failReason: '', gatewayResponse: v.raw ?? null, ...(v.ref ? { gatewayTxnId: v.ref } : {}) } },
        { new: true },
    );
    if (txn) await payOrder(txn, v.risky);
}

/** Put a payment that succeeded on its order. Only the first payment of an order counts; a second is reported. */
async function payOrder(txn: any, risky = false): Promise<void> {
    const now = new Date();
    const demo = txn.gateway === DEMO;
    const label = LABEL[txn.method] || txn.method;

    // The order may have been edited while the customer was on the payment page, so what came is
    // held against what is due now. (Tried again when the total moves in between.)
    let order: any = null;
    let over = 0;
    for (let i = 0; i < 4 && !order; i++) {
        const was: any = await Order.findOne({ _id: txn.order, status: ANY_STATUS }).select('total advancePaid returnedAmount paymentStatus').lean();
        if (!was || ['paid', 'refunded'].includes(was.paymentStatus)) break;
        const same = { _id: txn.order, status: ANY_STATUS, total: was.total, advancePaid: was.advancePaid || { $in: [0, null] }, paymentStatus: { $nin: ['paid', 'refunded'] } };
        const due = toCollectOf(was);
        if (txn.amount < due) {
            const note = `৳${txn.amount} paid by ${label}, but the order was changed meanwhile: ৳${due - txn.amount} is still to collect`;
            const part: any = await Order.findOneAndUpdate(same, {
                $set: { advancePaid: (was.advancePaid || 0) + txn.amount, advanceMethod: txn.method, demoPayment: demo },
                $push: { timeline: { status: 'payment_received', note, createdAt: now } },
            }, { new: true });
            if (!part) continue;
            emitFinanceUpdate('payment_received');
            tellAdmins('Part of an order was paid', `Order ${part.orderId}: ${note}.`, part);
            return;
        }
        over = txn.amount - due;
        order = await Order.findOneAndUpdate(same, {
            $set: { paymentStatus: 'paid', paymentMethod: txn.method, transactionId: txn.gatewayTxnId, paidAt: now, demoPayment: demo, paidOnDelivery: false },
            $push: { timeline: { status: 'payment_received', note: (demo ? `Demo payment by ${label} — no real money` : `Paid by ${label}`) + (over > 0 ? `. ৳${over} more than the order costs now: send it back` : ''), createdAt: now } },
        }, { new: true });
    }
    if (!order) {
        const paid: any = await Order.findByIdAndUpdate(txn.order, {
            $push: { timeline: { status: 'admin_note', note: `A second ${label} payment of ৳${txn.amount} came for this order (${txn.gatewayTxnId}). Send it back.`, createdAt: now } },
        });
        if (paid) tellAdmins('Order paid twice', `Order ${paid.orderId} was paid a second time (৳${txn.amount}, ${label}). Send one payment back.`, paid);
        return;
    }
    emitFinanceUpdate('payment_received');
    const placed = order.status === INCOMPLETE && (await placeOrder(order._id, { note: `Order placed after the ${label} payment` })).placed;
    notifyOrderPayment(order, 'paid');
    if (!placed) assessAndSave(order._id);
    if (over > 0) tellAdmins('A customer paid too much', `Order ${order.orderId} was changed while the customer was paying: ৳${txn.amount} came by ${label}, ৳${over} too much. Send that part back.`, order);
    if (CLOSED.includes(order.status)) {
        tellAdmins('Money came for a cancelled order', `Order ${order.orderId} is ${order.status}, but ৳${txn.amount} was just paid by ${label}. Send it back or open the order again.`, order);
    } else if (risky) {
        tellAdmins('SSLCommerz marked a payment as risky', `Order ${order.orderId} (৳${txn.amount}) is paid, but SSLCommerz asks for a closer look. Call the customer before sending it.`, order);
    }
}

/** The attempt did not go through. A cash-on-delivery order stays a normal order. */
async function settleFailed(txnId: unknown, ended: Ended, raw?: unknown): Promise<void> {
    const txn: any = await Transaction.findOneAndUpdate(
        { _id: txnId, status: { $in: ['initiated', 'pending'] } },
        { $set: { status: ended.status, failReason: ended.reason, ...(raw !== undefined ? { gatewayResponse: raw } : {}) } },
        { new: true },
    );
    if (!txn) return;
    const label = LABEL[txn.method] || txn.method;
    const push = { $push: { timeline: { status: 'payment_failed', note: ended.status === 'cancelled' ? `${label} payment was not finished` : `${label} payment failed`, createdAt: new Date() } } };
    const order: any = await Order.findOneAndUpdate(
        { _id: txn.order, paymentStatus: { $in: ['pending', 'failed'] }, paymentMethod: { $ne: 'cod' } },
        { $set: { paymentStatus: 'failed' }, ...push },
        { new: true },
    );
    if (order?.status === INCOMPLETE) await CheckoutService.payment(order._id, ended.status === 'cancelled' ? 'left' : 'failed', label);
    else if (order) notifyOrderPayment(order, 'failed');
    else await Order.updateOne({ _id: txn.order, paymentStatus: 'pending' }, push);
}

/** Apply the gateway's answer, then read back where the attempt stands. */
async function applyVerdict(txn: any, v: Verdict, ended?: Ended): Promise<Outcome> {
    if (v.state === 'paid') await settlePaid(txn._id, v);
    else if (v.state === 'failed') {
        await settleFailed(txn._id, ended || { status: 'failed', reason: v.reason || 'The payment failed' }, v.raw);
        if (v.mismatch) {
            const order = await Order.findOne({ _id: txn.order, status: ANY_STATUS });
            if (order) tellAdmins('Payment amount does not match', `Order ${order.orderId}: ${v.reason}. It was not marked paid — look in the gateway's panel.`, order);
        }
    } else if (ended) await settleFailed(txn._id, ended, v.raw);
    const now: any = await Transaction.findById(txn._id).select('status').lean();
    return { transactionId: String(txn._id), status: now.status };
}

/* ─── Starting a payment ──────────────────────────────────── */

const initPayment = async ({ orderId, method, origin }: { orderId: string; method: PaymentMethod; origin?: string }): Promise<InitResult> => {
    if (!Types.ObjectId.isValid(orderId)) throw new AppError(400, 'Invalid order id.');
    if (method === 'cod') throw new AppError(400, 'Cash on delivery needs no online payment.');
    const order: any = await Order.findOne({ _id: orderId, status: ANY_STATUS });
    if (!order) throw new AppError(404, 'Order not found.');
    if (order.paymentStatus === 'paid') throw new AppError(400, 'This order is already paid.');
    if (CLOSED.includes(order.status) || order.paymentStatus === 'refunded') throw new AppError(400, 'This order is closed, so it cannot be paid.');
    if (order.status === 'delivered') throw new AppError(400, 'This order is already delivered. Please call us about the payment.');

    const ready = isReady(method);
    // Only the two gateways have a demo screen; Nagad and Rocket are paid through SSLCommerz.
    if (!ready && !(config.payment.demo && ['bkash', 'sslcommerz'].includes(method))) {
        throw new AppError(400, `${LABEL[method] || method} is not available right now. Please choose another way to pay.`);
    }

    // A booked parcel already carries the cash to collect: paying online too would take the money twice.
    if (order.consignmentId) throw new AppError(400, 'This order is already with the courier. Please pay the courier when it arrives.');
    // What is still to pay: an advance already received is not charged again.
    const amount = toCollectOf(order);
    if (amount <= 0) throw new AppError(400, 'Nothing is left to pay on this order.');
    const returnBase = returnBaseOf(origin);
    const txn: any = await Transaction.create({
        order: order._id,
        user: order.user || null,
        method,
        amount,
        status: 'pending',
        gateway: ready ? method : DEMO,
        returnBase,
    });
    const transactionId = String(txn._id);
    if (order.status === INCOMPLETE) {
        if (order.paymentMethod !== method) await Order.updateOne({ _id: order._id }, { $set: { paymentMethod: method } });
        await CheckoutService.payment(order._id, 'payment', LABEL[method] || method);
    }

    if (!ready) {
        return { redirectUrl: `${returnBase}/payment/simulate?txn=${transactionId}&method=${method}&amount=${amount}`, transactionId };
    }
    try {
        if (method === 'sslcommerz') {
            return { redirectUrl: await sslcommerzCreate(order, transactionId, amount), transactionId };
        }
        const { url, paymentID } = await bkashCreate(order, transactionId, amount, returnBase);
        await Transaction.updateOne({ _id: txn._id }, { $set: { paymentID, gatewayTxnId: paymentID } });
        return { redirectUrl: url, transactionId };
    } catch (err) {
        await Transaction.updateOne({ _id: txn._id }, { $set: { status: 'failed', failReason: 'The payment page could not be opened' } });
        throw err instanceof AppError ? err : new AppError(502, 'The payment could not be started. Please try again.');
    }
};

/** Pay again after a failed or unfinished attempt, with the same method or another one. */
const retryPayment = async (transactionId: string, method?: PaymentMethod, origin?: string): Promise<InitResult> => {
    const old = await findTxn(transactionId);
    if (old.status === 'success') throw new AppError(400, 'This payment already succeeded.');
    return initPayment({ orderId: String(old.order), method: method || old.method, origin });
};

/** "Pay cash instead", from the page after an unfinished payment: places the saved order. */
const payCash = async ({ transactionId, orderId }: { transactionId?: string; orderId?: string }) => {
    const id = transactionId ? String((await findTxn(transactionId)).order) : String(orderId || '');
    const order: any = Types.ObjectId.isValid(id) ? await Order.findOne({ _id: id, status: ANY_STATUS }).select('orderId status').lean() : null;
    if (!order) throw new AppError(404, 'Order not found.');
    if (order.status === INCOMPLETE) {
        const { methods } = await getAvailableMethods();
        if (!methods.some((m) => m.id === 'cod')) throw new AppError(400, 'Cash on delivery is not available right now.');
        await placeOrder(id, { method: 'cod', note: 'Order placed, to be paid on delivery' });
    } else if (CLOSED.includes(order.status)) throw new AppError(400, 'This order is closed. Please order again.');
    return { _id: id, orderId: order.orderId };
};

/* ─── Coming back from the gateway ────────────────────────── */

/**
 * SSLCommerz sends the browser (success / fail / cancel) and its own server message (ipn).
 * None of them is believed: anyone can post to these addresses, so SSLCommerz is asked.
 */
const handleSslcommerzCallback = async (
    kind: 'success' | 'fail' | 'cancel' | 'ipn',
    payload: Record<string, any>,
): Promise<Outcome & { returnBase: string }> => {
    const id = String(payload.tran_id || '');
    const txn: any = Types.ObjectId.isValid(id) ? await Transaction.findById(id) : null;
    const returnBase = txn?.returnBase || trim(config.payment.frontend_url);
    if (!txn || txn.gateway !== 'sslcommerz') return { transactionId: '', status: 'failed', returnBase };
    if (['success', 'refunded'].includes(txn.status)) return { transactionId: id, status: txn.status, returnBase };

    const v = await sslcommerzCheck(id, txn.amount, payload.val_id ? String(payload.val_id) : undefined);
    const said = kind === 'ipn' ? String(payload.status || '').toUpperCase() : kind.toUpperCase();
    const ended: Ended | undefined = said === 'CANCEL' || said === 'CANCELLED'
        ? { status: 'cancelled', reason: NOT_FINISHED }
        : said === 'FAIL' || said === 'FAILED'
            ? { status: 'failed', reason: 'The bank or wallet declined the payment' }
            : undefined;
    return { ...(await applyVerdict(txn, v, ended)), returnBase };
};

/** The bKash return page: finish the payment, or record why it was not finished. */
const executeBkash = async (paymentID: string, status = ''): Promise<Outcome> => {
    const txn: any = await Transaction.findOne({ method: 'bkash', gateway: 'bkash', paymentID: String(paymentID) });
    if (!txn) throw new AppError(404, 'We could not find this bKash payment.');
    const id = String(txn._id);
    if (['success', 'refunded'].includes(txn.status)) return { transactionId: id, status: txn.status };

    const s = status.toLowerCase();
    if (s === 'cancel' || s === 'failure') {
        return applyVerdict(txn, await bkashCheck(id, txn.paymentID, txn.amount), s === 'cancel'
            ? { status: 'cancelled', reason: NOT_FINISHED }
            : { status: 'failed', reason: 'bKash declined the payment' });
    }
    return applyVerdict(txn, await bkashExecute(id, txn.paymentID, txn.amount));
};

/** The demo screen's three buttons. Only ever touches a demo attempt. */
const confirmSimulated = async (transactionId: string, outcome: 'success' | 'fail' | 'cancel'): Promise<Outcome> => {
    if (!config.payment.demo) throw new AppError(403, 'Demo payment is switched off.');
    const txn = await findTxn(transactionId);
    if (txn.gateway !== DEMO) throw new AppError(400, 'This is not a demo payment.');
    if (['success', 'refunded'].includes(txn.status)) return { transactionId, status: txn.status };
    if (outcome === 'success') {
        if (txn.status !== 'pending') throw new AppError(400, 'This payment has ended. Please start again.');
        const order: any = await Order.findOne({ _id: txn.order, status: ANY_STATUS }).select('status paymentStatus').lean();
        if (order?.paymentStatus === 'paid') throw new AppError(400, 'This order is already paid.');
        if (!order || CLOSED.includes(order.status)) throw new AppError(400, 'This order is closed, so it cannot be paid.');
        await settlePaid(txn._id, { ref: `DEMO-${Date.now()}`, raw: { demo: true } });
    } else {
        await settleFailed(txn._id, outcome === 'cancel'
            ? { status: 'cancelled', reason: NOT_FINISHED }
            : { status: 'failed', reason: 'Demo: the payment was declined' });
    }
    const now: any = await Transaction.findById(txn._id).select('status').lean();
    return { transactionId, status: now.status };
};

/* ─── Reading payments ────────────────────────────────────── */

/** An attempt without the gateway's raw answer, which holds card and wallet details. */
const view = (t: any) => ({
    _id: t._id,
    order: t.order,
    method: t.method,
    amount: t.amount,
    status: t.status,
    gateway: t.gateway,
    gatewayTxnId: ['success', 'refunded'].includes(t.status) ? t.gatewayTxnId : '',
    demo: t.gateway === DEMO,
    failReason: t.failReason || '',
    paidAt: t.paidAt,
    createdAt: t.createdAt,
    refund: t.refund,
});

const verifyPayment = async (transactionId: string) => {
    const txn = await findTxn(transactionId);
    const order: any = await Order.findOne({ _id: txn.order, status: ANY_STATUS }).select('orderId paymentStatus paymentMethod total status').lean();
    const { refund: _refund, order: _order, ...transaction } = view(txn);
    return { transaction, orderPaymentStatus: order?.paymentStatus || 'pending', order };
};

const getMyTransactions = async (userId: string) => {
    const rows: any[] = await Transaction.find({ user: userId }).sort({ createdAt: -1 }).limit(200)
        .populate('order', 'orderId total paymentStatus status').lean();
    // Attempts that never became an order are left out (populate gives no order for them).
    return rows.filter((t) => t.order).map((t) => ({ ...view(t), refund: t.refund ? { amount: t.refund.amount, at: t.refund.at } : undefined }));
};

/* ─── The payments desk (admin) ───────────────────────────── */

const forOrder = async (orderId: string) => {
    if (!Types.ObjectId.isValid(orderId)) throw new AppError(400, 'Invalid order id.');
    return (await Transaction.find({ order: orderId }).sort({ createdAt: -1 }).lean()).map(view);
};

const canAsk = (txn: any) => isReady(txn.gateway) && (txn.gateway !== 'bkash' || Boolean(txn.paymentID));
const askGateway = (txn: any): Promise<Verdict> => (txn.gateway === 'sslcommerz'
    ? sslcommerzCheck(String(txn._id), txn.amount)
    : bkashCheck(String(txn._id), txn.paymentID, txn.amount));

/** Ask the gateway what really happened — for a customer who says "I paid". */
const recheck = async (transactionId: string) => {
    const txn = await findTxn(transactionId);
    const same = (message: string) => ({ transactionId, status: txn.status as TransactionStatus, message });
    if (txn.status === 'success') return same('This payment is confirmed.');
    if (txn.status === 'refunded') return same('This payment was sent back.');
    if (txn.gateway === DEMO) return same('This was a demo payment — there is no gateway to ask.');
    if (!canAsk(txn)) return same('The gateway has no record of this attempt.');
    const v = await askGateway(txn);
    const out = await applyVerdict(txn, v);
    const message = out.status === 'success' ? 'The money did come — the order is now paid.'
        : v.state === 'unpaid' ? 'The gateway says the customer has not paid.'
            : v.state === 'failed' ? `Not paid: ${v.reason}` : 'The gateway gave no clear answer. Try again in a few minutes.';
    return { ...out, message };
};

/** Send one attempt's whole amount back. Locked first, so two clicks never send it twice. */
const refund = async (transactionId: string, reason: string, viewer: Viewer) => {
    const { amount } = await findTxn(transactionId);
    const by = actorOf(viewer);
    const txn: any = await Transaction.findOneAndUpdate(
        { _id: transactionId, status: 'success', refund: { $exists: false } },
        { $set: { refund: { state: 'processing', amount, reason, refId: '', at: new Date(), by } } },
        { new: true },
    );
    if (!txn) throw new AppError(400, 'Only a received payment can be sent back, and only once.');
    const demo = txn.gateway === DEMO;
    const order: any = await Order.findOne({ _id: txn.order, status: ANY_STATUS }).select('orderId').lean();

    let r: RefundResult;
    if (demo) r = { state: 'done', refId: `DEMO-R-${Date.now()}` };
    else if (!isReady(txn.gateway)) r = { state: 'failed', reason: 'The gateway keys are not set on the server.' };
    else if (txn.gateway === 'sslcommerz') r = await sslcommerzRefund(transactionId, txn.gatewayTxnId, amount, reason);
    else r = await bkashRefund(txn.paymentID, txn.gatewayTxnId, amount, order?.orderId || '', reason);

    if (r.state === 'failed') {
        await Transaction.updateOne({ _id: txn._id }, { $unset: { refund: 1 } });
        throw new AppError(502, `The money was not sent back. ${r.reason || ''}`.trim());
    }
    if (r.state === 'unknown') {
        // Kept locked: it may have gone through, and a second try could pay twice.
        throw new AppError(502, "The gateway did not answer, so we can't tell if the money went. Check its merchant panel before doing anything else.");
    }
    await Transaction.updateOne({ _id: txn._id }, { $set: { status: 'refunded', 'refund.state': 'done', 'refund.refId': r.refId || '' } });

    // The order is refunded unless another payment for it still stands (it was paid twice).
    const still = await Transaction.exists({ order: txn.order, status: 'success' });
    const note = `৳${amount} sent back by ${LABEL[txn.method] || txn.method}${demo ? ' (demo)' : ''}`;
    const updated: any = await Order.findByIdAndUpdate(txn.order, {
        ...(still ? {} : { $set: { paymentStatus: 'refunded' } }),
        $push: { timeline: { $each: [
            ...(still ? [] : [{ status: 'payment_refunded', note, by, createdAt: new Date() }]),
            { status: 'admin_note', note: `${note}. Reason: ${reason}`, by, createdAt: new Date() },
        ] } },
    }, { new: true });
    emitFinanceUpdate('payment_status:refunded');
    if (updated && !still) {
        notifyOrderPayment(updated, 'refunded');
        // Google Analytics takes the sale back (only if it was reported).
        onOrderStatus(updated._id, 'refunded').catch((e) => console.error('[tracking] refund:', e?.message || e));
    }
    return { transactionId, status: 'refunded' as TransactionStatus, message: demo ? 'Demo refund done — no real money moved.' : `৳${amount} is on its way back to the customer.` };
};

/** What is set up and what is still missing — names of the keys only, never the keys. */
const getSetup = () => {
    const apiUrl = trim(config.payment.backend_url);
    const siteUrl = trim(config.payment.frontend_url);
    const ssl = (name: string) => `${apiUrl}/api/payments/sslcommerz/${name}`;
    const missing = (keys: Record<string, string>) => Object.entries(keys).filter(([, v]) => !v).map(([k]) => k);
    return {
        demoAllowed: config.payment.demo,
        siteUrl,
        apiUrl,
        gateways: [
            {
                id: 'sslcommerz', label: 'SSLCommerz', configured: sslcommerzReady(), sandbox: config.sslcommerz.sandbox,
                missing: missing({ SSLCZ_STORE_ID: config.sslcommerz.store_id, SSLCZ_STORE_PASSWD: config.sslcommerz.store_passwd }),
                callbacks: { IPN: ssl('ipn'), Success: ssl('success'), Fail: ssl('fail'), Cancel: ssl('cancel') },
            },
            {
                id: 'bkash', label: 'bKash', configured: bkashReady(), sandbox: config.bkash.sandbox,
                missing: missing({ BKASH_APP_KEY: config.bkash.app_key, BKASH_APP_SECRET: config.bkash.app_secret, BKASH_USERNAME: config.bkash.username, BKASH_PASSWORD: config.bkash.password }),
                callbacks: { Callback: `${siteUrl}/payment/bkash/callback` },
            },
        ],
    };
};

/* ─── Attempts nobody came back from ──────────────────────── */

/**
 * A customer may pay and then close the browser before it returns. Every ten minutes the
 * gateway is asked about attempts left open: paid ones are settled, and after an hour the
 * rest are closed so the order shows "payment not finished". (A late yes still counts.)
 */
const sweep = async (): Promise<void> => {
    const now = Date.now();
    // Paid, but the server stopped before the order was placed: finish it.
    for (const o of await Order.find({ status: INCOMPLETE, paymentStatus: 'paid', updatedAt: { $lte: new Date(now - 60e3) } }).select('_id').limit(50).lean()) {
        await placeOrder(o._id, { note: 'Order placed after the payment' });
    }
    // The payment was saved, but the server stopped before the order was marked paid. An order
    // whose payment staff changed by hand since is left as they put it.
    const lately = await Transaction.find({ status: 'success', paidAt: { $gte: new Date(now - 7 * 24 * 3600e3), $lte: new Date(now - 60e3) } }).sort({ paidAt: 1 }).lean();
    for (let i = 0; i < lately.length; i += 200) {
        const part: any[] = lately.slice(i, i + 200);
        const unpaid = new Set((await Order.find({
            _id: { $in: part.map((t) => t.order) }, status: ANY_STATUS, paymentStatus: { $in: ['pending', 'failed'] },
            'timeline.status': { $nin: ['payment_received', 'payment_paid', 'payment_pending'] },
        }).select('_id').lean()).map((o: any) => String(o._id)));
        for (const txn of part) if (unpaid.delete(String(txn.order))) await payOrder(txn);
    }
    const rows: any[] = await Transaction.find({
        status: { $in: ['initiated', 'pending'] },
        createdAt: { $lte: new Date(now - 15 * 60e3), $gte: new Date(now - 7 * 24 * 3600e3) },
    }).sort({ updatedAt: 1 }).limit(50);
    for (const txn of rows) {
        const v: Verdict = canAsk(txn) ? await askGateway(txn) : { state: 'unpaid' };
        const old = now - +new Date(txn.createdAt) > 3600e3;
        // No answer from the gateway is not a "no": leave it open and ask again.
        await applyVerdict(txn, v, old && v.state !== 'unknown' ? { status: 'cancelled', reason: NOT_FINISHED } : undefined);
        // To the back of the queue, so a long list is worked through in turn.
        await Transaction.updateOne({ _id: txn._id }, { $set: { updatedAt: new Date() } });
    }
};

export function startPaymentSweep(): void {
    const run = () => sweep().catch((e) => console.error('[payments] sweep failed:', e?.message || e));
    setInterval(run, 10 * 60e3).unref();
    setTimeout(run, 30e3).unref();
}

/* ─── What checkout may offer ─────────────────────────────── */

/**
 *   'gateway' — hand off to the provider. live:true once its keys are set (sandbox:true =
 *               the provider's test mode); live:false = our demo screen, no money moves.
 *   'manual'  — no gateway, but the shop published a wallet number: the customer sends
 *               money and types the receipt details.
 *   'cod'     — pay on delivery.
 * Nagad and Rocket have no gateway of their own here — SSLCommerz takes both — so they
 * are offered only with a published number.
 */
const WALLETS: GatewayMethod[] = ['bkash', 'nagad', 'rocket'];

const getAvailableMethods = async () => {
    const { SiteContent } = require('../siteContent/siteContent.model');
    const site = await SiteContent.findOne({ _key: 'main' }).select('payment').lean();
    const pay: any = site?.payment || {};
    const methods: any[] = [];

    if (sslcommerzReady()) methods.push({ id: 'sslcommerz', label: 'SSLCommerz', mode: 'gateway', live: true, sandbox: config.sslcommerz.sandbox });
    else if (config.payment.demo) methods.push({ id: 'sslcommerz', label: 'SSLCommerz', mode: 'gateway', live: false });

    for (const id of WALLETS) {
        const wallet = pay[id] || {};
        if (wallet.active === false) continue;
        if (isReady(id)) methods.push({ id, label: LABEL[id], mode: 'gateway', live: true, sandbox: config.bkash.sandbox });
        else if (wallet.number) methods.push({ id, label: LABEL[id], mode: 'manual', live: false, number: wallet.number, accountType: wallet.accountType || 'Personal' });
        else if (id === 'bkash' && config.payment.demo) methods.push({ id, label: LABEL[id], mode: 'gateway', live: false });
    }

    if (pay?.cod?.active !== false) methods.push({ id: 'cod', label: 'Cash on Delivery', mode: 'cod', live: true });
    return { methods, instructions: pay.instructions || '' };
};

export const PaymentService = {
    initPayment, retryPayment, payCash,
    handleSslcommerzCallback, executeBkash, confirmSimulated,
    verifyPayment, getMyTransactions,
    forOrder, recheck, refund, getSetup,
    getAvailableMethods, sweep,
};

export type { ITransaction };
