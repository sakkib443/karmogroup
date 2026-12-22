import { Order } from '../order/order.model';
import { User } from '../user/user.model';
import { Vendor } from '../vendor/vendor.model';
import { scopeFor, type Viewer } from '../order/order.desk';

const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LIMIT = 6;

/**
 * What the quick search box finds for a few typed letters. Orders follow the same
 * scope as the order list (agency: pending; factory: its divisions); customers for
 * those who open the customer list; staff and vendors for admins.
 */
export async function quickSearch(raw: string, viewer: Viewer) {
    const q = raw.trim().slice(0, 60);
    if (q.length < 2) return { orders: [], customers: [], staff: [], vendors: [] };
    const rx = new RegExp(escapeRx(q), 'i');
    const top = viewer.role === 'superadmin' || viewer.role === 'admin';
    const seesCustomers = top || viewer.role === 'manager';
    // Phones are kept as 01XXXXXXXXX: match digits typed with spaces or +88.
    const digits = q.replace(/\D/g, '').replace(/^88/, '');
    const phoneRx = digits.length >= 4 ? new RegExp(escapeRx(digits)) : rx;

    const scope = scopeFor(viewer);
    const orderWhere = {
        $and: [
            ...(Object.keys(scope).length ? [scope] : []),
            { $or: [
                { orderId: rx }, { vendorOrderId: rx }, { 'shippingAddress.fullName': rx },
                { 'shippingAddress.phone': phoneRx }, { consignmentId: rx },
            ] },
        ],
    };

    const [orders, customers, staff, vendors] = await Promise.all([
        Order.find(orderWhere).sort({ createdAt: -1 }).limit(LIMIT)
            .select('orderId status total createdAt shippingAddress.fullName shippingAddress.phone vendorName vendorOrderId').lean(),
        seesCustomers
            ? User.find({ role: 'user', $or: [{ firstName: rx }, { lastName: rx }, { email: rx }, { phone: phoneRx }] })
                .limit(LIMIT).select('firstName lastName phone email totalOrders').lean()
            : [],
        top
            ? User.find({ role: { $ne: 'user' }, $or: [{ firstName: rx }, { lastName: rx }, { email: rx }, { phone: phoneRx }] })
                .limit(LIMIT).select('firstName lastName phone email role').lean()
            : [],
        top ? Vendor.find({ isDeleted: false, $or: [{ name: rx }, { contactPerson: rx }, { phone: phoneRx }] }).limit(LIMIT).select('name color phone').lean() : [],
    ]);

    const money = viewer.role !== 'factory';
    return {
        orders: (orders as any[]).map((o) => ({
            _id: o._id, orderId: o.orderId, status: o.status, createdAt: o.createdAt,
            customer: o.shippingAddress?.fullName || '', phone: o.shippingAddress?.phone || '',
            vendorName: o.vendorName || '', vendorOrderId: o.vendorOrderId || '',
            ...(money ? { total: o.total } : {}),
        })),
        customers: (customers as any[]).map((u) => ({ _id: u._id, name: `${u.firstName || ''} ${u.lastName && u.lastName !== '.' ? u.lastName : ''}`.trim(), phone: u.phone || '', email: /@guest\./.test(u.email || '') ? '' : u.email, orders: u.totalOrders || 0 })),
        staff: (staff as any[]).map((u) => ({ _id: u._id, name: `${u.firstName || ''} ${u.lastName || ''}`.trim(), phone: u.phone || '', email: u.email, role: u.role })),
        vendors: (vendors as any[]).map((v) => ({ _id: v._id, name: v.name, color: v.color, phone: v.phone || '' })),
    };
}
