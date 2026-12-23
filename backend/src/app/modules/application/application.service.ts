import { Application } from './application.model';
import { Types } from 'mongoose';
import { Job } from '../job/job.model';
import AppError from '../../utils/AppError';
import { dhakaStart, deadlinePassed, escapeRe, DAY } from '../job/job.input';
import { STAGES, interviewDate, readInterview, interviewLine, type By } from './application.input';

/** KG-2026-0042 — the reference a candidate keeps to check their status. */
const makeTrackingId = async () => {
    const year = new Date().getFullYear();
    // eslint-disable-next-line no-constant-condition
    while (true) {
        const n = Math.floor(1000 + Math.random() * 9000);
        const trackingId = `KG-${year}-${n}`;
        const clash = await Application.findOne({ trackingId }).select('_id').lean();
        if (!clash) return trackingId;
    }
};

/** A day the screen sends ("2026-12-22"), as that day in Bangladesh. */
const dayOf = (v: unknown) => {
    const s = String(v || '').slice(0, 10);
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? dhakaStart(s) : new Date(NaN);
    if (Number.isNaN(d.getTime())) throw new AppError(400, 'That is not a valid date.');
    return d;
};
const num = (v: unknown) => (v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const buildFilter = (query: Record<string, unknown>) => {
    const filter: any = {};
    if (query.job && query.job !== 'all') {
        if (!Types.ObjectId.isValid(String(query.job))) throw new AppError(400, 'That job does not exist.');
        filter.job = new Types.ObjectId(String(query.job));
    }
    if (query.status && query.status !== 'all') filter.status = String(query.status);
    if (query.starred === 'true') filter.isStarred = true;
    if (query.unread === 'true') { filter.seenAt = null; filter.status = 'new'; }
    if (num(query.rating)) filter.rating = { $gte: num(query.rating) };

    const lo = num(query.minExperience);
    const hi = num(query.maxExperience);
    if (lo !== null || hi !== null) filter.totalExperience = { ...(lo !== null ? { $gte: lo } : {}), ...(hi !== null ? { $lte: hi } : {}) };
    if (num(query.maxExpectedSalary) !== null) filter.expectedSalary = { $lte: num(query.maxExpectedSalary) };

    if (query.from || query.to) {
        filter.createdAt = {};
        if (query.from) filter.createdAt.$gte = dayOf(query.from);
        /* Inclusive of the whole "to" day. */
        if (query.to) filter.createdAt.$lt = new Date(dayOf(query.to).getTime() + DAY);
    }

    const search = escapeRe(String(query.search || '').trim());
    if (search) {
        filter.$or = ['fullName', 'email', 'phone', 'trackingId', 'skills', 'currentDesignation', 'currentCompany', 'jobTitle']
            .map((k) => ({ [k]: { $regex: search, $options: 'i' } }));
    }
    return filter;
};

/** What a row or a card shows. The rest of the form comes when the person is opened. */
const LIST_FIELDS = 'job jobTitle trackingId fullName email phone photoUrl cvUrl cvFileName district currentDesignation currentCompany totalExperience expectedSalary status rating isStarred seenAt interviews createdAt';

/** What a candidate may send. Everything else (stage, notes, rating, history, interviews…) is HR's. */
const APPLICANT_FIELDS = ['job', 'fullName', 'email', 'phone', 'dateOfBirth', 'gender', 'nationalId', 'presentAddress', 'permanentAddress', 'district',
    'currentDesignation', 'currentCompany', 'totalExperience', 'currentSalary', 'expectedSalary', 'noticePeriod', 'availableFrom', 'skills', 'experiences', 'educations',
    'cvUrl', 'cvFileName', 'photoUrl', 'coverLetterUrl', 'portfolioFileUrl', 'certificates', 'coverLetterText', 'linkedinUrl', 'portfolioUrl', 'references', 'source'];

const GONE = 'This application no longer exists.';
const stage = (v: unknown) => {
    if (!STAGES.includes(v as any)) throw new AppError(400, 'Pick a valid stage: new, shortlisted, interview, offered, hired or rejected.');
    return v as string;
};

const SORTS: Record<string, any> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    rating: { rating: -1, createdAt: -1 },
    name: { fullName: 1 },
    experience: { totalExperience: -1 },
    salary: { expectedSalary: 1 },
};

const ApplicationService = {
    create: async (data: any) => {
        const job: any = await Job.findById(data.job).select('title status acceptingApplications deadline').lean();
        if (!job) throw new Error('This position no longer exists');
        if (job.status !== 'published') throw new Error('This position is not open for applications');
        if (job.acceptingApplications === false) throw new Error('This position is no longer accepting applications');
        // The website counts the deadline day itself as open, so the server does too.
        if (deadlinePassed(job.deadline)) {
            throw new Error('The deadline for this position has passed');
        }

        const already = await Application.findOne({ job: data.job, email: String(data.email).toLowerCase() })
            .select('trackingId')
            .lean();
        if (already) throw new Error('You have already applied for this position with this email');

        const fromApplicant: any = {};
        for (const k of APPLICANT_FIELDS) if (data[k] !== undefined) fromApplicant[k] = data[k];
        const application = await Application.create({
            ...fromApplicant,
            jobTitle: job.title,
            trackingId: await makeTrackingId(),
        });

        Job.updateOne({ _id: data.job }, { $inc: { applicationCount: 1 } }).catch(() => {});

        /* In-app bell for HR, same pattern the inquiry module uses. Never allowed
           to block or fail the application itself. */
        try {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notifyRoles(['admin', 'superadmin', 'hr'], {
                type: 'new_application',
                title: 'New job application',
                message: `${data.fullName} applied for "${job.title}".`,
                link: `/dashboard/admin/jobs/applications?open=${application._id}`,
                meta: { applicationId: application._id.toString(), job: String(data.job) },
            }).catch(() => {});
        } catch {
            /* ignore */
        }

        return application;
    },

    getAll: async (query: Record<string, unknown>) => {
        const page = Number(query.page) || 1;
        const limit = Math.min(Number(query.limit) || 20, 200);
        const skip = (page - 1) * limit;
        const filter = buildFilter(query);
        const sort = SORTS[String(query.sort || 'newest')] || SORTS.newest;

        const [applications, total] = await Promise.all([
            Application.find(filter).select(LIST_FIELDS).populate('job', 'title slug division').sort(sort).skip(skip).limit(limit).lean(),
            Application.countDocuments(filter),
        ]);

        return { applications, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    },

    /** The board: every stage's total and its first `perColumn` people, in the chosen order. */
    board: async (query: Record<string, unknown>) => {
        const perColumn = Math.min(Math.max(Number(query.perColumn) || 30, 10), 200);
        const { status: _status, ...rest } = query;
        const filter = buildFilter(rest);
        const sort = SORTS[String(query.sort || 'newest')] || SORTS.newest;
        const columns = await Promise.all(STAGES.map(async (status) => {
            // "Unread" already means the New stage.
            const f = filter.status && filter.status !== status ? { _id: null } : { ...filter, status };
            const [items, total] = await Promise.all([
                Application.find(f).select(LIST_FIELDS).populate('job', 'title slug division').sort(sort).limit(perColumn).lean(),
                Application.countDocuments(f),
            ]);
            return { status, total, items };
        }));
        return { columns, perColumn };
    },

    /** Jobs people have applied to, deleted posts included, for the job filter. */
    jobOptions: async () => {
        const [jobs, used] = await Promise.all([
            Job.find().select('title status').sort({ createdAt: -1 }).lean(),
            Application.aggregate([{ $group: { _id: '$job', n: { $sum: 1 }, title: { $last: '$jobTitle' } } }]),
        ]);
        const n = new Map(used.map((u: any) => [String(u._id), u]));
        const live = jobs.map((j: any) => ({ _id: String(j._id), title: j.title, status: j.status, applicants: n.get(String(j._id))?.n || 0, deleted: false }));
        const known = new Set(live.map((j) => j._id));
        const gone = used.filter((u: any) => !known.has(String(u._id))).map((u: any) => ({ _id: String(u._id), title: u.title || 'Removed job', status: 'deleted', applicants: u.n, deleted: true }));
        return [...live, ...gone];
    },

    getById: async (id: string) => Application.findById(id).populate('job', 'title slug division').lean(),

    /** Public status lookup — deliberately narrow, no HR notes or contact data. */
    trackByTrackingId: async (trackingId: string) => {
        const app: any = await Application.findOne({ trackingId: String(trackingId).trim().toUpperCase() })
            .select('trackingId fullName jobTitle status createdAt')
            .lean();
        return app;
    },

    /** Someone opened it: no longer unread. Only the first time counts. */
    markSeen: async (id: string) => {
        const r = await Application.updateOne({ _id: id, seenAt: null }, { seenAt: new Date() }, { timestamps: false });
        return { marked: r.modifiedCount > 0 };
    },

    /** Moves one person and writes the move in their history. `moved` is false when they were already there. */
    updateStatus: async (id: string, to: string, by: By) => {
        const status = stage(to);
        const before: any = await Application.findOneAndUpdate({ _id: id, status: { $ne: status } }, [
            { $set: {
                statusHistory: { $concatArrays: [{ $ifNull: ['$statusHistory', []] }, [{ status, from: '$status', at: '$$NOW', by: { id: by.id ? new Types.ObjectId(by.id) : null, name: { $literal: by.name } } }]] },
                status, seenAt: { $ifNull: ['$seenAt', '$$NOW'] }, updatedAt: '$$NOW',
            } },
        ], { new: false }).lean();
        const application: any = await ApplicationService.getById(id);
        if (!application) throw new AppError(404, GONE);
        return { application, moved: !!before, from: before?.status || status };
    },

    /** HR's own fields. A PATCH can never rewrite the candidate's submission or move it to another posting. */
    update: async (id: string, data: any) => {
        const patch: any = {};
        if (data?.adminNotes !== undefined) {
            patch.adminNotes = String(data.adminNotes ?? '').trim();
            if (patch.adminNotes.length > 4000) throw new AppError(400, 'The notes are too long (4000 characters at most).');
        }
        if (data?.rating !== undefined) {
            patch.rating = Number(data.rating);
            if (!Number.isInteger(patch.rating) || patch.rating < 0 || patch.rating > 5) throw new AppError(400, 'The rating is 0 to 5 stars.');
        }
        if (data?.isStarred !== undefined) patch.isStarred = data.isStarred === true;
        const before: any = await Application.findByIdAndUpdate(id, patch, { new: false }).lean();
        if (!before) throw new AppError(404, GONE);
        const changed = Object.keys(patch).filter((k) => (before[k] ?? '') !== patch[k]);
        return { application: await ApplicationService.getById(id) as any, before, changed };
    },

    bulkStatus: async (ids: unknown, to: string, by: By) => {
        const status = stage(to);
        const list = [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter((x) => Types.ObjectId.isValid(x));
        if (!list.length) throw new AppError(400, 'Select at least one applicant.');
        if (list.length > 500) throw new AppError(400, 'Move at most 500 people at a time.');
        const done = await Promise.all(list.map((id) => ApplicationService.updateStatus(id, status, by).catch((e) => { if (e instanceof AppError && e.statusCode === 404) return null; throw e; })));
        const moved = done.filter((d) => d?.moved);
        return { modified: moved.length, skipped: list.length - moved.length, ids: moved.map((d) => String(d!.application._id)), names: moved.map((d) => d!.application.fullName as string) };
    },

    /* ── Interviews ───────────────────────────────────────── */

    /** Upcoming ones in full, past ones newest first, `pastLimit` at a time. */
    interviews: async (query: Record<string, unknown>) => {
        const start = dhakaStart(new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10));
        const pastLimit = Math.min(Math.max(Number(query.pastLimit) || 30, 10), 500);
        const match = buildFilter({ job: query.job, search: query.search });
        const rows = (range: any, sort: 1 | -1, limit: number) => Application.aggregate([
            { $match: { ...match, 'interviews.0': { $exists: true } } },
            { $unwind: '$interviews' },
            { $match: { 'interviews.at': range } },
            { $sort: { 'interviews.at': sort } },
            { $limit: limit },
            { $project: { _id: '$interviews._id', at: '$interviews.at', mode: '$interviews.mode', place: '$interviews.place', interviewer: '$interviews.interviewer', note: '$interviews.note', outcome: '$interviews.outcome', outcomeAt: '$interviews.outcomeAt',
                application: { _id: '$_id', fullName: '$fullName', phone: '$phone', email: '$email', jobTitle: '$jobTitle', status: '$status', photoUrl: '$photoUrl' } } },
        ]);
        const [upcoming, past, count] = await Promise.all([
            rows({ $gte: start }, 1, 500),
            rows({ $lt: start }, -1, pastLimit),
            Application.aggregate([{ $match: { ...match, 'interviews.0': { $exists: true } } }, { $unwind: '$interviews' }, { $match: { 'interviews.at': { $lt: start } } }, { $count: 'n' }]),
        ]);
        return { upcoming, past, pastTotal: count[0]?.n || 0 };
    },

    /** Books an interview and moves the person to the interview stage. */
    addInterview: async (id: string, data: any, by: By) => {
        const iv = readInterview(data);
        if (iv.at.getTime() < Date.now()) throw new AppError(400, 'That interview time has already passed.');
        const app: any = await Application.findByIdAndUpdate(id, { $push: { interviews: { ...iv, by } } }, { new: true, runValidators: true }).lean();
        if (!app) throw new AppError(404, GONE);
        const added = app.interviews[app.interviews.length - 1];
        const { application, moved, from } = await ApplicationService.updateStatus(id, 'interview', by);
        return { application, moved, from, line: interviewLine(added), interviewId: String(added._id) };
    },

    updateInterview: async (id: string, interviewId: string, data: any) => {
        const app: any = await Application.findOne({ _id: id, 'interviews._id': interviewId }).select('interviews').lean();
        const old = app?.interviews.find((x: any) => String(x._id) === String(interviewId));
        if (!old) throw new AppError(404, 'This interview no longer exists.');
        const iv: any = readInterview(data);
        const timeMoved = iv.at.getTime() !== new Date(old.at).getTime();
        if (timeMoved && iv.at.getTime() < Date.now()) throw new AppError(400, 'That interview time has already passed.');
        // A new time means it has not happened yet, so an old result no longer applies.
        if (timeMoved) { iv.outcome = ''; iv.outcomeAt = null; }
        const set = Object.fromEntries(Object.entries(iv).map(([k, v]) => [`interviews.$.${k}`, v]));
        await Application.updateOne({ _id: id, 'interviews._id': interviewId }, { $set: set }, { runValidators: true });
        return { application: await ApplicationService.getById(id) as any, from: interviewLine(old), to: interviewLine({ ...old, ...iv }) };
    },

    setOutcome: async (id: string, interviewId: string, outcome: unknown) => {
        if (!['', 'passed', 'not_passed', 'no_show'].includes(outcome as string)) throw new AppError(400, 'Pick a result: passed, not passed or did not come.');
        const app: any = await Application.findOne({ _id: id, 'interviews._id': interviewId }).select('interviews').lean();
        const old = app?.interviews.find((x: any) => String(x._id) === String(interviewId));
        if (!old) throw new AppError(404, 'This interview no longer exists.');
        if (outcome && interviewDate(old.at) > interviewDate(new Date())) throw new AppError(400, 'This interview has not happened yet.');
        await Application.updateOne({ _id: id, 'interviews._id': interviewId }, { $set: { 'interviews.$.outcome': outcome, 'interviews.$.outcomeAt': outcome ? new Date() : null } });
        return { application: await ApplicationService.getById(id) as any, from: old.outcome || '' };
    },

    removeInterview: async (id: string, interviewId: string) => {
        const before: any = await Application.findOneAndUpdate({ _id: id, 'interviews._id': interviewId }, { $pull: { interviews: { _id: interviewId } } }, { new: false }).lean();
        if (!before) throw new AppError(404, 'This interview no longer exists.');
        const old = before.interviews.find((x: any) => String(x._id) === String(interviewId));
        return { application: await ApplicationService.getById(id) as any, line: interviewLine(old) };
    },

    delete: async (id: string) => {
        const app: any = await Application.findByIdAndDelete(id);
        if (!app) throw new AppError(404, GONE);
        if (app.job) Job.updateOne({ _id: app.job, applicationCount: { $gt: 0 } }, { $inc: { applicationCount: -1 } }).catch(() => {});
        return app;
    },

    /** Flat rows for the CSV export — same filter as the screen the HR is on. */
    exportRows: async (query: Record<string, unknown>) => {
        const filter = buildFilter(query);
        return Application.find(filter).populate('job', 'title').sort(SORTS[String(query.sort || 'newest')] || SORTS.newest).lean();
    },

    stats: async () => {
        const startOfToday = dhakaStart(new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10));

        const [total, today, newCount, shortlisted, interview, hired, rejected] = await Promise.all([
            Application.countDocuments({}),
            Application.countDocuments({ createdAt: { $gte: startOfToday } }),
            Application.countDocuments({ status: 'new' }),
            Application.countDocuments({ status: 'shortlisted' }),
            Application.countDocuments({ status: 'interview' }),
            Application.countDocuments({ status: 'hired' }),
            Application.countDocuments({ status: 'rejected' }),
        ]);

        /* "How many CVs has each posting pulled" — the question HR asks first. */
        const perJob = await Application.aggregate([
            { $group: { _id: '$job', count: { $sum: 1 }, jobTitle: { $first: '$jobTitle' } } },
            { $sort: { count: -1 } },
            { $limit: 20 },
        ]);

        return { total, today, new: newCount, shortlisted, interview, hired, rejected, perJob };
    },
};

export default ApplicationService;
