import { baseApi } from './baseApi';

// Sales reports and staff activity (super admin, admin, manager). Backend: /api/reports.

export type Range = { from: string; to: string };

export interface ISalesReport {
    from: string; to: string; days: number;
    /** One or two days, hour by hour up to now ("2026-12-28T14"); empty over more days. */
    hourly: { date: string; orders: number; revenue: number }[];
    totals: {
        orders: number; sold: number; soldValue: number; average: number;
        delivered: number; deliveredValue: number; cancelled: number; cancelledValue: number;
        returned: number; returnedValue: number; discount: number; shipping: number;
        pending: number; pendingValue: number; hold: number; holdValue: number;
        /** Money in for the sales (paid in full, or the advance so far); due = soldValue − earned. */
        earned: number; due: number; pieces: number;
        /** The products in the sales, after discount and without delivery: what the product lists add up to. */
        goods: number;
    };
    /**
     * By the day it happened, whatever day the order was placed: parcels delivered and money
     * that came in or went back on these dates (= the dashboard's "Delivered today", = Payments).
     * null with a product picked.
     */
    onDates: { delivered: number; deliveredValue: number; received: number; refunded: number } | null;
    /** The dates the page compares with (periodBefore), same filters. */
    previous: { from: string; to: string; orders: number; sold: number; soldValue: number; average: number; delivered: number; deliveredValue: number; cancelled: number; returned: number };
    daily: { date: string; orders: number; sold: number; revenue: number; delivered: number; cancelled: number }[];
    divisions: { division: string; pieces: number; value: number; parts: { part: string; pieces: number; value: number }[] }[];
    /** Every division that was ever ordered. */
    sellable: string[];
    products: { name: string; pieces: number; value: number }[];
    sources: { source: string; orders: number; value: number }[];
    /** Karmo's own orders ('website') and each vendor's. */
    sellers: { key: string; name: string; color: string; orders: number; value: number }[];
    /** Sold through marketplaces (inside the totals), with the vendors' commission; null with a product picked. */
    vendors?: IVendorsSold & { rows: { vendor: string; name: string; color: string; orders: number; value: number; goods: number; commission: number; karmoGets: number; collectedByVendor: number }[] } | null;
    payments: { method: string; orders: number; value: number }[];
    /** `orders`, `value`, `delivered`: each order once, also when the same person took and confirmed it. */
    staff: { id: string; name: string; role: string; taken: number; takenValue: number; confirmed: number; confirmedValue: number; delivered: number; orders: number; value: number }[];
}

export type AnalyticsQuery = Range & {
    division?: string; part?: string; parts?: string; vendor?: string; source?: string; paymentMethod?: string;
    places?: string; thana?: string; zonePlaces?: string;
    /** The dates to compare with (periodBefore): for the ▲ / ▼ on Analytics. */
    beforeFrom?: string; beforeTo?: string;
};

/** The parts of Analytics beyond the money: who, what, where, when. */
/** `n` orders came in; `sold` of them stand as sales, worth `value`. */
export type Counts = { n: number; sold: number; delivered: number; cancelled: number; value: number };

export interface IBreakdown {
    customerTotals: { customers: number; repeat: number; orders: number; value: number; repeatValue: number };
    customers: (Omit<Counts, 'n'> & { phone: string; name: string; orders: number; first: string; last: string })[];
    places: (Counts & { city: string; area: string })[];
    products: { name: string; division: string; part: string; pieces: number; orders: number; value: number }[];
    types: { division: string; pieces: number; orders: number; value: number }[];
    sources: (Counts & { key: string })[];
    /** Karmo's own orders ('website') and each vendor's. */
    sellers: (Counts & { key: string; name: string; color: string })[];
    payments: (Counts & { key: string })[];
    byStatus: { status: string; n: number }[];
    hours: number[];
    weekdays: number[];
    cancelReasons: { reason: string; n: number }[];
    coupons: { code: string; n: number }[];
}

export interface IOrderRow {
    _id: string; orderId: string; createdAt: string; status: string; source: string; paymentMethod: string; paymentStatus: string;
    vendor: string; vendorOrderId: string; name?: string; phone?: string; city?: string; area?: string; address?: string;
    items: { name: string; quantity: number }[]; amount: number; delivery: number; discount: number; total: number;
}

export type StaffCounts = { taken: number; confirmed: number; cancelled: number; shipped: number; sms: number; scans: number; challans: number; inquiries: number };

export interface IStaffReport {
    from: string; to: string;
    rows: (StaffCounts & { id: string; name: string; role: string; status: string; total: number })[];
    totals: StaffCounts;
}

export interface IStaffLogRow {
    orderObjectId: string; orderId: string; status: string; note: string; at: string;
    by: { id: string; name: string; role: string };
}

export interface IPaymentsReport {
    from: string; to: string;
    summary: {
        received: number; orders: number; cod: number; online: number; advance: number; refunded: { n: number; value: number };
        /** Received, split; the three add up to `received`. `sold` = Analytics' Received (same orders, same rule). */
        parts: { sold: { n: number; value: number }; unrefunded: { n: number; value: number }; unconfirmed: { n: number; value: number } };
        /** Still to be paid, any date: sold orders (= Analytics' Still to collect, all time) + not confirmed yet. */
        due: { n: number; value: number; sold: { n: number; value: number }; unconfirmed: { n: number; value: number } };
    };
    /** Returned / cancelled orders that still keep money: the refund is not recorded. */
    unrefunded: { _id: string; orderId: string; status: string; paymentStatus: string; customer: string; phone: string; value: number; last: string }[];
    methods: { method: string; orders: number; value: number }[];
    customers: { phone: string; name: string; orders: number; value: number; last: string }[];
    rows: { _id: string; orderId: string; /** This payment's amount. */ total: number; orderTotal: number; kind: 'advance' | 'paid' | 'collected' | 'refunded'; paymentMethod: string; paymentStatus: string; status: string; demoPayment?: boolean; paidAt: string; transactionId?: string; customer: string; phone: string }[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}

/**
 * value = the orders' sale (delivery in, discount off: inside the page's sold total); goods = the products alone;
 * commission = what the vendors keep; karmoGets = goods − commission (as on the Vendors page);
 * collectedByVendors = customers' money the vendors took themselves.
 */
export interface IVendorsSold { orders: number; value: number; goods: number; commission: number; karmoGets: number; collectedByVendors: number }

/** The dashboard home page (GET /reports/overview): today, and the last 1 / 2 / 7 / 30 days — the period is the Sales report for those days. */
export interface IOverview {
    days: number;
    today: { placed: number; placedValue: number; cancelled: number; pending: number; hold: number; inProcess: number; onTheWay: number; delivered: number; deliveredValue: number };
    /** One row a day; for 1 and 2 days one row an hour ("2026-12-28T14"), up to now. */
    daily: { date: string; orders: number; revenue: number }[];
    period: {
        from: string; to: string; orders: number; soldOrders: number; pending: number; pendingValue: number; hold: number; holdValue: number;
        cancelled: number; returned: number; pieces: number; sold: number; earned: number; toCollect: number; delivery: number; discount: number;
        average: number; collectedPct: number;
    };
    /** Sold through vendors in the same days (inside `period`), and their commission. */
    vendors?: IVendorsSold | null;
}

export const reportApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getOverview: builder.query<{ data: IOverview }, 1 | 2 | 7 | 30>({
            query: (days) => ({ url: '/reports/overview', params: { days } }),
            providesTags: ['Analytics', 'Orders'],
        }),
        getPayments: builder.query<{ data: IPaymentsReport }, Range & { method?: string; search?: string; page?: number }>({
            query: (params) => ({ url: '/reports/payments', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
        getSales: builder.query<{ data: ISalesReport }, AnalyticsQuery>({
            query: (params) => ({ url: '/reports/sales', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
        getBreakdown: builder.query<{ data: IBreakdown }, AnalyticsQuery & { limit?: number }>({
            query: (params) => ({ url: '/reports/breakdown', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
        /** The orders behind the numbers, for the Excel download. Never kept in the cache. */
        getReportOrders: builder.query<{ data: { from: string; to: string; rows: IOrderRow[] } }, AnalyticsQuery>({
            query: (params) => ({ url: '/reports/orders', params }),
            keepUnusedDataFor: 0,
        }),
        /** One page of the same orders, for the list on Analytics. */
        getReportOrderPage: builder.query<{ data: { from: string; to: string; rows: IOrderRow[] } }, AnalyticsQuery & { page: number; limit: number; status?: string }>({
            query: (params) => ({ url: '/reports/orders', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
        getStaffReport: builder.query<{ data: IStaffReport }, Range>({
            query: (params) => ({ url: '/reports/staff', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
        /** The signed-in staff member's own numbers and latest actions (My profile). */
        getMine: builder.query<{ data: { from: string; to: string; counts: (StaffCounts & { total: number }) | null; recent: IStaffLogRow[] } }, Range>({
            query: (params) => ({ url: '/reports/me', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
        getStaffLog: builder.query<{ data: IStaffLogRow[]; meta: { total: number; page: number; limit: number; totalPages: number } }, Range & { actor?: string; page?: number }>({
            query: (params) => ({ url: '/reports/staff/log', params }),
            providesTags: ['Analytics', 'Orders'],
        }),
    }),
});

export const { useGetOverviewQuery, useGetSalesQuery, useGetBreakdownQuery, useLazyGetReportOrdersQuery, useGetReportOrderPageQuery, useGetPaymentsQuery, useGetStaffReportQuery, useGetStaffLogQuery, useGetMineQuery } = reportApi;
