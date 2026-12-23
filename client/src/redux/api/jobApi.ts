import { baseApi } from './baseApi';

/**
 * Careers — job postings and the applications against them.
 *
 * Two audiences share this file. The `/jobs/public*` endpoints are open and
 * only ever return published postings; everything else needs an admin token.
 * Candidates never sign in, so `applyForJob` and `trackApplication` are public
 * too — identity there is the tracking ID, not a session.
 */

/* ─── What the hiring screens read ──────────────────────── */

export type Stage = 'new' | 'shortlisted' | 'interview' | 'offered' | 'hired' | 'rejected';
export type InterviewMode = 'in_person' | 'phone' | 'online';
export type Outcome = '' | 'passed' | 'not_passed' | 'no_show';
export type Interview = {
    _id: string; at: string; mode: InterviewMode; place?: string; interviewer?: string; note?: string;
    outcome?: Outcome; outcomeAt?: string | null; by?: { name?: string };
};
/** A row or a card. Opening the person brings the rest (ApplicantFull). */
export type Applicant = {
    _id: string; job?: { _id: string; title: string; slug?: string } | null; jobTitle?: string; trackingId: string;
    fullName: string; email: string; phone: string; photoUrl?: string; cvUrl: string; cvFileName?: string; district?: string;
    currentDesignation?: string; currentCompany?: string; totalExperience?: number | null; expectedSalary?: number | null;
    status: Stage; rating?: number; isStarred?: boolean; seenAt?: string | null; interviews?: Interview[]; createdAt: string;
};
export type ApplicantFull = Applicant & {
    dateOfBirth?: string | null; gender?: string; nationalId?: string; presentAddress?: string; permanentAddress?: string;
    currentSalary?: number | null; noticePeriod?: string; availableFrom?: string | null; skills?: string[];
    experiences?: { company?: string; designation?: string; duration?: string; responsibilities?: string }[];
    educations?: { degree?: string; institution?: string; field?: string; result?: string; passingYear?: string }[];
    coverLetterUrl?: string; portfolioFileUrl?: string; certificates?: string[]; coverLetterText?: string;
    linkedinUrl?: string; portfolioUrl?: string; references?: string; adminNotes?: string; source?: string;
    statusHistory?: { status: Stage; from?: string; at: string; by?: { id?: string; name?: string } }[];
};
export type JobPost = {
    _id: string; title: string; slug: string; status: 'draft' | 'published' | 'closed'; division: string; department?: string;
    location?: string; employmentType: string; workplaceType: string; vacancies?: number; deadline?: string | null; views?: number;
    isUrgent?: boolean; isFeatured?: boolean; acceptingApplications?: boolean; createdAt: string;
    stages?: Partial<Record<Stage, number>> & { total: number; unread: number };
};
export type BoardColumn = { status: Stage; total: number; items: Applicant[] };
export type JobOption = { _id: string; title: string; status: string; applicants: number; deleted: boolean };
export type InterviewRow = Interview & { application: Pick<Applicant, '_id' | 'fullName' | 'phone' | 'email' | 'jobTitle' | 'status' | 'photoUrl'> };
export type HiringOverview = {
    today: string; unread: number; interviewsToday: InterviewRow[]; interviewsWeek: InterviewRow[]; needResult: InterviewRow[];
    closingSoon: JobPost[]; expired: JobPost[]; noApplicants: JobPost[];
    pipeline: Record<Stage, number>; jobs: { published: number; draft: number; closed: number };
    daily: { date: string; n: number }[];
    latest: Pick<Applicant, '_id' | 'fullName' | 'jobTitle' | 'status' | 'createdAt' | 'photoUrl' | 'seenAt' | 'totalExperience' | 'currentDesignation' | 'rating' | 'isStarred'>[];
};
export type InterviewInput = { date: string; time: string; mode: InterviewMode; place: string; interviewer: string; note: string };
type Reply<T> = { success: boolean; message: string; data: T };
type Paged<T, M = object> = Reply<T[]> & { meta: { page: number; limit: number; total: number; totalPages: number } & M };
type Query = Record<string, unknown>;

export const jobApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        // ── Public: career page ────────────────────────────────────────────
        getPublicJobs: builder.query({
            query: (params) => ({ url: '/jobs/public', params }),
            providesTags: ['Jobs'],
        }),
        getJobFilterOptions: builder.query({
            query: () => '/jobs/public/filters',
            providesTags: ['Jobs'],
        }),
        getPublicJob: builder.query({
            query: (slug) => `/jobs/public/${slug}`,
            providesTags: ['Jobs'],
        }),

        // ── Public: apply and track (no login) ─────────────────────────────
        applyForJob: builder.mutation({
            query: (data) => ({ url: '/applications', method: 'POST', body: data }),
            invalidatesTags: ['Applications'],
        }),
        trackApplication: builder.query({
            query: (trackingId) => `/applications/track/${trackingId}`,
        }),

        // ── Admin: postings ────────────────────────────────────────────────
        getJobs: builder.query<Paged<JobPost, { counts: Record<'published' | 'draft' | 'closed' | 'all', number> }>, Query>({
            query: (params) => ({ url: '/jobs', params }),
            // Each post shows its applicants by stage.
            providesTags: ['Jobs', 'Applications'],
        }),
        getJob: builder.query({
            query: (id) => `/jobs/${id}`,
            providesTags: ['Jobs'],
        }),
        getJobStats: builder.query({
            query: () => '/jobs/stats',
            providesTags: ['Jobs', 'Applications'],
        }),
        createJob: builder.mutation({
            query: (data) => ({ url: '/jobs', method: 'POST', body: data }),
            invalidatesTags: ['Jobs'],
        }),
        updateJob: builder.mutation({
            query: ({ id, data }) => ({ url: `/jobs/${id}`, method: 'PATCH', body: data }),
            invalidatesTags: ['Jobs'],
        }),
        updateJobStatus: builder.mutation({
            query: ({ id, status }) => ({ url: `/jobs/${id}/status`, method: 'PATCH', body: { status } }),
            invalidatesTags: ['Jobs'],
        }),
        duplicateJob: builder.mutation({
            query: (id) => ({ url: `/jobs/${id}/duplicate`, method: 'POST' }),
            invalidatesTags: ['Jobs'],
        }),
        deleteJob: builder.mutation({
            query: (id) => ({ url: `/jobs/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Jobs', 'Applications'],
        }),

        // ── Admin: applications ────────────────────────────────────────────
        getApplications: builder.query<Paged<Applicant>, Query>({
            query: (params) => ({ url: '/applications', params }),
            providesTags: ['Applications'],
        }),
        getApplication: builder.query<Reply<ApplicantFull>, string>({
            query: (id) => `/applications/${id}`,
            providesTags: ['Applications'],
        }),
        getApplicationStats: builder.query({
            query: () => '/applications/stats',
            providesTags: ['Applications'],
        }),
        getHiringOverview: builder.query<Reply<HiringOverview>, void>({
            query: () => '/applications/overview',
            providesTags: ['Applications', 'Jobs'],
        }),
        getApplicationBoard: builder.query<Reply<{ columns: BoardColumn[]; perColumn: number }>, Query>({
            query: (params) => ({ url: '/applications/board', params }),
            providesTags: ['Applications'],
        }),
        getJobOptions: builder.query<Reply<JobOption[]>, void>({
            query: () => '/applications/job-options',
            providesTags: ['Applications', 'Jobs'],
        }),
        getInterviews: builder.query<Reply<{ upcoming: InterviewRow[]; past: InterviewRow[]; pastTotal: number }>, Query>({
            query: (params) => ({ url: '/applications/interviews', params }),
            providesTags: ['Applications'],
        }),
        markApplicationSeen: builder.mutation<Reply<{ marked: boolean }>, string>({
            query: (id) => ({ url: `/applications/${id}/seen`, method: 'POST' }),
            invalidatesTags: (r) => (r?.data?.marked ? ['Applications'] : []),
        }),
        scheduleInterview: builder.mutation<Reply<ApplicantFull>, { id: string; interviewId?: string; data: InterviewInput }>({
            query: ({ id, interviewId, data }) => ({ url: `/applications/${id}/interviews${interviewId ? `/${interviewId}` : ''}`, method: interviewId ? 'PATCH' : 'POST', body: data }),
            invalidatesTags: ['Applications'],
        }),
        setInterviewOutcome: builder.mutation<Reply<ApplicantFull>, { id: string; interviewId: string; outcome: Outcome }>({
            query: ({ id, interviewId, outcome }) => ({ url: `/applications/${id}/interviews/${interviewId}/outcome`, method: 'PATCH', body: { outcome } }),
            invalidatesTags: ['Applications'],
        }),
        cancelInterview: builder.mutation<Reply<ApplicantFull>, { id: string; interviewId: string }>({
            query: ({ id, interviewId }) => ({ url: `/applications/${id}/interviews/${interviewId}`, method: 'DELETE' }),
            invalidatesTags: ['Applications'],
        }),
        updateApplication: builder.mutation({
            query: ({ id, data }) => ({ url: `/applications/${id}`, method: 'PATCH', body: data }),
            invalidatesTags: ['Applications'],
        }),
        updateApplicationStatus: builder.mutation<Reply<ApplicantFull>, { id: string; status: Stage }>({
            query: ({ id, status }) => ({ url: `/applications/${id}/status`, method: 'PATCH', body: { status } }),
            invalidatesTags: ['Applications'],
            // The card moves at once on every open board; it goes back if the server refuses.
            async onQueryStarted({ id, status }, { dispatch, getState, queryFulfilled }) {
                const undo = jobApi.util.selectCachedArgsForQuery(getState(), 'getApplicationBoard').map((args) =>
                    dispatch(jobApi.util.updateQueryData('getApplicationBoard', args, (draft) => {
                        const from = draft.data.columns.find((c) => c.items.some((a) => a._id === id));
                        const to = draft.data.columns.find((c) => c.status === status);
                        if (!from || !to || from === to) return;
                        const [card] = from.items.splice(from.items.findIndex((a) => a._id === id), 1);
                        from.total -= 1;
                        to.items.unshift({ ...card, status });
                        to.total += 1;
                    })));
                try { await queryFulfilled; } catch { undo.forEach((u) => u.undo()); }
            },
        }),
        bulkUpdateApplications: builder.mutation({
            query: ({ ids, status }) => ({ url: '/applications/bulk-status', method: 'PATCH', body: { ids, status } }),
            invalidatesTags: ['Applications'],
        }),
        deleteApplication: builder.mutation({
            query: (id) => ({ url: `/applications/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Applications', 'Jobs'],
        }),
    }),
});

export const {
    useGetPublicJobsQuery,
    useGetJobFilterOptionsQuery,
    useGetPublicJobQuery,
    useApplyForJobMutation,
    useTrackApplicationQuery,
    useLazyTrackApplicationQuery,
    useGetJobsQuery,
    useGetJobQuery,
    useGetJobStatsQuery,
    useCreateJobMutation,
    useUpdateJobMutation,
    useUpdateJobStatusMutation,
    useDuplicateJobMutation,
    useDeleteJobMutation,
    useGetApplicationsQuery,
    useGetApplicationQuery,
    useGetApplicationStatsQuery,
    useGetHiringOverviewQuery,
    useGetApplicationBoardQuery,
    useGetJobOptionsQuery,
    useGetInterviewsQuery,
    useMarkApplicationSeenMutation,
    useScheduleInterviewMutation,
    useSetInterviewOutcomeMutation,
    useCancelInterviewMutation,
    useLazyGetJobQuery,
    useUpdateApplicationMutation,
    useUpdateApplicationStatusMutation,
    useBulkUpdateApplicationsMutation,
    useDeleteApplicationMutation,
} = jobApi;
