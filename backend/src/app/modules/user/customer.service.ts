/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Customers (buyers) for the admin panel: the list with its money, one customer's whole
 * page, and staff notes on them. Only role 'user' — staff accounts never show here — and
 * never a deleted account (aggregations skip the model's "not deleted" hook, so it is
 * matched by hand).
 *
 * The money words are the ones Analytics uses (report/sales.ts):
 *   sales    — sold orders' value (confirmed onwards, not cancelled / returned / refunded /
 *              on hold; a partial delivery counts for what came in)
 *   received — money in for those sold orders;  due — still to come;  sales = received + due
 */
import { Types } from 'mongoose';
import { User } from './user.model';
import { CustomerNote } from './customerNote.model';
import { Order } from '../order/order.model';
import { Inquiry } from '../inquiry/inquiry.model';
import { placeMatch } from '../order/order.service';
import {
    placedExpr, soldExpr, saleExpr, receivedExpr, dueExpr, dhakaMonth,
    NOT_PLACED, isSoldOf, saleOf, receivedOf, dueOf,
} from '../report/sales';
import AppError from '../../utils/AppError';

export type NoteActor = { userId: string; name?: string; role: string };

/** Accounts the website made from a phone number at guest checkout (or a phone order). */
export const GUEST_EMAIL = /@(guest|phone)\./i;
const OFFSET = 6 * 3600e3;

/** "+880 1712-345678" → "01712345678"; anything else as it is, trimmed. */
export const localPhone = (raw: unknown) => {
    const s = String(raw ?? '').trim();
    const d = s.replace(/\D/g, '');
    const local = d.startsWith('880') ? d.slice(2) : d.startsWith('88') && d.length === 13 ? d.slice(2) : d;
    return /^01\d{9}$/.test(local) ? local : s;
};
/** Every way the same mobile number is written on orders. */
const phoneVariants = (p: string) => (/^01\d{9}$/.test(p) ? [p, `+88${p}`, `88${p}`, `+880${p.slice(1)}`] : p ? [p] : []);

const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "2026-12-01" → the start of that Dhaka day. */
const dhakaStart = (ymd: unknown) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) - OFFSET) : null;
};

const num = (v: unknown) => Number(v) || 0;
const sumOver = (cond: any, value: any) => ({ $sum: { $map: { input: { $filter: { input: '$o', cond } }, in: value } } });
const countOf = (cond: any) => ({ $size: { $filter: { input: '$o', cond } } });
const SOLD = soldExpr('$$this.');

/** The match and per-customer order numbers, shared by the list and the export. */
async function pipelineFor(query: Record<string, unknown>) {
    const match: Record<string, any> = { role: 'user', isDeleted: { $ne: true } };
    if (query.status && query.status !== 'all') match.status = String(query.status);
    if (query.account === 'guest') match.email = GUEST_EMAIL;
    if (query.account === 'account') match.email = { $not: GUEST_EMAIL };
    const from = dhakaStart(query.joinedFrom);
    const to = dhakaStart(query.joinedTo);
    if (from || to) match.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lt: new Date(to.getTime() + 864e5) } : {}) };
    const and: any[] = [];
    if (query.search) {
        const raw = String(query.search).trim().slice(0, 80);
        const rx = new RegExp(escapeRx(raw), 'i');
        const fullName = { $concat: [{ $ifNull: ['$firstName', ''] }, ' ', { $ifNull: ['$lastName', ''] }] };
        const or: any[] = [{ firstName: rx }, { lastName: rx }, { email: rx }, { phone: rx }, { $expr: { $regexMatch: { input: fullName, regex: escapeRx(raw), options: 'i' } } }];
        // "+8801712…" finds "01712…".
        const lp = localPhone(raw);
        if (lp !== raw) or.push({ phone: new RegExp(escapeRx(lp)) });
        and.push({ $or: or });
    }
    // Division / district: customers with at least one order there (the order list's own matcher).
    const where = placeMatch(query.places, true);
    if (where) and.push({ _id: { $in: await Order.distinct('user', where) } });
    if (and.length) match.$and = and;

    const stages: any[] = [
        { $match: match },
        // No `pipeline` beside localField: the database is older than MongoDB 5.
        { $lookup: { from: 'orders', localField: '_id', foreignField: 'user', as: 'o' } },
        { $addFields: { o: { $filter: { input: '$o', cond: { $ne: ['$$this.status', 'incomplete'] } } } } },
        {
            $addFields: {
                orders: { $size: '$o' },
                placed: countOf(placedExpr('$$this.status')),
                soldOrders: countOf(SOLD),
                delivered: countOf({ $eq: ['$$this.status', 'delivered'] }),
                cancelled: countOf({ $eq: ['$$this.status', 'cancelled'] }),
                returned: countOf({ $in: ['$$this.status', ['returned', 'refunded']] }),
                sales: sumOver(SOLD, saleExpr('$$this.')),
                received: sumOver(SOLD, receivedExpr('$$this.')),
                due: sumOver(SOLD, dueExpr('$$this.')),
                firstOrderAt: { $min: '$o.createdAt' },
                lastOrderAt: { $max: '$o.createdAt' },
                lastOrder: {
                    $reduce: {
                        input: '$o', initialValue: null,
                        in: { $cond: [{ $or: [{ $eq: ['$$value', null] }, { $gt: ['$$this.createdAt', '$$value.createdAt'] }] }, '$$this', '$$value'] },
                    },
                },
                guest: { $regexMatch: { input: { $ifNull: ['$email', ''] }, regex: GUEST_EMAIL.source, options: 'i' } },
            },
        },
        {
            $addFields: {
                // The account was made by the first order (within ten minutes of it).
                joinedByOrder: { $and: [{ $ne: ['$firstOrderAt', null] }, { $lte: [{ $subtract: ['$firstOrderAt', '$createdAt'] }, 600000] }] },
                city: { $ifNull: ['$lastOrder.shippingAddress.city', ''] },
                area: { $ifNull: ['$lastOrder.shippingAddress.area', ''] },
            },
        },
        {
            $project: {
                firstName: 1, lastName: 1, email: 1, phone: 1, status: 1, createdAt: 1, defaultDiscount: 1, avatar: 1,
                orders: 1, placed: 1, soldOrders: 1, delivered: 1, cancelled: 1, returned: 1, sales: 1, received: 1, due: 1,
                firstOrderAt: 1, lastOrderAt: 1, guest: 1, joinedByOrder: 1, city: 1, area: 1,
                // Old field name kept for anything still reading it.
                spent: '$sales',
            },
        },
    ];

    const after: Record<string, any> = {};
    if (query.orders === 'ordered') after.orders = { $gt: 0 };
    if (query.orders === 'never') after.orders = 0;
    if (query.orders === 'repeat') after.placed = { $gte: 2 };
    if (query.orders === 'due') after.due = { $gt: 0 };
    if (query.joined === 'order') after.joinedByOrder = true;
    if (query.joined === 'signup') after.joinedByOrder = false;
    const SORTS: Record<string, Record<string, 1 | -1>> = {
        recent: { createdAt: -1 }, orders: { placed: -1, sales: -1 }, spent: { sales: -1 }, last: { lastOrderAt: -1 }, due: { due: -1 },
    };
    const sort = SORTS[String(query.sort)] || SORTS.recent;
    return { stages, after, sort };
}

const CustomerService = {
    /** The Customers list: rows, tiles and the five biggest buyers. */
    async list(query: Record<string, unknown>) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
        const { stages, after, sort } = await pipelineFor(query);
        const monthStart = dhakaMonth();
        const [r] = await User.aggregate([
            ...stages,
            {
                $facet: {
                    rows: [{ $match: after }, { $sort: { ...sort, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }],
                    total: [{ $match: after }, { $count: 'n' }],
                    stats: [{
                        $group: {
                            _id: null, total: { $sum: 1 },
                            ordered: { $sum: { $cond: [{ $gt: ['$orders', 0] }, 1, 0] } },
                            never: { $sum: { $cond: [{ $eq: ['$orders', 0] }, 1, 0] } },
                            repeat: { $sum: { $cond: [{ $gte: ['$placed', 2] }, 1, 0] } },
                            fromOrders: { $sum: { $cond: ['$joinedByOrder', 1, 0] } },
                            guests: { $sum: { $cond: ['$guest', 1, 0] } },
                            newThisMonth: { $sum: { $cond: [{ $gte: ['$createdAt', monthStart] }, 1, 0] } },
                            withDue: { $sum: { $cond: [{ $gt: ['$due', 0] }, 1, 0] } },
                            sales: { $sum: '$sales' }, received: { $sum: '$received' }, due: { $sum: '$due' },
                        },
                    }],
                    top: [
                        { $match: { sales: { $gt: 0 } } }, { $sort: { sales: -1, _id: 1 } }, { $limit: 5 },
                        { $project: { firstName: 1, lastName: 1, phone: 1, sales: 1, soldOrders: 1 } },
                    ],
                },
            },
        ]);
        const total = r?.total?.[0]?.n || 0;
        const { _id, ...stats } = r?.stats?.[0] || {
            total: 0, ordered: 0, never: 0, repeat: 0, fromOrders: 0, guests: 0, newThisMonth: 0, withDue: 0, sales: 0, received: 0, due: 0,
        };
        return {
            customers: r?.rows || [], stats: { ...stats, top: r?.top || [] },
            meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
        };
    },

    /** Every customer the filters match (up to 10 000), for the CSV download. */
    async exportRows(query: Record<string, unknown>) {
        const { stages, after, sort } = await pipelineFor(query);
        return User.aggregate([...stages, { $match: after }, { $sort: { ...sort, _id: -1 } }, { $limit: 10000 }]);
    },

    /** One customer's page: who, where, every order with its money, coupons, inquiries and notes. */
    async profile(id: string) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'Customer not found');
        const user: any = await User.findOne({ _id: id }).select('-passwordResetToken -passwordResetExpires -otpCode -otpExpires -otpPurpose').lean();
        if (!user) throw new AppError(404, 'Customer not found');
        if (user.role !== 'user') throw new AppError(404, 'This is a staff account, not a customer — open it from Users.');
        delete user.password;

        const orders: any[] = await Order.find({ user: user._id })
            .select('orderId createdAt status paymentStatus paymentMethod total subtotal shippingCost discount advancePaid courierCollected courierOutcome couponCode couponCodes items.name items.quantity shippingAddress source vendorName')
            .sort({ createdAt: -1 }).lean();

        const rows = orders.map((o) => ({
            _id: o._id, orderId: o.orderId, createdAt: o.createdAt, status: o.status, paymentStatus: o.paymentStatus,
            paymentMethod: o.paymentMethod, source: o.source, vendorName: o.vendorName || '',
            total: num(o.total), discount: num(o.discount), shippingCost: num(o.shippingCost),
            items: (o.items || []).reduce((s: number, i: any) => s + num(i.quantity), 0),
            itemNames: (o.items || []).map((i: any) => i.name).slice(0, 3),
            coupons: (o.couponCodes?.length ? o.couponCodes : o.couponCode ? [o.couponCode] : []) as string[],
            city: o.shippingAddress?.city || '', area: o.shippingAddress?.area || '',
            sold: isSoldOf(o), sale: saleOf(o), received: receivedOf(o), due: dueOf(o),
        }));

        const sold = rows.filter((o) => o.sold);
        const totals = {
            orders: rows.length,
            placed: rows.filter((o) => !NOT_PLACED.includes(String(o.status))).length,
            sold: sold.length,
            delivered: rows.filter((o) => o.status === 'delivered').length,
            cancelled: rows.filter((o) => o.status === 'cancelled').length,
            returned: rows.filter((o) => ['returned', 'refunded'].includes(String(o.status))).length,
            pending: rows.filter((o) => o.status === 'pending').length,
            pendingValue: rows.filter((o) => o.status === 'pending').reduce((s, o) => s + o.total, 0),
            sales: sold.reduce((s, o) => s + o.sale, 0),
            received: sold.reduce((s, o) => s + o.received, 0),
            due: sold.reduce((s, o) => s + o.due, 0),
            discount: sold.reduce((s, o) => s + o.discount, 0),
            firstOrderAt: rows.length ? rows[rows.length - 1].createdAt : null,
            lastOrderAt: rows.length ? rows[0].createdAt : null,
        };
        totals.received = Math.round(totals.received);
        totals.due = Math.round(totals.sales) - totals.received;
        totals.sales = Math.round(totals.sales);

        // Coupons: how many orders each code was on, and when last.
        const couponMap = new Map<string, { code: string; orders: number; lastUsed: Date; orderIds: string[] }>();
        for (const o of rows) {
            if (['cancelled'].includes(String(o.status))) continue;
            for (const raw of o.coupons) {
                const code = String(raw).toUpperCase();
                const c = couponMap.get(code) || { code, orders: 0, lastUsed: o.createdAt, orderIds: [] };
                c.orders += 1;
                if (o.createdAt > c.lastUsed) c.lastUsed = o.createdAt;
                c.orderIds.push(o.orderId);
                couponMap.set(code, c);
            }
        }

        // Addresses: saved on the account, and every one orders went to.
        const seen = new Map<string, any>();
        for (const o of orders) {
            const a = o.shippingAddress || {};
            const key = [a.address, a.area, a.city].map((x: string) => String(x || '').trim().toLowerCase()).join('|');
            if (!a.address && !a.city) continue;
            const hit = seen.get(key);
            if (hit) { hit.orders += 1; continue; }
            seen.set(key, { fullName: a.fullName, phone: a.phone, address: a.address, area: a.area, city: a.city, orders: 1, lastUsed: o.createdAt });
        }

        // Same person elsewhere: inquiries and other accounts' orders by phone / email.
        const phones = new Set<string>();
        if (user.phone) phones.add(localPhone(user.phone));
        for (const o of orders) if (o.shippingAddress?.phone) phones.add(localPhone(o.shippingAddress.phone));
        const variants = [...phones].flatMap(phoneVariants);
        const realEmail = user.email && !GUEST_EMAIL.test(user.email) ? String(user.email).toLowerCase() : '';
        const [inquiries, otherOrders, notes] = await Promise.all([
            Inquiry.find({ $or: [{ phone: { $in: variants } }, ...(realEmail ? [{ phone: new RegExp(`^${escapeRx(realEmail)}$`, 'i') }, { email: realEmail }] : [])] })
                .populate('product', 'name slug').sort({ createdAt: -1 }).limit(50).lean(),
            variants.length
                ? Order.find({ user: { $ne: user._id }, 'shippingAddress.phone': { $in: variants } })
                    .select('orderId createdAt status total user shippingAddress.fullName').sort({ createdAt: -1 }).limit(20).lean()
                : Promise.resolve([]),
            CustomerNote.find({ customer: user._id }).sort({ createdAt: -1 }).limit(200).lean(),
        ]);

        return {
            customer: { ...user, guest: GUEST_EMAIL.test(user.email || '') },
            totals,
            orders: rows,
            coupons: [...couponMap.values()].sort((a, b) => +b.lastUsed - +a.lastUsed),
            addresses: { saved: user.shippingAddresses || [], fromOrders: [...seen.values()] },
            inquiries,
            otherOrders,
            notes,
        };
    },

    async addNote(id: string, text: unknown, actor: NoteActor) {
        const body = String(text ?? '').trim().slice(0, 2000);
        if (!body) throw new AppError(400, 'Write the note first');
        if (!Types.ObjectId.isValid(id) || !(await User.exists({ _id: id, role: 'user', isDeleted: { $ne: true } }))) throw new AppError(404, 'Customer not found');
        return CustomerNote.create({ customer: id, text: body, by: { id: actor.userId, name: actor.name || '', role: actor.role } });
    },

    /** The writer, or an admin / super admin, may delete a note. */
    async deleteNote(id: string, noteId: string, actor: NoteActor) {
        if (!Types.ObjectId.isValid(noteId)) throw new AppError(404, 'Note not found');
        const note: any = await CustomerNote.findOne({ _id: noteId, customer: id });
        if (!note) throw new AppError(404, 'Note not found');
        const mine = String(note.by?.id || '') === String(actor.userId);
        if (!mine && !['superadmin', 'admin'].includes(actor.role)) throw new AppError(403, 'Only the writer or an admin can delete this note');
        await note.deleteOne();
        return { _id: noteId };
    },
};

export default CustomerService;
