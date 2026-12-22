/* eslint-disable @typescript-eslint/no-explicit-any */
import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import InquiryService from './inquiry.service';

const actorOf = (req: Request) => ({ userId: req.user!.userId, name: req.user!.name, role: req.user!.role });

const InquiryController = {
    create: catchAsync(async (req: Request, res: Response) => {
        const inquiry = await InquiryService.create(req.body || {});
        sendResponse(res, { statusCode: 201, success: true, message: 'Inquiry submitted successfully', data: inquiry });
    }),

    getAll: catchAsync(async (req: Request, res: Response) => {
        const { inquiries, meta, summary } = await InquiryService.getAll(req.query as Record<string, unknown>, actorOf(req));
        sendResponse(res, { statusCode: 200, success: true, message: 'Inquiries fetched', data: inquiries, meta: { ...meta, summary } as any });
    }),

    getOne: catchAsync(async (req: Request, res: Response) => {
        const data = await InquiryService.getOne(req.params.id);
        sendResponse(res, { statusCode: 200, success: true, message: 'Inquiry fetched', data });
    }),

    staff: catchAsync(async (_req: Request, res: Response) => {
        const data = await InquiryService.staff();
        sendResponse(res, { statusCode: 200, success: true, message: 'Staff fetched', data });
    }),

    getByProduct: catchAsync(async (req: Request, res: Response) => {
        const inquiries = await InquiryService.getByProduct(req.params.productId);
        sendResponse(res, { statusCode: 200, success: true, message: 'Product inquiries fetched', data: inquiries });
    }),

    updateStatus: catchAsync(async (req: Request, res: Response) => {
        const inquiry = await InquiryService.updateStatus(req.params.id, req.body || {}, actorOf(req));
        sendResponse(res, { statusCode: 200, success: true, message: 'Inquiry updated', data: inquiry });
    }),

    addNote: catchAsync(async (req: Request, res: Response) => {
        const inquiry = await InquiryService.addNote(req.params.id, req.body?.text, actorOf(req));
        sendResponse(res, { statusCode: 200, success: true, message: 'Note added', data: inquiry });
    }),

    assign: catchAsync(async (req: Request, res: Response) => {
        const inquiry = await InquiryService.assign(req.params.id, req.body?.staffId, actorOf(req));
        sendResponse(res, { statusCode: 200, success: true, message: 'Inquiry assigned', data: inquiry });
    }),

    reply: catchAsync(async (req: Request, res: Response) => {
        const data = await InquiryService.reply(req.params.id, req.body || {}, actorOf(req));
        const sent = data.result.status === 'sent';
        sendResponse(res, { statusCode: 200, success: true, message: sent ? `Reply sent to ${data.result.to}` : `Reply not sent: ${data.result.error || data.result.status}`, data });
    }),

    delete: catchAsync(async (req: Request, res: Response) => {
        await InquiryService.delete(req.params.id);
        sendResponse(res, { statusCode: 200, success: true, message: 'Inquiry deleted' });
    }),
};

export default InquiryController;
