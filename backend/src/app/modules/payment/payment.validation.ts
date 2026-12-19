import { z } from 'zod';

export const initPaymentValidation = z.object({
    body: z.object({
        orderId: z.string().min(1, 'orderId is required'),
        method: z.enum(['bkash', 'sslcommerz', 'nagad', 'rocket', 'cod']),
    }),
});

export const payCashValidation = z.object({
    body: z.object({ transactionId: z.string().max(40).optional(), orderId: z.string().max(40).optional() }),
});

export const bkashExecuteValidation = z.object({
    body: z.object({
        paymentID: z.string().min(1, 'paymentID is required').max(200),
        status: z.string().max(40).optional(),   // what bKash put on the return link
    }),
});

export const retryPaymentValidation = z.object({
    body: z.object({
        method: z.enum(['bkash', 'sslcommerz', 'nagad', 'rocket']).optional(),
    }).optional(),
});

export const refundValidation = z.object({
    body: z.object({
        reason: z.string().trim().min(3, 'Say why the money goes back').max(300),
    }),
});

export const simulateConfirmValidation = z.object({
    body: z.object({
        transactionId: z.string().min(1, 'transactionId is required'),
        outcome: z.enum(['success', 'fail', 'cancel']),
    }),
});
