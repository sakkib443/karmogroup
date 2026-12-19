import { baseApi } from './baseApi';

// Fraud check — every phone number's history, worked out live from the orders.
// Super admin, admin, manager, online sales. Backend: /api/fraud (modules/fraud).

export type FraudRisk = 'none' | 'low' | 'medium' | 'high';
export type FraudTab = 'open' | 'all' | 'refused' | 'cancelled' | 'high';

export interface IFraudCustomer {
    phone: string;
    name: string;
    orders: number;
    delivered: number;
    /** Parcels not taken at the door (came back from the courier). */
    refused: number;
    cancelled: number;
    returnedLater: number;
    open: number;
    spent: number;
    lastAt: string;
    success: number | null;
    risk: FraudRisk;
    openOrders: { _id: string; orderId: string; status: string; total: number }[];
    lastProblem: { _id: string; orderId: string; kind: 'refused' | 'cancelled'; reason: string; at: string } | null;
    problems: { _id: string; orderId: string; kind: 'refused' | 'cancelled'; reason: string; at: string }[];
}

export interface IFraudLookup extends IFraudCustomer {
    recent: { _id: string; orderId: string; status: string; total: number; createdAt: string; refused: boolean; reason: string }[];
}

export interface IFraudSummary { risky: number; high: number; open: number; refused: number; cancelled: number }

/* ── Fake orders: each order is scored when it is placed, then a person decides ── */

export type FraudVerdict = '' | 'genuine' | 'fake';
export type FraudOrderTab = 'review' | 'high' | 'fake' | 'genuine' | 'all';

/** The fake-order check kept on an order (staff only; the customer never gets it). */
export interface IOrderRisk {
    score: number;
    level: FraudRisk;
    reasons: { code: string; text: string; points: number }[];
    checkedAt?: string;
    verdict?: FraudVerdict;
    verdictBy?: { name?: string; role?: string } | null;
    verdictAt?: string;
    verdictNote?: string;
}

export interface IFraudOrder {
    _id: string;
    orderId: string;
    status: string;
    total: number;
    paymentMethod: string;
    paymentStatus: string;
    demoPayment?: boolean;
    createdAt: string;
    items: number;
    shippingAddress: { fullName?: string; phone?: string; address?: string; city?: string };
    risk?: IOrderRisk;
}

export interface IFraudOrderSummary { review: number; high: number; fake: number; genuine: number; /** Open website orders never scored. */ unchecked: number }

export interface IFraudBlock {
    _id: string;
    type: 'phone' | 'ip';
    value: string;
    reason?: string;
    by?: { name?: string } | null;
    createdAt: string;
}

type Meta = { page: number; limit: number; total: number; totalPages: number };

export const fraudApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getFraudCustomers: builder.query<{ data: { list: IFraudCustomer[]; summary: IFraudSummary }; meta: Meta }, { tab?: FraudTab; search?: string; page?: number; limit?: number }>({
            query: (params) => ({ url: '/fraud/customers', params }),
            providesTags: ['Fraud', 'Orders'],
        }),
        lookupFraudHistory: builder.query<{ data: IFraudLookup | null }, string>({
            query: (q) => ({ url: '/fraud/lookup', params: { q } }),
            providesTags: ['Fraud', 'Orders'],
            keepUnusedDataFor: 30,
        }),
        getFraudForOrder: builder.query<{ data: IFraudLookup | null }, string>({
            query: (orderId) => `/fraud/order/${orderId}`,
            providesTags: ['Fraud', 'Orders'],
        }),

        // Orders the fake-order check stopped at — GET /fraud/orders
        getFraudOrders: builder.query<{ data: { list: IFraudOrder[]; summary: IFraudOrderSummary }; meta: Meta }, { tab?: FraudOrderTab; search?: string; page?: number; limit?: number }>({
            query: (params) => ({ url: '/fraud/orders', params }),
            providesTags: ['Fraud', 'Orders'],
        }),
        // Genuine / fake / '' to take it back. 'fake' also cancels the order, so stock moves.
        setOrderVerdict: builder.mutation<{ message?: string; data?: unknown }, { id: string; verdict: FraudVerdict; note?: string; blockPhone?: boolean; blockIp?: boolean }>({
            query: ({ id, ...body }) => ({ url: `/fraud/orders/${id}/verdict`, method: 'PATCH', body }),
            invalidatesTags: ['Fraud', 'Orders', 'Products'],
        }),
        recheckOrderRisk: builder.mutation<{ message?: string; data?: { risk?: IOrderRisk } }, string>({
            query: (id) => ({ url: `/fraud/orders/${id}/recheck`, method: 'POST' }),
            invalidatesTags: ['Fraud', 'Orders'],
        }),
        checkOpenOrders: builder.mutation<{ message?: string; data?: { checked: number; risky: number } }, void>({
            query: () => ({ url: '/fraud/check-open', method: 'POST' }),
            invalidatesTags: ['Fraud', 'Orders'],
        }),
        // Phones and internet addresses (IP) that cannot order
        getFraudBlocks: builder.query<{ data: IFraudBlock[] }, void>({
            query: () => '/fraud/blocks',
            providesTags: ['Fraud'],
        }),
        addFraudBlock: builder.mutation<{ message?: string; data?: IFraudBlock }, { type: 'phone' | 'ip'; value: string; reason: string }>({
            query: (body) => ({ url: '/fraud/blocks', method: 'POST', body }),
            invalidatesTags: ['Fraud'],
        }),
        removeFraudBlock: builder.mutation<{ message?: string }, string>({
            query: (id) => ({ url: `/fraud/blocks/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Fraud'],
        }),
    }),
});

export const {
    useGetFraudCustomersQuery, useLookupFraudHistoryQuery, useGetFraudForOrderQuery,
    useGetFraudOrdersQuery, useSetOrderVerdictMutation, useRecheckOrderRiskMutation, useCheckOpenOrdersMutation,
    useGetFraudBlocksQuery, useAddFraudBlockMutation, useRemoveFraudBlockMutation,
} = fraudApi;
