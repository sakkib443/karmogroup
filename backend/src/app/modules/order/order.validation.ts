import { z } from 'zod';
import { ORDER_STATUSES } from './order.model';

const orderItemValidation = z.object({
    // A product _id, or the slug of a Karmo catalogue item (then name, price, division and,
    // when priced by size, dims come with it; the server re-quotes the price from dims).
    product: z.string().min(1, 'Product ID required'),
    quantity: z.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1'),
    name: z.string().optional(),
    price: z.number().optional(),
    image: z.string().optional(),
    division: z.string().optional(),
    color: z.string().optional(),
    size: z.string().optional(),
    dims: z.object({
        width: z.number().nullable().optional(),
        length: z.number().nullable().optional(),
        height: z.number().nullable().optional(),
    }).optional(),
    /** Foam: a single sit or back piece, or the old five-piece halves (else the whole set). */
    option: z.enum(['sit', 'back', 'sit_pc', 'back_pc']).optional(),
});

const shippingAddressValidation = z.object({
    fullName: z.string().trim().min(1, 'Full name required'),
    phone: z.string().trim().min(1, 'Phone required'),
    email: z.string().optional(),
    address: z.string().trim().min(1, 'Address required'),
    area: z.string().optional(),
    city: z.string().optional(),
    postalCode: z.string().optional(),
});

const paymentDetailsValidation = z.object({
    senderNumber: z.string().optional(),
    transactionId: z.string().optional(),
    paymentTime: z.string().optional(),
}).optional();

export const createOrderValidation = z.object({
    body: z.object({
        items: z.array(orderItemValidation).min(1, 'At least one item required'),
        shippingAddress: shippingAddressValidation,
        deliveryArea: z.enum(['inside_dhaka', 'outside_dhaka']).optional(),
        paymentMethod: z.enum(['cod', 'bkash', 'rocket', 'nagad', 'sslcommerz']).default('bkash'),
        paymentDetails: paymentDetailsValidation,
        couponCode: z.string().optional(),
        couponCodes: z.array(z.string()).optional(), // multiple stacked coupons
        note: z.string().optional(),
        checkoutKey: z.string().min(8).max(80).optional(), // same key = same order, not a second one
        device: z.string().max(80).optional(),             // random id the browser keeps
    }),
});

/**
 * An order taken by hand at the desk (phone / walk-in). Lines carry the price agreed
 * with the customer; Karmo catalogue lines (mattress, foam…) arrive by slug with their
 * name, size and division, other goods as a free line.
 */
export const staffOrderValidation = z.object({
    body: z.object({
        items: z.array(z.object({
            product: z.string().trim().optional(),
            name: z.string().trim().min(1, 'Every line needs a product name'),
            quantity: z.number().int().min(1, 'Quantity must be at least 1').max(999),
            price: z.number().min(0, 'Price cannot be negative'),
            originalPrice: z.number().min(0).optional(),
            division: z.string().trim().optional(),
            size: z.string().trim().optional(),
            color: z.string().trim().optional(),
            image: z.string().optional(),
        })).min(1, 'Add at least one product'),
        shippingAddress: shippingAddressValidation,
        paymentMethod: z.enum(['cod', 'bkash', 'rocket', 'nagad']).default('cod'),
        paymentDetails: paymentDetailsValidation,
        paymentStatus: z.enum(['pending', 'paid']).optional(),
        // Part paid before delivery (admins only, like marking paid).
        advancePaid: z.number().min(0, 'Advance cannot be negative').optional(),
        advanceMethod: z.enum(['cash', 'bkash', 'nagad', 'rocket', 'bank', 'sslcommerz']).optional(),
        // Sold through a marketplace: which one, and its own order number.
        vendor: z.string().trim().optional(),
        vendorOrderId: z.string().trim().max(60).optional(),
        status: z.enum(['pending', 'confirmed', 'hold']).optional(),
        deliveryArea: z.enum(['inside_dhaka', 'outside_dhaka']).optional(),
        shipping: z.object({
            mode: z.enum(['auto', 'free', 'custom']),
            amount: z.number().min(0).optional(),
        }).optional(),
        // A discount typed by hand: admins and managers only (checked in the service).
        discount: z.number().min(0).optional(),
        // The customer's coupon, checked like on the website.
        couponCode: z.string().trim().max(20).optional(),
        couponCodes: z.array(z.string().trim().max(20)).max(5).optional(),
        note: z.string().optional(),
        adminNote: z.string().optional(),
        checkoutKey: z.string().min(8).max(80).optional(), // same key = same order, not a second one
    }),
});

/**
 * Correcting an order before it goes out: only what is sent changes. `items`, when sent, is the
 * whole new list — a line with its `line` (the saved line's _id) keeps what it was sold as.
 */
export const editOrderValidation = z.object({
    body: z.object({
        items: z.array(z.object({
            line: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
            product: z.string().trim().optional(),
            quantity: z.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1').max(999),
            color: z.string().trim().optional(),
            size: z.string().trim().optional(),
            unitPrice: z.number().min(0, 'Price cannot be negative').optional(),
            originalPrice: z.number().min(0).optional(),
        }).refine((i) => i.line || i.product, 'Every line needs a product')).min(1, 'An order must keep at least one product').max(100).optional(),
        shippingAddress: shippingAddressValidation.optional(),
        paymentMethod: z.enum(['cod', 'bkash', 'rocket', 'nagad', 'bank', 'sslcommerz']).optional(),
        paymentDetails: paymentDetailsValidation,
        deliveryArea: z.enum(['inside_dhaka', 'outside_dhaka']).optional(),
        shipping: z.object({ mode: z.enum(['auto', 'free', 'custom']), amount: z.number().min(0).optional() }).optional(),
        note: z.string().max(2000).optional(),
    }),
});

export const updateOrderStatusValidation = z.object({
    body: z.object({
        status: z.enum(ORDER_STATUSES),
        note: z.string().optional(),
        reason: z.string().optional(),   // required by the server when cancelling
    }),
});

export const scanValidation = z.object({
    body: z.object({
        code: z.string().min(1, 'Scan a barcode'),
        method: z.enum(['scan', 'manual']).optional(),
    }),
});

export const reasonValidation = z.object({
    body: z.object({
        reason: z.string().min(3, 'Say why a duplicate is needed'),
    }),
});

export const smsValidation = z.object({
    body: z.object({
        kind: z.enum(['confirmed', 'cancelled']).optional(),
    }).optional(),
});
