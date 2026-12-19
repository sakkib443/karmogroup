import { Request, Response, NextFunction } from 'express';

/**
 * Slows down password guessing. Only wrong attempts count: 8 on one account, or 60 in all,
 * from the same address within 15 minutes. Counted per address, so a stranger guessing at
 * the super admin's password cannot lock the super admin out.
 */
const WINDOW = 15 * 60 * 1000;
const PER_ACCOUNT = 8;
const PER_IP = 60;

const misses = new Map<string, { count: number; resetAt: number }>();

const live = (key: string) => {
    const hit = misses.get(key);
    return hit && Date.now() < hit.resetAt ? hit : undefined;
};

export const loginLimit = (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || 'unknown';
    const who = String(req.body?.email || req.body?.phone || '').trim().toLowerCase();
    const account = `${ip}|${who}`;

    const full = [[account, PER_ACCOUNT], [ip, PER_IP]]
        .map(([key, max]) => { const h = live(key as string); return h && h.count >= (max as number) ? h : undefined; })
        .find(Boolean);
    if (full) {
        const minutes = Math.max(1, Math.ceil((full.resetAt - Date.now()) / 60000));
        res.status(429).json({ success: false, message: `Too many wrong tries. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` });
        return;
    }

    res.on('finish', () => {
        if (res.statusCode === 401) {
            for (const key of [account, ip]) {
                const hit = live(key);
                if (hit) hit.count += 1;
                else misses.set(key, { count: 1, resetAt: Date.now() + WINDOW });
            }
        } else if (res.statusCode < 300) misses.delete(account);
    });
    next();
};

setInterval(() => {
    for (const [key, hit] of misses) if (Date.now() > hit.resetAt) misses.delete(key);
}, WINDOW).unref?.();
