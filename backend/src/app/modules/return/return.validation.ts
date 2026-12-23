import { z } from 'zod';

const returnItemValidation = z.object({
    // The line of the order (its _id). Older pages send the product instead.
    item: z.string().optional(),
    product: z.string().optional(),
    quantity: z.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1'),
}).refine((i) => i.item || i.product, 'Choose the item to return');

export const createReturnValidation = z.object({
    body: z.object({
        orderId: z.string().min(1, 'Order ID required'),
        items: z.array(returnItemValidation).min(1, 'At least one item required'),
        reason: z.enum(['defective', 'wrong_item', 'not_as_described', 'damaged', 'changed_mind', 'other']),
        description: z.string().optional(),
        images: z.array(z.string()).optional(),
    }),
});

export const rejectValidation = z.object({
    body: z.object({
        rejectionReason: z.string().min(1, 'Rejection reason required'),
    }),
});
