/* eslint-disable @typescript-eslint/no-explicit-any */
import { baseApi } from './baseApi';

/** A buyer as the Customers list shows them (customer.service.ts on the server). */
export interface CustomerRow {
    _id: string; firstName: string; lastName?: string; email?: string; phone?: string; status: string; createdAt: string;
    defaultDiscount?: number; orders: number; placed: number; soldOrders: number; delivered: number; cancelled: number; returned: number;
    sales: number; received: number; due: number; firstOrderAt?: string | null; lastOrderAt?: string | null;
    guest: boolean; joinedByOrder: boolean; city: string; area: string;
}
export interface CustomerStats {
    total: number; ordered: number; never: number; repeat: number; fromOrders: number; guests: number; newThisMonth: number;
    withDue: number; sales: number; received: number; due: number;
    top: { _id: string; firstName: string; lastName?: string; phone?: string; sales: number; soldOrders: number }[];
}
export type CustomerQuery = Record<string, string | number | undefined>;

const api = baseApi.enhanceEndpoints({ addTagTypes: ['CustomerProfile'] });

export const customerApi = api.injectEndpoints({
    endpoints: (builder) => ({
        getCustomerList: builder.query<{ data: { customers: CustomerRow[]; stats: CustomerStats }; meta: { total: number; page: number; limit: number; totalPages: number } }, CustomerQuery>({
            query: (params) => ({ url: '/users/admin/customers/list', params }),
            providesTags: ['Users', 'Orders'],
        }),
        exportCustomers: builder.query<{ data: CustomerRow[] }, CustomerQuery>({
            query: (params) => ({ url: '/users/admin/customers/export', params }),
            keepUnusedDataFor: 0,
        }),
        getCustomerProfile: builder.query<{ data: any }, string>({
            query: (id) => `/users/admin/customers/${id}/profile`,
            providesTags: (_r, _e, id) => [{ type: 'CustomerProfile', id }, 'Users', 'Orders'],
        }),
        addCustomerNote: builder.mutation<{ data: any }, { id: string; text: string }>({
            query: ({ id, text }) => ({ url: `/users/admin/customers/${id}/notes`, method: 'POST', body: { text } }),
            invalidatesTags: (_r, _e, { id }) => [{ type: 'CustomerProfile', id }],
        }),
        deleteCustomerNote: builder.mutation<{ data: any }, { id: string; noteId: string }>({
            query: ({ id, noteId }) => ({ url: `/users/admin/customers/${id}/notes/${noteId}`, method: 'DELETE' }),
            invalidatesTags: (_r, _e, { id }) => [{ type: 'CustomerProfile', id }],
        }),
    }),
});

export const {
    useGetCustomerListQuery,
    useLazyExportCustomersQuery,
    useGetCustomerProfileQuery,
    useAddCustomerNoteMutation,
    useDeleteCustomerNoteMutation,
} = customerApi;
