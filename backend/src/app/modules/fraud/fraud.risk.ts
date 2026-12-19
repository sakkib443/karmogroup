import { ANY_STATUS, Order } from '../order/order.model';
import AppError from '../../utils/AppError';
import config from '../../config';
import { FraudBlock } from './fraud.model';
import FraudService, { normPhone } from './fraud.service';

/**
 * The fake-order check on every website order. Nothing here refuses a doubtful order —
 * it adds up points with the reasons, and staff decide after a phone call. Only a number
 * or address staff have blocked themselves, or a flood of orders, is turned away.
 */

type Reason = { code: string; text: string; points: number };
export type Client = { ip?: string; userAgent?: string; device?: string };

const HOUR = 3600e3;
const REFUSAL = 'We could not place this order. Please call us to order.';

/** Keyboard mashing, "test", "aaaa" … in a name or an address. */
const JUNK = /\b(test|testing|asdf\w*|qwer\w*|zxcv\w*|abc123|xxx+|fake)\b/i;
// Only when it is all they typed: "ABC Tower" is a real address, "abc" is not.
const JUNK_ALONE = /^(abcd?|xyz|demo|none|nothing|na|n\/a|no)\W*$/i;
const sameLetter = (s: string) => /(.)\1{3,}/.test(s.replace(/\s/g, ''));
const noVowels = (s: string) => s.split(/\s+/).some((w) => /^[a-z]{5,}$/i.test(w) && !/[aeiouy]/i.test(w));

function wordsLookFake(s: string) {
    return JUNK.test(s) || JUNK_ALONE.test(s.trim()) || sameLetter(s) || noVowels(s);
}

const phoneLooksMadeUp = (p: string) => {
    const tail = p.slice(3);
    return new Set(tail).size <= 2 || '01234567890123456789'.includes(tail) || '98765432109876543210'.includes(tail);
};

/** Points and reasons for one saved order. */
export async function assess(order: any) {
    const reasons: Reason[] = [];
    const add = (code: string, points: number, text: string) => reasons.push({ code, points, text });

    const a = order.shippingAddress || {};
    const phone = normPhone(a.phone);
    const name = String(a.fullName || '').trim();
    const address = String(a.address || '').trim();
    const placed = new Date(order.createdAt || Date.now());
    const since = new Date(placed.getTime() - 24 * HOUR);
    const others = { _id: { $ne: order._id }, createdAt: { $gte: since, $lte: placed } };

    // ── The number ──
    if (!/^01[3-9]\d{8}$/.test(phone)) add('phone_invalid', 40, 'This is not a real Bangladeshi mobile number');
    else if (phoneLooksMadeUp(phone)) add('phone_made_up', 35, 'The phone number looks made up');

    // ── What this number did before ──
    const past = await FraudService.lookup(phone, String(order._id)).catch(() => null);
    if (past?.risk === 'high') add('history', 60, `Bad history: ${past.refused} parcels not taken, ${past.cancelled} cancelled, ${past.delivered} delivered`);
    else if (past?.risk === 'medium') add('history', 35, `Did not take or cancelled before: ${past.refused} not taken, ${past.cancelled} cancelled`);
    else if (past?.risk === 'low') add('history', 10, 'Cancelled an order before');
    else if (past?.delivered) add('good_history', -20, `Took ${past.delivered} order${past.delivered === 1 ? '' : 's'} before`);

    // ── What they typed ──
    if (name.replace(/[^\p{L}\p{M}]/gu, '').length < 3 || wordsLookFake(name)) add('name', 25, 'The name does not look like a real name');
    if (wordsLookFake(address)) add('address', 25, 'The address does not look real');
    else if (address.length < 10) add('address_short', 15, 'The address is too short to deliver to');

    // ── Many orders at once ──
    const tail = phone.slice(-10);
    const samePhone: any[] = tail.length === 10
        ? await Order.find({ ...others, status: { $ne: 'cancelled' }, 'shippingAddress.phone': new RegExp(tail.split('').join('[\\s-]*') + '$') }).select('items.name items.size items.quantity').lean()
        : [];
    const lines = (o: any) => (o.items || []).map((i: any) => `${i.name}|${i.size}|${i.quantity}`).sort().join('~');
    if (samePhone.some((o) => lines(o) === lines(order))) add('duplicate', 30, 'The same order was already placed from this number today');
    else if (samePhone.length >= 3) add('many_orders', 40, `${samePhone.length} other orders from this number in one day`);

    const c = order.client || {};
    if (c.device) {
        const phones = (await Order.distinct('shippingAddress.phone', { ...others, 'client.device': c.device })).filter((p: string) => normPhone(p) !== phone);
        if (phones.length >= 2) add('device', 45, `The same phone or computer ordered with ${phones.length} other numbers today`);
        else if (phones.length === 1) add('device', 15, 'The same phone or computer ordered with another number today');
    }
    if (c.ip) {
        // Low points on purpose: many customers of one mobile network share an address.
        const phones = (await Order.distinct('shippingAddress.phone', { ...others, 'client.ip': c.ip })).filter((p: string) => normPhone(p) !== phone);
        if (phones.length >= 8) add('ip', 25, `${phones.length} other numbers ordered from the same internet connection today`);
        else if (phones.length >= 4) add('ip', 10, `${phones.length} other numbers ordered from the same internet connection today`);
    }

    // ── The money ──
    if (order.paymentStatus === 'paid' && !order.demoPayment) add('paid', -60, 'Already paid online');
    else if (!past?.delivered && (order.total || 0) >= 50000) add('big_first', 15, 'A large first order, not paid yet');

    const score = Math.max(0, Math.min(100, reasons.reduce((n, r) => n + r.points, 0)));
    const level = score >= 60 ? 'high' : score >= 30 ? 'medium' : score >= 10 ? 'low' : 'none';
    return { score, level, reasons, checkedAt: new Date() };
}

/** Work the risk out and save it; what staff decided stays. Never throws. */
export async function assessAndSave(orderId: unknown, quiet = false): Promise<any> {
    try {
        const order: any = await Order.findById(orderId).lean();
        if (!order) return null;
        const r = await assess(order);
        await Order.updateOne({ _id: order._id }, {
            $set: { 'risk.score': r.score, 'risk.level': r.level, 'risk.reasons': r.reasons, 'risk.checkedAt': r.checkedAt, 'risk.verdict': order.risk?.verdict || '' },
        });
        if (!quiet && r.level === 'high' && !order.risk?.checkedAt) {
            const { NotificationService } = require('../notification/notification.service');
            NotificationService.notifyRoles(['superadmin', 'admin', 'manager', 'online_sales'], {
                type: 'fraud_alert',
                title: 'Order looks fake — check it',
                message: `Order ${order.orderId}: ${r.reasons.filter((x) => x.points > 0).map((x) => x.text).slice(0, 2).join('; ')}.`,
                link: '/dashboard/admin/orders/' + order._id,
                meta: { orderId: String(order._id) },
            }).catch(() => {});
        }
        return r;
    } catch (e) {
        console.error('[fraud] risk check failed:', (e as Error)?.message);
        return null;
    }
}

/** Before a website order is saved: refuse blocked numbers and addresses, and floods. */
export async function guardCheckout(phone: string, client: Client): Promise<void> {
    const or: any[] = [{ type: 'phone', value: normPhone(phone) }];
    if (client.ip) or.push({ type: 'ip', value: client.ip });
    if (await FraudBlock.exists({ $or: or })) throw new AppError(403, REFUSAL);

    const createdAt = { $gte: new Date(Date.now() - HOUR) };
    const [byDevice, byIp] = await Promise.all([
        client.device ? Order.countDocuments({ 'client.device': client.device, createdAt, status: ANY_STATUS }) : 0,
        client.ip ? Order.countDocuments({ 'client.ip': client.ip, createdAt, status: ANY_STATUS }) : 0,
    ]);
    if (byDevice >= config.orders.max_per_device_hour || byIp >= config.orders.max_per_ip_hour) {
        throw new AppError(429, 'Too many orders from here in a short time. Please wait a little, or call us to order.');
    }
}
