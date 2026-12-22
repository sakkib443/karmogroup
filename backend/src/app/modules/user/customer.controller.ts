import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import CustomerService, { type NoteActor } from './customer.service';

const actorOf = (req: Request): NoteActor => ({ userId: req.user!.userId, name: req.user!.name, role: req.user!.role });

const CustomerController = {
    // GET /api/users/admin/customers/list — buyers with their money, tiles and top buyers
    list: catchAsync(async (req: Request, res: Response) => {
        const { customers, stats, meta } = await CustomerService.list(req.query as Record<string, unknown>);
        sendResponse(res, { statusCode: 200, success: true, message: 'Customers fetched', data: { customers, stats }, meta });
    }),

    // GET /api/users/admin/customers/export — every match (up to 10 000) for the CSV
    exportRows: catchAsync(async (req: Request, res: Response) => {
        const rows = await CustomerService.exportRows(req.query as Record<string, unknown>);
        sendResponse(res, { statusCode: 200, success: true, message: `${rows.length} customers`, data: rows });
    }),

    // GET /api/users/admin/customers/:id/profile — one customer's whole page
    profile: catchAsync(async (req: Request, res: Response) => {
        const data = await CustomerService.profile(req.params.id);
        sendResponse(res, { statusCode: 200, success: true, message: 'Customer fetched', data });
    }),

    // POST /api/users/admin/customers/:id/notes  { text }
    addNote: catchAsync(async (req: Request, res: Response) => {
        const note = await CustomerService.addNote(req.params.id, req.body?.text, actorOf(req));
        sendResponse(res, { statusCode: 201, success: true, message: 'Note added', data: note });
    }),

    // DELETE /api/users/admin/customers/:id/notes/:noteId
    deleteNote: catchAsync(async (req: Request, res: Response) => {
        const data = await CustomerService.deleteNote(req.params.id, req.params.noteId, actorOf(req));
        sendResponse(res, { statusCode: 200, success: true, message: 'Note deleted', data });
    }),
};

export default CustomerController;
