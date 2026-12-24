import { baseApi } from './baseApi';

/* ─── GET /dashboard/summary — the admin home page in one call ─────────────
 * Money is BDT as a plain number. Day keys are 'YYYY-MM-DD' in Asia/Dhaka. */

export interface DashboardDay {
    date: string;
    revenue: number;
    orders: number;
    cancelled: number;
}

export interface DashboardStatusCount {
    status: string;
    count: number;
}

export interface DashboardSummary {
    generatedAt: string;
    timezone: string;
    today: string;

    revenueToday: number;
    deliveryToday: number;
    ordersToday: number;
    pendingOrders: number;
    skuCount: number;
    customers: number;
    newCustomers30d: number;

    series: DashboardDay[];
    seriesTotals: { revenue: number; orders: number; cancelled: number };
    previousTotals: { revenue: number; orders: number };

    needsAttention: {
        pendingOrders: number;
        courierFlagged: number;
        courierFlaggedByStatus: DashboardStatusCount[];
        pendingReviews: number;
        pendingReturns: number;
    };

    todayByStatus: DashboardStatusCount[];
    latestOrders: {
        _id: string;
        orderId: string;
        customer: string;
        phone: string;
        status: string;
        paymentStatus: string;
        paymentMethod: string;
        total: number;
        itemCount: number;
        createdAt: string;
    }[];

    topProducts: {
        productId: string;
        name: string;
        thumbnail: string;
        units: number;
        revenue: number;
    }[];
    salesByCategory: { categoryId: string | null; name: string; revenue: number; units: number }[];
}

export const dashboardApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        // Admin home. Also tagged with the collections it summarises, so an order,
        // product, review or return change elsewhere refreshes it.
        getAdminDashboard: builder.query<DashboardSummary, void>({
            query: () => '/dashboard/summary',
            transformResponse: (res: { data: DashboardSummary }) => res.data,
            providesTags: ['Dashboard', 'Orders', 'Products', 'Reviews', 'Returns'],
        }),

        // A light call the Health and Scanner pages use to see that the reports answer.
        getDashboardSummary: builder.query({
            query: () => '/reports/overview',
            providesTags: ['Analytics'],
        }),
        getApiHealth: builder.query({
            query: () => '/health',
            providesTags: ['Stats'],
        }),
    }),
});

export const {
    useGetAdminDashboardQuery,
    useGetDashboardSummaryQuery,
    useGetApiHealthQuery,
} = dashboardApi;
