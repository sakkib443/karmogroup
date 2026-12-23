import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { RootState } from '../store';
import { logout } from '../slices/authSlice';
import { API_URL, API_CONFIGURED } from '@/config/api';

const rawBaseQuery = fetchBaseQuery({
    baseUrl: API_URL,
    prepareHeaders: (headers, { getState }) => {
        const token = (getState() as RootState).auth.token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null);
        if (token) {
            headers.set('authorization', `Bearer ${token}`);
        }
        return headers;
    },
});

// Wrapper that handles 401 → auto logout
const baseQueryWithAuth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
    // A build with no NEXT_PUBLIC_API_URL has nowhere to send this. Fail here
    // rather than let it out of the browser — a localhost fallback goes to the
    // *visitor's* machine and makes Chrome ask each of them for permission.
    // See src/config/api.ts.
    if (!API_CONFIGURED) {
        return { error: { status: 'CUSTOM_ERROR', error: 'No API configured (NEXT_PUBLIC_API_URL is unset)' } };
    }

    const result = await rawBaseQuery(args, api, extraOptions);

    if (result.error && result.error.status === 401) {
        // Token expired or invalid — only logout & redirect if user had a token
        const token = (api.getState() as RootState)?.auth?.token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null);
        if (token) {
            api.dispatch(logout());
            if (typeof window !== 'undefined') {
                // Only the dashboard needs a login. On the shop pages an old login just ends quietly:
                // the visitor keeps reading, and can still order as a guest.
                const { pathname, search } = window.location;
                if (pathname.startsWith('/dashboard')) {
                    window.location.href = `/login?redirect=${encodeURIComponent(pathname + search)}&expired=true`;
                }
            }
        }
    }

    return result;
};

export const baseApi = createApi({
    reducerPath: 'api',
    baseQuery: baseQueryWithAuth,
    tagTypes: ['Stats', 'Orders', 'Products', 'Users', 'Analytics', 'PageContent', 'SiteContent', 'Categories', 'Payments', 'Shipping', 'Coupons', 'Reviews', 'Shops', 'Offers', 'Roles', 'Invoices', 'Returns', 'Chat', 'Notifications', 'Dashboard', 'Attributes', 'Inventory', 'Payouts', 'Units', 'Fraud', 'Suppliers', 'Purchases', 'Warehouses', 'Transfers', 'Expenses', 'Investors', 'Accounts', 'Jobs', 'Applications', 'Counters', 'Checkouts', 'Vendors'],
    endpoints: () => ({}),
});
