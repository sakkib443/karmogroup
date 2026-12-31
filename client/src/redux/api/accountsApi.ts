import { baseApi } from './baseApi';

/**
 * Accounts — the money of every sold order, line by line, the vendors' running balances and the
 * cash book (super admin only). Backend: /api/accounts/* (see the Accounts contract).
 * Dates are Dhaka calendar days (YYYY-MM-DD, inclusive); money is whole taka.
 * No employee salary anywhere.
 */

export type AccountsSource = 'all' | 'own' | 'vendor';
export type CashAccountKey = 'bank' | 'bkash' | 'nagad' | 'rocket' | 'cash' | 'courier' | 'gateway';
export type PaymentAccount = 'bank' | 'bkash' | 'nagad' | 'cash';

/** Filters every money view takes. Flags are sent as '1' / '0'. */
export interface AccountsQuery {
    from?: string;
    to?: string;
    source?: AccountsSource;
    /** vendor ids, comma separated */
    vendor?: string;
    division?: string;
    q?: string;
    withCourier?: boolean;
    withGateway?: boolean;
    withCost?: boolean;
}

/** The money keys shared by the summary, its own / vendor split and the lines' totals. */
export interface AccountsMoney {
    orders?: number;
    pieces?: number;
    mrpTotal: number;
    mrpDiscount: number;
    saleTotal: number;
    couponDiscount: number;
    netSale: number;
    deliveryCharged: number;
    courier: number;
    gateway: number;
    commission: number;
    goodsCost: number;
    profit: number;
    received?: number;
    due?: number;
    courierEstimatedCount?: number;
    costMissingCount?: number;
}

export interface AccountsMonth { month: string; netSale: number; courier: number; gateway: number; commission: number; profit: number }

export interface AccountsSummary extends AccountsMoney {
    from: string;
    to: string;
    orders: number;
    pieces: number;
    received: number;
    due: number;
    courierEstimatedCount: number;
    costMissingCount: number;
    own: Partial<AccountsMoney>;
    vendor: Partial<AccountsMoney>;
    monthly: AccountsMonth[];
    /** courier charges on the period's parcels that are not sales (the courier brought it back, or it was delivered and sent back) */
    courierReturned?: { amount: number; count: number; estimatedCount: number };
    /** profit less courierReturned (when the courier checkbox is on) */
    profitAfterReturned?: number;
}

export interface AccountsLine {
    orderId: string;
    orderNo: string;
    date: string;
    status: string;
    source: 'own' | 'vendor';
    vendorName?: string;
    product: string;
    size?: string;
    qty: number;
    mrp: number;
    unitPrice: number;
    mrpDiscount: number;
    lineSale: number;
    couponShare: number;
    netSale: number;
    deliveryShare: number;
    courierShare: number;
    courierEstimated: boolean;
    gatewayShare: number;
    gatewayMethod?: string;
    gatewayEstimated?: boolean;
    commission: number;
    goodsCost: number;
    costMissing: boolean;
    profit: number;
    flags: string[];
}

export type AccountsLineTotals = Partial<Record<
    'qty' | 'mrp' | 'mrpDiscount' | 'lineSale' | 'couponShare' | 'netSale' | 'deliveryShare' | 'courierShare' | 'gatewayShare' | 'commission' | 'goodsCost' | 'profit',
    number
>>;

export interface AccountsLines {
    rows: AccountsLine[];
    /** real sums over every line the filters match (also when a checkbox keeps one out of the profit) */
    totals: AccountsLineTotals;
    total: number;
    page: number;
    pages: number;
    flags?: { withCourier: boolean; withGateway: boolean; withCost: boolean };
    /** a division / product filter is on: sales are the lines' money without delivery, like Analytics */
    deliveryLeftOut?: boolean;
}

export interface AccountsVendor {
    vendor: string;
    name: string;
    isDeleted?: boolean;
    orders: number;
    pieces: number;
    mrpTotal: number;
    vendorDiscount: number;
    saleTotal: number;
    commission: number;
    payableToKarmo: number;
    courier: number;
    gateway: number;
    karmoNet: number;
    karmoCollected: number;
    owedToVendor: number;
    owedByVendor: number;
    /** Karmo-collected orders: commission not yet owed because the money has not come in */
    pendingCommission: number;
    vendorCollectedOrders: number;
    karmoCollectedOrders: number;
    paidToVendor: number;
    receivedFromVendor: number;
    /** balance before the period (every order and payment before `from`) */
    opening: number;
    /** change in the period: owedByVendor − received − (owedToVendor − paid) */
    periodBalance: number;
    /** opening + periodBalance = the statement's closing; positive = the vendor owes Karmo */
    closing: number;
    /** same as closing */
    balance: number;
}

export interface StatementLine {
    name: string;
    size?: string;
    quantity: number;
    mrp?: number;
    salePrice?: number;
    discount?: number;
    commission?: number;
    saleTotal?: number;
    payable?: number;
}

export interface StatementRow {
    date: string;
    type: 'order' | 'payment';
    orderNo?: string;
    orderId?: string;
    vendorOrderId?: string;
    lines?: StatementLine[];
    saleTotal?: number;
    commission?: number;
    payable?: number;
    karmoCollected?: number;
    /** who took the customer's money; '' on payment rows */
    collectedBy?: 'vendor' | 'karmo' | '';
    /** true = by the automatic rule, false = set by staff on the order */
    collectedAuto?: boolean;
    pendingCommission?: number;
    owedByVendor?: number;
    owedToVendor?: number;
    paymentIn?: number;
    paymentOut?: number;
    /** the payment's own id, so it can be deleted from the statement */
    paymentId?: string;
    account?: PaymentAccount;
    note?: string;
    balance: number;
}

export interface VendorStatement {
    vendor: { _id?: string; name: string; phone?: string; address?: string; contactPerson?: string } | string;
    from: string;
    to: string;
    opening: number;
    rows: StatementRow[];
    closing: number;
    /** Σ pending commission of the period's orders */
    pendingCommission?: number;
}

export interface VendorPayment {
    _id: string;
    vendor: string | { _id: string; name: string };
    direction: 'in' | 'out';
    amount: number;
    date: string;
    account: PaymentAccount;
    note?: string;
    by?: { name?: string; role?: string } | string;
    createdAt?: string;
}

export interface VendorPaymentInput { vendor: string; direction: 'in' | 'out'; amount: number; date: string; account: PaymentAccount; note?: string }

export interface CashAccount { key: CashAccountKey; label: string; opening: number; in: number; out: number; closing: number }
export interface CashMovement { date: string; account: CashAccountKey; kind: string; ref?: string; note?: string; in: number; out: number; balance: number }
export interface CashCheck { account: CashAccountKey; actual: number; actualDate: string; expected: number; difference: number }
export interface Cashbook {
    from: string;
    to: string;
    openingDate: string;
    accounts: CashAccount[];
    /** one page, newest first */
    movements: CashMovement[];
    total: number;
    page: number;
    pages: number;
    limit: number;
    /** over every movement the account / kind filters match, not only the page */
    sums: { count: number; in: number; out: number };
    /** kinds present for the account filter */
    kinds: string[];
    check: CashCheck | null;
    /** the book's balance of checkAccount at the end of checkDate (Dhaka) */
    expectedAt: { account: CashAccountKey; date: string; expected: number } | null;
    demoSkipped?: number;
}

export interface AccountsSettings {
    gatewayRates: { sslcommerz: number; bkash: number; nagad: number; rocket: number };
    openingDate: string;
    openingBalances: { bank: number; bkash: number; nagad: number; rocket: number; cash: number };
    gatewaySettlesTo: 'bank' | 'gateway';
    /** the couriers' cash-collection (COD) charge, % of the cash collected */
    codChargePct?: { pathao: number; steadfast: number };
}


/* ─── Part 2: daily sales, by product, money entries, full account ─── */

/** One product (+ size + who sold it) inside a period, or a row of By product. */
export interface AccountsProductRow {
    product: string;
    size?: string;
    source: 'own' | 'vendor';
    vendorName?: string;
    qty: number;
    orders: number;
    mrpTotal: number;
    mrpDiscount: number;
    saleTotal: number;
    couponShare: number;
    netSale: number;
    deliveryShare: number;
    courierShare: number;
    gatewayShare: number;
    commission: number;
    /** = Profit */
    profit: number;
    received?: number;
    due?: number;
}

export interface AccountsPeriodTotals {
    mrpTotal: number; mrpDiscount: number; saleTotal: number; couponDiscount: number; netSale: number; deliveryCharged: number;
    courier: number; gateway: number; commission: number;
    /** = Profit */
    profit: number;
    received: number; due: number;
    orders?: number; pieces?: number;
}

export interface AccountsPeriod {
    /** YYYY-MM-DD or YYYY-MM */
    key: string;
    label?: string;
    orders: number;
    pieces: number;
    totals: AccountsPeriodTotals;
    /** biggest sale first */
    products: AccountsProductRow[];
    /** courier charges on this period's parcels that are not sales (returns) */
    courierReturned?: number;
    /** cash-book movements dated in this period: real money in and out; `moved` = between own accounts */
    money: { in: number; out: number; moved?: number; byAccount: { account: CashAccountKey; in: number; out: number }[] };
}

export interface AccountsDaily {
    from: string;
    to: string;
    group: 'day' | 'month';
    /** newest first; days with no sale and no money left out */
    periods: AccountsPeriod[];
    totals: AccountsPeriodTotals;
    money: { in: number; out: number };
    courierReturned?: number;
    profitAfterReturned?: number;
    deliveryLeftOut?: boolean;
}

export interface AccountsProducts {
    from?: string;
    to?: string;
    rows: AccountsProductRow[];
    totals: Partial<AccountsProductRow>;
    deliveryLeftOut?: boolean;
}

export type EntryKind = 'expense' | 'withdrawal' | 'transfer' | 'income';
export type MoneyAccount = 'bank' | 'bkash' | 'nagad' | 'rocket' | 'cash';

export interface MoneyEntryInput {
    kind: EntryKind;
    amount: number;
    date: string;
    /** 'gateway' only on a transfer: the online gateway paying out to one of the accounts */
    from?: MoneyAccount | 'gateway';
    to?: MoneyAccount;
    category?: string;
    note: string;
}

export interface MoneyEntry extends MoneyEntryInput {
    _id: string;
    by?: { name?: string; role?: string } | string;
    createdAt?: string;
}

export interface BalanceLine { key: string; label: string; amount: number; count?: number; /** cash-book kind */ kind?: string; account?: string; category?: string }
export interface BalanceAccount { account: MoneyAccount; label: string; system: number; actual: number | null; actualDate?: string | null; difference: number | null; systemOnActualDate?: number | null }

export interface AccountsBalance {
    date: string;
    openingDate: string;
    left: { opening: number; lines: BalanceLine[]; less: BalanceLine[]; total: number };
    right: { accounts: BalanceAccount[]; pending: { key: 'courier' | 'gateway'; label: string; amount: number }[]; total: number };
    balanced: boolean;
    /** Σ (actual − system) over checked accounts: < 0 missing, > 0 unexplained */
    difference: number;
    unchecked: string[];
    notInCash: { vendorOwes: number; stillToCollect: number };
    /** every order's own money (came in − given back) against the customer money the book holds for it */
    orders?: { held: number; inBook: number; difference: number; match: boolean; count: number; rows: { orderId: string; orderNo: string; held: number; inBook: number }[] };
}

const flag = (v: boolean | undefined) => (v === undefined ? undefined : v ? '1' : '0');

/** Query params for the API: blanks and 'all' left out, flags as '1' / '0'. */
export function accountsParams(q: object): Record<string, string> {
    const { withCourier, withGateway, withCost, ...rest } = q as AccountsQuery;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries({ ...rest, withCourier: flag(withCourier), withGateway: flag(withGateway), withCost: flag(withCost) })) {
        if (v === undefined || v === null || v === '' || v === 'all') continue;
        out[k] = String(v);
    }
    return out;
}

/* Accounts › Sales › By order: one row per order, as the owner's order sheet (31 Dec 2026). */
export type SheetPayPart = { kind: 'advance' | 'full' | 'due'; amount: number; method: string; status: 'received' | 'due'; rate: number; fee: number; feeActual: boolean };
export interface SheetRow {
    id: string; orderNo: string; date: string; createdAt: string; status: string; paymentStatus: string;
    customer: string; phone: string; source: 'own' | 'vendor'; vendorOrderId: string;
    lines: { product: string; size: string; qty: number; mrp: number; price: number; offPct: number; mrpTotal: number; total: number; commission: number }[];
    mrpTotal: number; goods: number; offTotal: number; coupon: number; couponCode: string;
    delivery: { charged: number; free: boolean; freeReason: string };
    total: number;
    courier: { carrier: string; booked: boolean; fee: number };
    payment: { plan: 'advance' | 'full' | 'cod'; parts: SheetPayPart[]; advanceFee: number; dueFee: number; feeTotal: number } | null;
    vendor: { name: string; sale: number; commission: number; payable: number; pct: number; fixed: boolean; collectedBy: 'vendor' | 'karmo'; paid: boolean; paidAt: string | null; paidBy: string } | null;
}
export interface OrderSheet {
    from: string; to: string; rows: SheetRow[]; total: number; page: number; pages: number; limit: number;
    gatewayRates: Record<string, number>; codChargePct: { pathao: number; steadfast: number };
}

const data = <T,>(r: { data: T }) => r.data;
const TAGS = ['Accounts', 'Orders', 'Payouts', 'Vendors'] as const;

export const accountsApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getAccountsSummary: builder.query<AccountsSummary, AccountsQuery>({
            query: (q) => ({ url: '/accounts/summary', params: accountsParams(q) }),
            transformResponse: data<AccountsSummary>,
            providesTags: [...TAGS],
        }),
        getAccountsLines: builder.query<AccountsLines, AccountsQuery & { page?: number; limit?: number; sort?: string }>({
            query: (q) => ({ url: '/accounts/lines', params: accountsParams(q) }),
            transformResponse: data<AccountsLines>,
            providesTags: [...TAGS],
        }),
        getAccountsVendors: builder.query<AccountsVendor[], AccountsQuery>({
            query: (q) => ({ url: '/accounts/vendors', params: accountsParams(q) }),
            transformResponse: data<AccountsVendor[]>,
            providesTags: [...TAGS],
        }),
        getVendorStatement: builder.query<VendorStatement, { id: string; from?: string; to?: string }>({
            query: ({ id, ...q }) => ({ url: `/accounts/vendors/${id}/statement`, params: accountsParams(q) }),
            transformResponse: data<VendorStatement>,
            providesTags: [...TAGS],
        }),
        getVendorPayments: builder.query<VendorPayment[], { vendor?: string; from?: string; to?: string }>({
            query: (q) => ({ url: '/accounts/vendor-payments', params: accountsParams(q) }),
            transformResponse: data<VendorPayment[]>,
            providesTags: ['Accounts'],
        }),
        addVendorPayment: builder.mutation<VendorPayment, VendorPaymentInput>({
            query: (body) => ({ url: '/accounts/vendor-payments', method: 'POST', body }),
            transformResponse: data<VendorPayment>,
            invalidatesTags: ['Accounts'],
        }),
        deleteVendorPayment: builder.mutation<unknown, string>({
            query: (id) => ({ url: `/accounts/vendor-payments/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Accounts'],
        }),
        getCashbook: builder.query<Cashbook, { from?: string; to?: string; account?: string; kind?: string; page?: number; limit?: number; checkAccount?: string; checkDate?: string }>({
            query: (q) => ({ url: '/accounts/cashbook', params: accountsParams(q) }),
            transformResponse: data<Cashbook>,
            providesTags: [...TAGS],
        }),
        saveBankCheck: builder.mutation<unknown, { account: CashAccountKey; actual: number; date: string }>({
            query: (body) => ({ url: '/accounts/check', method: 'PUT', body }),
            invalidatesTags: ['Accounts'],
        }),
        getOrderSheet: builder.query<OrderSheet, AccountsQuery & { page?: number; limit?: number; status?: string; order?: string }>({
            query: (q) => ({ url: '/accounts/orders', params: accountsParams(q) }),
            transformResponse: data<OrderSheet>,
            providesTags: [...TAGS],
        }),
        setVendorPaid: builder.mutation<unknown, { id: string; paid: boolean }>({
            query: ({ id, paid }) => ({ url: `/accounts/orders/${id}/vendor-paid`, method: 'PUT', body: { paid } }),
            invalidatesTags: ['Accounts'],
        }),
        getAccountsDaily: builder.query<AccountsDaily, AccountsQuery & { group?: 'day' | 'month'; allTime?: 1 }>({
            query: (q) => ({ url: '/accounts/daily', params: accountsParams(q) }),
            transformResponse: data<AccountsDaily>,
            providesTags: [...TAGS],
        }),
        getAccountsProducts: builder.query<AccountsProducts, AccountsQuery & { sort?: string }>({
            query: (q) => ({ url: '/accounts/products', params: accountsParams(q) }),
            transformResponse: data<AccountsProducts>,
            providesTags: [...TAGS],
        }),
        getMoneyEntries: builder.query<MoneyEntry[], { from?: string; to?: string; kind?: string; account?: string }>({
            query: (q) => ({ url: '/accounts/entries', params: accountsParams(q) }),
            transformResponse: (r: { data: MoneyEntry[] | { rows: MoneyEntry[] } }) => (Array.isArray(r.data) ? r.data : r.data?.rows || []),
            providesTags: ['Accounts'],
        }),
        addMoneyEntry: builder.mutation<MoneyEntry, MoneyEntryInput>({
            query: (body) => ({ url: '/accounts/entries', method: 'POST', body }),
            transformResponse: data<MoneyEntry>,
            invalidatesTags: ['Accounts'],
        }),
        deleteMoneyEntry: builder.mutation<unknown, string>({
            query: (id) => ({ url: `/accounts/entries/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Accounts'],
        }),
        getAccountsBalance: builder.query<AccountsBalance, { date?: string }>({
            query: (q) => ({ url: '/accounts/balance', params: accountsParams(q) }),
            transformResponse: data<AccountsBalance>,
            providesTags: [...TAGS],
        }),
        saveBalanceChecks: builder.mutation<unknown, { date: string; balances: Partial<Record<MoneyAccount, number>> }>({
            query: (body) => ({ url: '/accounts/checks', method: 'PUT', body }),
            invalidatesTags: ['Accounts'],
        }),
        getAccountsSettings: builder.query<AccountsSettings, void>({
            query: () => '/accounts/settings',
            transformResponse: data<AccountsSettings>,
            providesTags: ['Accounts'],
        }),
        updateAccountsSettings: builder.mutation<AccountsSettings, AccountsSettings>({
            query: (body) => ({ url: '/accounts/settings', method: 'PUT', body }),
            transformResponse: data<AccountsSettings>,
            invalidatesTags: ['Accounts'],
        }),
    }),
});

export const {
    useGetAccountsSummaryQuery,
    useLazyGetAccountsSummaryQuery,
    useGetAccountsLinesQuery,
    useGetAccountsVendorsQuery,
    useGetVendorStatementQuery,
    useGetVendorPaymentsQuery,
    useAddVendorPaymentMutation,
    useDeleteVendorPaymentMutation,
    useGetCashbookQuery,
    useLazyGetCashbookQuery,
    useSaveBankCheckMutation,
    useGetAccountsSettingsQuery,
    useUpdateAccountsSettingsMutation,
    useGetAccountsDailyQuery,
    useGetOrderSheetQuery,
    useSetVendorPaidMutation,
    useGetAccountsProductsQuery,
    useGetMoneyEntriesQuery,
    useAddMoneyEntryMutation,
    useDeleteMoneyEntryMutation,
    useGetAccountsBalanceQuery,
    useSaveBalanceChecksMutation,
} = accountsApi;
