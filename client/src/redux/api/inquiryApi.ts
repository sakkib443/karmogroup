/* eslint-disable @typescript-eslint/no-explicit-any */
import { baseApi } from './baseApi';

const api = baseApi.enhanceEndpoints({ addTagTypes: ['Inquiries'] });

export const inquiryApi = api.injectEndpoints({
    endpoints: (builder) => ({
        // Public: create inquiry (no auth)
        createInquiry: builder.mutation({
            query: (data) => ({ url: '/inquiries', method: 'POST', body: data }),
            invalidatesTags: ['Inquiries'],
        }),
        // Admin: the desk's list (status, source, assigned, dateFrom / dateTo, searchTerm, page, limit)
        getInquiries: builder.query<any, Record<string, string | number | undefined>>({
            query: (params) => ({ url: '/inquiries', params }),
            providesTags: ['Inquiries'],
        }),
        // Admin: one inquiry with its log, the customer it belongs to and their other messages
        getInquiry: builder.query<any, string>({
            query: (id) => `/inquiries/${id}`,
            providesTags: (_r, _e, id) => [{ type: 'Inquiries', id }],
        }),
        // Admin: who an inquiry can be handed to
        getInquiryStaff: builder.query<any, void>({
            query: () => '/inquiries/staff',
        }),
        // Public: get inquiries by product
        getProductInquiries: builder.query({
            query: (productId) => `/inquiries/product/${productId}`,
        }),
        // Admin: status (pending | in_progress | replied | closed) and / or the latest note
        updateInquiryStatus: builder.mutation<any, { id: string; data: { status?: string; adminReply?: string } }>({
            query: ({ id, data }) => ({ url: `/inquiries/${id}`, method: 'PATCH', body: data }),
            invalidatesTags: ['Inquiries'],
        }),
        addInquiryNote: builder.mutation<any, { id: string; text: string }>({
            query: ({ id, text }) => ({ url: `/inquiries/${id}/notes`, method: 'POST', body: { text } }),
            invalidatesTags: ['Inquiries'],
        }),
        assignInquiry: builder.mutation<any, { id: string; staffId: string }>({
            query: ({ id, staffId }) => ({ url: `/inquiries/${id}/assign`, method: 'POST', body: { staffId } }),
            invalidatesTags: ['Inquiries'],
        }),
        replyInquiry: builder.mutation<any, { id: string; channel: 'sms' | 'email'; message: string }>({
            query: ({ id, channel, message }) => ({ url: `/inquiries/${id}/reply`, method: 'POST', body: { channel, message } }),
            invalidatesTags: ['Inquiries'],
        }),
        // Admin: delete inquiry
        deleteInquiry: builder.mutation({
            query: (id) => ({ url: `/inquiries/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Inquiries'],
        }),
    }),
});

export const {
    useCreateInquiryMutation,
    useGetInquiriesQuery,
    useGetInquiryQuery,
    useGetInquiryStaffQuery,
    useGetProductInquiriesQuery,
    useUpdateInquiryStatusMutation,
    useAddInquiryNoteMutation,
    useAssignInquiryMutation,
    useReplyInquiryMutation,
    useDeleteInquiryMutation,
} = inquiryApi;
