import { baseApi } from './baseApi';

// Incomplete orders: who came to the checkout and did not order.
// Super admin, admin, manager, online sales. Backend: /api/checkouts (modules/checkout).

export type CheckoutTab = 'all' | 'payment' | 'details' | 'opened' | 'recovered';
export type FollowState = '' | 'called' | 'no_answer' | 'not_interested';

export interface ICheckoutVisit {
    _id: string;
    name: string; phone: string; email: string; address: string; area: string; city: string;
    items: { name: string; image?: string; size?: string; color?: string; quantity: number; price: number }[];
    total: number;
    method: string;
    stage: 'opened' | 'details' | 'payment';
    /** Times they came to the checkout, and to the payment page. */
    visits: number;
    payVisits: number;
    events: { type: string; note?: string; by?: string; at: string }[];
    /** Saved for the payment page, not placed. */
    order?: string; orderNo?: string;
    status: 'open' | 'ordered';
    orderedId?: string; orderedNo?: string; orderedAt?: string;
    followUp?: { state: FollowState; note?: string; by?: { name?: string }; at?: string };
    firstAt: string; lastAt: string;
    /** Active in the last ten minutes: may still be ordering. */
    here: boolean;
    pastOrders: number; pastDelivered: number;
}

type Count = { n: number; value: number };

export const checkoutApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getIncompleteOrders: builder.query<{
            data: { list: ICheckoutVisit[]; counts: Record<CheckoutTab, Count> };
            meta: { page: number; limit: number; total: number; totalPages: number };
        }, Record<string, string | number | undefined>>({
            query: (params) => ({ url: '/checkouts', params }),
            providesTags: ['Checkouts'],
        }),
        followCheckout: builder.mutation<unknown, { id: string; state: FollowState; note?: string }>({
            query: ({ id, ...body }) => ({ url: `/checkouts/${id}/follow`, method: 'PATCH', body }),
            invalidatesTags: ['Checkouts'],
        }),
        orderFromCheckout: builder.mutation<{ data: { _id: string; orderId: string } }, string>({
            query: (id) => ({ url: `/checkouts/${id}/order`, method: 'POST' }),
            invalidatesTags: ['Checkouts', 'Orders', 'Stats', 'Dashboard'],
        }),
    }),
});

export const { useGetIncompleteOrdersQuery, useFollowCheckoutMutation, useOrderFromCheckoutMutation } = checkoutApi;
