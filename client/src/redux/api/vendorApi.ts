import { baseApi } from './baseApi';

/* ─── Vendors — /api/vendors ─────────────────────────────────────────────
 * Marketplaces that sell Karmo products (Othoba, CartUp, SaRa…). Each product has
 * terms with a vendor for a stretch of days: MRP, Karmo's own price, the vendor's
 * selling price and its commission. Money is BDT. A sale = an order confirmed onwards. */

export interface VendorStats {
    orders: number; pieces: number; sales: number; commission: number; karmoGets: number;
    /** Orders worked out from today's price list (no saved figures). */
    unsaved?: number;
    /** Orders that need a look (no price row for the day, commission cut down…), and the first 50 of them. */
    flagged?: number;
    flaggedOrders?: { _id: string; orderId: string; notes: string[] }[];
}

export interface Vendor {
    _id: string;
    name: string;
    color: string;
    contactPerson: string;
    phone: string;
    email: string;
    address: string;
    defaultCommission: number;
    note: string;
    isActive: boolean;
    // Who they are, how money is settled, the agreement (none of it changes any money).
    legalName?: string; website?: string; tradeLicense?: string; bin?: string; tin?: string;
    contactRole?: string; phone2?: string;
    accountsPerson?: string; accountsPhone?: string; accountsEmail?: string;
    settleBy?: '' | 'bank' | 'bkash' | 'nagad' | 'rocket' | 'cash';
    bankName?: string; bankBranch?: string; bankAccountName?: string; bankAccountNo?: string; walletNo?: string;
    settleCycle?: string;
    agreementFrom?: string | null; agreementTo?: string | null;
    returnTerms?: string;
    /** Removed, but kept because old orders name it (only in lists asked withDeleted). */
    isDeleted?: boolean;
    createdAt: string;
    stats?: VendorStats;
    priceRows?: number;
    products?: number;
}

export type VendorInput = Partial<Omit<Vendor, '_id' | 'isDeleted' | 'createdAt' | 'stats' | 'priceRows' | 'products'>>;

/**
 * A vendor's terms for a stretch of days, under a name: how many percent below MRP it sells,
 * and the commission it keeps. Covers every product without a price row of its own that day.
 */
export interface VendorCampaign {
    _id: string;
    vendor: string;
    name: string;
    validFrom: string;
    validTo: string | null;
    discountPct: number;
    commissionType: 'percent' | 'fixed';
    commissionValue: number;
    note: string;
    state: 'running' | 'upcoming' | 'ended';
    /** Orders sold under it. */
    orders?: number;
}
/** Dates are Dhaka calendar days, YYYY-MM-DD; validTo '' = until another campaign starts. */
export type VendorCampaignInput = { name?: string; validFrom?: string; validTo?: string; discountPct?: number; commissionType?: 'percent' | 'fixed'; commissionValue?: number; note?: string };

export interface VendorPrice {
    _id: string;
    vendor: string;
    productKey: string;
    productName: string;
    division: string;
    size: string;
    sku: string;
    mrp: number;
    regularPrice: number;
    salePrice: number;
    commissionType: 'percent' | 'fixed';
    commissionValue: number;
    validFrom: string;
    validTo: string | null;
    note: string;
    // Worked out by the server.
    discount: number;
    discountPercent: number;
    commission: number;
    karmoGets: number;
    state: 'running' | 'upcoming' | 'ended';
}

/** Dates are Dhaka calendar days, YYYY-MM-DD; validTo '' = until a newer price replaces it. */
export type VendorPriceInput = Omit<Partial<VendorPrice>, '_id' | 'vendor' | 'discount' | 'discountPercent' | 'commission' | 'karmoGets' | 'state' | 'validTo'> & { validTo?: string };

/** One line of a vendor order's money (saved on the order; vendor.service.ts → snapshotVendorLines). */
export interface VendorLine {
    name: string; size: string; sku: string; quantity: number;
    priceRow: string | null; rowSize: string;
    /** Where the terms came from (older orders have none). */
    terms?: 'row' | 'campaign' | 'default' | ''; campaignName?: string; discountPct?: number;
    /** The vendor's price by its terms (0 = none); salePrice differs only when an admin changed it. */
    listPrice?: number;
    /** Pieces still sold, when some came back. */
    soldQuantity?: number;
    mrp: number;
    /** What it sold for per piece: the order line's price. */
    salePrice: number;
    /** The order line's own price per piece. */
    linePrice: number;
    discount: number;
    commissionType: 'percent' | 'fixed' | 'default'; commissionValue: number; commissionPerPiece: number;
    commission: number; saleTotal: number; payable: number;
    flags: string[]; notes: string[];
    commissionRule: string;
    // Older names of the same figures.
    unitPrice: number; total: number; karmoGets: number;
}

export interface VendorChallan {
    orderId: string;
    orderDate: string;
    /** The Dhaka day whose prices were used. */
    priceDate: string;
    vendor: { name: string; contactPerson: string; phone: string; address: string; deleted?: boolean };
    vendorOrderId: string;
    customer: { fullName: string; phone: string; address: string; area?: string; city?: string };
    paymentMethod: string;
    paymentStatus: string;
    /** Received before delivery: the whole total when paid, else the advance. */
    advancePaid: number;
    /** saved = figures saved on the order; live / stale = worked out from today's price list. */
    figures: 'saved' | 'live' | 'stale';
    savedAt: string | null;
    lines: VendorLine[];
    totals: { sales: number; commission: number; payable: number };
    customerSide: { itemsTotal: number; discount: number; shipping: number; orderTotal: number; received: number; due: number };
    flags: string[];
    notes: string[];
}

export interface VendorPriceLookup {
    date: string; row: VendorPrice | null; exactSize: boolean; many: boolean;
    campaign?: VendorCampaign | null;
    /** The terms an order line gets: price = what the line must sell for (null = no vendor price that day). */
    terms?: { source: 'row' | 'campaign' | 'default'; mrp: number; price: number | null; discountPct: number; commissionType: 'percent' | 'fixed' | 'default'; commissionValue: number };
}

/* ─── Vendors › Performance and Vendor orders (vendor.performance.ts) ─── */

/** One vendor for the chosen days. Money = Accounts › Vendor accounts and the challan. */
export interface VendorPerformanceRow {
    vendor: string; name: string; color: string; isActive: boolean; isDeleted: boolean; defaultCommission: number;
    /** Every order in the days, whatever its status. */
    placed: number;
    /** Sold orders (confirmed onwards, not cancelled / returned / refunded / on hold). */
    orders: number; pieces: number; mrpTotal: number; mrpDiscount: number;
    saleTotal: number; commission: number; karmoGets: number;
    /** The customer's money on the sold orders: in so far, and still to come. */
    received: number; due: number;
    cancelled: number; returned: number; pending: number; hold: number;
    /** (cancelled + returned) / placed, %. */
    cancelRate: number; avgOrder: number; commissionRate: number;
    vendorCollectedOrders: number; karmoCollectedOrders: number; unsaved: number; flagged: number;
    topProducts: { name: string; pieces: number; saleTotal: number }[];
    /** Super admin only: Accounts' ledger for the days (+ closing = vendor owes Karmo). */
    ledger?: { owedByVendor: number; owedToVendor: number; receivedFromVendor: number; paidToVendor: number; periodBalance: number; opening: number; closing: number };
}
export interface VendorPerformance {
    from: string; to: string; withLedger: boolean;
    vendors: VendorPerformanceRow[];
    totals: Omit<VendorPerformanceRow, 'vendor' | 'name' | 'color' | 'isActive' | 'isDeleted' | 'defaultCommission' | 'topProducts' | 'vendorCollectedOrders' | 'karmoCollectedOrders' | 'unsaved' | 'flagged' | 'ledger'> & {
        ledger?: { owedByVendor: number; owedToVendor: number; receivedFromVendor: number; paidToVendor: number; closing: number };
    };
}
/** GET /vendors/report — what was sold through vendors, every way round (server: vendor.report.ts). */
export type VendorSum = { placed: number; orders: number; pieces: number; sale: number; commission: number; karmoGets: number };
export type VendorReportTotals = VendorSum & {
    mrpOff: number; cancelled: number; returned: number; pending: number; hold: number; average: number; commissionRate: number; cancelRate: number;
    /** The customers' money; null with a product or campaign picked (it belongs to whole orders). */
    received: number | null; due: number | null;
};
export interface VendorReport {
    from: string; to: string; totals: VendorReportTotals; previous: VendorReportTotals | null;
    daily: (VendorSum & { date: string })[];
    vendors: (VendorSum & { key: string; name: string; color: string; deleted: boolean; owes: number | null })[];
    products: (VendorSum & { key: string; name: string; division: string })[];
    /** key = a campaign's id, or 'price-list' (the product's own price row) or 'none'. */
    campaigns: (VendorSum & { key: string; name: string; vendor: string; discountPct?: number; commissionType?: 'percent' | 'fixed'; commissionValue?: number; validFrom?: string; validTo?: string | null })[];
    places: (VendorSum & { key: string; city: string; area: string })[];
    options: { products: { value: string; label: string }[]; campaigns: { value: string; label: string; vendor: string }[] };
}
export type VendorReportQuery = Range & { vendor?: string; product?: string; campaign?: string; places?: string; thana?: string; beforeFrom?: string; beforeTo?: string };
export interface VendorOrderRow {
    _id: string; orderId: string; vendor: string; vendorName: string; color: string; vendorOrderId: string; createdAt: string;
    customer: { name: string; phone: string };
    items: number; pieces: number; itemNames: string[];
    saleTotal: number; commission: number; karmoGets: number;
    figures: 'saved' | 'live' | 'stale' | 'missing'; sold: boolean;
    orderTotal: number; received: number; due: number;
    status: string; paymentStatus: string; paymentMethod: string; collectedBy: 'vendor' | 'karmo';
}
export interface VendorOrders {
    from: string; to: string; orders: VendorOrderRow[];
    /** Orders per vendor id (and 'all') with the same filters, for the tabs. */
    counts: Record<string, number>;
    total: number; page: number; pages: number; limit: number;
}

type Range = { from?: string; to?: string };
const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== 'all'));

export const vendorApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getVendors: builder.query<Vendor[], (Range & { active?: boolean; withDeleted?: boolean }) | void>({
            query: (p) => ({ url: '/vendors', params: clean({ ...(p || {}), active: p && p.active ? 'true' : undefined, withDeleted: p && p.withDeleted ? 'true' : undefined }) }),
            transformResponse: (r: { data: Vendor[] }) => r.data || [],
            providesTags: ['Vendors'],
        }),
        getVendor: builder.query<Vendor, { id: string } & Range>({
            query: ({ id, ...p }) => ({ url: `/vendors/${id}`, params: clean(p) }),
            transformResponse: (r: { data: Vendor }) => r.data,
            providesTags: (_r, _e, { id }) => [{ type: 'Vendors', id }],
        }),
        /** Every vendor side by side for the days (vendor = one or more ids). */
        getVendorPerformance: builder.query<VendorPerformance, Range & { vendor?: string }>({
            query: (p) => ({ url: '/vendors/performance', params: clean(p) }),
            transformResponse: (r: { data: VendorPerformance }) => r.data,
            providesTags: ['Vendors', 'Orders'],
        }),
        getVendorReport: builder.query<VendorReport, VendorReportQuery>({
            query: (p) => ({ url: '/vendors/report', params: clean(p) }),
            transformResponse: (r: { data: VendorReport }) => r.data,
            providesTags: ['Vendors', 'Orders'],
        }),
        /** Orders sold through vendors, with their figures. */
        getVendorOrders: builder.query<VendorOrders, Range & { vendor?: string; status?: string; search?: string; page?: number; limit?: number }>({
            query: (p) => ({ url: '/vendors/orders', params: clean(p) }),
            transformResponse: (r: { data: VendorOrders }) => r.data,
            providesTags: ['Vendors', 'Orders'],
        }),
        createVendor: builder.mutation<{ data: Vendor }, VendorInput>({
            query: (body) => ({ url: '/vendors', method: 'POST', body }),
            invalidatesTags: ['Vendors'],
        }),
        updateVendor: builder.mutation<{ data: Vendor }, VendorInput & { id: string }>({
            query: ({ id, ...body }) => ({ url: `/vendors/${id}`, method: 'PATCH', body }),
            invalidatesTags: ['Vendors', 'Orders'],
        }),
        deleteVendor: builder.mutation<{ message: string }, string>({
            query: (id) => ({ url: `/vendors/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Vendors'],
        }),
        getVendorPrices: builder.query<VendorPrice[], { id: string; search?: string; state?: string } & Range>({
            query: ({ id, ...p }) => ({ url: `/vendors/${id}/prices`, params: clean(p) }),
            transformResponse: (r: { data: VendorPrice[] }) => r.data || [],
            providesTags: ['Vendors'],
        }),
        addVendorPrice: builder.mutation<{ data: VendorPrice }, VendorPriceInput & { id: string }>({
            query: ({ id, ...body }) => ({ url: `/vendors/${id}/prices`, method: 'POST', body }),
            invalidatesTags: ['Vendors'],
        }),
        updateVendorPrice: builder.mutation<{ data: VendorPrice }, VendorPriceInput & { id: string; rowId: string }>({
            query: ({ id, rowId, ...body }) => ({ url: `/vendors/${id}/prices/${rowId}`, method: 'PATCH', body }),
            invalidatesTags: ['Vendors'],
        }),
        deleteVendorPrice: builder.mutation<{ message: string }, { id: string; rowId: string }>({
            query: ({ id, rowId }) => ({ url: `/vendors/${id}/prices/${rowId}`, method: 'DELETE' }),
            invalidatesTags: ['Vendors'],
        }),
        /** The vendor's price for one product (and size) on a day (default today). */
        getVendorCampaigns: builder.query<VendorCampaign[], string>({
            query: (id) => `/vendors/${id}/campaigns`,
            transformResponse: (r: { data: VendorCampaign[] }) => r.data || [],
            providesTags: ['Vendors'],
        }),
        addVendorCampaign: builder.mutation<{ data: VendorCampaign }, VendorCampaignInput & { id: string }>({
            query: ({ id, ...body }) => ({ url: `/vendors/${id}/campaigns`, method: 'POST', body }),
            invalidatesTags: ['Vendors'],
        }),
        updateVendorCampaign: builder.mutation<{ data: VendorCampaign }, VendorCampaignInput & { id: string; campaignId: string }>({
            query: ({ id, campaignId, ...body }) => ({ url: `/vendors/${id}/campaigns/${campaignId}`, method: 'PATCH', body }),
            invalidatesTags: ['Vendors'],
        }),
        deleteVendorCampaign: builder.mutation<{ message: string }, { id: string; campaignId: string }>({
            query: ({ id, campaignId }) => ({ url: `/vendors/${id}/campaigns/${campaignId}`, method: 'DELETE' }),
            invalidatesTags: ['Vendors'],
        }),
        getVendorPriceFor: builder.query<VendorPriceLookup, { id: string; product?: string; name?: string; size?: string; mrp?: number; date?: string }>({
            query: ({ id, ...p }) => ({ url: `/vendors/${id}/price`, params: clean(p) }),
            transformResponse: (r: { data: VendorPriceLookup }) => r.data,
            keepUnusedDataFor: 0,
        }),
        /** Admin: save an order's vendor figures again from today's price list. */
        recalculateOrderVendor: builder.mutation<{ data: VendorChallan }, string>({
            query: (orderId) => ({ url: `/vendors/orders/${orderId}/recalculate`, method: 'POST' }),
            invalidatesTags: ['Orders', 'Vendors'],
        }),
        /** Is this vendor order ID already on another order? */
        checkVendorOrderId: builder.query<{ used: boolean; order: { _id: string; orderId: string } | null }, { vendor: string; vendorOrderId: string; except?: string }>({
            query: (p) => ({ url: '/vendors/check-order-id', params: clean(p) }),
            transformResponse: (r: { data: { used: boolean; order: { _id: string; orderId: string } | null } }) => r.data,
            keepUnusedDataFor: 0,
        }),

        /* ─── On an order ─── */
        /** vendorCollects: who took the customer's money (Accounts) — true vendor, false Karmo, null = automatic. */
        setOrderVendor: builder.mutation<unknown, { id: string; vendor: string; vendorOrderId: string; vendorCollects?: boolean | null }>({
            query: ({ id, ...body }) => ({ url: `/orders/admin/${id}/vendor`, method: 'PATCH', body }),
            invalidatesTags: ['Orders', 'Vendors', 'Accounts'],
        }),
        /** method: how the advance came in (Accounts cashbook); left out = unchanged. */
        setOrderAdvance: builder.mutation<unknown, { id: string; amount: number; method?: AdvanceMethod }>({
            query: ({ id, amount, method }) => ({ url: `/orders/admin/${id}/advance`, method: 'PATCH', body: method ? { amount, method } : { amount } }),
            invalidatesTags: ['Orders', 'Accounts'],
        }),
        getVendorChallan: builder.query<VendorChallan, string>({
            query: (id) => `/orders/admin/${id}/vendor-challan`,
            transformResponse: (r: { data: VendorChallan }) => r.data,
            keepUnusedDataFor: 0,
        }),
    }),
});

/** How an advance came in (order.advanceMethod). */
export type AdvanceMethod = 'cash' | 'bkash' | 'nagad' | 'rocket' | 'bank' | 'sslcommerz';
export const ADVANCE_METHODS: { value: AdvanceMethod; label: string }[] = [
    { value: 'cash', label: 'Cash' }, { value: 'bkash', label: 'bKash' }, { value: 'nagad', label: 'Nagad' },
    { value: 'rocket', label: 'Rocket' }, { value: 'bank', label: 'Bank' }, { value: 'sslcommerz', label: 'Card / online' },
];

export const {
    useGetVendorsQuery,
    useGetVendorQuery,
    useGetVendorPerformanceQuery,
    useGetVendorReportQuery,
    useGetVendorOrdersQuery,
    useCreateVendorMutation,
    useUpdateVendorMutation,
    useDeleteVendorMutation,
    useGetVendorPricesQuery,
    useAddVendorPriceMutation,
    useUpdateVendorPriceMutation,
    useDeleteVendorPriceMutation,
    useGetVendorCampaignsQuery,
    useAddVendorCampaignMutation,
    useUpdateVendorCampaignMutation,
    useDeleteVendorCampaignMutation,
    useLazyCheckVendorOrderIdQuery,
    useLazyGetVendorPriceForQuery,
    useRecalculateOrderVendorMutation,
    useSetOrderVendorMutation,
    useSetOrderAdvanceMutation,
    useLazyGetVendorChallanQuery,
} = vendorApi;
