import { Schema, model } from 'mongoose';

/**
 * Accounts (super admin): the few things staff type in. Everything else on the Accounts page
 * is worked out from the orders, courier payouts and vendor figures (accounts.service.ts).
 */

export const MONEY_ACCOUNTS = ['bank', 'bkash', 'nagad', 'rocket', 'cash'] as const;
/** Every account of the cashbook: the money accounts, plus money still with couriers and the gateway. */
export const CASHBOOK_ACCOUNTS = [...MONEY_ACCOUNTS, 'courier', 'gateway'] as const;
export const ACCOUNT_LABEL: Record<string, string> = {
    bank: 'Bank', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', cash: 'Cash',
    courier: 'With couriers', gateway: 'Online gateway',
};

const actorSchema = new Schema({
    id: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, default: '' },
    role: { type: String, default: '' },
}, { _id: false });

/** One document (key 'main'). Gateway rates are percent of the money received online. */
const settingsSchema = new Schema({
    key: { type: String, default: 'main', unique: true },
    gatewayRates: {
        sslcommerz: { type: Number, default: 2.5 },
        bkash: { type: Number, default: 1.5 },
        nagad: { type: Number, default: 1.5 },
        rocket: { type: Number, default: 1.5 },
    },
    /** YYYY-MM-DD (Dhaka). Money movements before this day are left out of the cashbook. '' = from the start. */
    openingDate: { type: String, default: '' },
    openingBalances: {
        bank: { type: Number, default: 0 },
        bkash: { type: Number, default: 0 },
        nagad: { type: Number, default: 0 },
        rocket: { type: Number, default: 0 },
        cash: { type: Number, default: 0 },
    },
    /** Where online-gateway money goes once the fee is off: straight to the bank, or kept in the gateway account. */
    gatewaySettlesTo: { type: String, enum: ['bank', 'gateway'], default: 'bank' },
    /** The couriers' cash-collection (COD) charge, % of the cash collected. Empty = the server's own setting (Pathao 1%, Steadfast 0%). */
    codChargePct: {
        pathao: { type: Number },
        steadfast: { type: Number },
    },
    updatedBy: { type: actorSchema, default: undefined },
}, { timestamps: true });

export const AccountsSettings = model('AccountsSettings', settingsSchema);

/** Money paid to or received from a vendor (marketplace), by hand. */
const vendorPaymentSchema = new Schema({
    vendor: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
    /** in = the vendor paid Karmo; out = Karmo paid the vendor. */
    direction: { type: String, enum: ['in', 'out'], required: true },
    amount: { type: Number, required: true, min: 1 },
    /** The Dhaka day of the payment (stored as its first moment). */
    date: { type: Date, required: true },
    account: { type: String, enum: MONEY_ACCOUNTS, required: true },
    note: { type: String, default: '' },
    by: { type: actorSchema, default: undefined },
    /** Removed payments stay on record (who removed it and when) and leave every total. */
    deletedAt: { type: Date },
    deletedBy: { type: actorSchema, default: undefined },
}, { timestamps: true });
vendorPaymentSchema.index({ vendor: 1, date: 1 });
vendorPaymentSchema.index({ date: 1 });

export const VendorPayment = model('VendorPayment', vendorPaymentSchema);

/** The balance staff saw in an account (bank statement, bKash app) on a day: checked against the cashbook. */
const balanceCheckSchema = new Schema({
    account: { type: String, enum: CASHBOOK_ACCOUNTS, required: true },
    actual: { type: Number, required: true },
    /** YYYY-MM-DD (Dhaka): the balance at the end of this day. */
    date: { type: String, required: true },
    by: { type: actorSchema, default: undefined },
}, { timestamps: true });
balanceCheckSchema.index({ account: 1, createdAt: -1 });

export const BalanceCheck = model('BalanceCheck', balanceCheckSchema);

/**
 * Money moved by hand that is not an order, a courier payout or a vendor payment: an expense
 * (rent, packaging, ads — never salary), the owner taking money out, a transfer between two
 * accounts, or other income. Shown in the cashbook as kinds expense / withdrawal /
 * transfer_out + transfer_in / income.
 */
export const ENTRY_KINDS = ['expense', 'withdrawal', 'transfer', 'income'] as const;
const moneyEntrySchema = new Schema({
    kind: { type: String, enum: ENTRY_KINDS, required: true },
    amount: { type: Number, required: true, min: 1 },
    /** The Dhaka day (stored as its first moment). */
    date: { type: Date, required: true },
    from: { type: String, enum: [...MONEY_ACCOUNTS, 'gateway', ''], default: '' },   // 'gateway' only on a transfer
    to: { type: String, enum: [...MONEY_ACCOUNTS, ''], default: '' },
    category: { type: String, default: '' },
    note: { type: String, required: true },
    by: { type: actorSchema, default: undefined },
    /** Removed entries stay on record (who removed it and when) and leave every total. */
    deletedAt: { type: Date },
    deletedBy: { type: actorSchema, default: undefined },
}, { timestamps: true });
moneyEntrySchema.index({ date: 1 });

export const MoneyEntry = model('MoneyEntry', moneyEntrySchema);
