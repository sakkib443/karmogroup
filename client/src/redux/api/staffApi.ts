import { baseApi } from './baseApi';

// The Staff section (admin → Staff): list, performance, one person's profile and the
// activity log. Read-only; super admin, admin, manager. Backend: /api/roles/team.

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
    taken: number; confirmed: number; cancelled: number; hold: number; shipped: number; delivered: number; returns: number;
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

export const staffApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getTeam: builder.query<{ data: { today: string; rows: (StaffPerson & Seen & { today: number; todayConfirmed: number; todayCancelled: number; todayCounts: StaffCounts })[] } }, void>({
            query: () => ({ url: '/roles/team' }),
            providesTags: ['Users', 'Roles'],
        }),
        getStaffPerformance: builder.query<{ data: Period & { rows: (StaffPerson & StaffCounts)[]; totals: StaffCounts } }, Period>({
            query: (params) => ({ url: '/roles/team/performance', params }),
            providesTags: ['Users', 'Orders'],
        }),
        getStaffProfile: builder.query<{
            data: Period & {
                staff: StaffPerson & Seen;
                counts: StaffCounts;
                daily: { date: string; n: number }[];
                cancelReasons: { reason: string; n: number }[];
                recent: StaffFeedRow[];
                feedTotal: number;
            };
        }, Period & { id: string }>({
            query: ({ id, ...params }) => ({ url: `/roles/team/${id}`, params }),
            providesTags: ['Users', 'Orders'],
        }),
        getStaffActivity: builder.query<{
            data: StaffFeedRow[];
            meta: { page: number; limit: number; total: number; totalPages: number; capped: boolean; from: string; to: string; byGroup: Record<string, number> };
        }, Period & { actor?: string; group?: string; order?: string; page?: number; limit?: number }>({
            query: (params) => ({ url: '/roles/team/activity', params }),
            providesTags: ['Orders'],
        }),
    }),
});

export const { useGetTeamQuery, useGetStaffPerformanceQuery, useGetStaffProfileQuery, useGetStaffActivityQuery } = staffApi;
