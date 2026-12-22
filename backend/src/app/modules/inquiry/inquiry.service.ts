/* eslint-disable @typescript-eslint/no-explicit-any */
import { Types } from 'mongoose';
import { Inquiry, INQUIRY_STATUSES, INQUIRY_SOURCES } from './inquiry.model';
import { Product } from '../product/product.model';
import { User } from '../user/user.model';
import { Order } from '../order/order.model';
import AppError from '../../utils/AppError';
import { notifyInquiryToWhatsApp } from '../../utils/whatsappNotify';
import { sendSms, isSmsConfigured } from '../../utils/sms';
import { sendEmail, isEmailConfigured } from '../../utils/email';
import { STAFF_ROLES } from '../../constants/roles';
import { isSoldOf, saleOf } from '../report/sales';

type Actor = { userId: string; name?: string; role: string };

const SOURCES: readonly string[] = INQUIRY_SOURCES;
const STATUSES: readonly string[] = INQUIRY_STATUSES;
/** Staff who work the inquiry desk and may be handed one (R.orderDesk + the super admin). */
const DESK_ROLES = ['superadmin', 'admin', 'manager', 'online_sales'];
const GUEST_EMAIL = /@(guest|phone)\./i;
const OFFSET = 6 * 3600e3;

const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);
const isMobile = (s: string) => /^01\d{9}$/.test(s);
const byOf = (a: Actor) => ({ id: a.userId, name: a.name || '', role: a.role });
const dhakaStart = (ymd: unknown) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) - OFFSET) : null;
};
const phoneVariants = (p: string) => (isMobile(p) ? [p, `+88${p}`, `88${p}`, `+880${p.slice(1)}`] : [p]);
const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** The customer account this inquiry's number or email belongs to, if any. */
async function customerFor(contact: string) {
    if (!contact) return null;
    const where = isEmail(contact)
        ? { email: contact.toLowerCase() }
        : { phone: { $in: phoneVariants(contact) } };
    return User.findOne({ ...where, role: 'user' }).select('firstName lastName phone email status createdAt').lean();
}

const InquiryService = {
    /** From the website. Only these fields are taken — status and replies are the desk's. */
    create: async (body: Record<string, unknown>) => {
        const name = clean(body.name, 100);
        const phone = clean(body.phone, 100);
        const message = String(body.message ?? '').trim().slice(0, 2000);
        if (!name) throw new AppError(400, 'Please write your name');
        if (!message) throw new AppError(400, 'Please write a message');
        const digits = phone.replace(/\D/g, '');
        const local = digits.startsWith('880') ? digits.slice(2) : digits;
        if (!/^01\d{9}$/.test(local) && !isEmail(phone)) throw new AppError(400, 'Please write a mobile number (01XXXXXXXXX)');

        // The same number, over and over in a few minutes, is someone pressing send again or spam.
        const recent = await Inquiry.countDocuments({ phone: { $in: [phone, local] }, createdAt: { $gte: new Date(Date.now() - 10 * 60e3) } });
        if (recent >= 3) throw new AppError(429, 'We already have your message — we will call you soon');

        const productId = body.product && Types.ObjectId.isValid(String(body.product)) ? String(body.product) : undefined;
        const product = productId ? await Product.findById(productId).select('name') : null;
        const source = SOURCES.includes(String(body.source)) ? String(body.source) : product ? 'product' : 'contact_form';

        const email = clean(body.email, 120).toLowerCase();
        const inquiry = await Inquiry.create({
            name, phone: /^01\d{9}$/.test(local) ? local : phone.toLowerCase(), message, source,
            email: isEmail(email) && email !== phone.toLowerCase() ? email : '',
            page: clean(body.page, 300), product: product?._id,
        });

        notifyInquiryToWhatsApp({
            customerName: name, customerPhone: phone, productName: product?.name || 'General question', message,
            color: '', size: '',
        }).catch(() => {}); // never block the inquiry

        try {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notifyRoles(['superadmin', 'admin', 'manager', 'online_sales'], {
                type: 'new_inquiry',
                title: 'New inquiry',
                message: `${name} (${phone})${product ? ` asked about "${product.name}"` : ' left a message'}.`,
                link: '/dashboard/admin/inquiries',
                meta: { inquiryId: inquiry._id.toString() },
            }).catch(() => {});
        } catch {
            // never block the inquiry
        }
        return inquiry;
    },

    /**
     * The desk's list, newest first.
     *   status: all | open | pending | in_progress | replied | closed   source: all | contact_form | chat | product
     *   assigned: all | me | none | <staff id>   dateFrom / dateTo: YYYY-MM-DD (Dhaka days)   searchTerm
     * The summary counts ignore the status filter (they are the tiles).
     */
    getAll: async (query: Record<string, unknown>, actor?: Actor) => {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const base: Record<string, any> = {};
        if (query.source && query.source !== 'all' && SOURCES.includes(String(query.source))) base.source = String(query.source);
        if (query.product && Types.ObjectId.isValid(String(query.product))) base.product = new Types.ObjectId(String(query.product));
        if (query.assigned === 'none') base['assignedTo.id'] = { $exists: false };
        else if (query.assigned === 'me' && actor) base['assignedTo.id'] = new Types.ObjectId(actor.userId);
        else if (query.assigned && Types.ObjectId.isValid(String(query.assigned))) base['assignedTo.id'] = new Types.ObjectId(String(query.assigned));
        const from = dhakaStart(query.dateFrom);
        const to = dhakaStart(query.dateTo);
        if (from || to) base.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lt: new Date(to.getTime() + 864e5) } : {}) };
        if (query.searchTerm) {
            const rx = new RegExp(escapeRx(String(query.searchTerm).trim().slice(0, 80)), 'i');
            base.$or = [{ name: rx }, { phone: rx }, { email: rx }, { message: rx }, { adminReply: rx }];
        }
        const filter: Record<string, any> = { ...base };
        if (query.status === 'open') filter.status = { $in: ['pending', 'in_progress'] };
        else if (query.status && query.status !== 'all' && STATUSES.includes(String(query.status))) filter.status = String(query.status);

        const today = new Date(Math.floor((Date.now() + OFFSET) / 864e5) * 864e5 - OFFSET);
        const meId = actor && Types.ObjectId.isValid(actor.userId) ? new Types.ObjectId(actor.userId) : null;
        const [inquiries, total, counts] = await Promise.all([
            Inquiry.find(filter).select('-log').populate('product', 'name slug thumbnail').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Inquiry.countDocuments(filter),
            Inquiry.aggregate([
                { $match: base },
                {
                    $group: {
                        _id: null, total: { $sum: 1 },
                        pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
                        in_progress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
                        replied: { $sum: { $cond: [{ $eq: ['$status', 'replied'] }, 1, 0] } },
                        closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
                        today: { $sum: { $cond: [{ $gte: ['$createdAt', today] }, 1, 0] } },
                        unassignedOpen: { $sum: { $cond: [{ $and: [{ $in: ['$status', ['pending', 'in_progress']] }, { $not: ['$assignedTo.id'] }] }, 1, 0] } },
                        mineOpen: { $sum: { $cond: [{ $and: [{ $in: ['$status', ['pending', 'in_progress']] }, { $eq: ['$assignedTo.id', meId] }] }, 1, 0] } },
                    },
                },
            ]),
        ]);
        const { _id, ...summary } = counts[0] || { total: 0, pending: 0, in_progress: 0, replied: 0, closed: 0, today: 0, unassignedOpen: 0, mineOpen: 0 };
        return { inquiries, summary, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
    },

    /** One inquiry with its whole log, the customer it belongs to and their other messages. */
    getOne: async (id: string) => {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Inquiry not found');
        const inquiry: any = await Inquiry.findById(id).populate('product', 'name slug thumbnail').lean();
        if (!inquiry) throw new AppError(404, 'Inquiry not found');
        const contact = String(inquiry.phone || '');
        const customer: any = await customerFor(contact);
        let orders = { count: 0, sold: 0, sales: 0, last: null as any };
        if (customer) {
            const list: any[] = await Order.find({ user: customer._id }).select('orderId status paymentStatus total advancePaid courierCollected courierOutcome createdAt').sort({ createdAt: -1 }).lean();
            const sold = list.filter((o) => isSoldOf(o));
            orders = { count: list.length, sold: sold.length, sales: Math.round(sold.reduce((s, o) => s + saleOf(o), 0)), last: list[0] || null };
        }
        const others = await Inquiry.find({ _id: { $ne: inquiry._id }, phone: { $in: isEmail(contact) ? [contact] : phoneVariants(contact) } })
            .select('name message status createdAt source').sort({ createdAt: -1 }).limit(10).lean();
        const realEmail = isEmail(contact) ? contact : inquiry.email || (customer?.email && !GUEST_EMAIL.test(customer.email) ? customer.email : '');
        return {
            inquiry,
            customer: customer ? { ...customer, orders } : null,
            others,
            reply: {
                sms: isMobile(contact) ? { to: contact, ready: isSmsConfigured() } : null,
                email: realEmail ? { to: realEmail, ready: isEmailConfigured() } : null,
            },
        };
    },

    getByProduct: async (productId: string) => {
        return Inquiry.find({ product: productId }).sort({ createdAt: -1 }).limit(50).select('name message createdAt');
    },

    /** New / In progress / Replied / Closed, optionally with a note of what was said. */
    updateStatus: async (id: string, data: Record<string, unknown>, actor: Actor) => {
        const inquiry: any = await Inquiry.findById(id);
        if (!inquiry) throw new AppError(404, 'Inquiry not found');
        const by = byOf(actor);
        if (data.status !== undefined) {
            if (!STATUSES.includes(String(data.status))) throw new AppError(400, 'Unknown status');
            if (inquiry.status !== String(data.status)) {
                inquiry.status = String(data.status);
                inquiry.log.push({ kind: 'status', status: inquiry.status, by, at: new Date() });
            }
        }
        if (data.adminReply !== undefined) {
            const note = String(data.adminReply).trim().slice(0, 2000);
            if (note && note !== inquiry.adminReply) inquiry.log.push({ kind: 'note', text: note, by, at: new Date() });
            inquiry.adminReply = note;
        }
        inquiry.handledBy = by;
        inquiry.handledAt = new Date();
        await inquiry.save();
        return inquiry;
    },

    /** A note in the log (what was said on a call, what to do next). */
    addNote: async (id: string, text: unknown, actor: Actor) => {
        const note = String(text ?? '').trim().slice(0, 2000);
        if (!note) throw new AppError(400, 'Write the note first');
        const inquiry: any = await Inquiry.findById(id);
        if (!inquiry) throw new AppError(404, 'Inquiry not found');
        const by = byOf(actor);
        inquiry.log.push({ kind: 'note', text: note, by, at: new Date() });
        inquiry.adminReply = note;
        // Someone is on it: a new one moves to In progress.
        if (inquiry.status === 'pending') {
            inquiry.status = 'in_progress';
            inquiry.log.push({ kind: 'status', status: 'in_progress', by, at: new Date() });
        }
        inquiry.handledBy = by;
        inquiry.handledAt = new Date();
        await inquiry.save();
        return inquiry;
    },

    /** Hand it to one staff member who works the desk, or back to everyone (staffId empty). */
    assign: async (id: string, staffId: unknown, actor: Actor) => {
        const inquiry: any = await Inquiry.findById(id);
        if (!inquiry) throw new AppError(404, 'Inquiry not found');
        const by = byOf(actor);
        const sid = String(staffId ?? '').trim();
        if (!sid) {
            if (!inquiry.assignedTo?.id) return inquiry;
            inquiry.log.push({ kind: 'assign', text: `Unassigned from ${inquiry.assignedTo.name || 'staff'}`, by, at: new Date() });
            inquiry.assignedTo = undefined;
            inquiry.assignedAt = undefined;
        } else {
            if (!Types.ObjectId.isValid(sid)) throw new AppError(400, 'Pick a staff member');
            const staff: any = await User.findOne({ _id: sid, role: { $in: DESK_ROLES }, status: 'active' }).select('firstName lastName role').lean();
            if (!staff) throw new AppError(400, 'That person does not work the inquiry desk');
            const name = `${staff.firstName || ''} ${staff.lastName || ''}`.trim();
            inquiry.assignedTo = { id: staff._id, name, role: staff.role };
            inquiry.assignedAt = new Date();
            inquiry.log.push({ kind: 'assign', text: `Assigned to ${name}`, by, at: new Date() });
        }
        await inquiry.save();
        return inquiry;
    },

    /**
     * Reply by SMS (to the mobile number) or email (to the email it came from, or the
     * customer account's real email). The try is logged whatever happens; a sent reply
     * moves New / In progress to Replied.
     */
    reply: async (id: string, body: Record<string, unknown>, actor: Actor) => {
        const channel = String(body.channel || '');
        const message = String(body.message ?? '').trim();
        if (!['sms', 'email'].includes(channel)) throw new AppError(400, 'Pick SMS or email');
        if (!message) throw new AppError(400, 'Write the reply first');
        if (channel === 'sms' && message.length > 480) throw new AppError(400, 'An SMS reply can be at most 480 characters');
        const inquiry: any = await Inquiry.findById(id);
        if (!inquiry) throw new AppError(404, 'Inquiry not found');
        const contact = String(inquiry.phone || '');
        const by = byOf(actor);
        let to = '';
        let result: { status: string; error?: string };
        if (channel === 'sms') {
            if (!isMobile(contact)) throw new AppError(400, 'This message has no mobile number to text');
            to = contact;
            const r = await sendSms(to, message);
            result = { status: r.status, error: r.error };
        } else {
            const customer: any = isEmail(contact) || inquiry.email ? null : await customerFor(contact);
            to = isEmail(contact) ? contact : inquiry.email || (customer?.email && !GUEST_EMAIL.test(customer.email) ? customer.email : '');
            if (!to) throw new AppError(400, 'No email address for this person');
            if (!isEmailConfigured()) result = { status: 'not_configured', error: 'Email (SMTP) is not set up on the server.' };
            else {
                await sendEmail({
                    to,
                    subject: 'Reply to your message — Karmo Group',
                    html: `<p>Dear ${escHtml(inquiry.name)},</p><p>${escHtml(message).replace(/\n/g, '<br>')}</p>`
                        + `<hr><p style="color:#888;font-size:12px">Your message: ${escHtml(inquiry.message)}</p><p>Karmo Group</p>`,
                });
                result = { status: 'sent' };
            }
        }
        inquiry.log.push({ kind: channel, text: message.slice(0, 2000), to, result: result.status, error: result.error || '', by, at: new Date() });
        if (result.status === 'sent' && ['pending', 'in_progress'].includes(inquiry.status)) {
            inquiry.status = 'replied';
            inquiry.log.push({ kind: 'status', status: 'replied', by, at: new Date() });
        }
        inquiry.handledBy = by;
        inquiry.handledAt = new Date();
        await inquiry.save();
        return { inquiry, result: { ...result, to } };
    },

    /** Who an inquiry can be handed to. */
    staff: async () => {
        const list: any[] = await User.find({ role: { $in: DESK_ROLES.filter((r) => STAFF_ROLES.includes(r as any)) }, status: 'active' })
            .select('firstName lastName role').sort({ firstName: 1 }).lean();
        return list.map((u) => ({ _id: u._id, name: `${u.firstName || ''} ${u.lastName || ''}`.trim(), role: u.role }));
    },

    delete: async (id: string) => {
        const inquiry = await Inquiry.findByIdAndDelete(id);
        if (!inquiry) throw new AppError(404, 'Inquiry not found');
        return inquiry;
    },
};

export default InquiryService;
