import { Types } from 'mongoose';

export type PaymentMethod = 'bkash' | 'sslcommerz' | 'nagad' | 'rocket' | 'cod';

// Gateway methods = everything except cash-on-delivery.
export type GatewayMethod = Exclude<PaymentMethod, 'cod'>;

export type TransactionStatus =
    | 'initiated'
    | 'pending'
    | 'success'
    | 'failed'
    | 'cancelled'
    | 'refunded';

export interface ITransaction {
    order: Types.ObjectId;
    user?: Types.ObjectId | null;
    method: PaymentMethod;
    amount: number;
    status: TransactionStatus;
    gateway: string;
    gatewayTxnId: string;
    /** bKash paymentID — stays when gatewayTxnId becomes the trxID. */
    paymentID?: string;
    gatewayResponse?: unknown;
    /** Why it did not go through, in words a person can read. */
    failReason?: string;
    /** Where the browser goes back to (the site it came from, on a local machine). */
    returnBase?: string;
    paidAt?: Date;
    refund?: {
        state: 'processing' | 'done';
        amount: number;
        reason: string;
        refId: string;
        at: Date;
        by?: { id?: unknown; name?: string; role?: string };
    };
    createdAt?: Date;
    updatedAt?: Date;
}
