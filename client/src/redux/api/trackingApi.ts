import { baseApi } from './baseApi';

/** Per platform, what the admin panel is told: never the key itself. */
export interface TrackingPlatformView {
    enabled: boolean;
    keySet: boolean;
    testEventCode?: string;
    /** Meta only: sales taken at the desk are sent too. */
    deskOrders?: boolean;
}
export interface TrackingSettingsView {
    meta: TrackingPlatformView;
    ga4: TrackingPlatformView;
    tiktok: TrackingPlatformView;
    updatedAt: string | null;
    updatedBy: string;
}
export type TrackingPlatform = 'meta' | 'ga4' | 'tiktok';
export interface TrackingPlatformUpdate {
    enabled?: boolean;
    /** A new key; leave out to keep the saved one. */
    key?: string;
    clearKey?: boolean;
    testEventCode?: string;
    /** Meta only: also send sales taken at the desk (phone, Messenger, WhatsApp). */
    deskOrders?: boolean;
}

/** What one platform answered about one order event (order.tracking.sent.<field>). */
export interface TrackingSent { event: string; status: 'sent' | 'failed' | 'skipped'; at: string; error?: string }
export interface TrackingLogLine {
    _id: string; at: string; platform: TrackingPlatform; kind: 'purchase' | 'delivered' | 'refund'; event: string;
    orderNo: string; order?: string; status: 'sent' | 'failed' | 'expired'; error: string; attempts: number; nextTryAt?: string; by?: string;
}
export interface OrderTrackingView {
    tracking: {
        fbclid?: string; gclid?: string; ttclid?: string; fbc?: string; fbp?: string;
        utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string; utmTerm?: string;
        landingPath?: string; claimedAt?: string;
        sent?: Partial<Record<'meta' | 'ga4' | 'tiktok' | 'metaDelivered' | 'ga4Delivered' | 'ga4Refund', TrackingSent>>;
    };
    log: TrackingLogLine[];
}
/** The report's period: days back (today included), this calendar month, or all time. */
export type TrackingPeriod = '1' | '7' | '30' | 'month' | '180' | '365' | 'all' | 'custom';
/** The report's platform filter: all, or one group (meta = Facebook, Instagram, Messenger, WhatsApp; google = Google, YouTube). */
export type TrackingGroup = 'all' | 'meta' | 'google' | 'tiktok';
export interface TrackingQuery { period: TrackingPeriod; from?: string; to?: string; platform: TrackingGroup }

export interface TrackingOverview {
    days: number; from: string; to: string; period: TrackingPeriod; platform: TrackingGroup;
    platforms: {
        platform: TrackingPlatform; on: boolean;
        orderEvents: { sent: number; failed: number; expired: number };
        browserEvents: { sent: number; failed: number } | null;
        failStreak: number; lastError: string; lastFailAt: string | null; alert: boolean;
    }[];
    recentFailed: TrackingLogLine[];
    waitingCod: { count: number; total: number; oldest: { _id: string; orderId: string; total: number; createdAt: string; paymentMethod: string }[] };
    /** One row per channel (Facebook, Instagram, YouTube, Direct…), most orders first; `paid` = orders from ads. */
    channels: { channel: string; paid: number; orders: number; confirmed: number; delivered: number; deliveredValue: number }[];
    /** Channel × ad or free × campaign; `source` names the site for "Other website". */
    byAd: { channel: string; paid: boolean; campaign: string; source: string; orders: number; confirmed: number; delivered: number; deliveredValue: number }[];
    funnel: { visitors: number; pageViews: number; productViews: number; addToCart: number; checkouts: number; orders: number; confirmed: number; contacts: number; bots: number };
    products: { id: string; name: string; views: number; carts: number }[];
    /** Per Dhaka day for the chart, oldest first: at least 7 days. */
    daily: { date: string; visitors: number; pageViews: number; productViews: number; addToCart: number; checkouts: number; orders: number; confirmed: number }[];
}

/**
 * Super admin: the secret keys for server-side tracking (Digital marketing). The server
 * only ever says whether a key is set; a saved key cannot be read back.
 */
export const trackingApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getTrackingSettings: builder.query<{ data: TrackingSettingsView }, void>({
            query: () => '/tracking/settings',
        }),
        updateTrackingSettings: builder.mutation<{ data: TrackingSettingsView }, Partial<Record<TrackingPlatform, TrackingPlatformUpdate>>>({
            query: (body) => ({ url: '/tracking/settings', method: 'PUT', body }),
            // Put the server's answer straight into the cached settings.
            async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
                try {
                    const { data } = await queryFulfilled;
                    dispatch(trackingApi.util.upsertQueryData('getTrackingSettings', undefined, data));
                } catch {
                    // the form shows the error
                }
            },
        }),
        getTrackingOverview: builder.query<{ data: TrackingOverview }, TrackingQuery>({
            query: ({ period, from, to, platform }) => `/tracking/overview?${new URLSearchParams({
                days: period,
                ...(period === 'custom' && from && to ? { from, to } : {}),
                ...(platform !== 'all' ? { platform } : {}),
            })}`,
        }),
        /** "Test connection": the platform checks the saved ID and key; nothing is added to its reports. */
        checkTrackingConnection: builder.mutation<{ data: { ok: boolean; message: string; detail?: string } }, TrackingPlatform>({
            query: (platform) => ({ url: `/tracking/check/${platform}`, method: 'POST' }),
        }),
        getOrderTracking: builder.query<{ data: OrderTrackingView }, string>({
            query: (id) => `/tracking/orders/${id}`,
        }),
        resendOrderTracking: builder.mutation<{ data: { sent: Record<string, TrackingSent> } }, string>({
            query: (id) => ({ url: `/tracking/orders/${id}/resend`, method: 'POST' }),
            async onQueryStarted(id, { dispatch, queryFulfilled }) {
                try {
                    await queryFulfilled;
                    dispatch(trackingApi.endpoints.getOrderTracking.initiate(id, { forceRefetch: true }));
                } catch {
                    // the button shows the error
                }
            },
        }),
    }),
});

export const {
    useGetTrackingSettingsQuery, useUpdateTrackingSettingsMutation,
    useGetTrackingOverviewQuery, useGetOrderTrackingQuery, useResendOrderTrackingMutation,
    useCheckTrackingConnectionMutation,
} = trackingApi;
