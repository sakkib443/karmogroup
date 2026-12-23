import { baseApi } from './baseApi';

// Courier money — what the couriers collected, charged, paid and still owe.
// Super admin and admin only. Backend: /api/courier-payouts (modules/courier/payout.*).

export type PayoutCarrier = 'pathao' | 'steadfast';

export interface ICourierPayout {
    _id: string;
    carrier: PayoutCarrier;
    source: 'api' | 'manual';
    reference: string;
    paidAt: string;
    amount: number;
    codTotal: number;
    chargeTotal: number;
    /** What Karmo expected the courier to collect on these parcels. */
    expectedTotal?: number;
    /** expected − collected; more than 0 = the courier collected less than expected. */
    mismatchTotal?: number;
    /** (COD − charges) − received; more than 0 = less money arrived than the parcels add up to. */
    shortfall?: number;
    /** Order numbers another payout had already settled. */
    conflicts?: string[];
    /** Set when this is the same money as another (hand-written) payout — left out of totals. */
    duplicateOf?: string;
    /** Hand-written payout: net of its parcels a synced payout settled again (not counted here). */
    supersededNet?: number;
    /** Hand-written payout: the synced payouts that took over some of its parcels. */
    supersededBy?: string[];
    /** Synced payout: parcels it took over from hand-written payouts. */
    takenOver?: { payout: string; reference?: string; orderNos: string[]; net: number }[];
    parcels: { orderNo: string; consignmentId: string; cod: number; expected?: number; mismatch?: number; charge: number; codCharge?: number; returnCharge: number; status: string; conflict?: boolean; supersededBy?: string }[];
    note: string;
    createdBy?: { name?: string; role?: string };
    createdAt: string;
}

export interface IPayoutParcel {
    orderId: string;
    orderNo: string;
    customer: string;
    phone: string;
    consignmentId: string;
    trackingNumber: string;
    carrier: string;
    bookedAt: string;
    cod: number;
    /** Cash collected; null = not known yet. */
    collected: number | null;
    status: string;
    courierStatus: string;
    /** cancelled = cancelled before the courier picked it up: no charge, not a return. */
    outcome: 'delivered' | 'partial' | 'returned' | 'cancelled' | 'progress';
    paid: boolean;
}

/** Courier paid differently from what the parcels add up to. */
export interface IPayoutMismatch {
    /** Σ expected − collected (more than 0 = courier collected less). */
    value: number;
    /** Σ payout shortfall (more than 0 = less money arrived). */
    shortfall: number;
    /** Payouts with a mismatch, a shortfall or a parcel settled twice. */
    payouts: number;
    /** Synced payouts left out because they repeat a hand-written one. */
    duplicates: number;
}

/** Hand-written payouts whose parcels a synced payout settled again. */
export interface IPayoutOverlap {
    payouts: number;
    parcels: number;
    /** Money of those payouts not counted, because the synced payout counts it. */
    leftOut: number;
}

export interface ICourierOverview {
    setup: { pathao: boolean; steadfast: boolean };
    rightNow: { inReview: number; processing: number; codProcessing: { n: number; value: number }; returns30: number };
    last30: {
        bookedToday: number;
        bookedYesterday: number;
        booked: number;
        success: { pct: number; delivered: number; finished: number };
        notPaid: { n: number; value: number; afterCharges: number; collectedUnknown: number };
    };
    daily: { date: string; delivered: number; progress: number; partial: number; returned: number; cancelled?: number }[];
    ended: { total: number; delivered: number; progress: number; partial: number; returned: number; cancelled?: number };
    latest: IPayoutParcel[];
    lastPayout: ICourierPayout | null;
    /** Each parcel's money once: a hand-written payout stops counting parcels a synced one settled again. */
    paidAllTime: { value: number; n: number; overlap?: IPayoutOverlap };
    stillToCome: { value: number; n: number; returnsToDeduct: number; collectedUnknown: number };
    mismatch: IPayoutMismatch;
    accounts: {
        owes: number;
        chargesUnknown: number;
        /** Partly delivered parcels whose collected cash is not reported yet (left out of owes). */
        collectedUnknown: number;
        paid: { value: number; n: number; overlap?: IPayoutOverlap };
        mismatch: IPayoutMismatch;
        codCharges: { value: number; estimated: number };
        sent: { n: number; delivered: number; partial: number; returned: number; cancelled?: number; onTheWay: number };
        codAsked: number;
        codCollected: number;
        stillWithCourier: number;
        courierCharges: { value: number; unknown: number };
        /** estimated = returns whose charge the courier has not reported (counted as the delivery charge). */
        returnCharges: { value: number; returned: number; estimated?: number };
        buyersPaid: number;
        deliveryDiff: number;
    };
}

export type PayoutQuery = {
    carrier?: PayoutCarrier;
    from?: string;
    to?: string;
    search?: string;
    places?: string;
    pay?: 'cod' | 'prepaid';
};

export const payoutApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getCourierOverview: builder.query<{ data: ICourierOverview }, PayoutQuery>({
            query: (params) => ({ url: '/courier-payouts/overview', params }),
            providesTags: ['Payouts', 'Orders'],
        }),
        getCourierPayouts: builder.query<
            { data: ICourierPayout[]; meta: { total: number; page: number; limit: number; totalPages: number } },
            { carrier?: PayoutCarrier; from?: string; to?: string; page?: number; limit?: number }
        >({
            query: (params) => ({ url: '/courier-payouts', params }),
            providesTags: ['Payouts'],
        }),
        syncCourierPayouts: builder.mutation<{ data: { added: number; parcels: number; takenOver?: number; duplicates: number; conflicted: number; checked: number; remaining?: number }; message: string }, void>({
            query: () => ({ url: '/courier-payouts/sync', method: 'POST' }),
            invalidatesTags: ['Payouts', 'Orders'],
        }),
        addCourierPayout: builder.mutation<{ data: ICourierPayout }, { carrier: PayoutCarrier; paidAt: string; amount: number; reference?: string; parcels?: string; note?: string }>({
            query: (body) => ({ url: '/courier-payouts/manual', method: 'POST', body }),
            invalidatesTags: ['Payouts', 'Orders'],
        }),
        deleteCourierPayout: builder.mutation<{ data: { removed: boolean } }, string>({
            query: (id) => ({ url: `/courier-payouts/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Payouts', 'Orders'],
        }),
    }),
});

export const {
    useGetCourierOverviewQuery,
    useGetCourierPayoutsQuery,
    useSyncCourierPayoutsMutation,
    useAddCourierPayoutMutation,
    useDeleteCourierPayoutMutation,
} = payoutApi;
