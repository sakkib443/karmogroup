import mongoose from 'mongoose';
import app from './app';
import config from './app/config';
import { closeSocket, initSocket } from './app/utils/socket';
import { flushSignals } from './app/modules/tracking/tracking.counts';
import { startCourierAutoSync } from './app/modules/courier/courier.cron';
import { startPaymentSweep } from './app/modules/payment/payment.service';
import { ensureStaffAccounts } from './app/modules/user/ensureStaffAccounts';
import { ensureDeskSamples } from './app/modules/demo/ensureDeskSamples';
import { ensureBulkSamples } from './app/modules/demo/ensureBulkSamples';
import { ensureDefaultCounters } from './app/modules/counter/counter.seed';

process.on('uncaughtException', (error) => {
    console.error('💥 UNCAUGHT EXCEPTION! Shutting down...');
    console.error(error.message);
    process.exit(1);
});

// ── MongoDB Connection Caching ────────────────────────────────────
interface CachedConnection {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
}

declare global {
    // eslint-disable-next-line no-var
    var mongooseCache: CachedConnection | undefined;
}

const cached: CachedConnection = global.mongooseCache || { conn: null, promise: null };
if (!global.mongooseCache) global.mongooseCache = cached;

export async function connectDB(): Promise<typeof mongoose> {
    if (cached.conn) return cached.conn;

    if (!cached.promise) {
        const opts: mongoose.ConnectOptions = {
            bufferCommands: false,
            maxPoolSize: 10,
            waitQueueTimeoutMS: 8000,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        };

        console.log('🔌 Connecting to MongoDB...');
        cached.promise = mongoose.connect(config.database_url, opts).then((m) => {
            console.log('✅ MongoDB Connected:', config.database_url);
            return m;
        });
    }

    try {
        cached.conn = await cached.promise;
    } catch (error) {
        cached.promise = null;
        console.error('❌ MongoDB Connection Error:', error);
        throw error;
    }

    return cached.conn;
}

// ── Connect immediately ───────────────────────────────────────────
/** Until the database answers: it may start a little later than this server. */
async function connectUntilReady(): Promise<void> {
    for (let wait = 2000; ; wait = Math.min(wait * 2, 30000)) {
        try {
            await connectDB();
            return;
        } catch {
            console.error(`🔁 No database yet. Trying again in ${wait / 1000} seconds.`);
            await new Promise((r) => setTimeout(r, wait));
        }
    }
}
connectUntilReady()
    .then(() => ensureStaffAccounts())
    .then(() => ensureDeskSamples())
    .then(() => ensureBulkSamples())
    .then(() => ensureDefaultCounters())
    .catch((err) => console.error('❌ Setting up the first data failed:', err));

// ── Start Server ─────────────────────────────────────────────────
const server = app.listen(config.port, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║                                                  ║');
    console.log('║   🛒 Karmo Group API Server Started!             ║');
    console.log('║                                                  ║');
    console.log(`║   🌐 URL: http://localhost:${config.port}                  ║`);
    console.log(`║   🔧 Env:  ${String(config.env).padEnd(37)}║`);
    console.log('║                                                  ║');
    console.log('╚══════════════════════════════════════════════════╝');
    console.log('');
});

// ── Real-time Messaging (Socket.IO) ───────────────────────────────
initSocket(server);

// ── Steadfast courier auto status-sync (opt-in via STEADFAST_AUTO_SYNC) ──
startCourierAutoSync();

// ── Online payments nobody came back from: ask the gateway every 10 minutes ──
startPaymentSweep();

/**
 * Stop taking new requests, let the ones under way finish, save what was counted, then go. Open
 * live-update connections never end by themselves, so they are closed, and after 8 seconds the
 * server stops whatever is left.
 */
let stopping = false;
function shutDown(code: number): void {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(code), 8000).unref();
    closeSocket();
    server.close(async () => {
        await flushSignals().catch(() => undefined);
        await mongoose.disconnect().catch(() => undefined);
        console.log('💤 Process terminated.');
        process.exit(code);
    });
    server.closeIdleConnections?.();
}

process.on('unhandledRejection', (error: Error) => {
    console.error('💥 UNHANDLED REJECTION! Shutting down...');
    console.error(error?.message || error);
    shutDown(1);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.on(signal, () => {
        console.log(`👋 ${signal} received. Shutting down gracefully...`);
        shutDown(0);
    });
}

export default app;
