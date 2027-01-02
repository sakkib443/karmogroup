import { baseApi } from "./baseApi";

/** Inside / Outside Dhaka, picked at checkout. */
export type DeliveryArea = 'inside_dhaka' | 'outside_dhaka';

// Shape returned by the public quote endpoint (after unwrapping the response envelope)
export interface ShippingQuote {
    shippingCost: number;
    estimatedDays: string;
    freeShipping: boolean;
    freeReason: 'product' | 'coupon' | 'threshold' | 'quantity' | null;
    /** What this cart costs in each area — shown before the customer picks one. */
    areaRates: Record<DeliveryArea, number>;
    /** Inside / outside Dhaka for the district that was sent, as the order server decides it. */
    area?: DeliveryArea | null;
    /** What the cart weighs (goods other than mattresses), kg, and how many mattresses. */
    weightKg?: number;
    mattresses?: number;
    /** Each line in the order sent: its kilos, or that it goes at the mattress rate. */
    lines?: { kg: number; mattress: boolean }[];
}

interface ShippingQuoteArgs {
    city?: string;
    subtotal?: number;
    zoneId?: string;
    area?: DeliveryArea;
    /** The cart's products, so their own delivery charges decide the quote. */
    productIds?: string[];
}

/** A cart line as the delivery quote weighs it. */
interface CartQuoteItem {
    id: string;
    productId?: string;
    quantity: number;
    category?: string;
    size?: string;
    dims?: unknown;
    option?: string;
}

interface CartQuoteArgs {
    items: CartQuoteItem[];
    subtotal: number;
    area?: DeliveryArea;
    city?: string;
    /** The thana and address: a Dhaka suburb (Savar, Gazipur…) is charged as outside Dhaka. */
    place?: string;
}

const unwrapQuote = (response: { data?: ShippingQuote } | ShippingQuote): ShippingQuote => {
    const data = (response as { data?: ShippingQuote })?.data ?? (response as ShippingQuote);
    const cost = Number(data?.shippingCost ?? 0);
    return {
        shippingCost: cost,
        estimatedDays: data?.estimatedDays ?? '3-5 days',
        freeShipping: Boolean(data?.freeShipping),
        freeReason: (data?.freeReason ?? null) as ShippingQuote['freeReason'],
        area: data?.area === 'inside_dhaka' || data?.area === 'outside_dhaka' ? data.area : null,
        weightKg: Number(data?.weightKg) || 0,
        mattresses: Number(data?.mattresses) || 0,
        lines: Array.isArray(data?.lines) ? data.lines.map((l) => ({ kg: Number(l?.kg) || 0, mattress: Boolean(l?.mattress) })) : [],
        areaRates: {
            inside_dhaka: Number(data?.areaRates?.inside_dhaka ?? cost) || 0,
            outside_dhaka: Number(data?.areaRates?.outside_dhaka ?? cost) || 0,
        },
    };
};

// One option in the checkout "Delivery Area" dropdown.
export interface DeliveryZone {
    _id: string;
    name: string;
    regions: string[];
    price: number;
    estimatedDays: string;
    freeShippingMinimum: number;
}

export interface ShippingSettings {
    /** One charge per order by area; the free-delivery rules below then do not apply. */
    fixedChargeEnabled?: boolean;
    fixedInsideDhakaRate?: number;
    fixedOutsideDhakaRate?: number;
    freeShippingThreshold: number;
    freeShippingByThresholdEnabled: boolean;
    defaultInsideDhakaRate: number;
    defaultOutsideDhakaRate: number;
    defaultEstimatedDays: string;
    quantityFreeShippingEnabled: boolean;
    minItemsForFreeShipping: number;
    defaultCommissionRate: number;
    /**
     * Courier COD handling charge in integer basis points (100 = 1%, range 0–10000).
     * Copied onto each package when it is booked, so changing it only affects
     * parcels booked afterwards. Edited on Settings → Business.
     */
    codChargeBps: number;
    updatedAt?: string;
}

export const shippingApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        // Public: get a shipping quote — Backend route: GET /api/shipping/quote
        getShippingQuote: builder.query<ShippingQuote, ShippingQuoteArgs>({
            query: ({ city, subtotal, zoneId, area, productIds } = {}) => ({
                url: '/shipping/quote',
                method: 'GET',
                params: {
                    ...(city ? { city } : {}),
                    ...(subtotal != null ? { subtotal } : {}),
                    ...(zoneId ? { zoneId } : {}),
                    ...(area ? { area } : {}),
                    ...(productIds?.length ? { productIds: productIds.join(',') } : {}),
                },
            }),
            // Unwrap { statusCode, success, message, data } → data and coerce types
            transformResponse: unwrapQuote,
        }),

        // Public: what this cart costs to deliver, by weight — POST /api/shipping/quote
        getCartDeliveryQuote: builder.query<ShippingQuote, CartQuoteArgs>({
            query: ({ items, subtotal, area, city, place }) => ({
                url: '/shipping/quote',
                method: 'POST',
                body: {
                    subtotal,
                    area,
                    city,
                    place,
                    lines: items.map((i) => ({
                        product: i.productId || i.id,
                        quantity: i.quantity,
                        division: i.category,
                        size: i.size,
                        dims: i.dims,
                        option: i.option,
                    })),
                },
            }),
            transformResponse: unwrapQuote,
        }),

        // Public: active delivery zones + their rate for the checkout dropdown
        getDeliveryZones: builder.query<DeliveryZone[], void>({
            query: () => '/shipping/delivery-zones',
            transformResponse: (r: { data?: DeliveryZone[] } | DeliveryZone[]) =>
                ((r as { data?: DeliveryZone[] })?.data ?? (r as DeliveryZone[])) || [],
            providesTags: ['Shipping'],
        }),

        // Settings (singleton) — GET public, PATCH admin
        getShippingSettings: builder.query<ShippingSettings, void>({
            query: () => '/shipping/settings',
            transformResponse: (r: { data?: ShippingSettings } | ShippingSettings) =>
                ((r as { data?: ShippingSettings })?.data ?? (r as ShippingSettings)),
            providesTags: ['Shipping'],
        }),
        updateShippingSettings: builder.mutation<unknown, Partial<ShippingSettings>>({
            query: (data) => ({ url: '/shipping/settings', method: 'PATCH', body: data }),
            invalidatesTags: ['Shipping'],
        }),

        // Zones
        getZones: builder.query({
            query: () => '/shipping/zones',
            providesTags: ['Shipping'],
        }),
        createZone: builder.mutation({
            query: (data) => ({
                url: '/shipping/zones',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Shipping'],
        }),
        updateZone: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/shipping/zones/${id}`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Shipping'],
        }),
        deleteZone: builder.mutation({
            query: (id) => ({
                url: `/shipping/zones/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Shipping'],
        }),

        // Rates
        getRates: builder.query({
            query: () => '/shipping/rates',
            providesTags: ['Shipping'],
        }),
        createRate: builder.mutation({
            query: (data) => ({
                url: '/shipping/rates',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Shipping'],
        }),
        updateRate: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/shipping/rates/${id}`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Shipping'],
        }),
        deleteRate: builder.mutation({
            query: (id) => ({
                url: `/shipping/rates/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Shipping'],
        }),

        // Shipments
        getShipments: builder.query({
            query: (params) => ({
                url: '/shipping/shipments',
                method: 'GET',
                params,
            }),
            providesTags: ['Shipping'],
        }),
        getShippingStats: builder.query({
            query: () => '/shipping/stats',
            providesTags: ['Shipping'],
        }),
        updateShipmentStatus: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/shipping/shipments/${id}/status`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Shipping', 'Orders'],
        }),
        updateTrackingInfo: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `/shipping/shipments/${id}/tracking`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Shipping'],
        }),
    }),
});

export const {
    useGetShippingQuoteQuery,
    useGetCartDeliveryQuoteQuery,
    useGetDeliveryZonesQuery,
    useGetShippingSettingsQuery,
    useUpdateShippingSettingsMutation,
    useGetZonesQuery,
    useCreateZoneMutation,
    useUpdateZoneMutation,
    useDeleteZoneMutation,
    useGetRatesQuery,
    useCreateRateMutation,
    useUpdateRateMutation,
    useDeleteRateMutation,
    useGetShipmentsQuery,
    useGetShippingStatsQuery,
    useUpdateShipmentStatusMutation,
    useUpdateTrackingInfoMutation,
} = shippingApi;
