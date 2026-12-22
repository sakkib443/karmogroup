/**
 * Who took the customer's money on a marketplace (vendor) order. No imports, so the order
 * pages and Accounts can both use it.
 *
 * VENDOR-COLLECTED: staff marked it fully paid with no courier booking, no online gateway /
 * send-money transaction and no advance: the marketplace took the money, so the vendor owes
 * Karmo the payable (sale − commission).
 * KARMO-COLLECTED: everything else (Karmo's courier, an online payment, an advance): Karmo
 * owes the vendor its commission, on the money actually received.
 * order.vendorCollects (true / false) overrides the rule; empty = the rule.
 */
export const ADVANCE_METHODS = ['cash', 'bkash', 'nagad', 'rocket', 'bank', 'sslcommerz'] as const;
export type AdvanceMethod = (typeof ADVANCE_METHODS)[number];

/**
 * The id order.service updatePaymentStatus makes up when staff mark an order paid by hand
 * (`PAY-` + Date.now()). It is no proof that money came online, so it never counts as one.
 */
export const STAFF_PAID_TXN = /^PAY-\d{10,}$/;
const realTxn = (v: unknown) => {
    const s = String(v || '').trim();
    return !!s && !STAFF_PAID_TXN.test(s);
};

/**
 * Real proof of online money on the order: the gateway's own id (payment.service settlePaid
 * writes txn.gatewayTxnId into transactionId) or a send-money id typed in at checkout or on
 * the desk (paymentDetails.transactionId). The id staff's "mark paid" makes up is not proof, so
 * an order classifies the same whether it was created paid or marked paid later.
 */
export const hasOnlineTransaction = (o: any) =>
    o?.paymentMethod !== 'cod' && (realTxn(o?.transactionId) || realTxn(o?.paymentDetails?.transactionId));

/** What the rule says, ignoring the override. */
export const vendorCollectsByRule = (o: any) =>
    !!o?.vendor && o.paymentStatus === 'paid' && !o.consignmentId && !hasOnlineTransaction(o) && !(Number(o.advancePaid) > 0);

export const vendorCollectsOf = (o: any) =>
    !!o?.vendor && (typeof o.vendorCollects === 'boolean' ? o.vendorCollects : vendorCollectsByRule(o));

/** For the order page: { by: 'vendor' | 'karmo', auto } (null for Karmo's own orders). */
export const collectedByOf = (o: any) =>
    o?.vendor ? { by: vendorCollectsOf(o) ? 'vendor' : 'karmo', auto: typeof o.vendorCollects !== 'boolean', rule: vendorCollectsByRule(o) ? 'vendor' : 'karmo' } : null;
