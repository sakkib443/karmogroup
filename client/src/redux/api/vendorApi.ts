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
    /** Removed, but kept because old orders name it (only in lists asked withDeleted). */
    isDeleted?: boolean;
    createdAt: string;
    stats?: VendorStats;
    priceRows?: number;
    products?: number;
}

export type VendorInput = Partial<Pick<Vendor, 'name' | 'color' | 'contactPerson' | 'phone' | 'email' | 'address' | 'defaultCommission' | 'note' | 'isActive'>>;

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
    mrp: number;
    /** The vendor's price per piece from the price row (the order's price when there is no row). */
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

export interface VendorPriceLookup { date: string; row: VendorPrice | null; exactSize: boolean; many: boolean }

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
        getVendorPriceFor: builder.query<VendorPriceLookup, { id: string; product?: string; name?: string; size?: string; date?: string }>({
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
    useCreateVendorMutation,
    useUpdateVendorMutation,
    useDeleteVendorMutation,
    useGetVendorPricesQuery,
    useAddVendorPriceMutation,
    useUpdateVendorPriceMutation,
    useDeleteVendorPriceMutation,
    useLazyCheckVendorOrderIdQuery,
    useLazyGetVendorPriceForQuery,
    useRecalculateOrderVendorMutation,
    useSetOrderVendorMutation,
    useSetOrderAdvanceMutation,
    useLazyGetVendorChallanQuery,
} = vendorApi;
