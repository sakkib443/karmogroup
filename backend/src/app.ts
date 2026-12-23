import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import mongoose from 'mongoose';

import globalErrorHandler from './app/middlewares/globalErrorHandler';
import gzipJson from './app/middlewares/gzipJson';
import notFoundHandler from './app/middlewares/notFoundHandler';
import config from './app/config';

// ── Route Imports ────────────────────────────────────────────────
import { AuthRoutes } from './app/modules/auth/auth.routes';
import { UserRoutes } from './app/modules/user/user.routes';
import { CategoryRoutes } from './app/modules/category/category.routes';
import { ProductRoutes } from './app/modules/product/product.routes';
import { OrderRoutes } from './app/modules/order/order.routes';
import { ReviewRoutes } from './app/modules/review/review.routes';
import { CouponRoutes } from './app/modules/coupon/coupon.routes';
import { PaymentRoutes } from './app/modules/payment/payment.routes';
import { FinanceRoutes } from './app/modules/finance/finance.routes';
import { ShippingRoutes } from './app/modules/shipping/shipping.routes';
import { AnalyticsRoutes } from './app/modules/analytics/analytics.routes';
import { InquiryRoutes } from './app/modules/inquiry/inquiry.routes';
import { UploadRoutes } from './app/modules/upload/upload.routes';
import { JobRoutes } from './app/modules/job/job.routes';
import { ApplicationRoutes } from './app/modules/application/application.routes';
import { SiteContentRoutes } from './app/modules/siteContent/siteContent.routes';
import { ShopSignalRoutes, TrackingRoutes } from './app/modules/tracking/tracking.routes';
import { OfferRoutes } from './app/modules/offer/offer.routes';
import { RoleRoutes } from './app/modules/role/role.routes';
import { InvoiceRoutes } from './app/modules/invoice/invoice.routes';
import { ReturnRoutes } from './app/modules/return/return.routes';
import { NotificationRoutes } from './app/modules/notification/notification.routes';
import { ActivityLogRoutes } from './app/modules/activityLog/activityLog.routes';
import { CourierRoutes } from './app/modules/courier/courier.routes';
import { CourierPayoutRoutes } from './app/modules/courier/payout.routes';
import { FraudRoutes } from './app/modules/fraud/fraud.routes';
import { ReportRoutes } from './app/modules/report/report.routes';
import { ImageSearchRoutes } from './app/modules/imageSearch/imageSearch.routes';
import { MediaRoutes } from './app/modules/media/media.routes';
import { PageContentRoutes } from './app/modules/pageContent/pageContent.routes';
import { CheckoutRoutes } from './app/modules/checkout/checkout.routes';
import { CounterRoutes } from './app/modules/counter/counter.routes';
import { VendorRoutes } from './app/modules/vendor/vendor.routes';
import { SearchRoutes } from './app/modules/search/search.routes';
import { AccountsRoutes } from './app/modules/accounts/accounts.routes';

const app: Application = express();
app.set('trust proxy', config.trust_proxy);

// ── Body Parsers ─────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
app.use(gzipJson);

// ── CORS ─────────────────────────────────────────────────────────
const allowedOrigins = [
    config.frontend_url,
    'http://localhost:3000',
    'http://localhost:3001',
].filter(Boolean);

app.use(cors({
    origin: function (origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1 || config.env !== 'production') {
            callback(null, true);
        } else {
            callback(null, true); // Allow all for now
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 7200, // the browser asks permission once in two hours, not before every request
}));

// ── Static: locally-stored image uploads ─────────────────────────
// Serves files written by disk storage (when Cloudinary isn't configured).
// e.g. GET /uploads/product_123.jpg
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), { maxAge: '7d' }));

// ── Health Check ─────────────────────────────────────────────────
app.get('/', (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: '🛒 Karmo Group API Server is running!',
        version: '1.0.0',
        environment: config.env,
        timestamp: new Date().toISOString(),
    });
});

app.get('/api/health', (req: Request, res: Response) => {
    // Without its database the shop cannot sell: say so, so the host notices.
    const db = mongoose.connection.readyState === 1;
    res.status(db ? 200 : 503).json({ success: db, message: db ? 'API is healthy' : 'No database connection', uptime: process.uptime() });
});

// ── API Routes ───────────────────────────────────────────────────
app.use('/api/auth', AuthRoutes);
app.use('/api/users', UserRoutes);
app.use('/api/categories', CategoryRoutes);
app.use('/api/products', ProductRoutes);
app.use('/api/orders', OrderRoutes);
app.use('/api/reviews', ReviewRoutes);
app.use('/api/coupons', CouponRoutes);
app.use('/api/payments', PaymentRoutes);
app.use('/api/finance', FinanceRoutes);
app.use('/api/shipping', ShippingRoutes);
app.use('/api/analytics', AnalyticsRoutes);
app.use('/api/inquiries', InquiryRoutes);
app.use('/api/upload', UploadRoutes);
app.use('/api/jobs', JobRoutes);
app.use('/api/applications', ApplicationRoutes);
app.use('/api/site-content', SiteContentRoutes);
app.use('/api/offers', OfferRoutes);
app.use('/api/roles', RoleRoutes);
app.use('/api/invoices', InvoiceRoutes);
app.use('/api/returns', ReturnRoutes);
app.use('/api/notifications', NotificationRoutes);
app.use('/api/activity-logs', ActivityLogRoutes);
app.use('/api/courier-payouts', CourierPayoutRoutes);
app.use('/api/fraud', FraudRoutes);
app.use('/api/checkouts', CheckoutRoutes);      // Incomplete orders
app.use('/api/reports', ReportRoutes);
app.use('/api/courier', CourierRoutes);
app.use('/api/image-search', ImageSearchRoutes);
app.use('/api/media', MediaRoutes);            // Site content images & videos (GridFS)
app.use('/api/page-content', PageContentRoutes); // Site content: each page's editable content
app.use('/api/search', SearchRoutes);             // The admin panel's quick search
app.use('/api/vendors', VendorRoutes);           // Marketplaces that sell Karmo products
app.use('/api/accounts', AccountsRoutes);        // Accounts: profit per sale, vendor ledgers, cashbook (super admin)
app.use('/api/counters', CounterRoutes);         // Homepage counters (dynamic stats)
app.use('/api/tracking', TrackingRoutes);        // Server-side tracking keys (super admin)
app.use('/api/shop-signal', ShopSignalRoutes);   // The shop's browser events, passed on to Meta / TikTok

// ── Error Handlers ────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
