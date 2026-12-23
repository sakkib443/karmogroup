import { Application } from './application.model';
import { Job } from '../job/job.model';
import { DAY, dhakaStart, dhakaYmd } from '../job/job.input';
import { STAGES } from './application.input';

/**
 * Hiring overview (and the HR person's home page): what needs doing now, how many people
 * are in each stage, applications a day for 30 days, and who applied last. Days are Dhaka days.
 */
export async function hiringOverview() {
    const start = dhakaStart(dhakaYmd(Date.now()));
    const at = (days: number) => new Date(start.getTime() + days * DAY);
    const from = at(-29);
    const LATE = 60;

    const interviewRows = (range: any, extra: any, limit: number, sort: 1 | -1 = 1) => Application.aggregate([
        { $match: { 'interviews.0': { $exists: true } } },
        { $unwind: '$interviews' },
        { $match: { 'interviews.at': range, ...extra } },
        { $sort: { 'interviews.at': sort } },
        { $limit: limit },
        { $project: { _id: '$interviews._id', at: '$interviews.at', mode: '$interviews.mode', place: '$interviews.place', interviewer: '$interviews.interviewer', outcome: '$interviews.outcome', application: { _id: '$_id', fullName: '$fullName', jobTitle: '$jobTitle', status: '$status' } } },
    ]);

    const [byStage, unread, week, needResult, live, appliedTo, daily, latest, jobCounts] = await Promise.all([
        Application.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
        Application.countDocuments({ status: 'new', seenAt: null }),
        interviewRows({ $gte: start, $lt: at(7) }, {}, 200),
        interviewRows({ $gte: at(-LATE), $lt: new Date() }, { 'interviews.outcome': { $in: ['', null] } }, 50, -1),
        Job.find({ status: 'published' }).select('title division department deadline vacancies views createdAt slug').sort({ createdAt: -1 }).lean(),
        Application.distinct('job'),
        Application.aggregate([
            { $match: { createdAt: { $gte: from } } },
            { $group: { _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: '+06:00' } }, n: { $sum: 1 } } },
        ]),
        Application.find().select('fullName jobTitle status createdAt photoUrl seenAt totalExperience currentDesignation rating isStarred').sort({ createdAt: -1 }).limit(8).lean(),
        Job.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);

    const pipeline: Record<string, number> = {};
    for (const s of STAGES) pipeline[s] = 0;
    for (const r of byStage) if (r._id in pipeline) pipeline[r._id] = r.n;
    const jobs: Record<string, number> = { published: 0, draft: 0, closed: 0 };
    for (const r of jobCounts) jobs[r._id] = r.n;

    const perDay = new Map(daily.map((d: any) => [d._id, d.n as number]));
    const has = new Set(appliedTo.map(String));
    const today = dhakaYmd(start);
    const lastDay = dhakaYmd(at(7));
    const withDeadline = live.filter((j: any) => j.deadline).sort((a: any, b: any) => +new Date(a.deadline) - +new Date(b.deadline));

    return {
        today,
        unread,
        interviewsToday: week.filter((i: any) => dhakaYmd(i.at) === today),
        interviewsWeek: week,
        needResult,
        closingSoon: withDeadline.filter((j: any) => { const d = dhakaYmd(j.deadline); return d >= today && d <= lastDay; }),
        /** Still live though the deadline has gone: nobody can apply. */
        expired: withDeadline.filter((j: any) => dhakaYmd(j.deadline) < today),
        noApplicants: live.filter((j: any) => !has.has(String(j._id))),
        pipeline,
        jobs,
        daily: Array.from({ length: 30 }, (_, i) => { const date = dhakaYmd(at(i - 29)); return { date, n: perDay.get(date) || 0 }; }),
        latest,
    };
}
