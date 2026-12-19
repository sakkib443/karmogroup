import { baseApi } from "./baseApi";

/** One attempt to pay an order, as the admin sees it. */
export interface IOrderPayment {
    _id: string;
    method: string;
    amount: number;
    status: 'initiated' | 'pending' | 'success' | 'failed' | 'cancelled' | 'refunded';
    gateway?: string;
    gatewayTxnId?: string;
    /** The demo screen, not real money. */
    demo?: boolean;
    failReason?: string;
    createdAt: string;
    /** state 'processing' = the gateway never answered, so nobody knows if the money went. */
    refund?: { state?: 'processing' | 'done'; amount?: number; reason?: string; refId?: string; at?: string; by?: { name?: string } };
}

type PaymentActionResult = { transactionId: string; status: IOrderPayment['status']; message?: string };

export interface IPaymentConfig {
    demoAllowed: boolean;
    gateways: { id: 'sslcommerz' | 'bkash'; label: string; configured: boolean; sandbox: boolean; missing: string[]; callbacks: Record<string, string> }[];
    siteUrl: string;
    apiUrl: string;
}

export const paymentApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        // ===== Customer / gateway endpoints =====
        // Checkout: which payment methods are enabled — Backend route: GET /api/payments/methods
        getPaymentMethods: builder.query({
            query: () => ({
                url: '/payments/methods',
                method: 'GET',
            }),
            providesTags: ['Payments'],
        }),
        // bKash callback: execute the payment — Backend route: POST /api/payments/bkash/execute
        // Body: { paymentID, status? }  →  data: { transactionId, status }. Called for a cancel too.
        executeBkash: builder.mutation({
            query: (data) => ({
                url: '/payments/bkash/execute',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Payments', 'Orders'],
        }),
        // Init a payment for an order — Backend route: POST /api/payments/init
        // Body: { orderId, method }  →  data: { redirectUrl, transactionId }
        initPayment: builder.mutation({
            query: (data) => ({
                url: '/payments/init',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Payments', 'Orders'],
        }),
        // Verify a transaction — Backend route: GET /api/payments/verify/:transactionId
        // data: { transaction, orderPaymentStatus, order }
        verifyPayment: builder.query({
            query: (transactionId) => ({
                url: `/payments/verify/${transactionId}`,
                method: 'GET',
            }),
            providesTags: (result, error, transactionId) => [{ type: 'Payments', id: transactionId }],
        }),
        // My payment history — Backend route: GET /api/payments/my  →  data: Transaction[]
        getMyPayments: builder.query({
            query: (params) => ({
                url: '/payments/my',
                method: 'GET',
                params,
            }),
            providesTags: ['Payments'],
        }),
        // Pay again for the same order, with the same method or another one. No login needed.
        // Backend route: POST /api/payments/:transactionId/retry  →  data: { redirectUrl, transactionId }
        // Cash on delivery instead, for an order that stopped at the payment page.
        payCash: builder.mutation<{ data: { _id: string; orderId: string } }, { transactionId?: string; orderId?: string }>({
            query: (body) => ({ url: '/payments/cash', method: 'POST', body }),
            invalidatesTags: ['Payments', 'Orders'],
        }),

        retryPayment: builder.mutation({
            query: ({ transactionId, method }: { transactionId: string; method?: string }) => ({
                url: `/payments/${transactionId}/retry`,
                method: 'POST',
                body: method ? { method } : {},
            }),
            invalidatesTags: ['Payments', 'Orders'],
        }),
        // DEV-SIMULATION confirm — Backend route: POST /api/payments/simulate/confirm
        // Body: { transactionId, outcome: 'success' | 'fail' | 'cancel' }  →  data: { transactionId, status }
        confirmSimulatedPayment: builder.mutation({
            query: (data) => ({
                url: '/payments/simulate/confirm',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: (result, error, arg) => [
                'Payments',
                { type: 'Payments', id: arg?.transactionId },
                'Orders',
            ],
        }),

        // ===== Admin endpoints =====
        // Every attempt to pay one order, newest first (super admin, admin, manager)
        getOrderPayments: builder.query<{ data: IOrderPayment[] }, string>({
            query: (orderId) => `/payments/admin/order/${orderId}`,
            providesTags: ['Payments', 'Orders'],
        }),
        // Ask the gateway what really happened to an attempt (super admin, admin)
        recheckPayment: builder.mutation<{ message?: string; data?: PaymentActionResult }, string>({
            query: (transactionId) => ({ url: `/payments/admin/${transactionId}/recheck`, method: 'POST' }),
            invalidatesTags: ['Payments', 'Orders', 'Analytics'],
        }),
        // Send the money back at the gateway; a demo payment only pretends (super admin, admin)
        refundPayment: builder.mutation<{ message?: string; data?: PaymentActionResult }, { transactionId: string; reason: string }>({
            query: ({ transactionId, reason }) => ({ url: `/payments/admin/${transactionId}/refund`, method: 'POST', body: { reason } }),
            invalidatesTags: ['Payments', 'Orders', 'Analytics'],
        }),
        // Are the gateways set up? Names of missing keys only, never their values.
        getPaymentConfig: builder.query<{ data: IPaymentConfig }, void>({
            query: () => '/payments/admin/config',
            providesTags: ['Payments'],
        }),
    }),
});

export const {
    // Customer / gateway hooks
    useGetPaymentMethodsQuery,
    useExecuteBkashMutation,
    useInitPaymentMutation,
    useVerifyPaymentQuery,
    useGetMyPaymentsQuery,
    usePayCashMutation,
    useRetryPaymentMutation,
    useConfirmSimulatedPaymentMutation,
    // Admin hooks
    useGetOrderPaymentsQuery,
    useRecheckPaymentMutation,
    useRefundPaymentMutation,
    useGetPaymentConfigQuery,
} = paymentApi;
