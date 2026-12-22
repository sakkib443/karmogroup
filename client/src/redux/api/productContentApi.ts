/* eslint-disable @typescript-eslint/no-explicit-any */
import { baseApi } from './baseApi';

/** One product's saved edit as the editor sees it. */
export interface ProductContentState {
    category: string;
    slug: string;
    override: Record<string, unknown>;
    updatedAt: string | null;
    updatedBy: { name?: string; role?: string } | null;
    versions: { index: number; at: string; by?: { name?: string } }[];
}

export interface EditedProduct {
    category: string;
    slug: string;
    fields: string[];
    updatedAt: string;
    updatedBy?: { name?: string };
}

/**
 * Admin → Products → edit. Backend: /api/products/content (read: super admin, admin, manager;
 * save / reset: super admin, admin). See backend/src/app/modules/product/productContent.ts.
 */
export const productContentApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        /** Every saved edit, as the website reads it: { "<category>/<slug>": edit }. */
        getProductOverrides: builder.query<{ data: Record<string, any> }, void>({
            query: () => ({ url: '/products/content', method: 'GET' }),
            providesTags: [{ type: 'Products', id: 'CONTENT' }],
        }),
        getEditedProducts: builder.query<{ data: EditedProduct[] }, void>({
            query: () => ({ url: '/products/content/admin/list', method: 'GET' }),
            providesTags: [{ type: 'Products', id: 'CONTENT' }],
        }),
        getProductContent: builder.query<{ data: ProductContentState }, { category: string; slug: string }>({
            query: ({ category, slug }) => ({ url: `/products/content/${category}/${slug}`, method: 'GET' }),
            providesTags: (_r, _e, { category, slug }) => [{ type: 'Products', id: `CONTENT-${category}/${slug}` }],
        }),
        saveProductContent: builder.mutation<{ data: ProductContentState }, { category: string; slug: string; override: Record<string, unknown> }>({
            query: ({ category, slug, override }) => ({ url: `/products/content/${category}/${slug}`, method: 'PUT', body: { override } }),
            invalidatesTags: (_r, _e, { category, slug }) => [{ type: 'Products', id: 'CONTENT' }, { type: 'Products', id: `CONTENT-${category}/${slug}` }],
        }),
        resetProductContent: builder.mutation<{ data: ProductContentState }, { category: string; slug: string }>({
            query: ({ category, slug }) => ({ url: `/products/content/${category}/${slug}`, method: 'DELETE' }),
            invalidatesTags: (_r, _e, { category, slug }) => [{ type: 'Products', id: 'CONTENT' }, { type: 'Products', id: `CONTENT-${category}/${slug}` }],
        }),
    }),
});

export const { useGetProductOverridesQuery, useGetEditedProductsQuery, useGetProductContentQuery, useSaveProductContentMutation, useResetProductContentMutation } = productContentApi;
