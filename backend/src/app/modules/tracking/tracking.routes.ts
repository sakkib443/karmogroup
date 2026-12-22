import express, { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { authMiddleware, authorizeRoles, optionalAuth } from '../../middlewares/auth';
import TrackingService from './tracking.service';
import { COUNTING, countBot, sendBrowserEvent } from './tracking.events';
import { configured, forgetTrackingConfig, trackingConfig } from './tracking.send';
import { shopHosts } from './tracking.attribution';
import { TrackingLog, resetHealth } from './tracking.log';
import { trackingOverview } from './tracking.report';
import { checkConnection } from './tracking.check';
import { resendOrder, startTrackingRetry } from './tracking.retry';
import { Order } from '../order/order.model';
import AppError from '../../utils/AppError';
import { Types } from 'mongoose';

// Failed order events are tried again every few minutes (tracking.retry.ts).
startTrackingRetry();

/**
 * Crawlers, link previews and test browsers: not shoppers, so their events are neither
 * counted nor passed on to the ad platforms.
 */
// Word-bounded on purpose: a Cubot phone or Telegram's in-app browser is a real shopper.
const BOT_UA = /\bbot\b|[a-z]bot\/|\b(?:googlebot|bingbot|applebot|duckduckbot|yandexbot|petalbot|gptbot|telegrambot|twitterbot|linkedinbot|slackbot|discordbot)\b|adsbot|facebookcatalog|inspectiontool|okhttp|httpx|preview\/|crawl|spider|slurp|facebookexternalhit|whatsapp\/|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|curl\/|wget|python-requests|axios\/|node-fetch|go-http|java\//i;
export const isBot = (ua: string) => !ua || BOT_UA.test(ua);

/**
 * A small limit per visitor for the public event route, so nobody can flood the ad
 * accounts with made-up events. In memory: a restart simply starts the count again.
 */
// Generous: many mobile customers in Bangladesh share one IP address (carrier NAT).
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 1200;
const MAX_VISITORS = 20_000;
const hits = new Map<string, { n: number; since: number }>();
function allowed(ip: string): boolean {
    const now = Date.now();
    if (hits.size > MAX_VISITORS) {
        for (const [k, v] of hits) if (now - v.since > WINDOW_MS) hits.delete(k);
        // Still full (a flood of fresh addresses): start over rather than grow without end.
        if (hits.size > MAX_VISITORS) hits.clear();
    }
    const h = hits.get(ip);
    if (!h || now - h.since > WINDOW_MS) { hits.set(ip, { n: 1, since: now }); return true; }
    h.n += 1;
    return h.n <= MAX_PER_WINDOW;
}

/**
 * /api/tracking — server-side tracking settings. Super admin only, like the rest of
 * Digital marketing. Responses say whether a key is set, never the key.
 */
const router = express.Router();

router.get('/settings', authMiddleware, authorizeRoles('superadmin'), catchAsync(async (_req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Tracking settings', data: await TrackingService.view() });
}));

router.put('/settings', authMiddleware, authorizeRoles('superadmin'), catchAsync(async (req: Request, res: Response) => {
    const data = await TrackingService.update(req.body || {}, req.user ? { userId: req.user.userId, name: req.user.name } : undefined);
    forgetTrackingConfig();
    // A key was changed: its failures so far belong to the old one.
    const body = req.body || {};
    if (['meta', 'ga4', 'tiktok'].some((p) => body[p]?.key || body[p]?.clearKey)) await resetHealth();
    sendResponse(res, { statusCode: 200, success: true, message: 'Tracking settings saved', data });
}));

// POST /api/tracking/check/meta|ga4|tiktok — "Test connection": checks the saved ID and key.
router.post('/check/:platform', authMiddleware, authorizeRoles('superadmin'), catchAsync(async (req: Request, res: Response) => {
    const p = String(req.params.platform);
    if (!['meta', 'ga4', 'tiktok'].includes(p)) throw new AppError(400, 'Unknown platform');
    sendResponse(res, { statusCode: 200, success: true, message: 'Connection checked', data: await checkConnection(p as 'meta' | 'ga4' | 'tiktok') });
}));

// GET /api/tracking/overview?days=1|7|30|month|180|365|all|custom[&from=&to=YYYY-MM-DD][&platform=meta|google|tiktok] — the Tracking report.
router.get('/overview', authMiddleware, authorizeRoles('superadmin'), catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: 200, success: true, message: 'Tracking report', data: await trackingOverview(req.query.days, { from: req.query.from, to: req.query.to, platform: req.query.platform }) });
}));

// GET /api/tracking/orders/:id — one order: where it came from and what each platform was told.
router.get('/orders/:id', authMiddleware, authorizeRoles('superadmin'), catchAsync(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) throw new AppError(400, 'Not an order');
    const [order, log] = await Promise.all([
        Order.findById(id).select('tracking orderId source vendor').lean(),
        TrackingLog.find({ order: id }).select('-order').sort({ at: -1 }).limit(30).lean(),
    ]);
    if (!order) throw new AppError(404, 'Order not found');
    sendResponse(res, { statusCode: 200, success: true, message: 'Order tracking', data: { tracking: (order as any).tracking || {}, log } });
}));

// POST /api/tracking/orders/:id/resend — try this order's failed events again now.
router.post('/orders/:id/resend', authMiddleware, authorizeRoles('superadmin'), catchAsync(async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) throw new AppError(400, 'Not an order');
    const sent = await resendOrder(id, req.user?.name || 'admin');
    if (sent === null) throw new AppError(404, 'Order not found');
    sendResponse(res, { statusCode: 200, success: true, message: 'Sent again', data: { sent } });
}));

export const TrackingRoutes = router;

/**
 * POST /api/shop-signal — public: the shop's browser events, passed on to Meta and TikTok
 * with the visitor's IP and browser. Answers at once; the sending happens after. On its own
 * path with a plain name, because ad blockers block addresses with "tracking" in them.
 */
export const ShopSignalRoutes = express.Router();
/** Sent from one of the shop's own pages (its Origin, else Referer): a script elsewhere is ignored. */
function fromShop(from: string): boolean {
    try {
        const host = new URL(from).hostname.toLowerCase();
        return shopHosts().some((h) => host === h || host.endsWith(`.${h}`));
    } catch {
        return false;
    }
}
/** GET /api/shop-signal/setup — public, a yes or no: does our server send GA4's purchases (so the browser need not). */
ShopSignalRoutes.get('/setup', catchAsync(async (_req: Request, res: Response) => {
    const cfg = await trackingConfig();
    res.set('Cache-Control', 'public, max-age=60').json({ ga4Server: COUNTING && configured(cfg, 'ga4') });
}));
ShopSignalRoutes.post('/', optionalAuth, (req: Request, res: Response) => {
    const ip = String(req.ip || '').replace(/^::ffff:/, '');
    if (!allowed(ip || 'unknown')) { res.status(429).end(); return; }
    res.status(204).end();
    if (!fromShop(req.get('origin') || req.get('referer') || '')) return;
    if (isBot(req.get('user-agent') || '')) { countBot().catch(() => undefined); return; }
    sendBrowserEvent(req.body, { ip, userAgent: req.get('user-agent') || '', userId: req.user?.userId })
        .catch((e) => console.error('[tracking] event:', e?.message || e));
});
