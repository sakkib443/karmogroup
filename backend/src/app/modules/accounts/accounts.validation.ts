import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date');
const id = z.string().regex(/^[a-f0-9]{24}$/i, 'Pick a vendor from the list');
const rate = z.number().min(0, 'A rate cannot be below 0').max(20, 'A rate above 20% looks wrong');
const balance = z.number().finite();

export const vendorPaymentValidation = z.object({
    body: z.object({
        vendor: id,
        direction: z.enum(['in', 'out']),
        amount: z.number().int('Whole taka').min(1, 'Enter the amount'),
        date: day,
        account: z.enum(['bank', 'bkash', 'nagad', 'cash', 'rocket']),
        note: z.string().max(500).optional(),
    }),
});

export const settingsValidation = z.object({
    body: z.object({
        gatewayRates: z.object({ sslcommerz: rate, bkash: rate, nagad: rate, rocket: rate }).partial().optional(),
        openingDate: z.union([day, z.literal('')]).optional(),
        openingBalances: z.object({ bank: balance, bkash: balance, nagad: balance, rocket: balance, cash: balance }).partial().optional(),
        gatewaySettlesTo: z.enum(['bank', 'gateway']).optional(),
        codChargePct: z.object({ pathao: rate, steadfast: rate }).partial().optional(),
    }),
});

export const checkValidation = z.object({
    body: z.object({
        account: z.enum(['bank', 'bkash', 'nagad', 'rocket', 'cash', 'courier', 'gateway']),
        actual: z.number().finite(),
        date: day,
    }),
});

const account = z.enum(['bank', 'bkash', 'nagad', 'rocket', 'cash']);
/** No employee salary in Accounts. */
export const SALARY_RX = /salar|বেতন|wage/i;

export const entryValidation = z.object({
    body: z.object({
        kind: z.enum(['expense', 'withdrawal', 'transfer', 'income']),
        amount: z.number().int('Whole taka').min(1, 'Enter the amount'),
        date: day,
        from: z.enum(['bank', 'bkash', 'nagad', 'rocket', 'cash', 'gateway']).optional(),
        to: account.optional(),
        category: z.string().max(60).optional(),
        note: z.string().trim().min(3, 'Write what it was for').max(500),
    }).superRefine((b, ctx) => {
        if (['expense', 'withdrawal', 'transfer'].includes(b.kind) && !b.from) ctx.addIssue({ code: 'custom', path: ['from'], message: 'Pick the account the money left' });
        if (['transfer', 'income'].includes(b.kind) && !b.to) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Pick the account the money went to' });
        if (b.from === 'gateway' && b.kind !== 'transfer') ctx.addIssue({ code: 'custom', path: ['from'], message: 'Money in the online gateway can only be moved to one of your accounts' });
        if (b.kind === 'transfer' && b.from && b.from === b.to) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Pick two different accounts' });
        if (SALARY_RX.test(String(b.category || ''))) ctx.addIssue({ code: 'custom', path: ['category'], message: 'Salary is not kept in Accounts' });
    }),
});

export const checksValidation = z.object({
    body: z.object({
        date: day,
        balances: z.object({ bank: balance, bkash: balance, nagad: balance, rocket: balance, cash: balance }).partial(),
    }),
});
