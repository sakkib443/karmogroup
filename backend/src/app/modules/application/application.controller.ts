import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import ApplicationService from './application.service';
import { hiringOverview } from './application.overview';
import { OUTCOME_LABEL, STAGE_LABEL, interviewLine, type By } from './application.input';
import { dhakaYmd } from '../job/job.input';
import { ActivityLogService } from '../activityLog/activityLog.service';

const byOf = (req: Request): By => ({ id: req.user?.userId || null, name: req.user?.name || req.user?.email || 'Staff' });

/** Staff › Activity log: `application.*` actions, counted per person on the Staff pages. Never throws. */
const log = (req: Request, action: string, app: any, what: string, extra?: Record<string, unknown>) =>
    ActivityLogService.logActivity({
        actor: req.user?.userId, actorName: byOf(req).name, action: `application.${action}`,
        target: app?.fullName || '',
        meta: { applicationId: String(app?._id || ''), jobId: String(app?.job?._id || app?.job || ''), jobTitle: app?.jobTitle, summary: [app?.fullName, what].filter(Boolean).join(' · '), ...extra },
    });
const moveText = (from: string, to: string) => `${STAGE_LABEL[from] || from} to ${STAGE_LABEL[to] || to}`;
const ok = (res: Response, message: string, data: unknown) => sendResponse(res, { statusCode: 200, success: true, message, data });

/** Escape a value for a CSV cell — quotes doubled, whole field quoted. */
const csvCell = (value: unknown) => {
    let text = value === null || value === undefined ? '' : String(value);
    /* Applicants type these: a cell starting like a formula would run in Excel. Phone numbers stay as they are. */
    if (/^[=+\-@\t\r]/.test(text) && !/^[+-]?[\d\s-]+$/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
};

const ApplicationController = {
    /* Public — no auth. The service rejects closed postings and duplicate
       emails, and those come back as a plain 400 the form can show. */
    create: catchAsync(async (req: Request, res: Response) => {
        try {
            const application: any = await ApplicationService.create(req.body);
            sendResponse(res, {
                statusCode: 201,
                success: true,
                message: 'Application submitted successfully',
                data: { trackingId: application.trackingId, _id: application._id },
            });
        } catch (err: any) {
            sendResponse(res, {
                statusCode: 400,
                success: false,
                message: err?.message || 'Could not submit application',
                data: null,
            });
        }
    }),

    /* Public — status only, by tracking id. Never exposes HR notes. */
    track: catchAsync(async (req: Request, res: Response) => {
        const application = await ApplicationService.trackByTrackingId(req.params.trackingId);
        sendResponse(res, {
            statusCode: application ? 200 : 404,
            success: !!application,
            message: application ? 'Application found' : 'No application found for this tracking ID',
            data: application,
        });
    }),

    // ── Admin ──────────────────────────────────────────────────────────────
    getAll: catchAsync(async (req: Request, res: Response) => {
        const { applications, meta } = await ApplicationService.getAll(req.query as Record<string, unknown>);
        sendResponse(res, { statusCode: 200, success: true, message: 'Applications fetched', data: applications, meta });
    }),

    getById: catchAsync(async (req: Request, res: Response) => {
        const application = await ApplicationService.getById(req.params.id);
        sendResponse(res, {
            statusCode: application ? 200 : 404,
            success: !!application,
            message: application ? 'Application fetched' : 'Application not found',
            data: application,
        });
    }),

    overview: catchAsync(async (_req: Request, res: Response) => ok(res, 'Hiring overview fetched', await hiringOverview())),
    board: catchAsync(async (req: Request, res: Response) => ok(res, 'Board fetched', await ApplicationService.board(req.query as Record<string, unknown>))),
    jobOptions: catchAsync(async (_req: Request, res: Response) => ok(res, 'Jobs fetched', await ApplicationService.jobOptions())),
    interviews: catchAsync(async (req: Request, res: Response) => ok(res, 'Interviews fetched', await ApplicationService.interviews(req.query as Record<string, unknown>))),
    markSeen: catchAsync(async (req: Request, res: Response) => ok(res, 'Marked as read', await ApplicationService.markSeen(req.params.id))),

    update: catchAsync(async (req: Request, res: Response) => {
        // Older screens sent the stage here too; it goes through the same recorded move.
        if (req.body?.status !== undefined) {
            const m = await ApplicationService.updateStatus(req.params.id, req.body.status, byOf(req));
            if (m.moved) await log(req, 'status', m.application, moveText(m.from, m.application.status), { from: m.from, to: m.application.status });
        }
        const { application, before, changed } = await ApplicationService.update(req.params.id, req.body);
        if (changed.includes('adminNotes')) await log(req, 'note', application, application.adminNotes ? 'note saved' : 'note cleared');
        if (changed.includes('rating')) await log(req, 'rating', application, `${application.rating} of 5`, { from: before.rating || 0, to: application.rating });
        if (changed.includes('isStarred')) await log(req, 'star', application, application.isStarred ? 'starred' : 'star removed', { from: !!before.isStarred, to: application.isStarred });
        ok(res, 'Application updated', application);
    }),

    updateStatus: catchAsync(async (req: Request, res: Response) => {
        const { application, moved, from } = await ApplicationService.updateStatus(req.params.id, req.body?.status, byOf(req));
        if (moved) await log(req, 'status', application, moveText(from, application.status), { from, to: application.status });
        ok(res, 'Status updated', application);
    }),

    /* One line in the log for the whole move, with how many people it was. */
    bulkStatus: catchAsync(async (req: Request, res: Response) => {
        const r = await ApplicationService.bulkStatus(req.body?.ids, req.body?.status, byOf(req));
        if (r.modified) {
            const to = req.body.status;
            await ActivityLogService.logActivity({
                actor: req.user?.userId, actorName: byOf(req).name, action: 'application.status',
                target: r.names.length === 1 ? r.names[0] : `${r.modified} applicants`,
                meta: { count: r.modified, to, applicationIds: r.ids, summary: `${r.names.slice(0, 3).join(', ')}${r.names.length > 3 ? ` and ${r.names.length - 3} more` : ''} · to ${STAGE_LABEL[to] || to}` },
            });
        }
        ok(res, 'Applications updated', { modified: r.modified, skipped: r.skipped });
    }),

    addInterview: catchAsync(async (req: Request, res: Response) => {
        const { application, moved, from, line, interviewId } = await ApplicationService.addInterview(req.params.id, req.body, byOf(req));
        await log(req, 'interview', application, line, { interviewId, to: line, ...(moved ? { movedFrom: from } : {}) });
        sendResponse(res, { statusCode: 201, success: true, message: 'Interview scheduled', data: application });
    }),

    updateInterview: catchAsync(async (req: Request, res: Response) => {
        const { application, from, to } = await ApplicationService.updateInterview(req.params.id, req.params.interviewId, req.body);
        await log(req, 'interview', application, `changed to ${to}`, { interviewId: req.params.interviewId, from, to });
        ok(res, 'Interview updated', application);
    }),

    setOutcome: catchAsync(async (req: Request, res: Response) => {
        const outcome = req.body?.outcome ?? '';
        const { application, from } = await ApplicationService.setOutcome(req.params.id, req.params.interviewId, outcome);
        if (from !== outcome) await log(req, 'outcome', application, OUTCOME_LABEL[outcome], { interviewId: req.params.interviewId, from, to: outcome });
        ok(res, 'Result saved', application);
    }),

    removeInterview: catchAsync(async (req: Request, res: Response) => {
        const { application, line } = await ApplicationService.removeInterview(req.params.id, req.params.interviewId);
        await log(req, 'interview', application, `cancelled ${line}`, { interviewId: req.params.interviewId, from: line, to: '' });
        ok(res, 'Interview cancelled', application);
    }),

    delete: catchAsync(async (req: Request, res: Response) => {
        const app = await ApplicationService.delete(req.params.id);
        await log(req, 'delete', app, app.jobTitle || '');
        sendResponse(res, { statusCode: 200, success: true, message: 'Application deleted' });
    }),

    stats: catchAsync(async (_req: Request, res: Response) => {
        const stats = await ApplicationService.stats();
        sendResponse(res, { statusCode: 200, success: true, message: 'Application stats fetched', data: stats });
    }),

    /* Streams a CSV rather than JSON, so this one writes the response itself
       instead of going through sendResponse. */
    exportCsv: catchAsync(async (req: Request, res: Response) => {
        const rows: any[] = await ApplicationService.exportRows(req.query as Record<string, unknown>);

        const headers = [
            'Tracking ID', 'Applied On', 'Job', 'Status', 'Name', 'Email', 'Phone',
            'Date of Birth', 'Gender', 'District', 'Present Address',
            'Current Designation', 'Current Company', 'Experience (yrs)',
            'Current Salary', 'Expected Salary', 'Notice Period', 'Available From',
            'Skills', 'Education', 'LinkedIn', 'Portfolio', 'CV', 'Rating', 'Starred', 'Interviews', 'Notes',
        ];

        const lines = [headers.map(csvCell).join(',')];
        for (const r of rows) {
            lines.push(
                [
                    r.trackingId,
                    r.createdAt ? dhakaYmd(r.createdAt) : '',
                    r.job?.title || r.jobTitle,
                    STAGE_LABEL[r.status] || r.status,
                    r.fullName,
                    r.email,
                    r.phone,
                    r.dateOfBirth ? new Date(r.dateOfBirth).toISOString().slice(0, 10) : '',
                    r.gender,
                    r.district,
                    r.presentAddress,
                    r.currentDesignation,
                    r.currentCompany,
                    r.totalExperience,
                    r.currentSalary,
                    r.expectedSalary,
                    r.noticePeriod,
                    r.availableFrom ? new Date(r.availableFrom).toISOString().slice(0, 10) : '',
                    (r.skills || []).join('; '),
                    (r.educations || [])
                        .map((e: any) => [e.degree, e.institution, e.passingYear].filter(Boolean).join(' — '))
                        .join(' | '),
                    r.linkedinUrl,
                    r.portfolioUrl,
                    r.cvUrl,
                    r.rating || '',
                    r.isStarred ? 'yes' : '',
                    (r.interviews || []).map((iv: any) => [interviewLine(iv), iv.outcome ? OUTCOME_LABEL[iv.outcome] : ''].filter(Boolean).join(' - ')).join(' | '),
                    r.adminNotes,
                ]
                    .map(csvCell)
                    .join(',')
            );
        }

        const stamp = dhakaYmd(Date.now());
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="karmo-applications-${stamp}.csv"`);
        /* BOM so Excel opens the Bangla/UTF-8 columns correctly. */
        res.send('﻿' + lines.join('\n'));
    }),
};

export default ApplicationController;
