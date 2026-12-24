import { baseApi } from './baseApi';

// The Staff section (admin → Staff): list, performance, one person's profile and the
// activity log. Read-only; super admin, admin, manager, HR; online sales
// read their own team (`as` narrows it the same way for an admin viewing as online sales). Backend: /api/roles/team.

export type StaffPerson = {
    id: string; _id: string; firstName: string; lastName: string; name: string; email: string; phone: string;
    role: string; status: string; avatar: string; divisions: string[]; joined: string;
    /** Last password sign-in (null if never since it was recorded). */
    lastLoginAt: string | null;
};
/** lastActive = the later of lastLoginAt and lastAction (the last recorded piece of work). */
type Seen = { lastActive: string | null; lastAction: string | null };

/** Every number one person can be counted for in a period. */
export type StaffCounts = {
    taken: number; confirmed: number; cancelled: number; edited: number; hold: number; shipped: number; delivered: number; returns: number;
    scans: number; challans: number; memos: number; sms: number; inquiries: number; reviews: number; discounts: number;
    payments: number; refunds: number; notes: number; money: number;
    /** Job posts written and applications handled (activity log job.* / application.*). */
    hiring: number;
    takenValue: number; confirmedValue: number; discountValue: number; paymentValue: number; moneyValue: number; total: number;
};

export type StaffFeedRow = {
    at: string; kind: string; group: string; label: string; note: string;
    by: { id: string; name: string; role: string } | null;
    orderId?: string; orderObjectId?: string; amount?: number;
};

export type Period = { from: string; to: string };
export type Scope = { as?: 'online_sales' | 'manager' | 'hr' };

type StaffProfileRes = {
    data: Period & {
        staff: StaffPerson & Seen;
        counts: StaffCounts;
        daily: { date: string; n: number }[];
        cancelReasons: { reason: string; n: number }[];
        recent: StaffFeedRow[];
        feedTotal: number;
    };
};

export const staffApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getTeam: builder.query<{ data: { today: string; rows: (StaffPerson & Seen & { today: number; todayConfirmed: number; todayCancelled: number; todayCounts: StaffCounts })[] } }, Scope | void>({
            query: (params) => ({ url: '/roles/team', params: params || undefined }),
            providesTags: ['Users', 'Roles'],
        }),
        getStaffPerformance: builder.query<{ data: Period & { rows: (StaffPerson & StaffCounts)[]; totals: StaffCounts } }, Period & Scope>({
            query: (params) => ({ url: '/roles/team/performance', params }),
            providesTags: ['Users', 'Orders'],
        }),
        getStaffProfile: builder.query<StaffProfileRes, Period & Scope & { id: string }>({
            query: ({ id, ...params }) => ({ url: `/roles/team/${id}`, params }),
            providesTags: ['Users', 'Orders'],
        }),
        /** The signed-in person's own page; open to every staff role. */
        getMyWork: builder.query<StaffProfileRes, Period>({
            query: (params) => ({ url: '/roles/team/me', params }),
            providesTags: ['Users', 'Orders'],
        }),
        getStaffActivity: builder.query<{
            data: StaffFeedRow[];
            meta: { page: number; limit: number; total: number; totalPages: number; capped: boolean; from: string; to: string; byGroup: Record<string, number> };
        }, Period & Scope & { actor?: string; group?: string; order?: string; page?: number; limit?: number }>({
            query: (params) => ({ url: '/roles/team/activity', params }),
            providesTags: ['Orders'],
        }),
    }),
});

export const { useGetTeamQuery, useGetStaffPerformanceQuery, useGetStaffProfileQuery, useGetMyWorkQuery, useGetStaffActivityQuery } = staffApi;
