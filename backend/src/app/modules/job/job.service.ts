import { Job } from './job.model';
import { Application } from '../application/application.model';
import AppError from '../../utils/AppError';
import { JOB_STATUSES, checkPublish, checkRanges, cleanJob, escapeRe } from './job.input';

/** "Senior Foam Chemist" → "senior-foam-chemist", uniqued with -2, -3, … */
const makeSlug = async (title: string, ignoreId?: string) => {
    const base =
        String(title || '')
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-')
            .slice(0, 70) || 'position';

    let slug = base;
    let n = 2;
    // eslint-disable-next-line no-constant-condition
    while (true) {
        const clash: any = await Job.findOne({ slug }).select('_id').lean();
        if (!clash || (ignoreId && String(clash._id) === String(ignoreId))) return slug;
        slug = `${base}-${n++}`;
    }
};

/**
 * Turn the query string into a mongo filter.
 *
 * `publicOnly` is the difference between the two audiences: the career page may
 * only ever see published postings, while the admin list may ask for any
 * status — so the flag is applied last and cannot be overridden by a query
 * parameter.
 */
const buildFilter = (query: Record<string, unknown>, publicOnly: boolean) => {
    const filter: any = {};

    if (query.division && query.division !== 'all') filter.division = query.division;
    if (query.employmentType && query.employmentType !== 'all') filter.employmentType = query.employmentType;
    if (query.workplaceType && query.workplaceType !== 'all') filter.workplaceType = query.workplaceType;
    if (query.experienceLevel && query.experienceLevel !== 'all') filter.experienceLevel = query.experienceLevel;
    if (query.department && query.department !== 'all') filter.department = query.department;
    if (query.location) filter.location = { $regex: String(query.location), $options: 'i' };

    const search = escapeRe(String(query.search || '').trim());
    if (search) {
        filter.$or = [
            { title: { $regex: search, $options: 'i' } },
            { department: { $regex: search, $options: 'i' } },
            { summary: { $regex: search, $options: 'i' } },
            { location: { $regex: search, $options: 'i' } },
            { skills: { $regex: search, $options: 'i' } },
        ];
    }

    if (publicOnly) {
        filter.status = 'published';
    } else if (query.status && query.status !== 'all') {
        filter.status = query.status;
    }

    return filter;
};

const SORTS: Record<string, any> = {
    newest: { isFeatured: -1, createdAt: -1 },
    oldest: { createdAt: 1 },
    deadline: { deadline: 1 },
    title: { title: 1 },
};

const JobService = {
    create: async (input: any) => {
        const data = cleanJob(input);
        if (!data.title) throw new AppError(400, 'A job title is required.');
        checkRanges(data);
        if (data.status === 'published') checkPublish(data);
        const slug = await makeSlug(data.title);
        return Job.create({ ...data, slug });
    },

    /**
     * The admin list: a page of posts, each with its applicants per stage and how many
     * nobody has opened yet, plus the number of posts in each status for the tabs (same
     * search and division, whatever tab is open).
     */
    adminList: async (query: Record<string, unknown>) => {
        const { jobs, meta } = await JobService.getAll(query, false);
        const { status: _status, ...rest } = query;
        const [byStatus, byStage] = await Promise.all([
            Job.aggregate([{ $match: buildFilter(rest, false) }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
            Application.aggregate([
                { $match: { job: { $in: jobs.map((j: any) => j._id) } } },
                { $group: { _id: { job: '$job', status: '$status' }, n: { $sum: 1 }, unread: { $sum: { $cond: [{ $ifNull: ['$seenAt', false] }, 0, 1] } } } },
            ]),
        ]);
        const counts: Record<string, number> = { published: 0, draft: 0, closed: 0, all: 0 };
        for (const r of byStatus) { counts[r._id] = r.n; counts.all += r.n; }
        const stages = new Map<string, any>();
        for (const r of byStage) {
            const k = String(r._id.job);
            const s = stages.get(k) || { total: 0, unread: 0 };
            s[r._id.status] = r.n;
            s.total += r.n;
            if (r._id.status === 'new') s.unread = r.unread;
            stages.set(k, s);
        }
        return {
            jobs: jobs.map((j: any) => ({ ...j, stages: stages.get(String(j._id)) || { total: 0, unread: 0 } })),
            meta: { ...meta, counts },
        };
    },

    getAll: async (query: Record<string, unknown>, publicOnly = false) => {
        const page = Number(query.page) || 1;
        const limit = Math.min(Number(query.limit) || 12, 100);
        const skip = (page - 1) * limit;
        const filter = buildFilter(query, publicOnly);
        const sort = SORTS[String(query.sort || 'newest')] || SORTS.newest;

        // The admin's "by deadline": soonest first, posts without one last (the public order is unchanged).
        const byDeadline = !publicOnly && query.sort === 'deadline';
        const [jobs, total] = await Promise.all([
            byDeadline ? Job.aggregate([
                { $match: filter }, { $addFields: { _k: { $ifNull: ['$deadline', new Date('9999-01-01')] } } },
                { $sort: { _k: 1, _id: 1 } }, { $skip: skip }, { $limit: limit }, { $unset: '_k' },
            ]) : Job.find(filter).sort(sort).skip(skip).limit(limit).lean(),
            Job.countDocuments(filter),
        ]);

        return { jobs, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    },

    /** Facet values for the filter bar, taken from live postings only. */
    getFilterOptions: async () => {
        const [departments, locations] = await Promise.all([
            Job.distinct('department', { status: 'published', department: { $ne: '' } }),
            Job.distinct('location', { status: 'published', location: { $ne: '' } }),
        ]);
        return { departments: departments.sort(), locations: locations.sort() };
    },

    getBySlug: async (slug: string, countView = true) => {
        const job = await Job.findOne({ slug }).lean();
        if (!job) return null;
        if (countView) Job.updateOne({ _id: job._id }, { $inc: { views: 1 } }).catch(() => {});
        return job;
    },

    getById: async (id: string) => Job.findById(id).lean(),

    /** Returns the post before and after, so the log can tell a publish from an edit. */
    update: async (id: string, data: any) => {
        const current: any = await Job.findById(id).lean();
        if (!current) throw new AppError(404, 'This job post no longer exists.');
        const patch: any = cleanJob(data);
        const next = { ...current, ...patch };
        checkRanges(next);
        if (next.status === 'published' && current.status !== 'published') checkPublish(next);
        /* Only re-slug when the title actually changes — a published posting's
           URL should not move because someone fixed a typo in the benefits. */
        if (patch.title && patch.title !== current.title) patch.slug = await makeSlug(patch.title, id);
        const job: any = await Job.findByIdAndUpdate(id, patch, { new: true, runValidators: true });
        return { job, from: current.status as string };
    },

    updateStatus: async (id: string, status: string) => {
        if (!JOB_STATUSES.includes(status as any)) throw new AppError(400, 'Pick a valid status: draft, published or closed.');
        return JobService.update(id, { status });
    },

    duplicate: async (id: string) => {
        const src: any = await Job.findById(id).lean();
        if (!src) throw new AppError(404, 'This job post no longer exists.');
        delete src._id;
        delete src.createdAt;
        delete src.updatedAt;
        delete src.__v;
        const title = `${String(src.title).slice(0, 153)} (copy)`;
        return Job.create({
            ...src,
            title,
            slug: await makeSlug(title),
            status: 'draft',
            applicationCount: 0,
            views: 0,
            // A passed deadline would block publishing the copy.
            deadline: src.deadline && new Date(src.deadline) > new Date() ? src.deadline : null,
        });
    },

    /* The post goes, the people stay: each application carries its own copy of the job
       title, so HR keeps the CVs, notes and history. */
    delete: async (id: string) => {
        const job: any = await Job.findByIdAndDelete(id);
        if (!job) throw new AppError(404, 'This job post no longer exists.');
        const applicationsKept = await Application.countDocuments({ job: id });
        return { job, applicationsKept };
    },

    stats: async () => {
        const [total, published, draft, closed, applications, newApplications] = await Promise.all([
            Job.countDocuments({}),
            Job.countDocuments({ status: 'published' }),
            Job.countDocuments({ status: 'draft' }),
            Job.countDocuments({ status: 'closed' }),
            Application.countDocuments({}),
            Application.countDocuments({ status: 'new' }),
        ]);
        return { total, published, draft, closed, applications, newApplications };
    },
};

export default JobService;
