/**
 * Checks the whole order flow: checkout, payment (demo, SSLCommerz, bKash), refunds and
 * the fake-order check. Run it after changing any of them:
 *
 *   node scripts/check-order-flow.js            (from backend/; needs MongoDB on this PC)
 *   node scripts/check-order-flow.js bkash      (only the groups whose name has "bkash")
 *
 * Nothing real is touched. It uses its own database (karmogroup_flowtest, dropped before
 * and after), its own copies of the backend on spare ports, and a pretend SSLCommerz /
 * bKash server inside this file. The gateway keys are made up, and every key in
 * backend/.env is blanked, so no SMS, email, WhatsApp, courier or gateway call can go out.
 * The mattress and foam checks ask the running website for the price; they are skipped
 * when it is not up.
 *
 * Prints PASS / FAIL per check and a total. Exit code 1 when anything fails.
 */

/*
 * This file is also loaded first inside each backend it starts. There it only makes sure
 * that, whatever the code tries, a request can reach nothing but this PC: a forgotten
 * gateway address is then a failed check, never a call to the real one.
 */
if (process.env.FLOW_TEST_BACKEND) {
    const realFetch = globalThis.fetch;
    globalThis.fetch = (url, init) => {
        const host = new URL(typeof url === 'string' ? url : url.url || String(url)).hostname;
        if (['localhost', '127.0.0.1'].includes(host)) return realFetch(url, init);
        console.error(`[flow test] blocked a request to ${host}`);
        return Promise.reject(new Error(`blocked by the flow test: ${host}`));
    };
    return;
}

const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { spawn, execFileSync } = require('child_process');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');

const BACKEND = path.join(__dirname, '..');
const DB_NAME = 'karmogroup_flowtest';
const DB_URL = `mongodb://localhost:27017/${DB_NAME}`;
const WEBSITE = process.env.FLOW_WEBSITE || 'http://localhost:3010';
const JWT_SECRET = 'flowtest-only-secret';
const ONLY = (process.argv[2] || '').toLowerCase();
const VERBOSE = Boolean(process.env.FLOW_VERBOSE);

/* ─── Results ─────────────────────────────────────────────── */

const results = { pass: 0, fail: 0, skip: 0, failed: [] };
let group = '';
let siteUp = false;
const brief = (v) => {
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    return s && s.length > 260 ? `${s.slice(0, 260)}…` : s;
};
function check(name, ok, detail) {
    if (ok) {
        results.pass += 1;
        console.log(`PASS  ${name}`);
    } else {
        results.fail += 1;
        results.failed.push(`[${group}] ${name}`);
        console.log(`FAIL  ${name}${detail === undefined ? '' : `\n      got: ${brief(detail)}`}`);
    }
    return Boolean(ok);
}
function skip(name, why) {
    results.skip += 1;
    console.log(`SKIP  ${name} — ${why}`);
}

/* ─── The pretend gateways ────────────────────────────────── */

/** Put in every gateway reply; it must never reach a customer. */
const SECRET_MARK = 'MOCK-CARD-4242';

const gateway = {
    port: 0,
    calls: [],                 // every request received: { path, form }
    set: {},                   // how to misbehave, per test
    ssl: new Map(),            // tran_id → { amount, records: [...] }
    valIds: new Map(),         // val_id → record
    bkash: new Map(),          // paymentID → { invoice, amount, state, trxID }
    refunds: [],               // money really sent back
    refundAsked: 0,
    reset() { this.set = {}; },
    count(part) { return this.calls.filter((c) => c.path.includes(part)).length; },
    /** The customer pays on the SSLCommerz page. Returns what the gateway sends back. */
    sslPay(tranId, over = {}) {
        const n = this.valIds.size + 1;
        const session = this.ssl.get(tranId) || { amount: 0, records: [] };
        const amount = Number(session.amount).toFixed(2);
        const rec = {
            status: 'VALID', tran_id: tranId, val_id: `VAL${Date.now()}${n}`, amount, currency_type: 'BDT', currency: 'BDT', currency_amount: amount,
            bank_tran_id: `BANK${Date.now()}${n}`, risk_level: '0', risk_title: 'Safe', card_no: SECRET_MARK, card_type: 'VISA', ...over,
        };
        session.records.push(rec);
        this.ssl.set(tranId, session);
        this.valIds.set(rec.val_id, rec);
        return rec;
    },
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const readBody = (req) => new Promise((resolve) => {
    let s = '';
    req.on('data', (d) => { s += d; });
    req.on('end', () => resolve(s));
});

const gatewayServer = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://mock');
    const raw = await readBody(req);
    let form = {};
    try { form = JSON.parse(raw); } catch { form = Object.fromEntries(new URLSearchParams(raw)); }
    const q = { ...Object.fromEntries(url.searchParams), ...form };
    gateway.calls.push({ path: url.pathname, form: q });
    const send = (data, status = 200) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(data));
    };
    const drop = () => setTimeout(() => req.socket.destroy(), 400);   // "the gateway never answered"
    const p = url.pathname;
    const s = gateway.set;

    // ── SSLCommerz ──
    if (p.endsWith('/gwprocess/v4/api.php')) {
        if (s.sslInit === 'fail' || q.store_id !== 'flowtest_store' || q.store_passwd !== 'flowtest_pass') {
            return send({ status: 'FAILED', failedreason: 'Store Credential Error Or Store is De-active' });
        }
        gateway.ssl.set(q.tran_id, { amount: Number(q.total_amount), form: q, records: [] });
        return send({ status: 'SUCCESS', failedreason: '', sessionkey: `SESSION${q.tran_id}`, GatewayPageURL: `http://localhost:${gateway.port}/pay/ssl/${q.tran_id}` });
    }
    if (p.endsWith('/validator/api/validationserverAPI.php')) {
        if (s.sslValidate === 'drop') return drop();
        const rec = gateway.valIds.get(q.val_id);
        if (!rec || q.store_id !== 'flowtest_store') return send({ status: 'INVALID_TRANSACTION', val_id: q.val_id });
        const first = !rec.seen;
        rec.seen = true;
        return send({ ...rec, seen: undefined, status: rec.status === 'VALID' && !first ? 'VALIDATED' : rec.status });
    }
    if (p.endsWith('/validator/api/merchantTransIDvalidationAPI.php')) {
        if (q.refund_amount !== undefined) {
            gateway.refundAsked += 1;
            if (s.refund === 'drop') return drop();
            const known = [...gateway.valIds.values()].some((r) => r.bank_tran_id === q.bank_tran_id);
            if (s.refund === 'fail' || !known) return send({ APIConnect: 'DONE', status: 'failed', errorReason: 'Refund not possible', bank_tran_id: q.bank_tran_id });
            gateway.refunds.push({ gateway: 'sslcommerz', amount: Number(q.refund_amount), ref: q.bank_tran_id });
            return send({ APIConnect: 'DONE', status: 'success', refund_ref_id: `RF${gateway.refunds.length}`, bank_tran_id: q.bank_tran_id, errorReason: '' });
        }
        if (s.sslQuery === 'drop') return drop();
        const list = (gateway.ssl.get(q.tran_id) || { records: [] }).records;
        return send({ APIConnect: 'DONE', no_of_trans_found: list.length, element: list });
    }

    // ── bKash (tokenized checkout) ──
    if (p.endsWith('/tokenized/checkout/token/grant')) {
        if (q.app_key !== 'flowtest_app' || req.headers.username !== 'flowtest_user') return send({ statusCode: '9999', statusMessage: 'System Error' });
        return send({ statusCode: '0000', statusMessage: 'Successful', id_token: 'mock-token', refresh_token: 'mock-refresh', token_type: 'Bearer', expires_in: 3600 });
    }
    if (p.includes('/tokenized/checkout/')) {
        if (!String(req.headers.authorization || '').includes('mock-token')) return send({ message: 'Unauthorized' }, 401);
        if (p.endsWith('/create')) {
            if (s.bkashCreate === 'fail') return send({ statusCode: '2001', statusMessage: 'Invalid App Key' });
            const paymentID = `TR${Date.now()}${gateway.bkash.size + 1}`;
            gateway.bkash.set(paymentID, { invoice: q.merchantInvoiceNumber, amount: q.amount, state: 'Initiated', trxID: '' });
            const back = `${q.callbackURL}?paymentID=${paymentID}`;
            return send({
                statusCode: '0000', statusMessage: 'Successful', paymentID, bkashURL: `http://localhost:${gateway.port}/pay/bkash/${paymentID}`,
                callbackURL: q.callbackURL, successCallbackURL: `${back}&status=success`, failureCallbackURL: `${back}&status=failure`, cancelledCallbackURL: `${back}&status=cancel`,
                amount: q.amount, intent: 'sale', currency: 'BDT', transactionStatus: 'Initiated', merchantInvoiceNumber: q.merchantInvoiceNumber,
            });
        }
        const pay = gateway.bkash.get(q.paymentID);
        if (!pay) return send({ statusCode: '2002', statusMessage: 'Invalid Payment ID' });
        const shown = () => ({
            paymentID: q.paymentID, trxID: pay.trxID, transactionStatus: pay.state, amount: s.bkashAmount || String(pay.amount),
            currency: 'BDT', intent: 'sale', merchantInvoiceNumber: s.bkashInvoice || pay.invoice, customerMsisdn: SECRET_MARK, payerReference: 'x',
        });
        if (p.endsWith('/execute')) {
            if (s.bkashExecute === 'declined') return send({ statusCode: '2023', statusMessage: 'Insufficient Balance' });
            if (s.bkashExecute === 'drop') return drop();                                       // nothing happened
            if (pay.state === 'Completed') return send({ statusCode: '2062', statusMessage: 'The payment has already been completed' });
            pay.state = 'Completed';
            pay.trxID = `BKTRX${Date.now()}${Math.floor(Math.random() * 1e4)}`;
            if (s.bkashExecute === 'drop-after-paid') return drop();                            // money moved, answer lost
            return send({ statusCode: '0000', statusMessage: 'Successful', paymentExecuteTime: new Date().toISOString(), ...shown() });
        }
        if (p.endsWith('/payment/status')) {
            // As the real one does: 0000 means "the question was answered", not "it is paid".
            return send({ statusCode: '0000', statusMessage: 'Successful', verificationStatus: pay.state === 'Completed' ? 'Complete' : 'Incomplete', ...shown() });
        }
        if (p.endsWith('/payment/refund')) {
            gateway.refundAsked += 1;
            if (s.refund === 'drop') return drop();
            if (s.refund === 'fail') return send({ statusCode: '2071', statusMessage: 'Refund not allowed' });
            gateway.refunds.push({ gateway: 'bkash', amount: Number(q.amount), ref: q.trxID });
            return send({ statusCode: '0000', statusMessage: 'Successful', originalTrxID: q.trxID, refundTrxID: `BKRF${gateway.refunds.length}`, transactionStatus: 'Completed', amount: q.amount, currency: 'BDT' });
        }
    }
    return send({ message: 'not found' }, 404);
});

/* ─── Our own copies of the backend ───────────────────────── */

const portFree = (port) => new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(port, () => s.close(() => resolve(true)));
});
let nextPort = 5055;
async function sparePort() {
    while (!(await portFree(nextPort))) nextPort += 1;
    nextPort += 1;
    return nextPort - 1;
}

/** Only ever the processes started below. */
const children = [];
function stopOne(child) {
    const i = children.indexOf(child);
    if (i >= 0) children.splice(i, 1);
    if (!child.pid || child.exitCode !== null) return;
    try {
        if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        else child.kill('SIGKILL');
    } catch { /* already gone */ }
}
const stopAll = () => [...children].forEach(stopOne);

/** Start one backend and wait until it answers. */
async function startBackend(name, extra) {
    const port = await sparePort();
    // Whatever backend/.env holds (live keys, SMS, courier, email…) is blanked: an empty
    // variable that is already set is not filled in from the file again.
    const env = { ...process.env };
    const listed = ['.env', '.env.example'].flatMap((f) => {
        const file = path.join(BACKEND, f);
        return fs.existsSync(file) ? Object.keys(dotenv.parse(fs.readFileSync(file))) : [];
    });
    for (const key of [...listed, 'WHATSAPP_API_TOKEN', 'SMS_PROVIDER', 'EMAIL_USER', 'STEADFAST_API_KEY', 'PATHAO_CLIENT_ID', 'PAYMENT_DEMO']) env[key] = '';
    Object.assign(env, {
        NODE_ENV: 'development',
        PORT: String(port),
        DATABASE_URL: DB_URL,
        JWT_ACCESS_SECRET: JWT_SECRET,
        JWT_REFRESH_SECRET: `${JWT_SECRET}-refresh`,
        BCRYPT_SALT_ROUNDS: '4',
        FRONTEND_URL: WEBSITE,
        PAYMENT_FRONTEND_URL: WEBSITE,
        PAYMENT_BACKEND_URL: `http://localhost:${port}`,
        CATALOGUE_QUOTE_URL: `${WEBSITE}/api/catalogue-quote`,
        // Even without keys, a gateway call can only reach the pretend server.
        SSLCZ_BASE_URL: `http://localhost:${gateway.port}`,
        BKASH_BASE_URL: `http://localhost:${gateway.port}`,
        SSLCZ_SANDBOX: 'true',
        BKASH_SANDBOX: 'true',
        TS_NODE_TRANSPILE_ONLY: 'true',
        FLOW_TEST_BACKEND: '1',
        ...extra,
    });
    const child = spawn(process.execPath, ['-r', __filename, '-r', 'ts-node/register/transpile-only', 'src/server.ts'], { cwd: BACKEND, env, stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(child);
    const server = { name, port, child, log: '' };
    const keep = (d) => { server.log = (server.log + d).slice(-20000); if (VERBOSE) process.stdout.write(`   ${name}| ${d}`); };
    server.blocked = new Set();
    child.stderr.on('data', (d) => { for (const m of String(d).matchAll(/\[flow test\] blocked a request to (\S+)/g)) server.blocked.add(m[1]); });
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    for (let i = 0; i < 180; i++) {
        if (child.exitCode !== null) throw new Error(`The ${name} backend stopped while starting:\n${server.log.slice(-3000)}`);
        const r = await call(server, 'GET', '/health').catch(() => null);
        if (r?.status === 200 && /MongoDB Connected/.test(server.log)) return server;
        await wait(500);
    }
    throw new Error(`The ${name} backend did not start:\n${server.log.slice(-3000)}`);
}

/* ─── Requests ────────────────────────────────────────────── */

/**
 * Each shopper gets their own address: the connection leaves from 127.x.y.z and also says
 * so the way a proxy would (X-Forwarded-For), whichever of the two the backend reads.
 */
let shopper = 0;
const newPlace = () => {
    shopper += 1;
    return { local: `127.77.${Math.floor(shopper / 250)}.${(shopper % 250) + 2}`, ip: `103.${100 + (shopper % 100)}.${Math.floor(shopper / 100) + 10}.${((shopper * 7) % 250) + 1}` };
};

function call(server, method, route, { body, form, token, place } = {}) {
    const data = form ? new URLSearchParams(form).toString() : body === undefined ? '' : JSON.stringify(body);
    return new Promise((resolve, reject) => {
        const req = http.request({
            host: '127.0.0.1', port: server.port, method, path: `/api${route}`, agent: false,
            ...(place ? { localAddress: place.local } : {}),
            headers: {
                'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json',
                'content-length': Buffer.byteLength(data),
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) FlowTest/1.0',
                ...(place ? { 'x-forwarded-for': place.ip } : {}),
                ...(token ? { authorization: `Bearer ${token}` } : {}),
            },
        }, (res) => {
            let s = '';
            res.setEncoding('utf8');
            res.on('data', (d) => { s += d; });
            res.on('end', () => {
                let json = null;
                try { json = JSON.parse(s); } catch { /* a redirect or a file */ }
                resolve({ status: res.statusCode, json, data: json?.data, message: json?.message || '', location: res.headers.location || '', text: s });
            });
        });
        req.setTimeout(60000, () => req.destroy(new Error(`No answer from ${method} ${route} in 60 s`)));
        req.on('error', reject);
        req.end(data);
    });
}

/* ─── Test data ───────────────────────────────────────────── */

const { ObjectId } = mongoose.Types;
const col = (name) => mongoose.connection.collection(name);
const tokens = {};         // role → token

async function addUser(role, email) {
    const now = new Date();
    const _id = new ObjectId();
    const mail = email || `${role}-${_id}@flowtest.example`;
    await col('users').insertOne({
        _id, email: mail, password: 'x', role, firstName: 'Flow', lastName: role, phone: '', avatar: '', status: 'active', isEmailVerified: true, isDeleted: false,
        permissions: [], divisions: [], shippingAddresses: [], wishlist: [], totalOrders: 0, totalSpent: 0, createdAt: now, updatedAt: now,
    });
    return { _id, token: jwt.sign({ userId: String(_id), email: mail, role }, JWT_SECRET, { expiresIn: '2h' }) };
}

async function addProduct(stock, price = 900) {
    const _id = new ObjectId();
    const now = new Date();
    await col('products').insertOne({
        _id, name: `Flow Test Cushion ${_id}`, slug: `flow-test-${_id}`, sku: `FLOW-${_id}`, description: 'Flow test', price, originalPrice: null, costPrice: 321,
        thumbnail: '/x.png', images: [], category: new ObjectId(), stock, totalSold: 0, weight: '800 g', status: 'active', isDeleted: false, createdAt: now, updatedAt: now,
    });
    return String(_id);
}

const NAMES = ['Rahima Khatun', 'Tanvir Ahmed', 'Sharmin Akter', 'Kamal Hossain', 'Nusrat Jahan', 'Mahmudul Hasan', 'Farhana Islam', 'Abdul Karim', 'Sadia Afrin', 'Jahid Hasan'];
const ROADS = ['Dhanmondi', 'Mirpur', 'Uttara', 'Banani', 'Mohammadpur', 'Khilgaon', 'Badda', 'Rampura'];
const usedPhones = new Set();
let people = 0;
function newPhone() {
    for (;;) {
        const tail = String(Math.floor(1e7 + Math.random() * 8.9e7));
        const p = `01${'3456789'[Math.floor(Math.random() * 7)]}${tail}`;
        if (!usedPhones.has(p) && new Set(tail).size >= 6) { usedPhones.add(p); return p; }
    }
}
/** A believable shopper, different every time. */
function person(over = {}) {
    people += 1;
    const area = ROADS[people % ROADS.length];
    return { fullName: NAMES[people % NAMES.length], phone: newPhone(), email: '', address: `House ${people + 3}, Road ${((people * 3) % 27) + 1}, ${area}`, area, city: 'Dhaka', postalCode: '', ...over };
}

let PRODUCT = '';
function orderBody({ who, items, ...over } = {}) {
    return {
        items: items || [{ product: PRODUCT, quantity: 1 }],
        shippingAddress: who || person(), deliveryArea: 'inside_dhaka', paymentMethod: 'cod', checkoutKey: randomUUID(), device: randomUUID(), ...over,
    };
}
const guestPost = (server, body, place = newPlace()) => call(server, 'POST', '/orders/guest-checkout', { body, place });
/** Place a guest order from its own address; stops the group when it does not go through. */
async function guest(server, over = {}, place = newPlace()) {
    const body = orderBody(over);
    const r = await guestPost(server, body, place);
    if (r.status >= 300 || !r.data?.order?._id) throw new Error(`could not place an order: ${r.status} ${brief(r.message || r.text)}`);
    return { order: r.data.order, id: r.data.order._id, token: r.data.accessToken, body, place, reply: r };
}
const byId = (name, id) => col(name).findOne({ _id: new ObjectId(String(id)) });
const orderInDb = (id) => byId('orders', id);
const txnInDb = (id) => byId('transactions', id);
const stockOf = async (id) => (await byId('products', id)).stock;
const paidLines = (o) => (o.timeline || []).filter((t) => /^payment_(received|paid)$/.test(t.status)).length;
const paidNotes = (id) => col('notifications').countDocuments({ type: 'payment_paid', 'meta.orderId': String(id) });
const adm = (server, method, route, body) => call(server, method, route, { token: tokens.admin, body });

/** The first of these keys found anywhere inside `v`, or ''. */
function hasKey(v, keys) {
    if (!v || typeof v !== 'object') return '';
    for (const [k, x] of Object.entries(v)) {
        if (!Array.isArray(v) && keys.includes(k)) return k;
        const deep = hasKey(x, keys);
        if (deep) return deep;
    }
    return '';
}
const refused = (r, ...codes) => (codes.length ? codes.includes(r.status) : r.status >= 400 && r.status < 500);

/** An order with a payment started on it. */
async function started(server, method, over = {}) {
    const g = await guest(server, { paymentMethod: method, ...over });
    const init = await call(server, 'POST', '/payments/init', { body: { orderId: g.id, method } });
    if (init.status >= 300) throw new Error(`payment init failed: ${init.status} ${brief(init.message)}`);
    return { ...g, txn: init.data.transactionId, url: init.data.redirectUrl, total: g.order.total };
}
const sslBack = (server, kind, rec, over = {}) => call(server, 'POST', `/payments/sslcommerz/${kind}`, { form: { ...rec, ...over } });
const paymentIdOf = (url) => String(url).split('/').pop();
const bkashBack = (server, paymentID, status) => call(server, 'POST', '/payments/bkash/execute', { body: { paymentID, status } });
const simulate = (server, transactionId, outcome) => call(server, 'POST', '/payments/simulate/confirm', { body: { transactionId, outcome } });

async function expectPaid(name, o) {
    await wait(250);      // the notification goes out just after the answer
    const order = await orderInDb(o.id);
    const txn = await txnInDb(o.txn);
    const notes = await paidNotes(o.id);
    check(`${name}: the order is paid`, order.paymentStatus === 'paid' && txn.status === 'success', { order: order.paymentStatus, txn: txn.status });
    check(`${name}: one "payment received" line and one notification`, paidLines(order) === 1 && notes === 1, { lines: paidLines(order), notes });
}
async function expectNotPaid(name, o) {
    await wait(100);
    const order = await orderInDb(o.id);
    const txn = await txnInDb(o.txn);
    check(name, order.paymentStatus !== 'paid' && txn.status !== 'success' && paidLines(order) === 0, { order: order.paymentStatus, txn: txn.status });
}

/* ─── The checks ──────────────────────────────────────────── */

const groups = [];
const test = (name, fn) => groups.push({ name, fn });
/** Made up; only the pretend gateways know them. */
const KEYS = {
    SSLCZ_STORE_ID: 'flowtest_store', SSLCZ_STORE_PASSWD: 'flowtest_pass',
    BKASH_APP_KEY: 'flowtest_app', BKASH_APP_SECRET: 'flowtest_secret', BKASH_USERNAME: 'flowtest_user', BKASH_PASSWORD: 'flowtest_bkpass',
    ORDERS_PER_IP_HOUR: '12',
};
let demo;        // backend without gateway keys
let live;        // backend with (made-up) keys, talking to the pretend gateways

test('orders', async () => {
    const g = await guest(demo);
    check('a guest places a cash on delivery order', /^KRM-/.test(g.order.orderId) && g.order.status === 'pending' && g.order.paymentMethod === 'cod', g.order);
    check('the new guest is signed in', g.reply.data.isNewUser === true && Boolean(g.token));
    check('the total adds up', g.order.subtotal === 900 && g.order.shippingCost === 70 && g.order.total === 970, { subtotal: g.order.subtotal, ship: g.order.shippingCost, total: g.order.total });

    const again = await guest(demo, { who: person({ phone: g.body.shippingAddress.phone }) });
    check('a second guest order on a known phone does not hand out a login', again.reply.data.isNewUser === false && !again.reply.data.accessToken);

    const u = await addUser('user');
    const r = await call(demo, 'POST', '/orders', { token: u.token, body: orderBody(), place: newPlace() });
    check('a logged-in customer places an order', r.status === 201 && String(r.data?.user) === String(u._id), r.message);
    const none = await call(demo, 'POST', '/orders', { body: orderBody(), place: newPlace() });
    check('the logged-in route needs a login', none.status === 401, none.status);

    const cheap = await guestPost(demo, orderBody({ items: [{ product: PRODUCT, quantity: 1, price: 1 }] }));
    check('a shop product is charged at its own price, whatever the request says', refused(cheap) || cheap.data?.order?.subtotal === 900, cheap.data?.order?.subtotal);

    for (const phone of ['12345', 'abcdefghijk', '0171234567', '017123456789', '+9715012345678']) {
        const bad = await guestPost(demo, orderBody({ who: person({ phone }) }));
        check(`a wrong phone number is refused (${phone})`, refused(bad, 400), bad.status);
    }
    const badLogged = await call(demo, 'POST', '/orders', { token: u.token, body: orderBody({ who: person({ phone: '12345' }) }), place: newPlace() });
    check('…also for a logged-in customer', refused(badLogged, 400), badLogged.status);
    const own = newPhone();
    const a = await guest(demo, { who: person({ phone: own }) });
    const b = await guest(demo, { who: person({ phone: `+88 ${own.slice(0, 5)}-${own.slice(5)}` }) });
    check('the same number as +880… with a dash is the same customer', String(a.order.user) === String(b.order.user), { a: a.order.user, b: b.order.user });

    for (const [label, body] of [
        ['no items', orderBody({ items: [] })],
        ['quantity 0', orderBody({ items: [{ product: PRODUCT, quantity: 0 }] })],
        ['quantity 1.5', orderBody({ items: [{ product: PRODUCT, quantity: 1.5 }] })],
        ['no address', orderBody({ who: person({ address: '' }) })],
        ['a blank name', orderBody({ who: person({ fullName: '   ' }) })],
        ['an unknown product', orderBody({ items: [{ product: String(new ObjectId()), quantity: 1 }] })],
        ['a made-up catalogue item', orderBody({ items: [{ product: 'no-such-thing', quantity: 1, price: 5, name: 'x' }] })],
    ]) {
        const bad = await guestPost(demo, body);
        check(`an order with ${label} is refused`, refused(bad) || (bad.status === 503 && !siteUp), { status: bad.status, message: bad.message });
    }
});

test('catalogue prices (mattress and foam)', async () => {
    if (!siteUp) return skip('mattress and foam prices', `the website is not answering on ${WEBSITE}`);
    const lines = [
        { slug: 'king', division: 'mattress', dims: { width: 60, length: 78, height: 8 } },
        { slug: 'poly', division: 'foam', dims: { width: 72, length: 80, height: 4 } },
    ];
    const res = await fetch(`${WEBSITE}/api/catalogue-quote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) });
    const quotes = (await res.json()).lines;
    const items = lines.map((l, i) => ({ product: l.slug, division: l.division, dims: l.dims, name: quotes[i].name, price: quotes[i].unit, quantity: i + 1, size: 'test' }));
    const g = await guest(demo, { items });
    const want = quotes[0].unit + 2 * quotes[1].unit;
    check('a mattress and two foams are charged at the website price', g.order.subtotal === want, { got: g.order.subtotal, want });
    check('the mattress goes at the flat ৳1000 plus the foam by weight', g.order.shippingCost > 1000 && g.order.total === want + g.order.shippingCost, g.order.shippingCost);
    const bad = await guestPost(demo, orderBody({ items: [{ ...items[0], price: 1 }] }));
    check('a changed (tampered) price is refused', refused(bad, 400, 409), bad.status);
});

test('coupons', async () => {
    const day = 864e5;
    const add = async (code, over) => col('coupons').insertOne({
        code, description: '', discountType: 'percentage', discountValue: 10, maxDiscount: null, minOrderAmount: 0, usageLimit: null, usedCount: 0, isActive: true,
        applicableTo: 'all', specificProducts: [], specificCategories: [], expiresAt: new Date(Date.now() + 30 * day), createdAt: new Date(), updatedAt: new Date(), ...over,
    });
    await add('FLOWTEN', {});
    await add('FLOWCAP', { discountValue: 50, maxDiscount: 120 });
    await add('FLOWFIX', { discountType: 'fixed', discountValue: 150 });
    await add('FLOWBIG', { discountType: 'fixed', discountValue: 99999 });
    await add('FLOWMIN', { minOrderAmount: 5000 });
    await add('FLOWOLD', { expiresAt: new Date(Date.now() - day) });
    await add('FLOWOFF', { isActive: false });
    await add('FLOWONE', { usageLimit: 1 });
    await add('FLOWSHIP', { discountType: 'free_shipping', discountValue: 0 });
    const token = tokens.user;
    // What the checkout page shows is the answer of /coupons/validate; the order must agree with it.
    const compare = async (what, codes, quantity, want) => {
        const items = [{ product: PRODUCT, quantity }];
        const subtotal = 900 * quantity;
        let shown = 0;
        let free = false;
        for (const code of codes) {
            const v = await call(demo, 'POST', '/coupons/validate', { token, body: { code, orderAmount: subtotal, items: [{ product: PRODUCT, price: 900, quantity }] } });
            shown += v.data?.discount || 0;
            free = free || Boolean(v.data?.freeShipping);
        }
        const { order } = await guest(demo, { items, couponCodes: codes, discount: 1 });
        const delivery = free ? 0 : order.shippingCost;
        check(`${what}: ৳${want} off, and the order total is the one checkout shows`, shown === want && order.discount === Math.min(want, subtotal) && order.shippingCost === delivery
            && order.total === Math.max(0, subtotal - shown) + delivery, { shown, discount: order.discount, shipping: order.shippingCost, total: order.total });
        return order;
    };
    const ten = await compare('10%', ['FLOWTEN'], 2, 180);
    check('the order remembers the coupon and counts one use', ten.couponCode === 'FLOWTEN' && (await col('coupons').findOne({ code: 'FLOWTEN' })).usedCount === 1, ten.couponCode);
    await compare('50% up to ৳120', ['FLOWCAP'], 1, 120);
    await compare('a fixed ৳150', ['FLOWFIX'], 1, 150);
    await compare('10% and ৳150 together', ['FLOWTEN', 'FLOWFIX'], 1, 240);
    await compare('a minimum order of ৳5000, reached', ['FLOWMIN'], 6, 540);
    const ship = await compare('free delivery', ['FLOWSHIP'], 1, 0);
    check('free delivery costs nothing', ship.shippingCost === 0 && ship.total === 900, ship.shippingCost);
    for (const [code, why] of [['FLOWMIN', 'under the minimum order'], ['FLOWOLD', 'expired'], ['FLOWOFF', 'switched off'], ['FLOWNONE', 'that does not exist']]) {
        const v = await call(demo, 'POST', '/coupons/validate', { token, body: { code, orderAmount: 900, items: [{ product: PRODUCT, price: 900, quantity: 1 }] } });
        check(`a coupon ${why} is refused with a message`, refused(v, 400, 404) && Boolean(v.message), v.status);
        const o = (await guest(demo, { couponCodes: [code] })).order;
        check('…and takes nothing off an order', !o.discount && o.total === 970 && !o.couponCode, { discount: o.discount, total: o.total });
    }
    const big = (await guest(demo, { couponCodes: ['FLOWBIG'] })).order;
    check('a coupon worth more than the order leaves only the delivery to pay', big.total === big.shippingCost && big.total >= 0, big.total);
    const same = (await guest(demo, { couponCodes: ['FLOWFIX', 'flowfix', ' FLOWFIX '] })).order;
    check('the same coupon three times counts once', same.discount === 150, same.discount);
    const rush = await Promise.all(Array.from({ length: 5 }, () => guestPost(demo, orderBody({ couponCodes: ['FLOWONE'] }))));
    const used = rush.filter((x) => x.data?.order?.discount > 0).length;
    check('a coupon for one use is used once, also with five orders at the same moment', used === 1, { orders: used });
    const odd = await addProduct(50, 999);
    const bit = (await guest(demo, { items: [{ product: odd, quantity: 1 }], couponCodes: ['FLOWTEN'] })).order;
    check('a percentage never leaves paisa on the bill (10% of ৳999)', Number.isInteger(bit.total), { discount: bit.discount, total: bit.total });
    const paid = await started(live, 'bkash', { couponCodes: ['FLOWTEN'] });
    check('the gateway is asked for the total after the coupon', (await txnInDb(paid.txn)).amount === 880 && paid.total === 880, paid.total);
});

test('same checkout twice', async () => {
    const pid = await addProduct(50);
    const items = [{ product: pid, quantity: 1 }];
    const body = orderBody({ items });
    const place = newPlace();
    const one = await guestPost(demo, body, place);
    const two = await guestPost(demo, body, place);
    check('the same checkoutKey gives back the same order', one.status < 300 && two.status < 300 && one.data?.order?._id === two.data?.order?._id, { one: one.data?.order?.orderId, two: two.data?.order?.orderId || two.message });
    check('the stock went down once', await stockOf(pid) === 49, await stockOf(pid));

    const body2 = orderBody({ items });
    const many = await Promise.all(Array.from({ length: 5 }, () => guestPost(demo, body2)));
    const n = await col('orders').countDocuments({ 'shippingAddress.phone': body2.shippingAddress.phone });
    check('five clicks at the same moment make one order', n === 1, { orders: n, replies: many.map((r) => r.status) });
    check('all five clicks get that order back', many.every((r) => r.status < 300 && r.data?.order?._id === many[0].data?.order?._id), many.map((r) => `${r.status} ${r.data?.order?.orderId || r.message}`));
    check('the stock went down once for the five', await stockOf(pid) === 48, await stockOf(pid));

    const u = await addUser('user');
    const body3 = orderBody();
    const post = (who) => call(demo, 'POST', '/orders', { token: who.token, body: body3, place: newPlace() });
    const x = await post(u);
    const y = await post(u);
    check('the same for a logged-in customer', x.data?._id && x.data._id === y.data?._id, { x: x.data?.orderId, y: y.data?.orderId || y.message });
    const z = await post(await addUser('user'));
    check("another customer's key does not show them the first one's order", !x.data || z.data?._id !== x.data._id, z.data?.orderId);
});

test('order numbers and stock under load', async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, () => guestPost(demo, orderBody())));
    const numbers = rs.map((r) => r.data?.order?.orderId);
    check('10 orders at the same moment all go through', rs.every((r) => r.status === 201), rs.filter((r) => r.status !== 201).map((r) => `${r.status} ${r.message}`));
    check('…with 10 different order numbers', new Set(numbers.filter(Boolean)).size === 10, numbers);
    const last = await addProduct(1);
    const race = await Promise.all(Array.from({ length: 5 }, () => guestPost(demo, orderBody({ items: [{ product: last, quantity: 1 }] }))));
    const won = race.filter((r) => r.status === 201).length;
    check('the last piece in stock is sold once', won === 1 && await stockOf(last) === 0, { orders: won, stock: await stockOf(last) });
});

test('payment methods list', async () => {
    const d = (await call(demo, 'GET', '/payments/methods')).data?.methods || [];
    const l = (await call(live, 'GET', '/payments/methods')).data?.methods || [];
    const of = (list, id) => list.find((m) => m.id === id) || {};
    for (const id of ['bkash', 'sslcommerz']) {
        check(`without keys ${id} is offered as a demo gateway`, of(d, id).mode === 'gateway' && of(d, id).live === false, of(d, id));
        check(`with keys ${id} is live, in test mode`, of(l, id).mode === 'gateway' && of(l, id).live === true && of(l, id).sandbox === true, of(l, id));
    }
    check('cash on delivery is offered', of(d, 'cod').mode === 'cod' && of(l, 'cod').mode === 'cod');
    check('the list shows no keys', !/flowtest_/.test(JSON.stringify(l)));
});

test('demo payment', async () => {
    const retryOf = (txn, body = {}) => call(demo, 'POST', `/payments/${txn}/retry`, { body });
    const o = await started(demo, 'sslcommerz');
    check('without keys the customer goes to the demo screen', o.url.startsWith(`${WEBSITE}/payment/simulate?`) && o.url.includes(o.txn) && o.url.includes(`amount=${o.total}`), o.url);

    const failed = await simulate(demo, o.txn, 'fail');
    check('demo "fail" is recorded as failed', failed.data?.status === 'failed' && (await orderInDb(o.id)).paymentStatus !== 'paid', failed.data);
    const retry = await retryOf(o.txn);
    check('a failed payment can be tried again without logging in', retry.status === 200 && retry.data?.transactionId && retry.data.transactionId !== o.txn, { status: retry.status, message: retry.message });

    const cancelled = await simulate(demo, retry.data?.transactionId, 'cancel');
    check('demo "cancel" is recorded as cancelled', cancelled.data?.status === 'cancelled', cancelled.data);
    const sw = await retryOf(retry.data?.transactionId, { method: 'bkash' });
    check('the retry can switch to bKash', sw.status === 200 && /method=bkash/.test(sw.data?.redirectUrl || ''), sw.data || sw.message);
    const last = sw.data?.transactionId;
    const ok = await simulate(demo, last, 'success');
    check('demo "success" is recorded as paid', ok.data?.status === 'success', ok.data || ok.message);
    await expectPaid('demo', { id: o.id, txn: last });
    const order = await orderInDb(o.id);
    check('the order is marked as a demo payment, with the time and the method used', order.demoPayment === true && order.paidAt instanceof Date && order.paymentMethod === 'bkash', { demoPayment: order.demoPayment, paidAt: order.paidAt, method: order.paymentMethod });

    const late = await simulate(demo, last, 'fail');
    check('a paid demo payment cannot be turned into a failed one', (await orderInDb(o.id)).paymentStatus === 'paid', late.data || late.message);
    const older = await simulate(demo, o.txn, 'fail');
    check('an old attempt failing later does not un-pay the order', (await orderInDb(o.id)).paymentStatus === 'paid', older.data || older.message);

    const twice = await call(demo, 'POST', '/payments/init', { body: { orderId: o.id, method: 'sslcommerz' } });
    check('paying a paid order again is refused', refused(twice, 400), { status: twice.status, message: twice.message });
    const twiceB = await retryOf(o.txn);
    check('retrying an old attempt of a paid order is refused', refused(twiceB, 400), { status: twiceB.status, message: twiceB.message });

    const both = await started(demo, 'bkash');
    await Promise.all([1, 2, 3, 4].map(() => simulate(demo, both.txn, 'success')));
    await expectPaid('four demo "success" clicks at once', both);

    const gone = await started(demo, 'sslcommerz');
    await call(demo, 'PATCH', `/orders/${gone.id}/cancel`, { token: gone.token });
    const no = await call(demo, 'POST', '/payments/init', { body: { orderId: gone.id, method: 'sslcommerz' } });
    const noRetry = await retryOf(gone.txn);
    check('paying a cancelled order is refused, also through retry', refused(no, 400) && refused(noRetry, 400), { init: no.status, retry: noRetry.status, message: no.message });
    const bad = await call(demo, 'POST', '/payments/init', { body: { orderId: 'nonsense', method: 'sslcommerz' } });
    const bad2 = await call(demo, 'POST', '/payments/init', { body: { orderId: String(new ObjectId()), method: 'sslcommerz' } });
    check('an unknown order number is refused cleanly', refused(bad) && refused(bad2, 404), [bad.status, bad2.status]);
});

test('SSLCommerz', async () => {
    let o = await started(live, 'sslcommerz');
    const sent = gateway.ssl.get(o.txn);
    check('with keys the customer goes to the gateway page', o.url.includes('/pay/ssl/'), o.url);
    check('the gateway is asked for the order total, with return addresses on this backend', sent?.amount === o.total && sent.form.success_url.startsWith(`http://localhost:${live.port}/api/payments/sslcommerz/success`) && /ipn/.test(sent.form.ipn_url || ''), sent?.form);
    let back = await sslBack(live, 'success', gateway.sslPay(o.txn));
    check('success sends the browser to the success page', back.status >= 300 && back.status < 400 && back.location === `${WEBSITE}/payment/success?txn=${o.txn}`, { status: back.status, to: back.location });
    await expectPaid('SSLCommerz success', o);
    const paid = await orderInDb(o.id);
    check('a gateway payment is not marked as demo', !paid.demoPayment && paid.paidAt instanceof Date, { demo: paid.demoPayment, paidAt: paid.paidAt });
    await sslBack(live, 'fail', { tran_id: o.txn, status: 'FAILED' });
    await sslBack(live, 'cancel', { tran_id: o.txn, status: 'CANCELLED' });
    check('a fail or cancel call after success does not un-pay', (await orderInDb(o.id)).paymentStatus === 'paid' && (await txnInDb(o.txn)).status === 'success', (await orderInDb(o.id)).paymentStatus);
    const ver = await call(live, 'GET', `/payments/verify/${o.txn}`);
    check('the status page gets what it needs', ver.data?.transaction?.status === 'success' && ver.data?.order?.orderId === o.order.orderId && ver.data?.orderPaymentStatus === 'paid', ver.data);
    const leak = hasKey(ver.data, ['gatewayResponse', 'risk', 'client', 'adminNote', 'shippingAddress', 'user']);
    check('the status page leaks nothing from the gateway', ver.status === 200 && !ver.text.includes(SECRET_MARK) && !leak, leak || 'card data');

    o = await started(live, 'sslcommerz');
    back = await sslBack(live, 'fail', { tran_id: o.txn, status: 'FAILED', error: 'Declined' });
    check('fail sends the browser to the fail page', back.location === `${WEBSITE}/payment/fail?txn=${o.txn}` && (await txnInDb(o.txn)).status === 'failed', back.location);
    await sslBack(live, 'ipn', gateway.sslPay(o.txn));
    await expectPaid('a real payment confirmed after a (possibly forged) fail', o);

    o = await started(live, 'sslcommerz');
    back = await sslBack(live, 'cancel', { tran_id: o.txn, status: 'CANCELLED' });
    check('cancel sends the browser to the cancel page', back.location === `${WEBSITE}/payment/cancel?txn=${o.txn}` && (await txnInDb(o.txn)).status === 'cancelled', back.location);
    const retry = await call(live, 'POST', `/payments/${o.txn}/retry`, { body: {} });
    check('a cancelled payment can be tried again', retry.status === 200 && (retry.data?.redirectUrl || '').includes('/pay/ssl/'), retry.message);
    if (retry.data) {
        await sslBack(live, 'success', gateway.sslPay(retry.data.transactionId));
        await expectPaid('the second attempt', { id: o.id, txn: retry.data.transactionId });
    }

    o = await started(live, 'sslcommerz');
    const ipn = await sslBack(live, 'ipn', gateway.sslPay(o.txn));
    check('the IPN is answered with 200', ipn.status === 200, ipn.status);
    await expectPaid('IPN alone (the customer closed the browser)', o);

    o = await started(live, 'sslcommerz');
    const rec = gateway.sslPay(o.txn);
    const pair = await Promise.all(['success', 'ipn', 'ipn', 'success'].map((k) => sslBack(live, k, rec)));
    check('success and IPN together both answer well', pair.every((r) => r.status < 400) && pair[0].location.includes('/payment/success'), pair.map((r) => `${r.status} ${r.location}`));
    await expectPaid('success and IPN together', o);
});

test('SSLCommerz, dishonest or broken answers', async () => {
    let o = await started(live, 'sslcommerz');
    const back = await sslBack(live, 'success', { tran_id: o.txn, status: 'VALID', amount: String(o.total) });
    await expectNotPaid('success WITHOUT a val_id does not mark the order paid', o);
    const shown = await call(live, 'GET', `/payments/verify/${o.txn}`);
    check('…and the page the browser lands on is told "pending", not "success"', back.status === 303 && shown.data?.transaction?.status === 'pending' && shown.data.orderPaymentStatus !== 'paid', { to: back.location, status: shown.data?.transaction?.status });
    await call(live, 'GET', `/payments/sslcommerz/success?tran_id=${o.txn}`);
    await expectNotPaid('nor does opening the success address by hand', o);
    await sslBack(live, 'ipn', { tran_id: o.txn, status: 'VALID' });
    await expectNotPaid('nor does an IPN without a val_id', o);

    o = await started(live, 'sslcommerz');
    await sslBack(live, 'success', { tran_id: o.txn, val_id: 'FORGED123', status: 'VALID', amount: String(o.total) });
    await expectNotPaid('a made-up val_id does not mark the order paid', o);

    for (const [name, over] of [
        ['a smaller amount', { amount: '1.00', currency_amount: '1.00' }],
        ['another currency', { currency_type: 'USD', currency: 'USD' }],
        ['a payment the gateway calls FAILED', { status: 'FAILED' }],
    ]) {
        o = await started(live, 'sslcommerz');
        await sslBack(live, 'success', gateway.sslPay(o.txn, over), { amount: String(o.total), status: 'VALID' });
        await expectNotPaid(`${name} does not mark the order paid`, o);
    }

    const other = await started(live, 'sslcommerz');
    const good = gateway.sslPay(other.txn);
    o = await started(live, 'sslcommerz');
    await sslBack(live, 'success', good, { tran_id: o.txn });
    await expectNotPaid("another order's val_id does not pay this order", o);

    o = await started(live, 'sslcommerz');
    const rec = gateway.sslPay(o.txn);
    gateway.set = { sslValidate: 'drop', sslQuery: 'drop' };
    await sslBack(live, 'success', rec);
    await expectNotPaid('when the gateway cannot be asked, the order is not marked paid', o);
    check('…and the payment is left open, not called failed', (await txnInDb(o.txn)).status === 'pending', (await txnInDb(o.txn)).status);
    gateway.reset();
    await sslBack(live, 'ipn', rec);
    await expectPaid('the later IPN', o);

    const junk = await sslBack(live, 'success', { tran_id: 'nonsense', val_id: 'x' });
    const ghost = await sslBack(live, 'success', { tran_id: String(new ObjectId()), val_id: 'x' });
    check('an unknown tran_id is answered calmly, not with success', [junk, ghost].every((r) => r.status < 500 && !r.location.includes('/payment/success')), [junk, ghost].map((r) => `${r.status} ${r.location}`));
    const inject = await call(live, 'GET', '/payments/sslcommerz/fail?tran_id[$ne]=1');
    check('a tran_id that is not text does not break it', inject.status < 500, inject.status);

    const g = await guest(live, { paymentMethod: 'sslcommerz' });
    const begin = () => call(live, 'POST', '/payments/init', { body: { orderId: g.id, method: 'sslcommerz' } });
    gateway.set = { sslInit: 'fail' };
    const init = await begin();
    gateway.reset();
    check('when the gateway will not start, the customer gets a plain message', init.status >= 400 && Boolean(init.message) && !/flowtest_|De-active/.test(init.text), { status: init.status, message: init.message });
    const tryAgain = await begin();
    check('…and can pay when it is back', tryAgain.status === 200, tryAgain.message);
});

test('bKash', async () => {
    let o = await started(live, 'bkash');
    const pid = paymentIdOf(o.url);
    check('with keys the customer goes to the bKash page', o.url.includes('/pay/bkash/') && Number(gateway.bkash.get(pid)?.amount) === o.total, o.url);
    let r = await bkashBack(live, pid, 'success');
    check('execute answers success with our transaction', r.data?.status === 'success' && r.data?.transactionId === o.txn, r.data || r.message);
    await expectPaid('bKash success', o);
    r = await bkashBack(live, pid, 'success');
    check('reloading the callback page still says success', r.data?.status === 'success', r.data || r.message);
    r = await bkashBack(live, pid, 'cancel');
    check('a cancel after success does not un-pay', (await orderInDb(o.id)).paymentStatus === 'paid' && (await txnInDb(o.txn)).status === 'success', r.data);

    o = await started(live, 'bkash');
    const together = await Promise.all([1, 2, 3].map(() => bkashBack(live, paymentIdOf(o.url), 'success')));
    await expectPaid('bKash callback loaded three times at once', o);
    check('…and none of them says failed', together.every((x) => ['success', 'pending'].includes(x.data?.status)), together.map((x) => x.data?.status || x.message));

    o = await started(live, 'bkash');
    gateway.set = { bkashExecute: 'declined' };
    r = await bkashBack(live, paymentIdOf(o.url), 'success');
    gateway.reset();
    check('a declined bKash payment is failed', r.data?.status === 'failed' && (await txnInDb(o.txn)).status === 'failed', r.data || r.message);
    await expectNotPaid('…and the order is not paid', o);
    const sw = await call(live, 'POST', `/payments/${o.txn}/retry`, { body: { method: 'sslcommerz' } });
    check('…and can be retried with SSLCommerz', sw.status === 200 && (sw.data?.redirectUrl || '').includes('/pay/ssl/'), sw.message);

    for (const [status, want] of [['cancel', 'cancelled'], ['failure', 'failed']]) {
        o = await started(live, 'bkash');
        const before = gateway.count('/checkout/execute');
        r = await bkashBack(live, paymentIdOf(o.url), status);
        check(`bKash coming back with ${status} is recorded as ${want}`, r.data?.status === want && (await txnInDb(o.txn)).status === want, r.data || r.message);
        check('…without asking bKash to take the money', gateway.count('/checkout/execute') === before);
    }

    o = await started(live, 'bkash');
    gateway.set = { bkashExecute: 'drop-after-paid' };
    r = await bkashBack(live, paymentIdOf(o.url), 'success');
    gateway.reset();
    check('execute got no answer, but the status check says Completed → success', r.data?.status === 'success', r.data || r.message);
    await expectPaid('bKash after a lost answer', o);

    o = await started(live, 'bkash');
    gateway.set = { bkashExecute: 'drop' };
    r = await bkashBack(live, paymentIdOf(o.url), 'success');
    gateway.reset();
    check('execute got no answer and nothing was paid → not called success', ['pending', 'failed'].includes(r.data?.status), r.data || r.message);
    await expectNotPaid('…and the order is not paid', o);

    for (const [name, set] of [['a wrong amount', { bkashAmount: '1.00' }], ["another order's invoice number", { bkashInvoice: String(new ObjectId()) }]]) {
        o = await started(live, 'bkash');
        gateway.set = set;
        r = await bkashBack(live, paymentIdOf(o.url), 'success');
        gateway.reset();
        await expectNotPaid(`bKash answering with ${name} does not mark the order paid`, o);
        check('…and the customer is not told it worked', r.data?.status !== 'success', r.data);
    }
    const ghost = await bkashBack(live, 'TR-NOT-OURS', 'success');
    check('an unknown paymentID is refused', refused(ghost, 400, 404), ghost.status);

    gateway.set = { bkashCreate: 'fail' };
    const g = await guest(live, { paymentMethod: 'bkash' });
    const init = await call(live, 'POST', '/payments/init', { body: { orderId: g.id, method: 'bkash' } });
    gateway.reset();
    check('when bKash will not start, the customer gets a plain message', init.status >= 400 && Boolean(init.message) && !/App Key/.test(init.text), { status: init.status, message: init.message });
});

test('paid twice, late money', async () => {
    const o = await started(live, 'sslcommerz');
    const second = await call(live, 'POST', `/payments/${o.txn}/retry`, { body: { method: 'bkash' } });
    const pid = paymentIdOf(second.data?.redirectUrl);
    await sslBack(live, 'success', gateway.sslPay(o.txn));
    const r = await bkashBack(live, pid, 'success');
    await wait(250);
    const order = await orderInDb(o.id);
    const notes = await paidNotes(o.id);
    check('a second open attempt after paying does not pay the order twice', order.paymentStatus === 'paid' && paidLines(order) === 1 && notes === 1, { lines: paidLines(order), notes });
    const t2 = await txnInDb(second.data.transactionId);
    const taken = gateway.bkash.get(pid)?.state === 'Completed';
    check('…and if the second payment was taken it is on record, so it can be refunded', !taken || t2.status === 'success', { taken, recorded: t2.status, answer: r.data || r.message });
    if (taken) {
        const rf = await adm(live, 'POST', `/payments/admin/${t2._id}/refund`, { reason: 'Paid twice' });
        check('…and refunding the extra one leaves the order paid', rf.status === 200 && (await orderInDb(o.id)).paymentStatus === 'paid', { status: rf.status, message: rf.message, order: (await orderInDb(o.id)).paymentStatus });
    }

    const c = await started(live, 'sslcommerz');
    const no = await call(live, 'PATCH', `/orders/${c.id}/cancel`, { token: c.token });
    await sslBack(live, 'ipn', gateway.sslPay(c.txn));
    const co = await orderInDb(c.id);
    const ct = await txnInDb(c.txn);
    check('money that arrives for a cancelled order is on record and the order stays cancelled', no.status === 200 && co.status === 'cancelled' && ct.status === 'success', { order: co.status, pay: co.paymentStatus, txn: ct.status });
    const back = await adm(live, 'POST', `/payments/admin/${c.txn}/refund`, { reason: 'Order was cancelled' });
    check('…and an admin can send it back', back.status === 200 && (await txnInDb(c.txn)).status === 'refunded', { status: back.status, message: back.message });
});

test('demo screen cannot pay real orders', async () => {
    const o = await started(live, 'sslcommerz');
    const r = await simulate(live, o.txn, 'success');
    check('the demo screen cannot confirm a real gateway payment', refused(r), { status: r.status, message: r.message });
    await expectNotPaid('…and the order stays unpaid', o);

    const prod = await startBackend('production', { NODE_ENV: 'production' });
    try {
        const m = (await call(prod, 'GET', '/payments/methods')).data?.methods || [];
        check('on the live site without keys no demo gateway is offered', !m.some((x) => x.mode === 'gateway') && m.some((x) => x.id === 'cod'), m);
        const { id } = await guest(demo, { paymentMethod: 'sslcommerz' });
        for (const method of ['sslcommerz', 'bkash']) {
            const init = await call(prod, 'POST', '/payments/init', { body: { orderId: id, method } });
            check(`…and a ${method} demo payment cannot be started`, init.status >= 400, { status: init.status, url: init.data?.redirectUrl });
        }
        const left = await started(demo, 'bkash');
        const sim = await simulate(prod, left.txn, 'success');
        check('…nor confirmed', sim.status >= 400 && (await orderInDb(left.id)).paymentStatus !== 'paid', { status: sim.status });
        const cfg = await adm(prod, 'GET', '/payments/admin/config');
        check('…and the admin page says demo is off', cfg.data?.demoAllowed === false, cfg.data || cfg.message);
        check('cash on delivery still works there', (await guest(prod)).order.paymentMethod === 'cod');
    } finally {
        stopOne(prod.child);
    }
    const shown = await startBackend('production with PAYMENT_DEMO', { NODE_ENV: 'production', PAYMENT_DEMO: 'true' });
    try {
        const s = await started(shown, 'bkash');
        const ok = await simulate(shown, s.txn, 'success');
        check('PAYMENT_DEMO=true turns the demo on again', ok.data?.status === 'success', ok.message);
    } finally {
        stopOne(shown.child);
    }
});

test('what a customer may see', async () => {
    const o = await started(demo, 'sslcommerz');
    const other = await addUser('user');
    await adm(demo, 'PATCH', `/orders/admin/${o.id}/note`, { note: 'STAFF-ONLY-NOTE watch this one' });
    const HIDDEN = ['risk', 'client', 'adminNote', 'checkoutKey'];
    const peek = await call(demo, 'GET', `/orders/${o.id}`, { token: other.token });
    check("a customer cannot open another customer's order", refused(peek, 403, 404), peek.status);
    const kill = await call(demo, 'PATCH', `/orders/${o.id}/cancel`, { token: other.token });
    check('…nor cancel it', refused(kill, 403, 404) && (await orderInDb(o.id)).status === 'pending', kill.status);
    const theirs = await call(demo, 'GET', '/orders/my', { token: other.token });
    check('…nor find it in their list', theirs.status === 200 && !theirs.text.includes(o.id), theirs.status);

    const u = await addUser('user');
    const placed = await call(demo, 'POST', '/orders', { token: u.token, body: orderBody(), place: newPlace() });
    const views = {
        'the guest checkout reply': o.reply.json,
        'the order reply': placed.json,
        'My order': (await call(demo, 'GET', `/orders/${o.id}`, { token: o.token })).json,
        'My orders': (await call(demo, 'GET', '/orders/my', { token: o.token })).json,
        'public tracking': (await call(demo, 'GET', `/orders/track/${o.order.orderId}`)).json,
        'the cancel reply': (await call(demo, 'PATCH', `/orders/${o.id}/cancel`, { token: o.token })).json,
    };
    for (const [name, v] of Object.entries(views)) {
        check(`${name} has no risk, client or staff note`, v?.success === true && !hasKey(v.data, HIDDEN), hasKey(v?.data, HIDDEN) || v?.message);
        check(`${name} does not carry the staff note in its history`, !JSON.stringify(v).includes('STAFF-ONLY-NOTE'));
        check(`${name} does not show our buying cost`, !hasKey(v?.data, ['cost', 'costPrice']), hasKey(v?.data, ['cost', 'costPrice']));
    }
    for (const role of ['superadmin', 'admin', 'manager']) {
        const v = await call(demo, 'GET', `/orders/admin/${o.id}`, { token: tokens[role] });
        check(`${role} sees risk and where it was placed from`, Boolean(v.data?.risk?.level) && Boolean(v.data?.client?.ip) && v.data.client.device === o.body.device, { risk: v.data?.risk, client: v.data?.client });
    }
    const fresh = await guest(demo);
    for (const role of ['online_sales', 'agency', 'factory']) {
        if (role === 'factory') await adm(demo, 'PATCH', `/orders/admin/${fresh.id}/status`, { status: 'confirmed' });
        const v = await call(demo, 'GET', `/orders/admin/${fresh.id}`, { token: tokens[role] });
        const l = await call(demo, 'GET', '/orders/admin/all?limit=50', { token: tokens[role] });
        const bad = [v, l].map((x) => hasKey(x.data, role === 'factory' ? ['risk', 'client', 'checkoutKey'] : ['client'])).filter(Boolean);
        check(`${role} does not see ${role === 'factory' ? 'risk or ' : ''}the customer's IP and device`, v.status === 200 && l.status === 200 && !bad.length, { status: [v.status, l.status], bad });
    }
});

test('from pending to delivered', async () => {
    const o = await guest(demo, { items: [{ product: PRODUCT, quantity: 2, division: 'foam' }] });
    const as = (role, method, route, body) => call(demo, method, route, { token: tokens[role], body });
    const move = (role, status, note) => as(role, 'PATCH', `/orders/admin/${o.id}/status`, { status, note });
    let r = await move('factory', 'confirmed');
    check('the factory cannot confirm', refused(r, 403, 404), r.status);
    r = await move('agency', 'confirmed');
    check('agency confirms', r.status === 200 && r.data?.status === 'confirmed', r.message);
    const job = (await adm(demo, 'GET', `/orders/admin/${o.id}`)).data?.jobs?.[0];
    check('a challan is reserved with a code per piece', job?.units?.length === 2, job);
    for (const u of job?.units || []) r = await as('factory', 'POST', '/orders/factory/scan', { code: u.code, method: 'manual' });
    check('the factory scans both pieces', r.status === 200 && r.data?.remaining === 0, r.message);
    r = await as('factory', 'POST', `/orders/admin/${o.id}/jobs/${job?._id}/issue`);
    check('the challan is issued → challan ready', r.status === 200 && (await orderInDb(o.id)).status === 'challan_ready', r.message);
    for (const s of ['courier_entry', 'shipped', 'delivered']) {
        r = await move('online_sales', s);
        check(`online sales moves it to ${s}`, r.status === 200 && r.data?.status === s, r.message);
    }
    const end = await orderInDb(o.id);
    check('cash on delivery is paid once delivered, with the time', end.paymentStatus === 'paid' && end.paidAt instanceof Date, { pay: end.paymentStatus, paidAt: end.paidAt });
    const steps = end.timeline.map((t) => t.status);
    check('every step is in the history', ['pending', 'confirmed', 'factory', 'challan_ready', 'courier_entry', 'shipped', 'delivered'].every((s) => steps.includes(s)), steps);
});

test('cancelling gives the stock back', async () => {
    const pid = await addProduct(20);
    const items = [{ product: pid, quantity: 3 }];
    const staffMove = (id, body) => adm(demo, 'PATCH', `/orders/admin/${id}/status`, body);
    let o = await guest(demo, { items });
    check('ordering takes 3 from the stock', await stockOf(pid) === 17, await stockOf(pid));
    await Promise.all([1, 2, 3].map(() => call(demo, 'PATCH', `/orders/${o.id}/cancel`, { token: o.token })));
    check('the customer cancels (three clicks) → 3 go back, once', await stockOf(pid) === 20 && (await orderInDb(o.id)).status === 'cancelled', await stockOf(pid));
    const pid2 = await addProduct(20);
    o = await guest(demo, { items: [{ product: pid2, quantity: 3 }] });
    const bare = await staffMove(o.id, { status: 'cancelled' });
    check('staff must say why they cancel', refused(bare, 400), bare.status);
    const both = await Promise.all([1, 2].map(() => staffMove(o.id, { status: 'cancelled', note: 'Customer changed mind' })));
    check('staff cancel (two clicks) → 3 go back, once', await stockOf(pid2) === 20, { stock: await stockOf(pid2), replies: both.map((r) => r.status) });
    const pid3 = await addProduct(20);
    o = await guest(demo, { items: [{ product: pid3, quantity: 3 }] });
    await staffMove(o.id, { status: 'confirmed' });
    const late = await call(demo, 'PATCH', `/orders/${o.id}/cancel`, { token: o.token });
    check('the customer cannot cancel after it is confirmed', refused(late, 400) && await stockOf(pid3) === 17, late.status);
});

test('a refused guest order leaves nothing behind', async () => {
    for (const [why, bad] of [
        ['a changed price', { items: [{ product: 'king', division: 'mattress', dims: { width: 60, length: 78, height: 8 }, name: 'King', price: 1, quantity: 1, size: 'x' }] }],
        ['an unknown product', { items: [{ product: String(new ObjectId()), quantity: 1 }] }],
        ['not enough stock', { items: [{ product: await addProduct(1), quantity: 5 }] }],
    ]) {
        const who = person();
        const before = await col('users').countDocuments();
        const no = await guestPost(demo, orderBody({ who, ...bad }));
        check(`${why}: refused, no account made`, refused(no) && await col('users').countDocuments() === before, { status: no.status, made: await col('users').countDocuments() - before });
        const yes = await guestPost(demo, orderBody({ who }));
        check('…and the next good try with that phone is a new customer, signed in', yes.status === 201 && yes.data.isNewUser === true && Boolean(yes.data.accessToken), { status: yes.status, isNewUser: yes.data?.isNewUser });
    }
});

test('who may do what', async () => {
    const o = await started(demo, 'sslcommerz');
    await simulate(demo, o.txn, 'success');
    const desk = ['manager', 'online_sales'];
    const routes = [
        ['send money back', 'POST', `/payments/admin/${o.txn}/refund`, { reason: 'role test' }, []],
        ['recheck a payment', 'POST', `/payments/admin/${o.txn}/recheck`, {}, []],
        ['see the payment set-up', 'GET', '/payments/admin/config', undefined, []],
        ["see an order's payments", 'GET', `/payments/admin/order/${o.id}`, undefined, ['manager']],
        ['see suspicious orders', 'GET', '/fraud/orders', undefined, desk],
        ['see blocked numbers', 'GET', '/fraud/blocks', undefined, desk],
        ['judge an order', 'PATCH', `/fraud/orders/${o.id}/verdict`, { verdict: '' }, desk],
        ['work the risk out again', 'POST', `/fraud/orders/${o.id}/recheck`, {}, desk],
        ['block a number', 'POST', '/fraud/blocks', { type: 'phone', value: '01999888776', reason: 'role test' }, desk],
        ['mark an order paid by hand', 'PATCH', `/orders/admin/${o.id}/payment`, { paymentStatus: 'paid' }, []],
    ];
    for (const [what, method, route, body, allowed] of routes) {
        const wrong = [];
        for (const role of ['manager', 'online_sales', 'agency', 'factory', 'user', '']) {
            const r = await call(demo, method, route, { body, token: tokens[role] });
            const fine = allowed.includes(role) ? r.status < 400 : r.status === (role ? 403 : 401);
            if (!fine) wrong.push(`${role || 'no login'}: ${r.status} ${r.message}`);
        }
        check(`only admins${allowed.length ? `, ${allowed.join(', ')}` : ''} can ${what}`, !wrong.length, wrong);
    }
    check('the money is still there after all that', (await txnInDb(o.txn)).status === 'success');
    const list = await call(demo, 'GET', '/fraud/orders?tab=all', { token: tokens.online_sales });
    check('online sales gets the suspicious list without IP and device', list.status === 200 && !hasKey(list.data?.list, ['client']), hasKey(list.data, ['client']) || list.message);
    for (const b of (await adm(demo, 'GET', '/fraud/blocks')).data || []) await adm(demo, 'DELETE', `/fraud/blocks/${b._id}`);
});

test('fake orders: the score', async () => {
    const riskOf = async (id) => (await adm(demo, 'GET', `/orders/admin/${id}`)).data?.risk || {};
    const scored = async (who, more = {}) => riskOf((await guest(demo, { who: person(who), ...more })).id);
    const calm = (r) => ['none', 'low'].includes(r.level);
    const suspicious = (r) => ['medium', 'high'].includes(r.level);
    const says = (r) => ({ level: r.level, score: r.score, reasons: (r.reasons || []).map((x) => `${x.code} ${x.points}`) });

    let r = await scored({});
    check('an ordinary order is not flagged', calm(r) && Array.isArray(r.reasons), says(r));
    r = await scored({ fullName: 'মোঃ আব্দুল করিম', address: 'বাসা ১২, রোড ৭, ধানমন্ডি', city: 'ঢাকা', area: 'ধানমন্ডি' });
    check('an ordinary order written in Bangla is not flagged', calm(r), says(r));
    r = await scored({ fullName: 'Md. Rafi', address: '12/A, Mirpur 10' });
    check('a short but real address is not flagged', calm(r), says(r));

    r = await scored({ address: 'ABC Tower, Road 5, Dhanmondi', area: 'Dhanmondi' });
    check('"ABC Tower, Road 5, Dhanmondi" is not a junk address', calm(r) && !(r.reasons || []).some((x) => /address/.test(x.code)), says(r));
    for (const address of ['asdfgh', 'abc']) {
        r = await scored({ address });
        check(`the address "${address}" scores`, (r.reasons || []).some((x) => /address/.test(x.code)), says(r));
    }

    // Numbers that look made up. Refused at checkout or scored: either is fine.
    for (const phone of ['01711111111', '01700000000', '01712345678', '01234567890']) {
        const g = await guestPost(demo, orderBody({ who: person({ phone }) }));
        r = g.data?.order ? await riskOf(g.data.order._id) : null;
        check(`a made-up looking number is refused or scored (${phone})`, g.status === 400 || (r?.score > 0 && r.level !== 'none'), r ? says(r) : g.status);
    }
    const junk = await scored({ fullName: 'asdf', address: 'asdfgh', area: '', city: '' });
    check('a junk name and address is flagged', suspicious(junk), says(junk));
    r = await scored({ fullName: 'test', address: 'test' });
    check('"test / test" is flagged', suspicious(r), says(r));
    check('each reason is a plain sentence with points', junk.reasons?.length > 0 && junk.reasons.every((x) => x.code && String(x.text).length > 5 && Number.isFinite(x.points)), junk.reasons);

    const refuser = newPhone();
    const now = new Date();
    await col('orders').insertMany([1, 2].map((i) => ({
        orderId: `KRM-T900${i}`, user: new ObjectId(), items: [], shippingAddress: { fullName: 'Old Order', phone: refuser, address: 'x' }, subtotal: 900, total: 970, status: 'returned',
        paymentMethod: 'cod', paymentStatus: 'pending', consignmentId: `C${i}`, courierStatus: 'return', timeline: [{ status: 'shipped', createdAt: now }, { status: 'returned', createdAt: now }], createdAt: new Date(now - i * 864e5), updatedAt: now,
    })));
    r = await scored({ phone: refuser });
    check('someone who refused two parcels is high', r.level === 'high', says(r));
    r = await scored({ phone: `+88${refuser}` });
    check('…also when they type +880', r.level === 'high', says(r));

    const place = newPlace();
    const device = randomUUID();
    const burst = [];
    for (let i = 0; i < 15 && burst[burst.length - 1]?.status !== 429; i++) burst.push(await guestPost(demo, orderBody({ device }), place));
    const placed = burst.filter((x) => x.data?.order);
    r = placed.length ? await riskOf(placed[placed.length - 1].data.order._id) : {};
    check('many orders from one place: the later ones are flagged', suspicious(r), { placed: placed.length, ...says(r) });
    check('…and then stopped with 429 and a message', burst.some((x) => x.status === 429 && x.message), burst.map((x) => x.status));
    const office = newPlace();
    const many = [];
    for (let i = 0; i < 13; i++) many.push((await guestPost(live, orderBody(), office)).status);
    check('too many orders in an hour from one connection get 429, whatever the browser (limit set to 12 here)', many.slice(0, 12).every((x) => x === 201) && many[12] === 429, many);
    const dev = [];
    const phone2 = randomUUID();
    for (let i = 0; i < 5; i++) dev.push(await guestPost(demo, orderBody({ device: phone2 })));
    const lastDev = dev.filter((x) => x.data?.order).pop();
    r = lastDev ? await riskOf(lastDev.data.order._id) : {};
    check('five orders with different names from one device are noticed, whatever the IP', dev.some((x) => x.status === 429) || r.score > 0, says(r));
});

test('fake orders: verdicts and blocks', async () => {
    const target = await guest(demo, { who: person({ fullName: 'qwerty', address: 'asdf' }), items: [{ product: PRODUCT, quantity: 2 }] });
    const phone = target.body.shippingAddress.phone;
    const list = (tab) => adm(demo, 'GET', `/fraud/orders?tab=${tab}&limit=100&search=${target.order.orderId}`);
    const inTab = async (tab) => ((await list(tab)).data?.list || []).some((x) => x._id === target.id);
    const judge = (id, body) => adm(demo, 'PATCH', `/fraud/orders/${id}/verdict`, body);
    const rev = await list('review');
    const row = (rev.data?.list || []).find((x) => x._id === target.id);
    check('it waits under "review" with what the page needs', Boolean(row && row.risk?.level && row.shippingAddress?.phone && Number.isFinite(row.items) && row.total && rev.json.meta), row || rev.message);
    check('the counts are there', ['review', 'high', 'fake', 'genuine'].every((k) => Number.isFinite(rev.data?.summary?.[k])), rev.data?.summary);
    const byRisk = await adm(demo, 'GET', `/orders/admin/all?risk=review&limit=100`);
    const ordinary = await guest(demo);
    const byRisk2 = await adm(demo, 'GET', `/orders/admin/all?risk=review&limit=100`);
    check('the order list can show only the ones to review', (byRisk.data || []).some?.((x) => x._id === target.id) && !(byRisk2.data || []).some?.((x) => x._id === ordinary.id), byRisk.message);

    const before = await stockOf(PRODUCT);
    let v = await judge(target.id, { verdict: 'genuine', note: 'Called, real' });
    check('"genuine" is kept with who said so', v.data?.risk?.verdict === 'genuine' && v.data.risk.verdictBy?.name && v.data.risk.verdictNote === 'Called, real' && v.data.status === 'pending', v.data?.risk || v.message);
    check('…and it leaves the review list', !(await inTab('review')) && await inTab('genuine'));
    v = await adm(demo, 'POST', `/fraud/orders/${target.id}/recheck`, {});
    check('working it out again keeps the verdict', v.data?.risk?.verdict === 'genuine', v.data?.risk || v.message);
    v = await judge(target.id, { verdict: '' });
    check('a verdict can be taken back', v.status === 200 && !v.data?.risk?.verdict && await inTab('review'), v.data?.risk || v.message);
    v = await judge(target.id, { verdict: 'fake', note: 'Never picks up', blockPhone: true });
    check('"fake" cancels the order', v.data?.status === 'cancelled' && v.data?.risk?.verdict === 'fake', { status: v.data?.status, message: v.message });
    check('…and gives the stock back', await stockOf(PRODUCT) === before + 2, { before, after: await stockOf(PRODUCT) });
    const seen = [await call(demo, 'GET', `/orders/${target.id}`, { token: target.token }), await call(demo, 'GET', `/orders/track/${target.order.orderId}`)];
    check('the customer sees it cancelled, but not that we called it fake', seen.every((x) => x.data?.status === 'cancelled' && !/fake|fraud|picks up/i.test(x.text)), seen.map((x) => (x.text.match(/.{0,40}(fake|fraud|picks up).{0,40}/i) || [x.status])[0]));
    const v2 = await judge(target.id, { verdict: 'fake' });
    check('…once, also when said twice', v2.status < 500 && await stockOf(PRODUCT) === before + 2, v2.status);

    const blocks = (await adm(demo, 'GET', '/fraud/blocks')).data || [];
    const block = blocks.find((b) => b.type === 'phone' && String(b.value).includes(phone.slice(-10)));
    check('the number is on the block list, with who blocked it', Boolean(block?.by?.name), block || blocks);
    const bangla = phone.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
    const tryPhone = (typed) => guestPost(demo, orderBody({ who: person({ phone: typed }) }));
    for (const typed of [phone, `+88${phone}`, `88${phone}`, `${phone.slice(0, 5)}-${phone.slice(5)}`, `+880 ${phone.slice(1, 5)} ${phone.slice(5)}`, bangla]) {
        const r = await tryPhone(typed);
        check(`a blocked number cannot order, typed as ${typed}`, r.status === 403 || (typed === bangla && r.status === 400), { status: r.status, message: r.message });
    }
    const msg = await tryPhone(phone);
    check('…and is asked to call, without saying why', /call us/i.test(msg.message) && !/block|fake|fraud/i.test(msg.message), msg.message);
    const u = await addUser('user');
    const logged = await call(demo, 'POST', '/orders', { token: u.token, place: newPlace(), body: orderBody({ who: person({ phone }) }) });
    check('…nor through a login', logged.status === 403, logged.status);
    const un = await adm(demo, 'DELETE', `/fraud/blocks/${block?._id}`);
    const free = await tryPhone(phone);
    check('after unblocking they can order again', un.status === 200 && free.status === 201, { unblock: un.status, order: free.status, message: free.message });

    const byHand = newPhone();
    const add = await adm(demo, 'POST', '/fraud/blocks', { type: 'phone', value: `+880 ${byHand.slice(1, 5)}-${byHand.slice(5)}`, reason: 'Prank calls' });
    const stop = await tryPhone(byHand);
    check('a number can be blocked by hand, however it is typed', add.status < 300 && stop.status === 403, { add: add.status, order: stop.status });
    for (const value of ['', 'abc', '123']) {
        const r = await adm(demo, 'POST', '/fraud/blocks', { type: 'phone', value, reason: 'x' });
        check(`blocking "${value}" is refused`, refused(r, 400), r.status);
    }
    const ipOrder = await guest(demo);
    await judge(ipOrder.id, { verdict: 'fake', blockIp: true });
    const sameIp = await guestPost(demo, orderBody(), ipOrder.place);
    const otherIp = await guestPost(demo, orderBody());
    check('a blocked IP cannot order, another one can', sameIp.status === 403 && otherIp.status === 201, { same: sameIp.status, other: otherIp.status });

    const gone = await guest(demo);
    await adm(demo, 'PATCH', `/orders/admin/${gone.id}/status`, { status: 'delivered' });
    const f = await judge(gone.id, { verdict: 'fake' });
    check('calling a delivered order fake does not cancel it', f.status < 500 && (await orderInDb(gone.id)).status === 'delivered', (await orderInDb(gone.id)).status);
    const odd = await judge(gone.id, { verdict: 'maybe' });
    check('an unknown verdict is refused', refused(odd, 400), odd.status);
    for (const [name, route] of [['/fraud/customers', '/fraud/customers'], ['/fraud/lookup', `/fraud/lookup?q=${phone}`], ['/fraud/order/:id', `/fraud/order/${gone.id}`]]) {
        const r = await adm(demo, 'GET', route);
        check(`the old page still works: ${name}`, r.status === 200, r.message);
    }
});

test('refund and recheck', async () => {
    const refund = (o, body = { reason: 'Customer changed mind' }, server = live) => adm(server, 'POST', `/payments/admin/${o.txn}/refund`, body);
    const payState = async (o) => ({ txn: (await txnInDb(o.txn)).status, order: (await orderInDb(o.id)).paymentStatus });
    for (const method of ['sslcommerz', 'bkash']) {
        const o = await started(live, method);
        const payIt = () => (method === 'bkash' ? bkashBack(live, paymentIdOf(o.url), 'success') : sslBack(live, 'success', gateway.ssl.get(o.txn).records[0] || gateway.sslPay(o.txn)));
        await payIt();
        const bare = await refund(o, {});
        check(`${method}: a refund needs a reason`, refused(bare, 400) && (await txnInDb(o.txn)).status === 'success', bare.status);
        gateway.set = { refund: 'fail' };
        const no = await refund(o);
        gateway.reset();
        let s = await payState(o);
        check(`${method}: when the gateway says no, the payment stays paid`, (no.status >= 400 || no.data?.status !== 'refunded') && s.txn === 'success' && s.order === 'paid', { status: no.status, ...s });
        const n = gateway.refunds.length;
        const both = await Promise.all([refund(o), refund(o)]);
        const made = gateway.refunds.slice(n);
        check(`${method}: two clicks send the money back once, the full amount`, made.length === 1 && made[0].amount === o.total, { made, replies: both.map((r) => `${r.status} ${r.message}`) });
        const t = await txnInDb(o.txn);
        s = await payState(o);
        check(`${method}: the refund is on record`, s.txn === 'refunded' && s.order === 'refunded' && t.refund?.reason === 'Customer changed mind' && t.refund.amount === o.total && Boolean(t.refund.by?.name && t.refund.refId), { ...s, refund: t.refund });
        const again = await refund(o);
        check(`${method}: a second refund is refused`, refused(again) && gateway.refunds.length === n + 1, again.status);
        await payIt();
        s = await payState(o);
        check(`${method}: a late repeat of the success call does not make it paid again`, s.order === 'refunded' && s.txn === 'refunded', s);
        const list = await adm(live, 'GET', `/payments/admin/order/${o.id}`);
        check(`${method}: the admin sees the attempts, without the raw gateway answer`, list.data?.[0]?.status === 'refunded' && list.data[0].refund?.amount === o.total && !list.text.includes(SECRET_MARK), list.message);
    }
    for (const method of ['sslcommerz', 'bkash']) {
        const o = await started(live, method);
        await (method === 'bkash' ? bkashBack(live, paymentIdOf(o.url), 'success') : sslBack(live, 'success', gateway.sslPay(o.txn)));
        gateway.set = { refund: 'drop' };
        const lost = await refund(o);
        gateway.reset();
        const asked = gateway.refundAsked;
        const more = await refund(o);
        check(`${method}: a refund the gateway never answered is not called done, and cannot be sent again`, lost.status >= 500 && refused(more, 400) && gateway.refundAsked === asked && (await txnInDb(o.txn)).refund?.state === 'processing', { first: lost.status, again: more.status, txn: (await txnInDb(o.txn)).refund });
    }
    const open = await started(live, 'sslcommerz');
    check('an unpaid payment cannot be refunded', refused(await refund(open)));
    const d = await started(demo, 'bkash');
    await simulate(demo, d.txn, 'success');
    const calls = gateway.calls.length;
    const dr = await refund(d, undefined, demo);
    check('a demo refund only pretends', dr.status === 200 && (await txnInDb(d.txn)).status === 'refunded' && gateway.calls.length === calls, { status: dr.status, message: dr.message });

    const recheck = (o) => adm(live, 'POST', `/payments/admin/${o.txn}/recheck`, {});
    let o = await started(live, 'sslcommerz');
    let r = await recheck(o);
    await expectNotPaid('recheck of a payment nobody made leaves it unpaid', o);
    gateway.sslPay(o.txn, { status: 'FAILED' });
    gateway.sslPay(o.txn);
    r = await recheck(o);
    check('recheck finds an SSLCommerz payment whose callback never came', r.data?.status === 'success' && Boolean(r.data.message), r.data || r.message);
    await expectPaid('SSLCommerz recheck', o);
    await recheck(o);
    await expectPaid('SSLCommerz rechecked again', o);
    o = await started(live, 'sslcommerz');
    gateway.sslPay(o.txn, { amount: '1.00', currency_amount: '1.00' });
    await recheck(o);
    await expectNotPaid('recheck does not accept a wrong amount', o);

    o = await started(live, 'bkash');
    await recheck(o);
    await expectNotPaid('recheck of an open bKash payment leaves it unpaid', o);
    Object.assign(gateway.bkash.get(paymentIdOf(o.url)), { state: 'Completed', trxID: 'BKTRXLATE' });
    r = await recheck(o);
    check('recheck finds a bKash payment whose callback never came', r.data?.status === 'success', r.data || r.message);
    await expectPaid('bKash recheck', o);

    const cfg = await adm(live, 'GET', '/payments/admin/config');
    const cfg0 = await adm(demo, 'GET', '/payments/admin/config');
    const sslOf = (c) => (c.data?.gateways || []).find((g) => g.id === 'sslcommerz');
    const [ssl, ssl0] = [sslOf(cfg), sslOf(cfg0)];
    check('the set-up page says what is ready and what is missing', ssl?.configured === true && ssl.missing?.length === 0 && ssl0?.configured === false && ssl0.missing?.includes('SSLCZ_STORE_ID') && Object.keys(ssl.callbacks || {}).length > 0, { ssl, ssl0 });
    check('…and shows no key', cfg.status === 200 && !/flowtest_/.test(cfg.text));
});

test('payments nobody came back from', async () => {
    // The backend looks at open payments 30 seconds after it starts, then every ten minutes.
    const age = (o, minutes) => col('transactions').updateOne({ _id: new ObjectId(o.txn) }, { $set: { createdAt: new Date(Date.now() - minutes * 60e3), updatedAt: new Date(Date.now() - minutes * 60e3) } });
    const ssl = await started(live, 'sslcommerz');
    gateway.sslPay(ssl.txn);
    const bk = await started(live, 'bkash');
    Object.assign(gateway.bkash.get(paymentIdOf(bk.url)), { state: 'Completed', trxID: 'BKTRXSWEEP' });
    const left = await started(live, 'sslcommerz');
    const recent = await started(live, 'sslcommerz');
    const pretend = await started(demo, 'bkash');
    await Promise.all([age(ssl, 20), age(bk, 20), age(left, 90), age(recent, 20), age(pretend, 90)]);
    const fresh = await startBackend('restarted', KEYS);
    try {
        for (let i = 0; i < 50 && (await txnInDb(pretend.txn)).status === 'pending'; i++) await wait(1000);
        await wait(1500);
        await expectPaid('SSLCommerz, paid and then closed the browser', ssl);
        await expectPaid('bKash, paid and then closed the browser', bk);
        check('an attempt left open for over an hour is closed as not finished', (await txnInDb(left.txn)).status === 'cancelled' && (await orderInDb(left.id)).paymentStatus !== 'paid', (await txnInDb(left.txn)).status);
        check('…a demo one too', (await txnInDb(pretend.txn)).status === 'cancelled', (await txnInDb(pretend.txn)).status);
        check('a recent unpaid attempt stays open', (await txnInDb(recent.txn)).status === 'pending', (await txnInDb(recent.txn)).status);
    } finally {
        stopOne(fresh.child);
    }
});

/* ─── Run ─────────────────────────────────────────────────── */

async function dropDb() {
    if (mongoose.connection.name !== DB_NAME) throw new Error(`Refusing to drop ${mongoose.connection.name}`);
    await mongoose.connection.dropDatabase();
}

async function main() {
    // The pretend gateway's port doubles as a lock: two runs would share one database.
    await new Promise((resolve, reject) => {
        gatewayServer.once('error', () => reject(new Error('Port 5054 is in use — is this check already running?')));
        gatewayServer.listen(5054, resolve);
    });
    gateway.port = 5054;
    await mongoose.connect(DB_URL, { serverSelectionTimeoutMS: 5000 }).catch(() => { throw new Error('MongoDB is not running on localhost:27017'); });
    await dropDb();

    // The staff first, so the two backends do not both try to create them; and the marks
    // that tell the backend its sample data is already there.
    for (const role of ['superadmin', 'admin', 'manager', 'online_sales', 'agency', 'factory', 'user']) {
        tokens[role] = (await addUser(role, ['superadmin', 'admin'].includes(role) ? `${role}@gmail.com` : '')).token;
    }
    PRODUCT = await addProduct(1000000);
    await col('orders').insertMany(['KRM-D0001', 'KRM-B0001'].map((orderId) => ({
        orderId, user: new ObjectId(), items: [], shippingAddress: { fullName: 'Mark', phone: '', address: '' }, total: 0, status: 'delivered', createdAt: new Date(2020, 0, 1),
    })));

    siteUp = await fetch(`${WEBSITE}/api/catalogue-quote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"lines":[]}', signal: AbortSignal.timeout(60000) }).then((r) => r.ok).catch(() => false);

    console.log('Starting two copies of the backend…');
    demo = await startBackend('demo', {});
    live = await startBackend('gateway', KEYS);

    for (const g of groups) {
        if (ONLY && !g.name.toLowerCase().includes(ONLY)) continue;
        group = g.name;
        console.log(`\n── ${g.name} ──`);
        gateway.reset();
        try {
            await g.fn();
        } catch (e) {
            check(`this group could not finish: ${e.message}`, false, VERBOSE ? e.stack : undefined);
        }
        for (const s of [demo, live]) {
            if (s.blocked.size) check(`the ${s.name} backend only talks to the pretend gateways`, false, [...s.blocked]);
            s.blocked.clear();
            if (s.child.exitCode !== null) throw new Error(`The ${s.name} backend crashed during "${g.name}":\n${s.log.slice(-3000)}`);
        }
    }
}

let finishing = false;
async function finish(error) {
    if (finishing) return;
    finishing = true;
    if (error) {
        results.fail += 1;
        results.failed.push(error.message.split('\n')[0]);
        console.error(`\nSTOPPED: ${error.message}`);
    }
    stopAll();
    if (mongoose.connection.readyState === 1) await wait(300).then(dropDb).catch((e) => console.error(`Could not drop ${DB_NAME}: ${e.message}`));
    await mongoose.disconnect().catch(() => {});
    if (results.failed.length) console.log(`\nFailed:\n${results.failed.map((f) => `  - ${f}`).join('\n')}`);
    console.log(`\n${results.pass} passed, ${results.fail} failed, ${results.skip} skipped`);
    process.exit(results.fail ? 1 : 0);
}
process.on('SIGINT', () => finish(new Error('Interrupted')));
process.on('SIGTERM', () => finish(new Error('Interrupted')));
process.on('exit', stopAll);
main().then(() => finish(), finish);
