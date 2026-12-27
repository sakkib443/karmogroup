import { z } from 'zod';

const cell = z.union([z.string().max(2000), z.number(), z.null()]);
const type = z.enum(['text', 'num', 'money', 'date', 'pct']).optional();

/** POST /reports/file — see ReportSpec in utils/reportFile.ts. */
export const reportFileValidation = z.object({
    body: z.object({
        format: z.enum(['xlsx', 'pdf']),
        name: z.string().min(1).max(120),
        title: z.string().min(1).max(120),
        period: z.string().max(120),
        filters: z.array(z.string().max(200)).max(20).optional(),
        cards: z.array(z.object({ label: z.string().max(80), value: cell, type })).max(24).optional(),
        sections: z.array(z.object({
            title: z.string().min(1).max(120),
            note: z.string().max(400).optional(),
            columns: z.array(z.object({ label: z.string().max(80), type, excelOnly: z.boolean().optional() })).min(1).max(30),
            rows: z.array(z.array(cell).max(30)).max(20000),
            total: z.array(cell).max(30).optional(),
        })).min(1).max(400),
        notes: z.array(z.string().max(400)).max(10).optional(),
    }),
});
