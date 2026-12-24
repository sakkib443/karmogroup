/**
 * Checks the whole order flow: checkout, prices and coupons, payment (demo, SSLCommerz, bKash),
 * refunds, the desk, the courier, the fake-order check, and that every admin page (Orders,
 * Dashboard, Analytics, Compare, Payments, Accounts) shows the same money as the orders
 * themselves. Run it after changing any of them, and after any change to how money is counted:
 *
 *   node scripts/check-order-flow.js            (from backend/; needs MongoDB on this PC)
 *   node scripts/check-order-flow.js bkash      (only the groups whose name has "bkash")
 *   FLOW_PART=1 node scripts/check-order-flow.js   (also 2 and 3: a third of the groups each, to run side by side)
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
 * Each backend it starts runs this same file in a thread of its own, with its own settings
 * (worker_threads: a thread has its own modules and its own process.env). There it first makes
 * sure that, whatever the code tries, a request can reach nothing but this PC: a forgotten
 * gateway address is then a failed check, never a call to the real one. Then it starts the server.
 */
const { Worker, isMainThread } = require('worker_threads');
if (!isMainThread) {
    const realFetch = globalThis.fetch;
    globalThis.fetch = (url, init) => {
        const host = new URL(typeof url === 'string' ? url : url.url || String(url)).hostname;
        if (['localhost', '127.0.0.1'].includes(host)) return realFetch(url, init);
        console.error(`[flow test] blocked a request to ${host}`);
        return Promise.reject(new Error(`blocked by the flow test: ${host}`));
    };
    require('ts-node/register/transpile-only');
    require(require('path').join(__dirname, '..', 'src', 'server.ts'));
    return;
}

const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');

const BACKEND = path.join(__dirname, '..');
const PART = Number(process.env.FLOW_PART) || 0;
const DB_NAME = `karmogroup_flowtest${PART || ''}`;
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
    courier: [], sfPayments: [], pathaoState: new Map(),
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
    // ── pretend couriers ──
    if (p.startsWith('/steadfast/')) {
        if (req.headers['api-key'] !== 'aud_key') return send({ status: 401, message: 'Unauthorized' }, 401);
        if (p.endsWith('/create_order')) {
            const id = 700000 + gateway.courier.length + 1;
            gateway.courier.push({ kind: 'steadfast', body: q, id });
            return send({ status: 200, message: 'Consignment has been created successfully.', consignment: { consignment_id: id, invoice: q.invoice, tracking_code: `SF${id}`, status: 'in_review', cod_amount: q.cod_amount } });
        }
        if (p.includes('/status_by_')) return send({ status: 200, delivery_status: 'in_review' });
        if (p.endsWith('/get_balance')) return send({ status: 200, current_balance: 0 });
        if (p.endsWith('/payments')) return send(gateway.sfPayments.map(({ consignments, ...x }) => x));
        const m = p.match(/\/payments\/(\d+)$/);
        if (m) { const pay = gateway.sfPayments.find((x) => String(x.id) === m[1]); return pay ? send(pay) : send({ message: 'not found' }, 404); }
    }
    if (p.startsWith('/pathao/')) {
        if (p.endsWith('/issue-token')) return send({ access_token: 'pathao-mock', token_type: 'Bearer', expires_in: 3600 });
        if (p.endsWith('/city-list')) return send({ data: { data: [{ city_id: 1, city_name: 'Dhaka' }, { city_id: 2, city_name: 'Chattogram' }] } });
        if (p.includes('/zone-list')) return send({ data: { data: [{ zone_id: 11, zone_name: 'Dhanmondi' }, { zone_id: 12, zone_name: 'Mirpur' }] } });
        const info = p.match(/\/orders\/([^/]+)\/info$/);
        if (info) return send({ data: { consignment_id: info[1], ...(gateway.pathaoState.get(info[1]) || { order_status: 'Pending' }) } });
        if (p.endsWith('/orders')) {
            const id = `PT${800000 + gateway.courier.length + 1}`;
            gateway.courier.push({ kind: 'pathao', body: q, id });
            return send({ data: { consignment_id: id, merchant_order_id: q.merchant_order_id, order_status: 'Pending', delivery_fee: 80 } });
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
let nextPort = 5055 + PART * 40;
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
    if (child.exitCode !== null) return;
    child.exitCode = 0;
    child.worker.terminate().catch(() => {});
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
        ...extra,
    });
    // The backend reads its files from backend/ (a thread shares the folder of the whole run).
    if (process.cwd() !== BACKEND) process.chdir(BACKEND);
    const worker = new Worker(__filename, { env, stdout: true, stderr: true });
    const child = { worker, exitCode: null, stdout: worker.stdout, stderr: worker.stderr };
    worker.on('exit', (code) => { if (child.exitCode === null) child.exitCode = code ?? 1; });
    worker.on('error', (e) => { server.log = (server.log + `\n${e?.stack || e}`).slice(-20000); });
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

async function addProduct(price = 900, over = {}) {
    const _id = new ObjectId();
    const now = new Date();
    await col('products').insertOne({
        _id, name: `Flow Test Cushion ${_id}`, slug: `flow-test-${_id}`, sku: `FLOW-${_id}`, description: 'Flow test', price, originalPrice: null, costPrice: 321,
        thumbnail: '/x.png', images: [], category: new ObjectId(), totalSold: 0, weight: '800 g', status: 'active', isDeleted: false, createdAt: now, updatedAt: now, ...over,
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
/** Pieces counted as sold. No stock is kept. */
const soldOf = async (id) => (await byId('products', id)).totalSold;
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
/** Turned back from the payment page and chose cash: now it is an order. */
const payCash = (server, o) => call(server, 'POST', '/payments/cash', { body: { orderId: o.id } });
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
    check('the total adds up', g.order.subtotal === 900 && g.order.shippingCost === 200 && g.order.total === 1100, { subtotal: g.order.subtotal, ship: g.order.shippingCost, total: g.order.total });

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
    check('delivery is the fixed price', g.order.shippingCost === 200 && g.order.total === want + g.order.shippingCost, g.order.shippingCost);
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
    check('two discount coupons together are refused', refused(await guestPost(demo, orderBody({ couponCodes: ['FLOWTEN', 'FLOWFIX'] })), 400));
    await compare('a minimum order of ৳5000, reached', ['FLOWMIN'], 6, 540);
    const ship = await compare('free delivery', ['FLOWSHIP'], 1, 0);
    check('free delivery costs nothing', ship.shippingCost === 0 && ship.total === 900, ship.shippingCost);
    for (const [code, why] of [['FLOWMIN', 'under the minimum order'], ['FLOWOLD', 'expired'], ['FLOWOFF', 'switched off'], ['FLOWNONE', 'that does not exist']]) {
        const v = await call(demo, 'POST', '/coupons/validate', { token, body: { code, orderAmount: 900, items: [{ product: PRODUCT, price: 900, quantity: 1 }] } });
        check(`a coupon ${why} is refused with a message`, refused(v, 400, 404) && Boolean(v.message), v.status);
        const o = await guestPost(demo, orderBody({ couponCodes: [code] }));
        check('…and an order with it is stopped with the reason', refused(o, 400, 404) && Boolean(o.message), { status: o.status, message: o.message });
    }
    const big = (await guest(demo, { couponCodes: ['FLOWBIG'] })).order;
    check('a coupon worth more than the order leaves only the delivery to pay', big.total === big.shippingCost && big.total >= 0, big.total);
    const same = (await guest(demo, { couponCodes: ['FLOWFIX', 'flowfix', ' FLOWFIX '] })).order;
    check('the same coupon three times counts once', same.discount === 150, same.discount);
    const rush = await Promise.all(Array.from({ length: 5 }, () => guestPost(demo, orderBody({ couponCodes: ['FLOWONE'] }))));
    const used = rush.filter((x) => x.data?.order?.discount > 0).length;
    check('a coupon for one use is used once, also with five orders at the same moment', used === 1, { orders: used });
    const odd = await addProduct(999);
    const bit = (await guest(demo, { items: [{ product: odd, quantity: 1 }], couponCodes: ['FLOWTEN'] })).order;
    check('a percentage never leaves paisa on the bill (10% of ৳999)', Number.isInteger(bit.total), { discount: bit.discount, total: bit.total });
    const paid = await started(live, 'bkash', { couponCodes: ['FLOWTEN'] });
    check('the gateway is asked for the total after the coupon', (await txnInDb(paid.txn)).amount === 1010 && paid.total === 1010, paid.total);
});

test('same checkout twice', async () => {
    const pid = await addProduct();
    const items = [{ product: pid, quantity: 1 }];
    const body = orderBody({ items });
    const place = newPlace();
    const one = await guestPost(demo, body, place);
    const two = await guestPost(demo, body, place);
    check('the same checkoutKey gives back the same order', one.status < 300 && two.status < 300 && one.data?.order?._id === two.data?.order?._id, { one: one.data?.order?.orderId, two: two.data?.order?.orderId || two.message });
    check('it is counted as sold once', await soldOf(pid) === 1, await soldOf(pid));

    const body2 = orderBody({ items });
    const many = await Promise.all(Array.from({ length: 5 }, () => guestPost(demo, body2)));
    const n = await col('orders').countDocuments({ 'shippingAddress.phone': body2.shippingAddress.phone });
    check('five clicks at the same moment make one order', n === 1, { orders: n, replies: many.map((r) => r.status) });
    check('all five clicks get that order back', many.every((r) => r.status < 300 && r.data?.order?._id === many[0].data?.order?._id), many.map((r) => `${r.status} ${r.data?.order?.orderId || r.message}`));
    check('counted once for the five', await soldOf(pid) === 2, await soldOf(pid));

    const u = await addUser('user');
    const body3 = orderBody();
    const post = (who) => call(demo, 'POST', '/orders', { token: who.token, body: body3, place: newPlace() });
    const x = await post(u);
    const y = await post(u);
    check('the same for a logged-in customer', x.data?._id && x.data._id === y.data?._id, { x: x.data?.orderId, y: y.data?.orderId || y.message });
    const z = await post(await addUser('user'));
    check("another customer's key does not show them the first one's order", !x.data || z.data?._id !== x.data._id, z.data?.orderId);
});

test('order numbers and sold counts under load', async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, () => guestPost(demo, orderBody())));
    const numbers = rs.map((r) => r.data?.order?.orderId);
    check('10 orders at the same moment all go through', rs.every((r) => r.status === 201), rs.filter((r) => r.status !== 201).map((r) => `${r.status} ${r.message}`));
    check('…with 10 different order numbers', new Set(numbers.filter(Boolean)).size === 10, numbers);
    // A count left over from when stock was kept: it stops nobody and is never touched.
    const last = await addProduct(900, { stock: 1 });
    const race = await Promise.all(Array.from({ length: 5 }, () => guestPost(demo, orderBody({ items: [{ product: last, quantity: 1 }] }))));
    const won = race.filter((r) => r.status === 201).length;
    const after = await byId('products', last);
    check('five orders for one product all go through, each counted once, no stock kept', won === 5 && after.totalSold === 5 && after.stock === 1, { orders: won, sold: after.totalSold, stock: after.stock });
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
    await payCash(demo, gone);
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
    await payCash(live, c);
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
    await payCash(demo, o);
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

test('incomplete orders', async () => {
    const track = (body) => call(demo, 'POST', '/checkouts/track', { body, place: newPlace() });
    const list = async (q = '') => (await adm(demo, 'GET', `/checkouts?${q}`)).data;
    const visitOf = (device, status = 'open') => col('checkoutvisits').findOne({ device, status });
    const staffSees = async (o) => {
        const all = await adm(demo, 'GET', '/orders/admin/all?limit=100');
        const open = await adm(demo, 'GET', `/orders/admin/${o.id}`);
        return all.text.includes(o.order.orderId) || open.status === 200;
    };
    const told = (id) => col('notifications').countDocuments({ type: { $in: ['new_order', 'order_placed'] }, 'meta.orderId': String(id) });
    const stats = async () => JSON.stringify((await adm(demo, 'GET', '/orders/admin/stats')).data);

    // Went to the payment page and closed it.
    const pid = await addProduct();
    const items = [{ product: pid, quantity: 3 }];
    const before = await stats();
    const o = await started(demo, 'sslcommerz', { items });
    await wait(300);
    const raw = await orderInDb(o.id);
    check('going to the payment page is not an order', raw.status === 'incomplete' && raw.paymentStatus === 'pending', raw.status);
    check('…staff do not get it as an order', !(await staffSees(o)));
    check('…nobody is told "order placed"', await told(o.id) === 0, await told(o.id));
    check('…nothing is counted as sold', await soldOf(pid) === 0, await soldOf(pid));
    check('…no count on the dashboard moves', await stats() === before);
    check('…it is not in the customer\'s orders', !(await call(demo, 'GET', '/orders/my', { token: o.token })).text.includes(o.order.orderId) && (await call(demo, 'GET', `/orders/${o.id}`, { token: o.token })).status === 404);
    check('…and cannot be tracked', (await call(demo, 'GET', `/orders/track/${o.order.orderId}`)).status === 404);
    const moved = [];
    for (const [m, route, body] of [['PATCH', 'status', { status: 'confirmed' }], ['PATCH', 'payment', { paymentStatus: 'paid' }]]) moved.push((await adm(demo, m, `/orders/admin/${o.id}/${route}`, body)).status);
    check('…and staff cannot confirm it or mark it paid', moved.every((x) => x === 404) && (await orderInDb(o.id)).status === 'incomplete', moved);
    let l = await list(`search=${o.order.orderId}`);
    check('it is on the Incomplete orders page, with who and what', l.list.length === 1 && l.list[0].stage === 'payment' && l.list[0].phone === o.body.shippingAddress.phone && l.list[0].items[0].quantity === 3 && l.counts.payment.n === 1, l.list[0]);

    // Cancel, fail, look again: still nothing.
    await simulate(demo, o.txn, 'cancel');
    const again = await call(demo, 'POST', `/payments/${o.txn}/retry`, { body: { method: 'bkash' } });
    await simulate(demo, again.data.transactionId, 'fail');
    await call(demo, 'GET', `/payments/verify/${again.data.transactionId}`);
    const v = await visitOf(o.body.device);
    check('cancelled, then failed with bKash: still not an order', (await orderInDb(o.id)).status === 'incomplete' && await told(o.id) === 0);
    check('…two trips to the payment page are counted, with what happened', v.payVisits === 2 && ['payment', 'left', 'payment', 'failed'].join() === v.events.map((e) => e.type).join(), { n: v.payVisits, events: v.events.map((e) => e.type) });

    // Pays at last, with four confirmations at once.
    const third = await call(demo, 'POST', `/payments/${o.txn}/retry`, { body: { method: 'sslcommerz' } });
    await Promise.all([1, 2, 3, 4].map(() => simulate(demo, third.data.transactionId, 'success')));
    await expectPaid('paid at the third try', { ...o, txn: third.data.transactionId });
    const placed = await orderInDb(o.id);
    check('…now it is an order, once', placed.status === 'pending' && await staffSees(o) && await soldOf(pid) === 3, { status: placed.status, sold: await soldOf(pid) });
    const n = await told(o.id);
    const staff = await col('users').countDocuments({ role: { $in: ['superadmin', 'admin', 'manager', 'agency'] } });
    check('…the customer and the staff are told once', n === staff + 1, { told: n, expected: staff + 1 });
    check('…and it leaves the incomplete list as "came back"', (await list(`search=${o.order.orderId}`)).list.length === 0 && (await list(`tab=recovered&search=${o.order.orderId}`)).list.length === 1);

    // Cash instead, from the page after the payment, pressed three times.
    const k = await started(demo, 'bkash', { items });
    await Promise.all([1, 2, 3].map(() => payCash(demo, k)));
    await wait(200);
    const kd = await orderInDb(k.id);
    check('cash on delivery instead places it once', kd.status === 'pending' && kd.paymentMethod === 'cod' && kd.paymentStatus === 'pending' && await soldOf(pid) === 6, { status: kd.status, method: kd.paymentMethod, sold: await soldOf(pid) });

    // Back to the checkout, same bag, now cash.
    const b = await started(demo, 'sslcommerz', { items });
    const resend = await call(demo, 'POST', '/orders', { token: b.token, body: { ...b.body, paymentMethod: 'cod' }, place: b.place });
    check('back to the checkout with cash: the same order, placed', resend.status === 201 && resend.data?._id === b.id && resend.data.status === 'pending' && await soldOf(pid) === 9, { status: resend.data?.status || resend.message, sold: await soldOf(pid) });

    // A coupon for one use is not used up by someone who left.
    await col('coupons').updateOne({ code: 'FLOWTEN' }, { $set: { usedCount: 0 } });
    const cp = await started(demo, 'bkash', { couponCodes: ['FLOWTEN'] });
    const used = async () => (await col('coupons').findOne({ code: 'FLOWTEN' }))?.usedCount;
    const held = await used();
    await simulate(demo, cp.txn, 'success');
    check('a coupon counts as used only when the order is placed', held === 0 && await used() === 1, { held, after: await used() });

    // Typed and left.
    const device = randomUUID();
    const who = person();
    const bag = { items: [{ name: 'Flow cushion', quantity: 2, price: 900 }], total: 2000, method: 'cod' };
    await track({ type: 'visit', device, ...bag });
    check('only opened the checkout', (await visitOf(device)).stage === 'opened');
    await track({ type: 'details', device, name: who.fullName, phone: who.phone.slice(0, 6), ...bag });
    check('half a phone number is not kept as a number', (await visitOf(device)).phone === '' && (await visitOf(device)).stage === 'details');
    await Promise.all([1, 2, 3].map(() => track({ type: 'details', device, name: who.fullName, phone: who.phone, city: 'Dhaka', ...bag })));
    await track({ type: 'visit', device, ...bag });
    check('a refresh is not a second visit', (await visitOf(device)).visits === 1);
    await col('checkoutvisits').updateOne({ device, status: 'open' }, { $set: { lastAt: new Date(Date.now() - 3600e3) } });
    await track({ type: 'visit', device, ...bag });
    const t = await visitOf(device);
    check('coming back an hour later is', t.visits === 2 && t.phone === who.phone && t.items.length === 1, { visits: t.visits, phone: t.phone });
    check('one browser has one row', await col('checkoutvisits').countDocuments({ device }) === 1);
    const f = await call(demo, 'PATCH', `/checkouts/${t._id}/follow`, { token: tokens.online_sales, body: { state: 'called', note: 'Will order tomorrow' } });
    l = await list(`search=${who.phone}&follow=called`);
    check('staff write down the call', f.status === 200 && l.list[0]?.followUp?.note === 'Will order tomorrow' && l.list[0].followUp.by?.role === 'online_sales', f.message);
    const byPhone = await guest(demo, { who });
    check('ordering later with that number closes it', (await visitOf(device, 'ordered'))?.orderedNo === byPhone.order.orderId);

    // Staff place it on the phone.
    const s2 = await started(demo, 'sslcommerz', { items });
    const sv = await visitOf(s2.body.device);
    const made = await Promise.all([1, 2].map(() => adm(demo, 'POST', `/checkouts/${sv._id}/order`)));
    const sd = await orderInDb(s2.id);
    check('staff place it on the phone, once, to be paid on delivery', made.filter((x) => x.status === 200).length === 1 && sd.status === 'pending' && sd.paymentMethod === 'cod' && sd.timeline.some((x) => x.by?.role === 'admin') && await soldOf(pid) === 12, { made: made.map((x) => x.message), sold: await soldOf(pid) });

    check('…and it counts as came back', (await list(`tab=recovered&search=${s2.order.orderId}`)).list.length === 1);
    for (const role of ['agency', 'factory', 'user']) check(`${role} cannot open the page`, (await call(demo, 'GET', '/checkouts', { token: tokens[role] })).status === 403);
    check('nor can a stranger', (await call(demo, 'GET', '/checkouts')).status === 401);
    check('a strange report is refused', refused(await track({ type: 'visit', device: { $ne: '' } }), 400));

    // A real order still goes straight through.
    const cod = await guest(demo, { items });
    await wait(200);
    check('cash on delivery is an order at once', cod.order.status === 'pending' && await told(cod.id) === staff + 1 && await soldOf(pid) === 15);

    // The old checks that a payment left open is closed: it must not become an order.
    const p3 = await started(live, 'sslcommerz');
    await sslBack(live, 'cancel', { tran_id: p3.txn });
    check('SSLCommerz cancelled: not an order', (await orderInDb(p3.id)).status === 'incomplete');
    await sslBack(live, 'ipn', gateway.sslPay(p3.txn));
    check('…and when the money does come after all, it is placed', (await orderInDb(p3.id)).status === 'pending' && (await orderInDb(p3.id)).paymentStatus === 'paid');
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

test('cancelling takes the goods off the sold count', async () => {
    const pid = await addProduct();
    const items = [{ product: pid, quantity: 3 }];
    const staffMove = (id, body) => adm(demo, 'PATCH', `/orders/admin/${id}/status`, body);
    let o = await guest(demo, { items });
    check('ordering counts 3 as sold', await soldOf(pid) === 3, await soldOf(pid));
    await Promise.all([1, 2, 3].map(() => call(demo, 'PATCH', `/orders/${o.id}/cancel`, { token: o.token })));
    check('the customer cancels (three clicks) → 3 come off, once', await soldOf(pid) === 0 && (await orderInDb(o.id)).status === 'cancelled', await soldOf(pid));
    const pid2 = await addProduct();
    o = await guest(demo, { items: [{ product: pid2, quantity: 3 }] });
    const bare = await staffMove(o.id, { status: 'cancelled' });
    check('staff must say why they cancel', refused(bare, 400), bare.status);
    const both = await Promise.all([1, 2].map(() => staffMove(o.id, { status: 'cancelled', note: 'Customer changed mind' })));
    check('staff cancel (two clicks) → 3 come off, once', await soldOf(pid2) === 0, { sold: await soldOf(pid2), replies: both.map((r) => r.status) });
    const pid3 = await addProduct();
    o = await guest(demo, { items: [{ product: pid3, quantity: 3 }] });
    await staffMove(o.id, { status: 'confirmed' });
    const late = await call(demo, 'PATCH', `/orders/${o.id}/cancel`, { token: o.token });
    check('the customer cannot cancel after it is confirmed', refused(late, 400) && await soldOf(pid3) === 3, late.status);
});

test('goods sent, back and refunded: who did it, and the money', async () => {
    const as = (role, method, route, body) => call(demo, method, route, { token: tokens[role], body });
    const buyer = await addUser('user');
    const pid = await addProduct();
    /** An order of 3 pieces, delivered. */
    const sold = async () => {
        const r = await call(demo, 'POST', '/orders', { token: buyer.token, body: orderBody({ items: [{ product: pid, quantity: 3 }] }), place: newPlace() });
        const id = r.data?._id;
        for (const s of ['confirmed', 'shipped', 'delivered']) await adm(demo, 'PATCH', `/orders/admin/${id}/status`, { status: s });
        return orderInDb(id);
    };
    const ask = (o, quantity) => call(demo, 'POST', '/returns', { token: buyer.token, body: { orderId: String(o._id), items: [{ item: String(o.items[0]._id), quantity }], reason: 'damaged' } });
    const line = (o, status) => o.timeline.filter((t) => t.status === status);

    let o = await sold();
    const total = o.total;
    check('delivered and paid', o.status === 'delivered' && o.paymentStatus === 'paid' && await soldOf(pid) === 3, { status: o.status, pay: o.paymentStatus });
    let req = await ask(o, 1);
    check('one of three pieces is asked back, for its own price', req.status === 201 && req.data?.refundAmount === 900, req.data?.refundAmount ?? req.message);
    let r = await as('online_sales', 'PATCH', `/returns/admin/${req.data?._id}/approve`, { note: 'Came by hand' });
    o = await orderInDb(o._id);
    let back = line(o, 'part_returned');
    check('it came back: who took it, how many, what it was sold for', r.status === 200 && back.length === 1 && back[0].by?.name && back[0].by.role === 'online_sales' && back[0].pieces === 1 && back[0].amount === 900, back[0] || r.message);
    check('…and one piece is off the sold count', o.items[0].returnedQty === 1 && await soldOf(pid) === 2, await soldOf(pid));
    r = await as('online_sales', 'PATCH', `/returns/admin/${req.data?._id}/refund`, {});
    check('online sales cannot give money back', refused(r, 403), r.status);
    const twice = await Promise.all([1, 2].map(() => as('admin', 'PATCH', `/returns/admin/${req.data?._id}/refund`, {})));
    o = await orderInDb(o._id);
    back = line(o, 'part_refunded');
    check('the money is given back once, with who and how much', twice.filter((x) => x.status === 200).length === 1 && back.length === 1 && back[0].by?.role === 'admin' && back[0].amount === 900 && o.returnedAmount === 900 && o.status === 'delivered', { back, returned: o.returnedAmount });
    let seen = (await adm(demo, 'GET', `/orders/admin/${o._id}`)).data;
    check('received is less by it, nothing is due', seen?.received === total - 900 && seen?.due === 0, { received: seen?.received, due: seen?.due });

    const list = async (q = '', role = 'admin') => { const x = await as(role, 'GET', `/orders/admin/movements?limit=100&search=${o.orderId}${q}`); return { status: x.status, ...(x.data || {}), meta: x.json?.meta }; };
    let m = await list();
    check('the list shows sent, back and refunded, newest first', m.rows?.map((x) => x.kind).join() === 'refunded,returned,sent' && m.rows.every((x) => x.by?.name), m.rows?.map((x) => [x.kind, x.by?.name, x.amount]));
    check('…with the money of each', m.totals?.sent.amount === total && m.totals.sent.pieces === 3 && m.totals.returned.amount === 900 && m.totals.returned.pieces === 1 && m.totals.refunded.amount === 900, m.totals);
    const only = await list('&kind=returned');
    check('…only what came back', only.rows?.length === 1 && only.meta?.total === 1 && only.totals.sent.lines === 1, only.meta);
    const admin = m.staff?.find((x) => m.rows.find((y) => y.kind === 'refunded').by.name === x.name);
    const mine = await list(`&by=${admin?.id}`);
    check('…only one person\'s', mine.rows?.length === 2 && !mine.rows.some((x) => x.kind === 'returned'), mine.rows?.map((x) => x.kind));
    const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);
    check('…only some days', (await list(`&from=${today}&to=${today}`)).rows?.length === 3 && (await list('&from=2020-01-01&to=2020-01-31')).rows?.length === 0);
    check('…odd dates and names do no harm', (await list('&from=x&to[$ne]=1&by=zz&kind=toString')).rows?.length === 3);
    check('agency, factory and customers cannot open it', refused(await as('agency', 'GET', '/orders/admin/movements'), 403) && refused(await as('factory', 'GET', '/orders/admin/movements'), 403) && refused(await call(demo, 'GET', '/orders/admin/movements', { token: buyer.token }), 403));
    check('the customer does not see who or how staff wrote it', !/"by"|"pieces"/.test((await call(demo, 'GET', `/orders/${o._id}`, { token: buyer.token })).text));

    req = await ask(o, 2);
    await as('admin', 'PATCH', `/returns/admin/${req.data?._id}/approve`, {});
    o = await orderInDb(o._id);
    back = line(o, 'returned');
    check('the rest comes back: the order is returned, 2 pieces, by whom', o.status === 'returned' && back.length === 1 && back[0].pieces === 2 && back[0].amount === 1800 && back[0].by?.role === 'admin' && await soldOf(pid) === 0, { status: o.status, back, sold: await soldOf(pid) });
    r = await as('admin', 'PATCH', `/returns/admin/${req.data?._id}/refund`, {});
    o = await orderInDb(o._id);
    back = line(o, 'refunded');
    m = await list();
    check('its money too, with who', o.status === 'refunded' && back[0]?.by?.role === 'admin' && back[0].amount > 0, { status: o.status, back, message: r.message });
    check('all given back is never more than came in', m.totals?.refunded.amount <= total && m.totals.returned.pieces === 3, m.totals);

    r = await adm(demo, 'POST', '/orders/admin', { items: [{ product: pid, name: 'Flow Test Cushion', price: 900, quantity: 2 }], shippingAddress: person(), paymentMethod: 'cod' });
    check('an order taken at the desk is counted as sold too', r.status < 300 && await soldOf(pid) === 2, { sold: await soldOf(pid), message: r.message });

    // Less money came in than the goods are worth: what is still due goes down by the goods, not by the money.
    o = await sold();
    await col('orders').updateOne({ _id: o._id }, { $set: { paymentStatus: 'pending', courierCollected: 500 }, $unset: { paidAt: 1 } });
    req = await ask(o, 1);
    check('no more is given back than came in', req.data?.refundAmount === 500, req.data?.refundAmount ?? req.message);
    await as('admin', 'PATCH', `/returns/admin/${req.data?._id}/approve`, {});
    await as('admin', 'PATCH', `/returns/admin/${req.data?._id}/refund`, {});
    o = await orderInDb(o._id);
    seen = (await adm(demo, 'GET', `/orders/admin/${o._id}`)).data;
    check('due is the two pieces he kept and the delivery', o.returnedAmount === 900 && line(o, 'part_refunded')[0]?.amount === 500 && seen?.due === o.total - 900 && seen?.received === 0, { total: o.total, returned: o.returnedAmount, due: seen?.due, received: seen?.received });
});

test('a refused guest order leaves nothing behind', async () => {
    for (const [why, bad] of [
        ['a changed price', { items: [{ product: 'king', division: 'mattress', dims: { width: 60, length: 78, height: 8 }, name: 'King', price: 1, quantity: 1, size: 'x' }] }],
        ['an unknown product', { items: [{ product: String(new ObjectId()), quantity: 1 }] }],
        ['a product marked not available', { items: [{ product: await addProduct(900, { status: 'out-of-stock' }), quantity: 1 }] }],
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

    const before = await soldOf(PRODUCT);
    let v = await judge(target.id, { verdict: 'genuine', note: 'Called, real' });
    check('"genuine" is kept with who said so', v.data?.risk?.verdict === 'genuine' && v.data.risk.verdictBy?.name && v.data.risk.verdictNote === 'Called, real' && v.data.status === 'pending', v.data?.risk || v.message);
    check('…and it leaves the review list', !(await inTab('review')) && await inTab('genuine'));
    v = await adm(demo, 'POST', `/fraud/orders/${target.id}/recheck`, {});
    check('working it out again keeps the verdict', v.data?.risk?.verdict === 'genuine', v.data?.risk || v.message);
    v = await judge(target.id, { verdict: '' });
    check('a verdict can be taken back', v.status === 200 && !v.data?.risk?.verdict && await inTab('review'), v.data?.risk || v.message);
    v = await judge(target.id, { verdict: 'fake', note: 'Never picks up', blockPhone: true });
    check('"fake" cancels the order', v.data?.status === 'cancelled' && v.data?.risk?.verdict === 'fake', { status: v.data?.status, message: v.message });
    check('…and takes the goods off the sold count', await soldOf(PRODUCT) === before - 2, { before, after: await soldOf(PRODUCT) });
    const seen = [await call(demo, 'GET', `/orders/${target.id}`, { token: target.token }), await call(demo, 'GET', `/orders/track/${target.order.orderId}`)];
    check('the customer sees it cancelled, but not that we called it fake', seen.every((x) => x.data?.status === 'cancelled' && !/fake|fraud|picks up/i.test(x.text)), seen.map((x) => (x.text.match(/.{0,40}(fake|fraud|picks up).{0,40}/i) || [x.status])[0]));
    const v2 = await judge(target.id, { verdict: 'fake' });
    check('…once, also when said twice', v2.status < 500 && await soldOf(PRODUCT) === before - 2, v2.status);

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
        for (const t of [0,2,6,12]) { await wait(t*1000); console.log('T',t,(await txnInDb(ssl.txn)).status,(await txnInDb(bk.txn)).status); }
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


/* ═══ Normal orders end to end (prices, coupons, payment, desk, courier), then every page's money side by side ═══ */
const AUD = { rows: [], notes: [], dump: {} };
const say = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); AUD.notes.push(s); console.log(`NOTE  ${s}`); };

test('the same money on every page', async () => {
    const day = 864e5;
    const aud = await startBackend('audit', {
        ...KEYS, ORDERS_PER_IP_HOUR: '500',
        STEADFAST_API_KEY: 'aud_key', STEADFAST_SECRET_KEY: 'aud_secret', STEADFAST_BASE_URL: `http://localhost:${gateway.port}/steadfast`, STEADFAST_WEBHOOK_SECRET: 'aud-hook',
        PATHAO_BASE_URL: `http://localhost:${gateway.port}/pathao`, PATHAO_CLIENT_ID: 'aud', PATHAO_CLIENT_SECRET: 'aud', PATHAO_USERNAME: 'aud', PATHAO_PASSWORD: 'aud', PATHAO_STORE_ID: '7',
    });
    // Every page is compared with the orders themselves, so this group starts with none (the groups before it left theirs).
    for (const name of ['orders', 'transactions', 'courierpayouts', 'returnrequests', 'moneyentries', 'balancechecks', 'vendorpayments']) await col(name).deleteMany({});
    tokens.accounts = (await addUser('accounts')).token;
    const S = (method, route, body) => call(aud, method, route, { token: tokens.superadmin, body });
    const A = (method, route, body) => call(aud, method, route, { token: tokens.admin, body });
    const as = (role, method, route, body) => call(aud, method, route, { token: tokens[role], body });
    const move = async (id, status, note) => { const r = await A('PATCH', `/orders/admin/${id}/status`, { status, note }); if (r.status !== 200) say(`move ${status} failed`, r.status, r.message); return r; };

    // ── Products ──
    const cat = new ObjectId();
    await col('categories').insertOne({ _id: cat, name: 'Audit Cat', slug: 'audit-cat', isActive: true, isDeleted: false, createdAt: new Date(), updatedAt: new Date() });
    const P1 = await addProduct(900, { name: 'A1 Plain 900', category: cat, costPrice: 400 });
    const P2 = await addProduct(1500, { name: 'A2 Offer 1500 (MRP 2000)', originalPrice: 2000, category: cat, costPrice: 700 });                       // offer always on
    const P3 = await addProduct(700, { name: 'A3 Ended offer 700 (MRP 1000)', originalPrice: 1000, offerStartDate: new Date(Date.now() - 9 * day), offerEndDate: new Date(Date.now() - day), category: cat, costPrice: 300 });
    const P4 = await addProduct(1000, {
        name: 'A4 Variants', category: cat, costPrice: 350,
        variants: [
            { _id: new ObjectId(), color: 'Red', size: 'Small', price: 1000, originalPrice: 0, sku: 'A4-RS', images: [] },
            { _id: new ObjectId(), color: 'Red', size: 'Large', price: 1800, originalPrice: 2200, sku: 'A4-RL', images: [] },
            { _id: new ObjectId(), color: 'Blue', size: 'Large', price: 2500, originalPrice: 0, sku: 'A4-BL', images: [] },
        ],
    });
    const P5 = await addProduct(600, { name: 'A5 Future offer 600 (MRP 800)', originalPrice: 800, offerStartDate: new Date(Date.now() + 2 * day), offerEndDate: new Date(Date.now() + 9 * day), category: cat });
    const addCoupon = (code, over) => col('coupons').insertOne({
        code, description: '', discountType: 'percentage', discountValue: 10, maxDiscount: null, minOrderAmount: 0, usageLimit: null, usedCount: 0, isActive: true,
        applicableTo: 'all', specificProducts: [], specificCategories: [], expiresAt: new Date(Date.now() + 30 * day), createdAt: new Date(), updatedAt: new Date(), ...over,
    });
    await addCoupon('AUD10', {});
    await addCoupon('AUDFIX', { discountType: 'fixed', discountValue: 250 });
    await addCoupon('AUDSHIP', { discountType: 'free_shipping', discountValue: 0 });
    await addCoupon('AUDCAP', { discountValue: 50, maxDiscount: 300 });

    const expect = (label, got, want) => check(`${label}: ${JSON.stringify(want)}`, JSON.stringify(got) === JSON.stringify(want), got);
    const money = (o) => ({ sub: o.subtotal, disc: o.discount, ship: o.shippingCost, total: o.total });

    // ═══ 1. Prices at checkout ═══
    console.log('\n   · prices');
    let g = await guest(aud, { items: [{ product: P1, quantity: 1 }] });
    expect('plain product, inside Dhaka', money(g.order), { sub: 900, disc: 0, ship: 200, total: 1100 });
    const oCodSteadfast = g;
    g = await guest(aud, { items: [{ product: P2, quantity: 2 }], who: person({ city: 'Chattogram' }), deliveryArea: 'outside_dhaka' });
    expect('offer price 1500 (MRP 2000) x2, outside Dhaka', money(g.order), { sub: 3000, disc: 0, ship: 500, total: 3500 });
    const oOfferOutside = g;
    g = await guest(aud, { items: [{ product: P3, quantity: 1 }] });
    expect('offer ENDED yesterday: regular price 1000 is charged, not 700', money(g.order), { sub: 1000, disc: 0, ship: 200, total: 1200 });
    const oEnded = g;
    g = await guest(aud, { items: [{ product: P5, quantity: 1 }] });
    expect('offer starts in 2 days: regular price 800 is charged, not 600', money(g.order), { sub: 800, disc: 0, ship: 200, total: 1000 });
    const oFuture = g;
    g = await guest(aud, { items: [{ product: P4, quantity: 1, color: 'Red', size: 'Large' }, { product: P4, quantity: 2, color: 'Blue', size: 'Large' }] });
    expect('variants: Red/Large 1800 + 2 x Blue/Large 2500', money(g.order), { sub: 6800, disc: 0, ship: 200, total: 7000 });
    const oVariants = g;
    let r = await guestPost(aud, orderBody({ items: [{ product: P4, quantity: 1 }] }));
    check('a variant product without colour/size is refused', refused(r, 400), { status: r.status, sub: r.data?.order?.subtotal });
    r = await guestPost(aud, orderBody({ items: [{ product: P4, quantity: 1, color: 'Blue', size: 'Large', price: 1000 }] }));
    check('the dear variant (2500) with the cheap variant\'s price (1000) in the request is refused or charged 2500', refused(r) || r.data?.order?.subtotal === 2500, { status: r.status, sub: r.data?.order?.subtotal });
    r = await guestPost(aud, orderBody({ items: [{ product: P4, quantity: 1, color: 'Green', size: 'Huge' }] }));
    check('a variant that does not exist is refused', refused(r, 400), r.status);
    r = await guestPost(aud, orderBody({ items: [{ product: P3, quantity: 1, price: 700 }] }));
    check('the ended offer price (700) sent from an old cart is refused, not honoured', refused(r, 400) || r.data?.order?.subtotal === 1000, { status: r.status, sub: r.data?.order?.subtotal, msg: r.message });

    // ═══ 2. Coupons ═══
    console.log('\n   · coupons');
    g = await guest(aud, { items: [{ product: P1, quantity: 2 }], couponCodes: ['AUD10'] });
    expect('10% coupon on 2 x 900', money(g.order), { sub: 1800, disc: 180, ship: 200, total: 1820 });
    const oCoupon10 = g;
    g = await guest(aud, { items: [{ product: P2, quantity: 1 }], couponCodes: ['AUDFIX'] });
    expect('fixed 250 coupon on the offer price 1500', money(g.order), { sub: 1500, disc: 250, ship: 200, total: 1450 });
    const oCouponFix = g;
    g = await guest(aud, { items: [{ product: P1, quantity: 1 }], couponCodes: ['AUDSHIP'] });
    expect('free delivery coupon', money(g.order), { sub: 900, disc: 0, ship: 0, total: 900 });
    const oFreeShip = g;
    g = await guest(aud, { items: [{ product: P4, quantity: 1, color: 'Blue', size: 'Large' }], couponCodes: ['AUDCAP'] });
    expect('50% capped at 300 on 2500', money(g.order), { sub: 2500, disc: 300, ship: 200, total: 2400 });
    const oCap = g;
    g = await guest(aud, { items: [{ product: P1, quantity: 1 }], couponCodes: ['AUD10', 'AUDSHIP'] });
    expect('10% + free delivery together', money(g.order), { sub: 900, disc: 90, ship: 0, total: 810 });
    const oBoth = g;

    // ═══ 3. Catalogue (size priced) ═══
    console.log('\n   · mattress and foam by size');
    let oMattress = null;
    if (siteUp) {
        const lines = [
            { slug: 'king', division: 'mattress', dims: { width: 60, length: 78, height: 8 } },
            { slug: 'king', division: 'mattress', dims: { width: 72, length: 84, height: 10 } },
            { slug: 'poly', division: 'foam', dims: { width: 72, length: 80, height: 4 } },
        ];
        const quotes = (await (await fetch(`${WEBSITE}/api/catalogue-quote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) })).json()).lines;
        say('website prices', quotes.map((q) => `${q.name} ${JSON.stringify(q.dims || q.size)} = ${q.unit} (MRP ${q.mrp})`));
        check('a bigger mattress costs more than a smaller one', quotes[1].unit > quotes[0].unit, quotes.map((q) => q.unit));
        const items = lines.map((l, i) => ({ product: l.slug, division: l.division, dims: l.dims, name: quotes[i].name, price: quotes[i].unit, quantity: 1, size: 'x' }));
        g = await guest(aud, { items: [items[0], items[2]] });
        check('mattress + foam are charged at the website price for their size', g.order.subtotal === quotes[0].unit + quotes[2].unit, { got: g.order.subtotal, want: quotes[0].unit + quotes[2].unit });
        say('mattress + foam order', money(g.order), 'freeReason', g.order.shippingFreeReason);
        oMattress = g;
        r = await guestPost(aud, orderBody({ items: [{ ...items[1], price: quotes[0].unit }] }));
        check('the big mattress with the small one\'s price is refused', refused(r, 400, 409), { status: r.status, sub: r.data?.order?.subtotal });
        r = await guestPost(aud, orderBody({ items: [{ ...items[1], price: undefined }] }));
        check('the big mattress with no price in the request is charged the website price', r.data?.order?.subtotal === quotes[1].unit || refused(r), { status: r.status, sub: r.data?.order?.subtotal, want: quotes[1].unit });
        r = await guestPost(aud, orderBody({ items: [{ ...items[0], dims: { width: 1, length: 1, height: 1 }, price: 5 }] }));
        check('a 1x1x1 inch "mattress" for ৳5 is refused', refused(r), { status: r.status, sub: r.data?.order?.subtotal, msg: r.message });
        r = await guestPost(aud, orderBody({ items: [{ ...items[0], dims: { width: -60, length: 78, height: 8 } }] }));
        check('a negative size is refused', refused(r), { status: r.status, sub: r.data?.order?.subtotal });
    } else skip('mattress and foam', 'website is not up');

    // ═══ 4. Changing the request by hand ═══
    console.log('\n   · tampering');
    const tamper = async (label, over, want) => {
        const x = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: 1 }], ...over }));
        const o = x.data?.order;
        const inDb = o ? await orderInDb(o._id) : null;
        const got = inDb ? { ...money(inDb), pay: inDb.paymentStatus, status: inDb.status, adv: inDb.advancePaid || 0 } : { refused: x.status };
        check(`${label}`, x.status >= 400 || JSON.stringify(got) === JSON.stringify(want), { got, msg: x.message });
        return { x, inDb };
    };
    const base = { sub: 900, disc: 0, ship: 200, total: 1100, pay: 'pending', status: 'pending', adv: 0 };
    await tamper('total / subtotal / shippingCost / discount typed into the request are ignored', { total: 1, subtotal: 1, shippingCost: 0, discount: 899, shipping: { mode: 'custom', amount: 0 } }, base);
    await tamper('paymentStatus paid / advancePaid / status delivered in the request are ignored', { paymentStatus: 'paid', advancePaid: 1000, status: 'delivered', paidAt: new Date(), courierCollected: 1100, demoPayment: true, source: 'manual' }, base);
    await tamper('item total / originalPrice / cost in the request are ignored', { items: [{ product: P1, quantity: 1, total: 1, originalPrice: 1, cost: 1, discount: 800 }] }, base);
    r = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: -3 }] }));
    check('a negative quantity is refused', refused(r, 400), { status: r.status, total: r.data?.order?.total });
    r = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: 1 }, { product: P1, quantity: -1 }] }));
    check('one good line and one negative line is refused', refused(r, 400), { status: r.status, total: r.data?.order?.total });
    r = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: 100000000 }] }));
    say('quantity 100,000,000 →', r.status, r.message || '', r.data?.order ? money(r.data.order) : '');
    r = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: '2' }] }));
    say('quantity as text "2" →', r.status, r.data?.order ? money(r.data.order) : r.message);
    const far = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: 1 }], who: person({ city: 'Chattogram', area: 'Agrabad' }), deliveryArea: 'inside_dhaka' }));
    check('city Chattogram but "inside Dhaka" ticked: the outside charge (500) is taken', far.data?.order?.shippingCost === 500, { ship: far.data?.order?.shippingCost, status: far.status });
    const lie = await guestPost(aud, orderBody({ items: [{ product: P1, quantity: 1 }], who: person({ city: 'Dhaka', area: 'Agrabad', address: 'House 4, Agrabad, Chattogram' }), deliveryArea: 'inside_dhaka' }));
    say('city typed "Dhaka" with a Chattogram address → delivery', lie.data?.order?.shippingCost, '(the server can only read the city field)');
    const hidden = await addProduct(500, { name: 'A9 draft', status: 'draft' });
    r = await guestPost(aud, orderBody({ items: [{ product: hidden, quantity: 1 }] }));
    check('a draft (not on sale) product cannot be ordered', refused(r), r.status);
    const na = await addProduct(500, { name: 'A9 not available', status: 'out-of-stock' });
    r = await guestPost(aud, orderBody({ items: [{ product: na, quantity: 1 }] }));
    check('a "Not available" product cannot be ordered', refused(r), { status: r.status, msg: r.message });

    // ═══ 5. Payment: SSLCommerz, bKash ═══
    console.log('\n   · payment');
    const methods = await call(aud, 'GET', '/payments/methods');
    say('methods with keys set:', (methods.data?.methods || methods.data || []).map?.((m) => `${m.id || m.method}:${m.enabled ?? m.available ?? ''}`) || methods.data);
    const methodsDemo = await call(demo, 'GET', '/payments/methods');
    say('methods with NO keys:', JSON.stringify(methodsDemo.data).slice(0, 400));
    // bKash with a coupon
    let p = await started(aud, 'bkash', { items: [{ product: P1, quantity: 2 }], couponCodes: ['AUD10'] });
    let pay = gateway.bkash.get(paymentIdOf(p.url));
    check('bKash is asked for exactly the order total after coupon (1820)', Number(pay?.amount) === 1820 && p.total === 1820, { asked: pay?.amount, total: p.total });
    check('before paying it is NOT an order on the Orders page (incomplete)', (await orderInDb(p.id)).status === 'incomplete', (await orderInDb(p.id)).status);
    r = await bkashBack(aud, paymentIdOf(p.url), 'success');
    let o = await orderInDb(p.id);
    check('after bKash pays: order is pending + paid, on the Orders page', o.status === 'pending' && o.paymentStatus === 'paid', { status: o.status, pay: o.paymentStatus, r: r.status });
    const oBkash = { id: p.id, order: o };
    // SSLCommerz with variant + offer
    p = await started(aud, 'sslcommerz', { items: [{ product: P4, quantity: 1, color: 'Red', size: 'Large' }, { product: P2, quantity: 1 }] });
    const sess = gateway.ssl.get(String((await txnInDb(p.txn)).gatewayTranId || (await txnInDb(p.txn)).tranId || ''))
        || [...gateway.ssl.entries()].map(([k, v]) => ({ k, ...v })).pop();
    check('SSLCommerz is asked for exactly the order total (1800 + 1500 + 200 = 3500)', Number(sess?.amount) === 3500 && p.total === 3500, { asked: sess?.amount, total: p.total });
    const tranId = [...gateway.ssl.keys()].pop();
    const rec = gateway.sslPay(tranId);
    r = await sslBack(aud, 'success', rec);
    o = await orderInDb(p.id);
    check('after SSLCommerz pays: order is pending + paid', o.status === 'pending' && o.paymentStatus === 'paid', { status: o.status, pay: o.paymentStatus });
    const oSsl = { id: p.id, order: o };
    // Pay less than the total
    p = await started(aud, 'sslcommerz', { items: [{ product: P1, quantity: 1 }] });
    const t2 = [...gateway.ssl.keys()].pop();
    const low = gateway.sslPay(t2, { amount: '10.00', currency_amount: '10.00' });
    await sslBack(aud, 'success', low);
    o = await orderInDb(p.id);
    check('SSLCommerz says only ৳10 was paid for a ৳1100 order: NOT marked paid', o.paymentStatus !== 'paid', { pay: o.paymentStatus, status: o.status });
    // Success URL opened by hand, nothing paid
    p = await started(aud, 'sslcommerz', { items: [{ product: P1, quantity: 1 }] });
    const t3 = [...gateway.ssl.keys()].pop();
    await sslBack(aud, 'success', { tran_id: t3, val_id: 'FAKE123', status: 'VALID', amount: '1100.00', currency: 'BDT' });
    o = await orderInDb(p.id);
    check('the success address opened by hand with a made-up receipt: NOT paid', o.paymentStatus !== 'paid', o.paymentStatus);
    p = await started(aud, 'bkash', { items: [{ product: P1, quantity: 1 }] });
    await bkashBack(aud, paymentIdOf(p.url), 'success').catch(() => null);
    const again = await bkashBack(aud, paymentIdOf(p.url), 'success');
    o = await orderInDb(p.id);
    check('the bKash answer sent twice: paid once', o.paymentStatus === 'paid' && paidLines(o) === 1, { pay: o.paymentStatus, lines: paidLines(o), again: again.status });
    const oBkash2 = { id: p.id, order: o };
    r = await simulate(aud, p.txn, 'success');
    check('the demo "pay" button does nothing when real keys are set', refused(r), r.status);
    r = await call(aud, 'POST', '/payments/init', { body: { orderId: oCodSteadfast.id, method: 'bkash', amount: 1 } });
    say('payment init on a COD order with amount 1 →', r.status, r.message, r.data ? JSON.stringify(r.data).slice(0, 160) : '');
    const lastB = [...gateway.bkash.values()].pop();
    if (r.status < 300) check('…the gateway is still asked for the order total (1100), not the 1 in the request', Number(lastB.amount) === 1100, lastB.amount);
    // "Send money" with a transaction number typed by the customer
    g = await guest(aud, { items: [{ product: P1, quantity: 1 }], paymentMethod: 'bkash', paymentDetails: { transactionId: 'TYPEDBYHAND1', senderNumber: '01700000000' } });
    check('bKash "send money" with a typed number is an order but NOT paid until staff check', g.order.paymentStatus !== 'paid' && g.order.status === 'pending', { pay: g.order.paymentStatus, status: g.order.status });
    const oTyped = g;

    // ═══ 6. Desk order ("Add order") ═══
    console.log('\n   · add order (desk)');
    const desk = async (body, who = 'admin') => as(who, 'POST', '/orders/admin', { shippingAddress: person(), paymentMethod: 'cod', deliveryArea: 'inside_dhaka', ...body });
    r = await desk({ items: [{ product: P1, name: 'A1 Plain 900', price: 900, quantity: 3 }], advancePaid: 500, advanceMethod: 'bkash' });
    let d = r.data;
    check('desk: 3 x 900, advance 500 by bKash → total 2900, received 500, due 2400', r.status < 300 && d?.total === 2900 && d?.received === 500 && d?.due === 2400, { status: r.status, msg: r.message, total: d?.total, received: d?.received, due: d?.due });
    const oDeskAdv = d;
    r = await desk({ items: [{ product: P2, name: 'A2', price: 1500, originalPrice: 2000, quantity: 1 }], discount: 100, couponCodes: ['AUD10'], couponCode: 'AUD10' });
    d = r.data;
    say('desk: 1500 with coupon 10% + hand discount 100 →', r.status, r.message, d ? { sub: d.subtotal, disc: d.discount, ship: d.shippingCost, total: d.total } : '');
    const oDeskDisc = d;
    r = await desk({ items: [{ product: P1, name: 'A1 Plain 900', price: 1, quantity: 1 }] }, 'online_sales');
    say('desk by ONLINE SALES: product of 900 typed at ৳1 →', r.status, r.message, r.data ? { sub: r.data.subtotal, total: r.data.total } : '');
    const oDeskCheap = r.status < 300 ? r.data : null;
    r = await desk({ items: [{ product: P1, name: 'A1', price: 900, quantity: 1 }], discount: 500 }, 'online_sales');
    check('desk: online sales cannot give a hand discount', refused(r, 403), { status: r.status, total: r.data?.total });
    r = await desk({ items: [{ product: P1, name: 'A1', price: 900, quantity: 1 }], advancePaid: 300 }, 'online_sales');
    check('desk: online sales cannot record an advance', refused(r, 403, 400), { status: r.status, msg: r.message });
    r = await desk({ items: [{ product: P1, name: 'A1', price: 900, quantity: 1 }], paymentStatus: 'paid', paymentMethod: 'bkash' });
    d = r.data;
    say('desk: full payment by bKash →', r.status, r.message, d ? { total: d.total, received: d.received, due: d.due, pay: d.paymentStatus } : '');
    const oDeskPaid = d;
    r = await desk({ items: [{ product: P1, name: 'A1', price: 900, quantity: 2 }], shipping: { mode: 'custom', amount: 350 } });
    d = r.data;
    check('desk: custom delivery 350 → total 2150', d?.total === 2150 && d?.shippingCost === 350, { status: r.status, total: d?.total, ship: d?.shippingCost });
    const oDeskShip = d;
    r = await desk({ items: [{ product: P1, name: 'A1', price: -900, quantity: 1 }] });
    check('desk: a negative price is refused', refused(r), { status: r.status, total: r.data?.total });
    r = await desk({ items: [{ product: P1, name: 'A1', price: 900, quantity: 1 }], shipping: { mode: 'custom', amount: -900 } });
    check('desk: a negative delivery charge is refused', refused(r) || r.data?.total >= 900, { status: r.status, total: r.data?.total, ship: r.data?.shippingCost });

    // ═══ 7. Courier ═══
    console.log('\n   · courier');
    const toCourier = async (id) => { await move(id, 'confirmed'); return move(id, 'courier_entry'); };
    const book = (id, carrier) => A('POST', `/courier/orders/${id}/packages/x/book`, { carrier });
    const hook = (body) => call(aud, 'POST', '/courier/webhook?secret=aud-hook', { body });
    // A: COD 1100 with Steadfast, delivered in full
    await toCourier(oCodSteadfast.id);
    let pv = await A('GET', `/courier/orders/${oCodSteadfast.id}/packages/x/preview?carrier=steadfast`);
    say('steadfast preview', JSON.stringify(pv.data).slice(0, 300));
    r = await book(oCodSteadfast.id, 'steadfast');
    let sent = gateway.courier.filter((c) => c.kind === 'steadfast').pop();
    check('Steadfast is asked to collect the whole COD total 1100', r.status === 200 && Number(sent?.body.cod_amount) === 1100, { status: r.status, msg: r.message, sent: sent?.body });
    r = await book(oCodSteadfast.id, 'steadfast');
    check('the same order cannot be sent to the courier twice', refused(r), r.status);
    o = await orderInDb(oCodSteadfast.id);
    await hook({ consignment_id: o.consignmentId, invoice: o.orderId, status: 'delivered', cod_amount: 1100, delivery_charge: 60, cod_charge: 11 });
    o = await orderInDb(oCodSteadfast.id);
    check('Steadfast says delivered: order delivered + paid, collected 1100, charges kept', o.status === 'delivered' && o.paymentStatus === 'paid' && o.courierCollected === 1100 && o.courierFee === 60, { status: o.status, pay: o.paymentStatus, col: o.courierCollected, fee: o.courierFee, codFee: o.courierCodCharge });
    r = await call(aud, 'POST', '/courier/webhook?secret=wrong', { body: { consignment_id: o.consignmentId, status: 'delivered', cod_amount: 1 } });
    check('a courier message with the wrong secret is refused', refused(r, 401), r.status);
    // B: desk order with advance 500 → Pathao must collect 2400
    await toCourier(oDeskAdv._id);
    r = await book(oDeskAdv._id, 'pathao');
    sent = gateway.courier.filter((c) => c.kind === 'pathao').pop();
    check('Pathao is asked to collect total − advance = 2400 (not 2900)', r.status === 200 && Number(sent?.body.amount_to_collect) === 2400, { status: r.status, msg: r.message, sent: sent?.body });
    say('pathao parcel', sent?.body);
    gateway.pathaoState.set(String((await orderInDb(oDeskAdv._id)).consignmentId), { order_status: 'Delivered', collected_amount: 2400, delivery_fee: 80, cod_fee: 24 });
    r = await A('GET', `/courier/orders/${oDeskAdv._id}/packages/x/status`);
    o = await orderInDb(oDeskAdv._id);
    check('Pathao delivered: order delivered + paid; received = 500 + 2400 = whole total', o.status === 'delivered' && o.paymentStatus === 'paid', { status: o.status, pay: o.paymentStatus, col: o.courierCollected, fee: o.courierFee });
    // C: paid online (bKash 1820) → courier must collect 0
    await toCourier(oBkash.id);
    r = await book(oBkash.id, 'steadfast');
    sent = gateway.courier.filter((c) => c.kind === 'steadfast').pop();
    check('an order already paid online: the courier is asked to collect 0', r.status === 200 && Number(sent?.body.cod_amount) === 0, { status: r.status, msg: r.message, cod: sent?.body.cod_amount });
    o = await orderInDb(oBkash.id);
    await hook({ consignment_id: o.consignmentId, status: 'delivered', cod_amount: 0, delivery_charge: 60 });
    // D: offer order 3500 outside Dhaka → Steadfast, courier says partial 2000
    await toCourier(oOfferOutside.id);
    await book(oOfferOutside.id, 'steadfast');
    o = await orderInDb(oOfferOutside.id);
    await hook({ consignment_id: o.consignmentId, status: 'partial_delivered', cod_amount: 2000, delivery_charge: 110, cod_charge: 20 });
    o = await orderInDb(oOfferOutside.id);
    say('partial delivery 2000 of 3500 →', { status: o.status, pay: o.paymentStatus, outcome: o.courierOutcome, col: o.courierCollected });
    // E: coupon order 1820 COD → Steadfast → comes back (returned)
    await toCourier(oCoupon10.id);
    await book(oCoupon10.id, 'steadfast');
    sent = gateway.courier.filter((c) => c.kind === 'steadfast').pop();
    check('a coupon order: the courier is asked for the total AFTER the coupon (1820)', Number(sent?.body.cod_amount) === 1820, sent?.body.cod_amount);
    o = await orderInDb(oCoupon10.id);
    await hook({ consignment_id: o.consignmentId, status: 'cancelled', cod_amount: 0, delivery_charge: 60 });
    o = await orderInDb(oCoupon10.id);
    say('courier says cancelled/return →', { status: o.status, pay: o.paymentStatus, outcome: o.courierOutcome, returnFee: o.courierReturnFee, fee: o.courierFee });
    r = await move(oCoupon10.id, 'returned', 'Came back with the courier');
    // F: variants order 7000 COD → delivered by hand (no courier)
    for (const s of ['confirmed', 'shipped', 'delivered']) await move(oVariants.id, s);
    // G: SSLCommerz paid 3500 → confirmed only
    await move(oSsl.id, 'confirmed');
    // H: fixed coupon order 1450 → cancelled by staff
    await move(oCouponFix.id, 'cancelled', 'Customer changed mind');
    // I: free ship 900 → delivered by hand, then 1 piece... whole return + refund
    for (const s of ['confirmed', 'shipped', 'delivered']) await move(oFreeShip.id, s);
    // J: cap order 2400 → delivered by hand
    for (const s of ['confirmed', 'shipped', 'delivered']) await move(oCap.id, s);
    // K: desk paid bKash → delivered by hand
    if (oDeskPaid?._id) for (const s of ['confirmed', 'shipped', 'delivered']) await move(oDeskPaid._id, s);
    // L: desk custom ship 2150 (2 pieces) → delivered, then 1 piece returned + refunded by admin
    if (oDeskShip?._id) {
        for (const s of ['confirmed', 'shipped', 'delivered']) await move(oDeskShip._id, s);
        const od = await orderInDb(oDeskShip._id);
        const buyerToken = jwt.sign({ userId: String(od.user), email: 'x@x', role: 'user' }, JWT_SECRET, { expiresIn: '2h' });
        const req = await call(aud, 'POST', '/returns', { token: buyerToken, body: { orderId: String(od._id), items: [{ item: String(od.items[0]._id), quantity: 1 }], reason: 'damaged' } });
        say('return request 1 of 2 pieces →', req.status, req.message, 'refundAmount', req.data?.refundAmount);
        if (req.data?._id) {
            await A('PATCH', `/returns/admin/${req.data._id}/approve`, {});
            const rf = await A('PATCH', `/returns/admin/${req.data._id}/refund`, {});
            say('refund →', rf.status, rf.message);
        }
    }
    // M: the paid-twice bKash order (1100) → refunded in full by admin through the gateway
    r = await A('POST', `/payments/admin/${(await col('transactions').findOne({ order: new ObjectId(String(oBkash2.id)), status: 'success' }))?._id}/refund`, { reason: 'audit' });
    say('gateway refund of a paid bKash order →', r.status, r.message);

    // Courier payout: Steadfast pays for the delivered parcel A
    const sfA = await orderInDb(oCodSteadfast.id);
    gateway.sfPayments.push({ id: 9001, amount: 1100 - 60 - 11, created_at: new Date().toISOString(), consignments: [{ consignment_id: sfA.consignmentId, invoice: sfA.orderId, cod_amount: 1100, delivery_charge: 60, cod_charge: 11, status: 'delivered' }] });
    r = await S('POST', '/courier-payouts/sync', {});
    say('payout sync →', r.status, r.message, JSON.stringify(r.data).slice(0, 300));

    // ═══ 8. Every page, side by side ═══
    console.log('\n   · pages');
    await wait(500);
    const all = await col('orders').find({}).sort({ createdAt: 1 }).toArray();
    const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);
    const range = `from=${today}&to=${today}`;
    const list = await S('GET', '/orders/admin/all?limit=200');
    const shown = new Map((list.data || []).map((x) => [String(x._id), x]));
    AUD.rows = all.map((x) => {
        const s = shown.get(String(x._id)) || {};
        return {
            no: x.orderId, src: x.source || 'web', status: x.status, pay: x.paymentStatus, method: x.paymentMethod, demo: x.demoPayment ? 1 : 0, carrier: x.carrier || '',
            sub: x.subtotal, disc: x.discount, ship: x.shippingCost, total: x.total, adv: x.advancePaid || 0, col: x.courierCollected ?? '', back: x.returnedAmount || 0,
            fee: x.courierFee || 0, codFee: x.courierCodCharge ?? '', retFee: x.courierReturnFee || 0,
            listReceived: s.received, listDue: s.due, listSale: s.sale ?? s.revenue, lines: x.items.map((i) => `${i.quantity}x${i.price}${i.originalPrice ? `(mrp ${i.originalPrice})` : ''}${i.returnedQty ? ` back ${i.returnedQty}` : ''}`).join(' + '),
        };
    });
    if (VERBOSE) console.table(AUD.rows.map(({ lines, ...x }) => x));
    const grab = async (name, route, who = 'superadmin') => {
        const x = await as(who, 'GET', route);
        AUD.dump[name] = x.status === 200 ? x.data : { ERROR: x.status, message: x.message };
        if (x.status !== 200) say(`GET ${route} → ${x.status} ${x.message}`);
        return x.data;
    };
    await grab('orders.stats', '/orders/admin/stats');
    await grab('orders.overview', '/orders/admin/overview');
    await grab('reports.overview7', '/reports/overview?days=7');
    await grab('reports.overview30', '/reports/overview?days=30');
    await grab('reports.sales', `/reports/sales?${range}`);
    await grab('reports.sales.compare', `/reports/sales?${range}&compare=1`);
    await grab('reports.breakdown', `/reports/breakdown?${range}`);
    await grab('reports.payments', `/reports/payments?${range}`);
    await grab('reports.orders', `/reports/orders?${range}`);
    await grab('accounts.summary', `/accounts/summary?${range}`);
    await grab('accounts.summary.all', `/accounts/summary?${range}&withCourier=1&withGateway=1&withCost=1`);
    await grab('accounts.lines', `/accounts/lines?${range}&limit=100`);
    await grab('accounts.daily', `/accounts/daily?${range}`);
    await grab('accounts.products', `/accounts/products?${range}`);
    await grab('accounts.cashbook', `/accounts/cashbook?${range}`);
    await grab('accounts.balance', `/accounts/balance?${range}`);
    await grab('accounts.settings', '/accounts/settings');
    await grab('payouts.overview', `/courier-payouts/overview?${range}`);
    await grab('payouts.list', '/courier-payouts');
    await grab('courier.counts', '/courier/counts');
    await grab('movements', '/orders/admin/movements?limit=100');
    await grab('payments.config', '/payments/admin/config', 'admin');

    // ── every page against the orders themselves: the rule is worked out here a second time, apart from the server's ──
    const N = (v) => Number(v) || 0;
    const stands = (x) => !['incomplete', 'cancelled', 'returned', 'refunded', 'hold'].includes(x.status);
    const isSold = (x) => stands(x) && x.status !== 'pending' && x.paymentStatus !== 'refunded';
    const isPartial = (x) => x.courierOutcome === 'partial' && !['paid', 'refunded'].includes(x.paymentStatus);
    const got = (x) => (x.paymentStatus === 'refunded' ? 0 : Math.max(0, (x.paymentStatus === 'paid' ? N(x.total) : Math.min(N(x.total), N(x.advancePaid) + N(x.courierCollected))) - N(x.returnedAmount)));
    const worth = (x) => (!isSold(x) ? 0 : isPartial(x) ? got(x) : Math.max(0, N(x.total) - N(x.returnedAmount)));
    const owed = (x) => (['paid', 'refunded'].includes(x.paymentStatus) || !stands(x) || isPartial(x) ? 0 : Math.max(0, N(x.total) - N(x.returnedAmount) - got(x)));
    const add = (list2, f) => list2.reduce((n, x) => n + f(x), 0);
    const real = all.filter((x) => x.status !== 'incomplete');
    const soldList = real.filter(isSold);
    const want = { n: soldList.length, sold: add(soldList, worth), received: add(soldList, got), due: add(soldList, owed), cameIn: add(real, got) };
    say('the orders say', want);
    const D = AUD.dump;
    const same = (label, a, b) => check(`${label} = ${b}`, Math.abs(N(a) - N(b)) < 1, a);
    check('Orders page: every order shows the received and due the rule gives', real.every((x) => { const s = shown.get(String(x._id)); return s && s.received === got(x) && s.due === owed(x); }),
        real.filter((x) => { const s = shown.get(String(x._id)); return !s || s.received !== got(x) || s.due !== owed(x); }).map((x) => [x.orderId, shown.get(String(x._id))?.received, got(x), shown.get(String(x._id))?.due, owed(x)]));
    same('Dashboard home (7 days): sold', D['reports.overview7']?.period?.sold, want.sold);
    same('Dashboard home (7 days): received', D['reports.overview7']?.period?.earned, want.received);
    same('Dashboard home: sold orders', D['reports.overview7']?.period?.soldOrders, want.n);
    same('Analytics: sales', D['reports.sales']?.totals?.soldValue, want.sold);
    same('Analytics: received', D['reports.sales']?.totals?.earned, want.received);
    same('Analytics: still to collect', D['reports.sales']?.totals?.due, want.due);
    same('Analytics: by payment adds up to sales', add(D['reports.sales']?.payments || [], (x) => x.value), want.sold);
    same('Analytics: by source adds up to sales', add(D['reports.sales']?.sources || [], (x) => x.value), want.sold);
    same('Analytics: day by day adds up to sales', add(D['reports.sales']?.daily || [], (x) => x.revenue), want.sold);
    same('Compare (breakdown): payments add up to sales', add(D['reports.breakdown']?.payments || [], (x) => x.value ?? x.sales ?? 0), want.sold);
    same('Payments page: received on sold orders', D['reports.payments']?.summary?.parts?.sold?.value, want.received);
    same('Accounts: net sale + delivery charged', N(D['accounts.summary']?.netSale) + N(D['accounts.summary']?.deliveryCharged), want.sold);
    same('Accounts: received', D['accounts.summary']?.received, want.received);
    same('Accounts: still to collect', D['accounts.summary']?.due, want.due);
    same('Accounts: sold orders', D['accounts.summary']?.orders, want.n);
    const cb = D['accounts.cashbook']?.movements || [];
    const moneyIn = add(cb.filter((m) => ['cod', 'gateway', 'wallet', 'advance', 'cash'].includes(m.kind)), (m) => N(m.in));
    const givenBack = add(cb.filter((m) => m.kind === 'refund'), (m) => N(m.out));
    same('Cash book: money in from customers less refunds = what the orders say came in', moneyIn - givenBack, want.cameIn);
    const bal = D['accounts.balance'];
    check('Full account: both sides are the same', bal && bal.left?.total === bal.right?.total && bal.balanced === true, { left: bal?.left?.total, right: bal?.right?.total });
    same('Full account: bank + wallets + cash + with courier + with gateway', add(bal?.right?.accounts || [], (x) => N(x.system)) + add(bal?.right?.pending || [], (x) => N(x.amount)), bal?.right?.total);

    // ── The product lists, the two ways to date a number, staff, the time before, users ──
    console.log('\n   · products, dates, staff');
    const sales = D['reports.sales'] || {};
    const T = sales.totals || {};
    const near = (label, a, b, by = 1) => check(`${label} = ${b}`, Math.abs(N(a) - N(b)) <= by, a);
    const lineOf = (i) => (i.total != null ? N(i.total) : N(i.price) * N(i.quantity));
    // A product's sales, worked out here apart from the server: the pieces that stayed, less the
    // line's part of the order's discount, and for a partial delivery the part of it that came in.
    const netLines = (x) => {
        const lines = add(x.items, lineOf);
        const kept = Math.max(0, N(x.total) - N(x.returnedAmount));
        const scale = isPartial(x) && kept > 0 ? worth(x) / kept : 1;
        let cum = 0; let prev = 0;
        return x.items.map((i) => {
            cum += lineOf(i);
            const upTo = lines > 0 ? Math.round((N(x.discount) * cum) / lines) : 0;
            const share = upTo - prev; prev = upTo;
            // Pieces that came back leave the sale when their money is given back, not before.
            const stayed = N(x.returnedAmount) > 0 ? Math.max(0, N(i.quantity) - N(i.returnedQty)) / Math.max(1, N(i.quantity)) : 1;
            return { i, value: (lineOf(i) - share) * stayed * scale };
        });
    };
    const lineCount = add(soldList, (x) => x.items.length);
    const goodsWant = add(soldList, (x) => add(netLines(x), (l) => l.value));
    say('products in the sales', Math.round(goodsWant), 'of', want.sold, '· discount on sold orders', add(soldList, (x) => N(x.discount)));
    check('the test data has a coupon on a sold order (so the product lists are really tested)', add(soldList, (x) => N(x.discount)) > 0);
    near('Analytics: the products in the sales, after discount, as the orders say', T.goods, Math.round(goodsWant), lineCount);
    same('Analytics: "By product type" adds up to the products in the sales', add(sales.divisions || [], (x) => x.value), T.goods);
    near('Analytics: products + delivery charge', N(T.goods) + N(T.shipping), want.sold, soldList.length);
    same('Compare: product types add up to the products in the sales', add(D['reports.breakdown']?.types || [], (x) => x.value), T.goods);
    same('Compare: products add up to the products in the sales', add(D['reports.breakdown']?.products || [], (x) => x.value), T.goods);
    for (const d of sales.divisions || []) {
        const one = (await S('GET', `/reports/sales?${range}&division=${encodeURIComponent(d.division)}`)).data;
        same(`Analytics with only "${d.division}" picked: sales`, one?.totals?.soldValue, d.value);
        same(`…and its received + still to collect`, N(one?.totals?.earned) + N(one?.totals?.due), d.value);
        check('…and no "on these dates" numbers with a product picked', one?.onDates === null, one?.onDates);
    }

    // Two product types in one order with a coupon: each type gets its own part of the discount, and the parts add up.
    // (An order of one line with two pieces or more is written as two lines first, so the coupon really has to be shared out.)
    const mixed = soldList.filter((x) => N(x.discount) > 0 && !N(x.returnedAmount)).sort((x, y) => (y.items.length - x.items.length) || (N(y.items[0].quantity) - N(x.items[0].quantity)))[0];
    if (!mixed) skip('two product types in one coupon order', 'no sold order with a coupon in this run');
    else {
        const first = mixed.items[0];
        const split = mixed.items.length === 1 && N(first.quantity) >= 2 && !N(first.returnedQty);
        const lines = split
            ? [{ ...first, quantity: 1, total: N(first.price), division: 'foam' }, { ...first, quantity: N(first.quantity) - 1, total: N(first.price) * (N(first.quantity) - 1) }]
            : [{ ...first, division: 'foam' }, ...mixed.items.slice(1)];
        await col('orders').updateOne({ _id: mixed._id }, { $set: { items: lines } });
        say('coupon order', mixed.orderId, 'discount', mixed.discount, 'lines now', lines.map((i) => `${i.quantity}x${i.price} ${i.division || ''}`).join(' + '));
        const two = (await S('GET', `/reports/sales?${range}`)).data;
        const typesNow = (two?.divisions || []).map((d) => d.division).sort().join(',');
        check(`a coupon order of ${lines.length} line(s), one of them made Foam: two product types are listed`, (two?.divisions || []).length === 2, typesNow);
        same('…they still add up to the products in the sales', add(two?.divisions || [], (x) => x.value), T.goods);
        const [foamLine] = netLines({ ...mixed, items: lines });
        near('…Foam is that line after its own part of the coupon', (two?.divisions || []).find((d) => d.division === 'foam')?.value, Math.round(foamLine.value), 1);
        let picked = 0;
        for (const d of two?.divisions || []) {
            const one = (await S('GET', `/reports/sales?${range}&division=${encodeURIComponent(d.division)}`)).data;
            same(`…with only "${d.division}" picked: sales`, one?.totals?.soldValue, d.value);
            near(`…its received + still to collect`, N(one?.totals?.earned) + N(one?.totals?.due), d.value, 1);
            picked += N(one?.totals?.soldValue);
        }
        near('…the types picked one by one + delivery charge = all sales', picked + N(two?.totals?.shipping), want.sold, soldList.length);
        await col('orders').updateOne({ _id: mixed._id }, { $set: { items: mixed.items } });
    }

    // A piece taken back whose money is not given back yet: the order's sale stands, and so do its products.
    const whole = soldList.find((x) => !N(x.returnedAmount) && !isPartial(x) && x.items.every((i) => !N(i.returnedQty)) && N(x.items[0].quantity) >= 2);
    if (!whole) skip('a piece taken back, money not given back yet', 'no sold order with two pieces of one item in this run');
    else {
        await col('orders').updateOne({ _id: whole._id }, { $set: { 'items.0.returnedQty': 1 } });
        const back = (await S('GET', `/reports/sales?${range}`)).data;
        same('a piece taken back, its money not given back yet: sales stay', back?.totals?.soldValue, want.sold);
        same('…and the product lists still add up to the products in the sales', add(back?.divisions || [], (x) => x.value), T.goods);
        near('…products + delivery charge', N(back?.totals?.goods) + N(back?.totals?.shipping), want.sold, soldList.length);
        same('…one piece less is counted', back?.totals?.pieces, N(T.pieces) - 1);
        await col('orders').updateOne({ _id: whole._id }, { $set: { 'items.0.returnedQty': whole.items[0].returnedQty ?? 0 } });
    }

    // "On these dates": Analytics = Payments = the dashboard's "Delivered today".
    const lastDelivered = (x) => (x.timeline || []).filter((s) => s.status === 'delivered').map((s) => +new Date(s.createdAt)).pop();
    const dayStart = +new Date(`${today}T00:00:00+06:00`);
    const deliveredToday = real.filter((x) => x.status === 'delivered' && lastDelivered(x) >= dayStart);
    same('Analytics: delivered on these dates (count)', sales.onDates?.delivered, deliveredToday.length);
    same('Analytics: delivered on these dates (money)', sales.onDates?.deliveredValue, add(deliveredToday, worth));
    same('Dashboard: "Delivered today" is the same number', D['reports.overview7']?.today?.delivered, sales.onDates?.delivered);
    same('Analytics: money that came in on these dates = Payments page "Received"', sales.onDates?.received, D['reports.payments']?.summary?.received);
    same('Analytics: money given back on these dates = Payments page "Refunded"', sales.onDates?.refunded, D['reports.payments']?.summary?.refunded?.value);
    // One order placed three days ago but delivered and paid today: it leaves today's sales, and stays in what happened today.
    const moved = deliveredToday.find((x) => x.paymentStatus === 'paid' && x.paymentMethod === 'cod' && !N(x.advancePaid));
    if (!moved) skip('an order of another day delivered today', 'no cash-on-delivery order was delivered and paid in this run');
    else {
        await col('orders').updateOne({ _id: moved._id }, { $set: { createdAt: new Date(+new Date(moved.createdAt) - 3 * 864e5) } });
        const after = (await S('GET', `/reports/sales?${range}`)).data;
        const pay = (await S('GET', `/reports/payments?${range}`)).data;
        const home = (await S('GET', '/reports/overview?days=7')).data;
        same('an order of three days ago, delivered today: today\'s sales are less by it', after?.totals?.soldValue, want.sold - worth(moved));
        same('…it still counts in "delivered on these dates"', after?.onDates?.delivered, deliveredToday.length);
        same('…and its cash in "money that came in on these dates"', after?.onDates?.received, sales.onDates?.received);
        same('…Payments shows the same money', pay?.summary?.received, after?.onDates?.received);
        same('…the dashboard\'s "Delivered today" too', home?.today?.delivered, deliveredToday.length);
        await col('orders').updateOne({ _id: moved._id }, { $set: { createdAt: moved.createdAt } });
    }

    // The time before: the one the page asks for, else the same number of days just before.
    const dayOf = (n) => new Date(dayStart + 6 * 36e5 + n * 864e5).toISOString().slice(0, 10);
    check('Analytics: with no dates asked, it compares with the day before', sales.previous?.from === dayOf(-1) && sales.previous?.to === dayOf(-1), sales.previous);
    let asked = (await S('GET', `/reports/sales?${range}&beforeFrom=${dayOf(-40)}&beforeTo=${dayOf(-31)}`)).data?.previous;
    check('Analytics: compares with the dates the page asks for (as Compare does)', asked?.from === dayOf(-40) && asked?.to === dayOf(-31), asked);
    asked = (await S('GET', `/reports/sales?${range}&beforeFrom=${dayOf(-3)}&beforeTo=${dayOf(2)}`)).data?.previous;
    check('…never with dates that are not before the ones shown', asked?.from === dayOf(-1) && asked?.to === dayOf(-1), asked);

    asked = await S('GET', `/reports/sales?${range}&beforeFrom=2026-13-01&beforeTo=2026-13-05`);
    check('…a date that does not exist is not taken (and breaks nothing)', asked.status === 200 && asked.data?.previous?.from === dayOf(-1), { status: asked.status, previous: asked.data?.previous });
    asked = await S('GET', '/reports/sales?from=2026-13-01&to=2026-13-05');
    check('Analytics: dates that do not exist give the usual 30 days, not an error', asked.status === 200 && asked.data?.days === 30, { status: asked.status, days: asked.data?.days });
    asked = (await S('GET', `/reports/sales?${range}&beforeFrom=2015-01-01&beforeTo=2015-01-02`)).data?.previous;
    check('…nor dates from many years back', asked?.from === dayOf(-1), asked);

    // Sales by staff: an order once, also when the same person took it by phone and confirmed it.
    const idOf = (v) => String(v || '');
    const hand = (x, id) => (x.source === 'manual' && idOf(x.createdBy?.id) === id) || idOf(x.confirmedBy?.id) === id;
    check('Analytics: a staff member\'s sales count each order once', (sales.staff || []).length > 0 && (sales.staff || []).every((s) => Math.abs(s.value - add(real.filter((x) => hand(x, s.id)), worth)) < 1 && s.orders === real.filter((x) => hand(x, s.id)).length),
        (sales.staff || []).map((s) => [s.name, s.value, add(real.filter((x) => hand(x, s.id)), worth), s.orders, s.takenValue, s.confirmedValue]));
    const twice = (sales.staff || []).filter((s) => s.takenValue + s.confirmedValue > s.value);
    check('the test data has a phone order taken and confirmed by one person (it was counted twice before)', twice.length > 0, (sales.staff || []).map((s) => [s.name, s.takenValue, s.confirmedValue, s.value]));

    // Users page = Customers page.
    const users = (await S('GET', '/users/admin/all?role=user&limit=100')).data || [];
    const customers = (await S('GET', '/users/admin/customers/list?limit=100')).data?.customers || [];
    const cOf = new Map(customers.map((c) => [String(c._id), c]));
    const both = users.filter((u) => cOf.has(String(u._id)));
    check('Users page: each customer\'s money is the Customers page\'s sales', both.length > 0 && both.every((u) => Math.abs(N(u.spent) - N(cOf.get(String(u._id)).sales)) < 1), both.filter((u) => Math.abs(N(u.spent) - N(cOf.get(String(u._id)).sales)) >= 1).map((u) => [u.phone, u.spent, cOf.get(String(u._id)).sales]));
    same('Users page: customers\' money adds up to their sold orders', add(both, (u) => N(u.spent)), add(soldList.filter((x) => both.some((u) => String(u._id) === String(x.user))), worth));
    check('Orders page: every order shows what it counts for as a sale', real.every((x) => shown.get(String(x._id))?.sale === worth(x)), real.filter((x) => shown.get(String(x._id))?.sale !== worth(x)).map((x) => [x.orderId, shown.get(String(x._id))?.sale, worth(x)]));

    // The old report addresses are gone: no page can show their numbers again.
    for (const route of ['/analytics/dashboard', '/analytics/monthly-revenue', '/finance/summary']) check(`the old address ${route} is gone`, (await S('GET', route)).status === 404);
    check('Orders page counts carry no money figure of their own', D['orders.stats'] && !('totalRevenue' in D['orders.stats']), D['orders.stats']);

    AUD.dump.orders = all;
    AUD.dump.rows = AUD.rows;
    AUD.dump.notes = AUD.notes;
    AUD.dump.gatewayCourier = gateway.courier;
    // AUDIT_OUT=<file>: every page's answer and every order, to read by hand.
    if (process.env.AUDIT_OUT) fs.writeFileSync(process.env.AUDIT_OUT, JSON.stringify(AUD.dump, null, 1));
    stopOne(aud.child);
});


test('courier: the advance and the cash to collect', async () => {
    const aud = await startBackend('audit', {
        ...KEYS, ORDERS_PER_IP_HOUR: '500',
        STEADFAST_API_KEY: 'aud_key', STEADFAST_SECRET_KEY: 'aud_secret', STEADFAST_BASE_URL: `http://localhost:${gateway.port}/steadfast`, STEADFAST_WEBHOOK_SECRET: 'aud-hook',
        PATHAO_BASE_URL: `http://localhost:${gateway.port}/pathao`, PATHAO_CLIENT_ID: 'aud', PATHAO_CLIENT_SECRET: 'aud', PATHAO_USERNAME: 'aud', PATHAO_PASSWORD: 'aud', PATHAO_STORE_ID: '7',
    });
    const A = (method, route, body) => call(aud, method, route, { token: tokens.admin, body });
    const S2 = (method, route, body) => call(aud, method, route, { token: tokens.superadmin, body });
    const move = async (id, status, note) => { const r = await A('PATCH', `/orders/admin/${id}/status`, { status, note }); if (r.status !== 200) say(`move ${status} failed`, r.status, r.message); return r; };
    const toCourier = async (id) => { await move(id, 'confirmed'); return move(id, 'courier_entry'); };
    const preview = async (id, carrier) => (await A('GET', `/courier/orders/${id}/packages/x/preview?carrier=${carrier}`)).data?.cod;
    const book = (id, carrier) => A('POST', `/courier/orders/${id}/packages/x/book`, { carrier });
    const lastSent = (kind) => gateway.courier.filter((c) => c.kind === kind).pop()?.body;
    const desk = (body) => A('POST', '/orders/admin', { shippingAddress: person(), paymentMethod: 'cod', deliveryArea: 'inside_dhaka', ...body });
    const P1 = await addProduct(900, { name: 'B1 Plain 900' });

    // 1. advance + each courier: what the window shows, and what is really sent
    for (const carrier of ['steadfast', 'pathao']) {
        const d = (await desk({ items: [{ product: P1, name: 'B1', price: 900, quantity: 3 }], advancePaid: 500, advanceMethod: 'bkash' })).data;
        await toCourier(d._id);
        const shown = await preview(d._id, carrier);
        const r = await book(d._id, carrier);
        const b = lastSent(carrier);
        const asked = Number(carrier === 'pathao' ? b?.amount_to_collect : b?.cod_amount);
        const o = await orderInDb(d._id);
        say(`ADVANCE ${carrier}: total 2900, advance 500 → send window shows ${shown}, courier really asked ${asked}, saved courierCod ${o.courierCod}`, r.status);
        check(`${carrier}: with a ৳500 advance the courier is asked for 2400`, asked === 2400, { shown, asked });
    }
    // 2. advance set afterwards on a website order
    let g = await guest(aud, { items: [{ product: P1, quantity: 1 }] });
    let r = await A('PATCH', `/orders/admin/${g.id}/advance`, { amount: 300, method: 'bkash' });
    say('set advance 300 on a website order →', r.status, r.message);
    await toCourier(g.id);
    const shown2 = await preview(g.id, 'steadfast');
    await book(g.id, 'steadfast');
    say(`website order 1100, advance 300 → window ${shown2}, asked ${lastSent('steadfast')?.cod_amount}`);
    // 3. money given back, but the order is still open: can it be shipped, and for how much?
    let p = await started(aud, 'bkash', { items: [{ product: P1, quantity: 1 }] });
    await bkashBack(aud, paymentIdOf(p.url), 'success');
    const txn = await col('transactions').findOne({ order: new ObjectId(String(p.id)), status: 'success' });
    r = await A('POST', `/payments/admin/${txn?._id}/refund`, { reason: 'audit' });
    let o = await orderInDb(p.id);
    say('paid by bKash then refunded through the gateway → order', { status: o.status, pay: o.paymentStatus }, r.message);
    const c1 = await move(p.id, 'confirmed');
    const c2 = await move(p.id, 'courier_entry');
    const shown3 = await preview(p.id, 'steadfast');
    const b3 = await book(p.id, 'steadfast');
    say(`…staff confirm → ${c1.status}, to courier → ${c2.status}, send window COD ${shown3}, booking → ${b3.status} ${b3.message}, courier asked ${b3.status === 200 ? lastSent('steadfast')?.cod_amount : '-'}`);
    check('an order whose money was given back is not sent out with ৳0 to collect', !(b3.status === 200 && Number(lastSent('steadfast')?.cod_amount) === 0), { asked: lastSent('steadfast')?.cod_amount });
    // 4. customer pays online, then cancels before it is confirmed
    p = await started(aud, 'bkash', { items: [{ product: P1, quantity: 1 }] });
    await bkashBack(aud, paymentIdOf(p.url), 'success');
    r = await call(aud, 'PATCH', `/orders/${p.id}/cancel`, { token: p.token });
    o = await orderInDb(p.id);
    say('paid online, then the customer cancels →', r.status, r.message, { status: o.status, pay: o.paymentStatus });
    const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);
    const pays = (await S2('GET', `/reports/payments?from=${today}&to=${today}`)).data;
    say('Payments page: money to give back list', JSON.stringify(pays?.summary?.parts), 'unrefunded rows', (pays?.unrefunded || []).length);
    // 5. order edited after placing: does the courier get the new total?
    g = await guest(aud, { items: [{ product: P1, quantity: 1 }] });
    await move(g.id, 'confirmed');
    const before = await orderInDb(g.id);
    r = await A('PATCH', `/orders/admin/${g.id}`, { items: [{ _id: String(before.items[0]._id), quantity: 3 }] });
    o = await orderInDb(g.id);
    say('edit quantity 1 → 3 →', r.status, r.message, { sub: o.subtotal, ship: o.shippingCost, total: o.total });
    await move(g.id, 'courier_entry');
    await book(g.id, 'steadfast');
    check('after an edit the courier is asked for the new total', Number(lastSent('steadfast')?.cod_amount) === o.total, { asked: lastSent('steadfast')?.cod_amount, total: o.total });
    // 6. status jump: pending → delivered directly, and a delivered COD order set back
    g = await guest(aud, { items: [{ product: P1, quantity: 1 }] });
    r = await A('PATCH', `/orders/admin/${g.id}/status`, { status: 'delivered' });
    o = await orderInDb(g.id);
    say('pending → delivered in one step →', r.status, r.message, { status: o.status, pay: o.paymentStatus });
    r = await A('PATCH', `/orders/admin/${g.id}/status`, { status: 'pending' });
    o = await orderInDb(g.id);
    say('delivered → back to pending →', r.status, r.message, { status: o.status, pay: o.paymentStatus });
    // 7. payment status by hand
    g = await guest(aud, { items: [{ product: P1, quantity: 1 }] });
    r = await call(aud, 'PATCH', `/orders/admin/${g.id}/payment`, { token: tokens.online_sales, body: { paymentStatus: 'paid' } });
    say('online sales marks an order paid by hand →', r.status, r.message);
    r = await A('PATCH', `/orders/admin/${g.id}/payment`, { paymentStatus: 'paid' });
    say('admin marks paid by hand →', r.status, r.message);
    // 8. coupon checks the page total against the server
    const v = await call(aud, 'POST', '/coupons/validate', { body: { code: 'NOPE', orderAmount: 1 } });
    say('unknown coupon →', v.status, v.message);
    // 9. the same phone orders twice quickly (limit)
    stopOne(aud.child);
});


/* ═══ Orders, payment and courier: the gaps closed on 24 Dec 2026 ═══ */
test('order gaps', async () => {
    const day = 864e5;
    const fx = await startBackend('gaps', {
        ...KEYS, ORDERS_PER_IP_HOUR: '500',
        STEADFAST_API_KEY: 'aud_key', STEADFAST_SECRET_KEY: 'aud_secret', STEADFAST_BASE_URL: `http://localhost:${gateway.port}/steadfast`, STEADFAST_WEBHOOK_SECRET: 'aud-hook',
    });
    for (const role of ['online_sales', 'manager']) if (!tokens[role]) tokens[role] = (await addUser(role)).token;
    const A = (method, route, body) => call(fx, method, route, { token: tokens.admin, body });
    const as = (role, method, route, body) => call(fx, method, route, { token: tokens[role], body });
    const desk = (body, who = 'admin') => as(who, 'POST', '/orders/admin', { shippingAddress: person(), paymentMethod: 'cod', deliveryArea: 'inside_dhaka', ...body });
    const move = (id, status) => A('PATCH', `/orders/admin/${id}/status`, { status });
    const notes = async (id) => ((await orderInDb(id)).timeline || []).filter((t) => t.status === 'admin_note').map((t) => t.note).join(' | ');
    const addCoupon = (code, over) => col('coupons').insertOne({
        code, description: '', discountType: 'percentage', discountValue: 10, maxDiscount: null, minOrderAmount: 0, usageLimit: null, usedCount: 0, isActive: true,
        applicableTo: 'all', specificProducts: [], specificCategories: [], expiresAt: new Date(Date.now() + 30 * day), createdAt: new Date(), updatedAt: new Date(), ...over,
    });
    const usedOf = async (code) => (await col('coupons').findOne({ code }))?.usedCount;
    const P = await addProduct(900, { name: 'G1 Plain 900' });
    const OFFER = await addProduct(700, { name: 'G2 Offer 700 (MRP 1000)', originalPrice: 1000, offerStartDate: new Date(Date.now() - day), offerEndDate: new Date(Date.now() + day) });

    // ── 1. An order left at the payment page is priced again before it is placed or paid ──
    console.log('\n   · left at the payment page');
    let p = await started(fx, 'bkash', { items: [{ product: OFFER, quantity: 1 }] });
    check('the offer price holds while the offer runs', p.total === 900, p.total);
    await col('products').updateOne({ _id: new ObjectId(String(OFFER)) }, { $set: { offerEndDate: new Date(Date.now() - 3600e3) } });
    let r = await payCash(fx, p);
    check('the offer ended meanwhile: cash instead is refused, with the reason', r.status === 409 && /price of this order has changed/.test(r.message || '') && (await orderInDb(p.id)).status === 'incomplete', { status: r.status, msg: r.message });
    await col('orders').updateOne({ _id: new ObjectId(String(p.id)) }, { $set: { createdAt: new Date(Date.now() - 10 * 60e3) } });
    r = await call(fx, 'POST', '/payments/init', { body: { orderId: p.id, method: 'bkash' } });
    check('…and it cannot be sent to the gateway again at the old price', r.status === 409, { status: r.status, msg: r.message });
    // Back at the checkout with the same bag (the page sends the same key): never stuck on the old order.
    r = await call(fx, 'POST', '/orders', { token: p.token, body: { ...p.body, items: [{ product: OFFER, quantity: 1, price: 700 }], paymentMethod: 'cod' }, place: p.place });
    check('back at the checkout with the old price in the cart: told the price has changed', r.status === 400 && /price of .* has changed/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await call(fx, 'POST', '/orders', { token: p.token, body: { ...p.body, items: [{ product: OFFER, quantity: 1, price: 1000 }], paymentMethod: 'cod' }, place: p.place });
    check('…with today\'s price: a NEW order at ৳1,200, and the old one is never placed', r.status === 201 && String(r.data?._id) !== String(p.id) && r.data?.total === 1200 && r.data?.status === 'pending' && (await orderInDb(p.id)).status === 'incomplete', { status: r.status, msg: r.message, total: r.data?.total });
    // A way to pay that is off cannot be slipped in on a saved order either.
    const s2 = await started(fx, 'bkash', { items: [{ product: P, quantity: 1 }] });
    await col('sitecontents').updateOne({ _key: 'main' }, { $set: { 'payment.cod.active': false } }, { upsert: true });
    r = await call(fx, 'POST', '/orders', { token: s2.token, body: { ...s2.body, paymentMethod: 'cod' }, place: s2.place });
    await col('sitecontents').updateOne({ _key: 'main' }, { $set: { 'payment.cod.active': true } });
    check('cash on delivery switched off: a saved order cannot be turned into a COD order', r.status === 400 && (await orderInDb(s2.id)).status === 'incomplete', { status: r.status, msg: r.message });
    r = await call(fx, 'POST', '/orders', { token: s2.token, body: { ...s2.body, paymentMethod: 'cod' }, place: s2.place });
    check('…switched on again: the same saved order is placed', r.status === 201 && String(r.data?._id) === String(s2.id) && r.data?.status === 'pending', { status: r.status, msg: r.message });

    await addCoupon('ONEUSE', { discountType: 'fixed', discountValue: 300, usageLimit: 1 });
    const a = await started(fx, 'bkash', { items: [{ product: P, quantity: 1 }], couponCodes: ['ONEUSE'] });
    const b = await started(fx, 'bkash', { items: [{ product: P, quantity: 1 }], couponCodes: ['ONEUSE'] });
    r = await payCash(fx, a);
    check('a one-use coupon: the first to choose cash gets it', r.status === 200 && (await orderInDb(a.id)).status === 'pending' && await usedOf('ONEUSE') === 1, { status: r.status, msg: r.message, used: await usedOf('ONEUSE') });
    r = await payCash(fx, b);
    check('…the second is refused: the coupon is used up', r.status === 409 && /ONEUSE/.test(r.message || '') && (await orderInDb(b.id)).status === 'incomplete' && await usedOf('ONEUSE') === 1, { status: r.status, msg: r.message, used: await usedOf('ONEUSE') });

    await addCoupon('ONCEEACH', { perUserLimit: 1 });
    p = await started(fx, 'bkash', { items: [{ product: P, quantity: 2 }], couponCodes: ['ONCEEACH'] });
    r = await payCash(fx, p);
    let o = await orderInDb(p.id);
    check('nothing changed: cash instead places it at the same total (a once-per-customer coupon does not block its own order)', r.status === 200 && o.status === 'pending' && o.total === p.total && o.total === 1820, { status: r.status, msg: r.message, total: o.total });

    await addCoupon('PAIDKEEPS', { discountType: 'fixed', discountValue: 200, usageLimit: 1 });
    p = await started(fx, 'bkash', { items: [{ product: P, quantity: 1 }], couponCodes: ['PAIDKEEPS'] });
    await col('coupons').updateOne({ code: 'PAIDKEEPS' }, { $set: { usedCount: 1 } });
    await bkashBack(fx, paymentIdOf(p.url), 'success');
    o = await orderInDb(p.id);
    check('money that has come is never refused: paid at the price shown, the order is placed', o.status === 'pending' && o.paymentStatus === 'paid' && o.total === 900, { status: o.status, pay: o.paymentStatus, total: o.total });

    // ── 2. Mattress height, and how many of one item ──
    console.log('\n   · size and quantity');
    if (!siteUp) skip('mattress height', 'the website is not running');
    else {
        const q = async (lines) => (await fetch(`${WEBSITE}/api/catalogue-quote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) }).then((x) => x.json())).lines;
        const [five, twelve] = await q([
            { slug: 'imperial-eurotop', division: 'mattress', dims: { width: 69, length: 81, height: 5 } },
            { slug: 'imperial-eurotop', division: 'mattress', dims: { width: 69, length: 81, height: 12 } },
        ]);
        check('a fixed-height mattress asked for at 12 inch is priced AND saved at its own 5 inch', five.ok && twelve.unit === five.unit && twelve.dims?.height === 5 && /× 5 inch/.test(twelve.size), { five: five.unit, twelve: twelve.unit, dims: twelve.dims, size: twelve.size });
        const g = await guest(fx, { items: [{ product: 'imperial-eurotop', division: 'mattress', dims: { width: 69, length: 81, height: 12 }, name: 'Imperial', quantity: 1, size: '69 × 81 × 12 inch' }] });
        const line = g.order.items[0];
        check('…the order and its challan carry 5 inch, not 12', line.dims?.height === 5 && /× 5 inch/.test(line.size) && line.price === five.unit, { dims: line.dims, size: line.size, price: line.price });
        const [foam] = await q([{ slug: 'poly', division: 'foam', dims: { width: 72, length: 80, height: 400 } }]);
        check('a foam sheet thicker than the foam is made is saved at the thickness that was priced', !foam.ok || (foam.dims?.height > 0 && foam.dims.height < 400), { ok: foam.ok, dims: foam.dims });
        // Left at the payment page, then cash: a mattress line is priced again from the website.
        const m = await started(fx, 'bkash', { items: [{ product: 'imperial-eurotop', division: 'mattress', dims: { width: 69, length: 81, height: 5 }, name: 'Imperial', quantity: 1, size: 'x' }] });
        r = await payCash(fx, m);
        check('a mattress left at the payment page is placed by cash at the same price', r.status === 200 && (await orderInDb(m.id)).status === 'pending', { status: r.status, msg: r.message });
    }
    r = await guestPost(fx, orderBody({ items: [{ product: P, quantity: 100 }] }));
    check('100 of one item is refused', r.status === 400, { status: r.status, msg: r.message });
    r = await guestPost(fx, orderBody({ items: [{ product: P, quantity: 99 }] }));
    check('99 of one item is taken', r.status < 300 && r.data?.order?.subtotal === 89100, { status: r.status, msg: r.message });

    // ── 3. Delivery: the page and the order follow one rule ──
    console.log('\n   · delivery');
    const quote = async (city) => (await call(fx, 'POST', '/shipping/quote', { body: { lines: [{ product: P, quantity: 1 }], subtotal: 900, city } })).data;
    const charged = async (who, over = {}) => { const g = await guest(fx, { items: [{ product: P, quantity: 1 }], who: person(who), ...over }); return { ship: g.order.shippingCost, id: g.id }; };
    for (const [city, area, cost] of [['Dhaka', 'inside_dhaka', 200], ['Mirpur', 'inside_dhaka', 200], ['উত্তরা', 'inside_dhaka', 200], ['Savar', 'inside_dhaka', 200], ['Chattogram', 'outside_dhaka', 500], ['Dhaka Road, Khulna', 'outside_dhaka', 500], ['Tongi', 'outside_dhaka', 500], ['Gazipur', 'outside_dhaka', 500]]) {
        const shown = await quote(city);
        const got = await charged({ city });
        check(`district "${city}": the page is told ${area} ৳${cost}, and the order charges the same`, shown?.area === area && shown.shippingCost === cost && got.ship === cost, { page: [shown?.area, shown?.shippingCost], order: got.ship });
    }
    let c = await charged({ city: 'Dhaka Road, Khulna' }, { shippingCost: 200 });
    check('the page showed ৳200 but the order charges ৳500: staff are told on the order', c.ship === 500 && /showed a delivery charge of ৳200/.test(await notes(c.id)), await notes(c.id));
    c = await charged({ city: 'Dhaka' }, { shippingCost: 500 });
    check('the page showed more than the order charges: no note', c.ship === 200 && (await notes(c.id)) === '', await notes(c.id));
    c = await charged({ city: 'Dhaka', area: 'Agrabad', address: 'House 4, Agrabad, Chattogram' }, { shippingCost: 200 });
    check('district Dhaka with a Chattogram address: charged by the district, and staff are told to ask', c.ship === 200 && /names Chattogram/.test(await notes(c.id)), await notes(c.id));
    c = await charged({ city: 'Dhaka' }, { shippingCost: 200 });
    check('an ordinary order gets no such note', (await notes(c.id)) === '', await notes(c.id));

    // ── 4. A way to pay that is switched off ──
    console.log('\n   · payment method');
    await col('sitecontents').updateOne({ _key: 'main' }, { $set: { 'payment.cod.active': false } }, { upsert: true });
    r = await guestPost(fx, orderBody({ items: [{ product: P, quantity: 1 }] }));
    const offMsg = r.message;
    const offStatus = r.status;
    await col('sitecontents').updateOne({ _key: 'main' }, { $set: { 'payment.cod.active': true } });
    check('cash on delivery switched off in the admin: a COD order sent by hand is refused', offStatus === 400 && /Cash on delivery is not available/.test(offMsg || ''), { status: offStatus, msg: offMsg });
    r = await guestPost(fx, orderBody({ items: [{ product: P, quantity: 1 }] }));
    check('…and taken again once it is switched on', r.status < 300, { status: r.status, msg: r.message });

    // ── 5. A price typed at the desk ──
    console.log('\n   · desk price');
    r = await desk({ items: [{ product: P, name: 'G1', price: 1, quantity: 1 }] }, 'online_sales');
    check('online sales cannot sell a ৳900 product for ৳1', r.status === 403 && /sells for ৳900/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await desk({ items: [{ product: P, name: 'G1', price: 900, quantity: 2 }] }, 'online_sales');
    check('…at its price the order is taken', r.status < 300 && r.data?.total === 2000, { status: r.status, msg: r.message, total: r.data?.total });
    const deskId = r.data?._id;
    const lineId = r.data?.items?.[0]?._id;
    r = await desk({ items: [{ product: P, name: 'G1', price: 1200, quantity: 1 }] }, 'online_sales');
    check('…and above its price too', r.status < 300 && r.data?.subtotal === 1200, { status: r.status, msg: r.message });
    r = await as('online_sales', 'PATCH', `/orders/admin/${deskId}`, { items: [{ line: lineId, quantity: 2, unitPrice: 500 }] });
    check('online sales cannot lower the price afterwards: changing an order is for a manager or an admin', r.status === 403, { status: r.status, msg: r.message });
    r = await as('manager', 'PATCH', `/orders/admin/${deskId}`, { items: [{ line: lineId, quantity: 2, unitPrice: 500 }] });
    check('a manager can', r.status === 200 && (await orderInDb(deskId)).subtotal === 1000, { status: r.status, msg: r.message });
    r = await desk({ items: [{ product: P, name: 'G1', price: 1, quantity: 1 }] }, 'admin');
    check('an admin can sell below the price', r.status < 300 && r.data?.subtotal === 1, { status: r.status, msg: r.message });
    await col('products').updateOne({ _id: new ObjectId(String(OFFER)) }, { $set: { offerEndDate: new Date(Date.now() + day) } });
    r = await desk({ items: [{ product: OFFER, name: 'G2', price: 700, quantity: 1 }] }, 'online_sales');
    check('a product on offer goes at its offer price', r.status < 300, { status: r.status, msg: r.message });

    // ── 6. Marked paid while the parcel is with the courier ──
    console.log('\n   · paid by hand, parcel out');
    let d = (await desk({ items: [{ product: P, name: 'G1', price: 900, quantity: 1 }] })).data;
    await move(d._id, 'confirmed');
    await move(d._id, 'courier_entry');
    r = await A('POST', `/courier/orders/${d._id}/packages/x/book`, { carrier: 'steadfast' });
    const sentCod = gateway.courier.filter((x) => x.kind === 'steadfast').pop()?.body?.cod_amount;
    r = await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'paid' });
    check('the courier will still ask for ৳1,100: marking it paid asks how the money came', r.status === 400 && /^This parcel is with /.test(r.message || '') && /৳1100/.test(r.message || '') && Number(sentCod) === 1100, { status: r.status, msg: r.message, sentCod });
    r = await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'paid', note: 'bKash to the office number' });
    o = await orderInDb(d._id);
    check('…with the reason it is marked paid, and the order says the courier must be told', r.status === 200 && o.paymentStatus === 'paid' && (o.timeline || []).some((t) => /set the cash to collect to ৳0 on the courier/.test(t.note || '')), { status: r.status, msg: r.message });
    d = (await desk({ items: [{ product: P, name: 'G1', price: 900, quantity: 1 }] })).data;
    r = await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'paid' });
    check('an order not yet with the courier is marked paid as before', r.status === 200, { status: r.status, msg: r.message });

    // ── 7. Money that will not come, on the Orders page ──
    console.log('\n   · orders page');
    let g = await guest(fx, { items: [{ product: P, quantity: 3 }], who: person({ city: 'Chattogram' }) });
    await move(g.id, 'confirmed');
    await move(g.id, 'courier_entry');
    await A('POST', `/courier/orders/${g.id}/packages/x/book`, { carrier: 'steadfast' });
    o = await orderInDb(g.id);
    await call(fx, 'POST', '/courier/webhook?secret=aud-hook', { body: { consignment_id: o.consignmentId, status: 'partial_delivered', cod_amount: 2000, delivery_charge: 110 } });
    const row = ((await A('GET', `/orders/admin/all?search=${g.order.orderId}`)).data || [])[0] || {};
    check('a partial delivery (৳2,000 of ৳3,200): the list says ৳1,200 will not come, not "settled"', row.received === 2000 && row.due === 0 && row.short === 1200, { received: row.received, due: row.due, short: row.short });
    const plain = ((await A('GET', `/orders/admin/all?search=${d.orderId}`)).data || [])[0] || {};
    check('an ordinary paid order has nothing short', plain.short === 0 && plain.received === 1100, { received: plain.received, short: plain.short });

    // ── 8. The money was given back: the courier message says so ──
    p = await started(fx, 'bkash', { items: [{ product: P, quantity: 1 }] });
    await bkashBack(fx, paymentIdOf(p.url), 'success');
    const txn = await col('transactions').findOne({ order: new ObjectId(String(p.id)), status: 'success' });
    await A('POST', `/payments/admin/${txn?._id}/refund`, { reason: 'gaps test' });
    await move(p.id, 'confirmed');
    await move(p.id, 'courier_entry');
    r = await A('POST', `/courier/orders/${p.id}/packages/x/book`, { carrier: 'steadfast' });
    check('an order whose money was given back is not sent out, and the message says why', r.status === 400 && /given back/.test(r.message || ''), { status: r.status, msg: r.message });

    // ── 9. Incomplete orders: the saved order is placed only while it is what the page shows ──
    console.log('\n   · incomplete orders');
    const track = (body) => call(fx, 'POST', '/checkouts/track', { body });
    p = await started(fx, 'bkash', { items: [{ product: P, quantity: 2 }] });
    const visit = () => col('checkoutvisits').findOne({ order: new ObjectId(String(p.id)) });
    let v = await visit();
    await track({ type: 'visit', device: p.body.device, items: [{ name: 'Something else', quantity: 1, price: 300 }], total: 500 });
    v = await visit();
    r = await as('online_sales', 'POST', `/checkouts/${v?._id}/order`, {});
    check('the customer changed the bag after the payment page: the old saved order is not placed', r.status === 409 && /changed the bag/.test(r.message || '') && (await orderInDb(p.id)).status === 'incomplete', { status: r.status, msg: r.message, bag: v?.items });
    await track({ type: 'visit', device: p.body.device, items: [{ name: 'G1 Plain 900', quantity: 2, price: 901 }], total: 1800 });
    v = await visit();
    r = await as('online_sales', 'POST', `/checkouts/${v?._id}/order`, {});
    check('the same bag again: staff place it on the phone', r.status < 300 && (await orderInDb(p.id)).status === 'pending', { status: r.status, msg: r.message });

    stopOne(fx.child);
});

/* ═══ Accounts and courier money: the faults closed on 24 Dec 2026 (step 3) ═══ */
test('accounts: every taka in the cash book', async () => {
    const day = 864e5;
    const fx = await startBackend('books', {
        ...KEYS, ORDERS_PER_IP_HOUR: '500',
        STEADFAST_API_KEY: 'aud_key', STEADFAST_SECRET_KEY: 'aud_secret', STEADFAST_BASE_URL: `http://localhost:${gateway.port}/steadfast`, STEADFAST_WEBHOOK_SECRET: 'aud-hook',
        PATHAO_BASE_URL: `http://localhost:${gateway.port}/pathao`, PATHAO_CLIENT_ID: 'aud', PATHAO_CLIENT_SECRET: 'aud', PATHAO_USERNAME: 'aud', PATHAO_PASSWORD: 'aud', PATHAO_STORE_ID: '7',
    });
    // The books are compared with the orders themselves, so this group starts with none.
    for (const name of ['orders', 'transactions', 'courierpayouts', 'returnrequests', 'moneyentries', 'balancechecks', 'vendorpayments', 'accountssettings']) await col(name).deleteMany({});
    gateway.sfPayments.length = 0;
    const S = (method, route, body) => call(fx, method, route, { token: tokens.superadmin, body });
    const A = (method, route, body) => call(fx, method, route, { token: tokens.admin, body });
    const desk = (body) => A('POST', '/orders/admin', { shippingAddress: person(), paymentMethod: 'cod', deliveryArea: 'inside_dhaka', ...body });
    const move = async (id, status, note) => { const r = await A('PATCH', `/orders/admin/${id}/status`, { status, note }); if (r.status !== 200) console.log(`NOTE  move ${status} failed`, r.status, r.message); return r; };
    const byHand = async (id) => { for (const s of ['confirmed', 'shipped', 'delivered']) await move(id, s); };
    const toCourier = async (id) => { await move(id, 'confirmed'); return move(id, 'courier_entry'); };
    const book = (id, carrier) => A('POST', `/courier/orders/${id}/packages/x/book`, { carrier });
    const hook = (body) => call(fx, 'POST', '/courier/webhook?secret=aud-hook', { body });
    const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10);
    const range = `from=${today}&to=${today}`;
    // The cash book: every account's closing, and the movements of one order.
    const cash = async () => {
        const d = (await S('GET', `/accounts/cashbook?${range}&limit=1000`)).data;
        const bal = Object.fromEntries((d?.accounts || []).map((a) => [a.key, a.closing]));
        return { bal, of: (no) => (d?.movements || []).filter((m) => m.ref === no), all: d?.movements || [] };
    };
    const delta = (a, b) => Object.fromEntries(Object.keys(b.bal).map((k) => [k, b.bal[k] - a.bal[k]]).filter(([, v]) => v));
    const same = (got, want) => JSON.stringify(Object.entries(got).sort()) === JSON.stringify(Object.entries(want).sort());
    // A customer sends goods back through Returns: every piece, or some.
    const sendBack = async (id, pieces) => {
        const od = await orderInDb(id);
        const buyer = jwt.sign({ userId: String(od.user), email: 'x@x', role: 'user' }, JWT_SECRET, { expiresIn: '2h' });
        const items = pieces || od.items.map((i) => ({ item: String(i._id), quantity: i.quantity }));
        const req = await call(fx, 'POST', '/returns', { token: buyer, body: { orderId: String(od._id), items, reason: 'damaged' } });
        if (!req.data?._id) console.log('NOTE  return request failed', req.status, req.message);
        return req.data;
    };
    const approve = (ret) => A('PATCH', `/returns/admin/${ret._id}/approve`, {});
    const refund = (ret) => A('PATCH', `/returns/admin/${ret._id}/refund`, {});

    const P = await addProduct(900, { name: 'B1 Plain 900' });
    const BIG = await addProduct(2000, { name: 'B2 Plain 2000' });
    const OFFER = await addProduct(1500, { name: 'B3 Offer 1500 (MRP 2000)', originalPrice: 2000 });
    const MAT = await addProduct(10000, { name: 'B4 Mattress 10000' });
    const PIL = await addProduct(1000, { name: 'B5 Pillow 1000' });
    let r; let o; let before; let after; let d;

    // ── 1. Delivered by the courier, paid out, then the customer sends it all back ──
    console.log('\n   · delivered, paid out, then returned and refunded');
    d = (await desk({ items: [{ product: BIG, name: 'B2 Plain 2000', price: 2000, quantity: 1 }] })).data;      // 2000 + 200 delivery
    check('a ৳2,200 order (goods 2,000 + delivery 200)', d?.total === 2200, d?.total);
    await toCourier(d._id);
    await book(d._id, 'steadfast');
    o = await orderInDb(d._id);
    await hook({ consignment_id: o.consignmentId, invoice: o.orderId, status: 'delivered', cod_amount: 2200, delivery_charge: 70, cod_charge: 22 });
    gateway.sfPayments.push({ id: 9101, amount: 2108, created_at: new Date().toISOString(), consignments: [{ consignment_id: o.consignmentId, invoice: o.orderId, cod_amount: 2200, delivery_charge: 70, cod_charge: 22, status: 'delivered' }] });
    before = await cash();
    r = await S('POST', '/courier-payouts/sync', {});
    after = await cash();
    check('the courier pays ৳2,108 for it: the bank has ৳2,108 more and the courier owes nothing', same(delta(before, after), { bank: 2108, courier: -2108 }) && after.bal.courier === 0, { sync: r.status, delta: delta(before, after), courier: after.bal.courier });
    const back1 = await sendBack(d._id);
    check('the customer asks to send it all back: ৳2,000 to give back (the goods, not the delivery charge)', back1?.refundAmount === 2000, back1?.refundAmount);
    before = after;
    r = await approve(back1);
    after = await cash();
    o = await orderInDb(d._id);
    check('the return is approved: the order is returned, and the courier\'s side of it stays a delivery', r.status === 200 && o.status === 'returned' && o.returnedByCustomer === true && same(delta(before, after), {}), { status: r.status, order: o.status, flag: o.returnedByCustomer, delta: delta(before, after) });
    let pay = (await S('GET', '/courier-payouts/overview')).data;
    check('…Payouts does not count it as a courier return, and nothing is still to come', pay?.rightNow?.returns30 === 0 && pay?.stillToCome?.value === 0, { returns: pay?.rightNow?.returns30, toCome: pay?.stillToCome });
    r = await refund(back1);
    after = await cash();
    o = await orderInDb(d._id);
    const refundMoves = after.of(o.orderId).filter((m) => m.kind === 'refund');
    check('the money is given back: ৳2,000 leaves the bank, and ৳108 of that order stays', r.status === 200 && o.paymentStatus === 'refunded' && same(delta(before, after), { bank: -2000 }) && refundMoves.length === 1 && refundMoves[0].out === 2000 && refundMoves[0].account === 'bank',
        { status: r.status, msg: r.message, delta: delta(before, after), refundMoves });

    // ── 2. A whole return gives back the goods, not the delivery charge ──
    console.log('\n   · whole return: the delivery charge stays');
    d = (await desk({ items: [{ product: PIL, name: 'B5 Pillow 1000', price: 1000, quantity: 1 }], shipping: { mode: 'custom', amount: 60 } })).data;
    before = await cash();
    await byHand(d._id);
    after = await cash();
    check('a ৳1,060 order handed over for cash: ৳1,060 in cash', d?.total === 1060 && same(delta(before, after), { cash: 1060 }), { total: d?.total, delta: delta(before, after) });
    const back2 = await sendBack(d._id);
    await approve(back2);
    before = after;
    r = await refund(back2);
    after = await cash();
    o = await orderInDb(d._id);
    check('it all comes back and ৳1,000 is given back: ৳1,000 leaves the cash, ৳60 stays', r.status === 200 && back2?.refundAmount === 1000 && same(delta(before, after), { cash: -1000 }), { status: r.status, refundAmount: back2?.refundAmount, delta: delta(before, after) });
    const an = (await S('GET', `/reports/sales?${range}`)).data;
    const backToday = (await col('orders').find({ paymentStatus: 'refunded' }).toArray()).reduce((a, x) => a + ((x.timeline || []).filter((t) => ['refunded', 'payment_refunded'].includes(t.status)).pop()?.amount || 0), 0);
    check('Analytics "refunded on these dates" is what really went back (৳3,000), the same as the cash book', an?.onDates?.refunded === 3000 && backToday === 3000 && after.all.filter((m) => m.kind === 'refund').reduce((a, m) => a + m.out, 0) === 3000,
        { analytics: an?.onDates?.refunded, steps: backToday, book: after.all.filter((m) => m.kind === 'refund').reduce((a, m) => a + m.out, 0) });

    // ── 3. An advance stays in its own account ──
    console.log('\n   · the advance and the rest, each in its own account');
    before = await cash();
    d = (await desk({ items: [{ product: MAT, name: 'B4 Mattress 10000', price: 10000, quantity: 2 }, { product: BIG, name: 'B2 Plain 2000', price: 2000, quantity: 2 }], shipping: { mode: 'custom', amount: 1000 }, advancePaid: 5000, advanceMethod: 'bkash' })).data;
    after = await cash();
    check('a ৳25,000 order with ৳5,000 in advance by bKash: bKash has ৳5,000 less its fee', d?.total === 25000 && same(delta(before, after), { bkash: 5000 - 75 }), { total: d?.total, delta: delta(before, after) });
    before = after;
    await byHand(d._id);
    after = await cash();
    o = await orderInDb(d._id);
    check('the other ৳20,000 comes in cash at the door: cash ৳20,000, and bKash keeps its ৳5,000', o.paymentStatus === 'paid' && same(delta(before, after), { cash: 20000 }), { pay: o.paymentStatus, delta: delta(before, after) });
    const kinds = after.of(o.orderId).filter((m) => m.in).map((m) => `${m.kind}:${m.account}:${m.in}`).sort();
    check('…two lines in the book: advance in bKash, cash in Cash', same(kinds, ['advance:bkash:5000', 'cash:cash:20000']), kinds);

    // ── 4. A courier payout written by hand with no parcel numbers ──
    console.log('\n   · a payout with no parcel numbers');
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }] })).data;      // 1100
    await toCourier(d._id);
    await book(d._id, 'pathao');
    o = await orderInDb(d._id);
    gateway.pathaoState.set(String(o.consignmentId), { order_status: 'Delivered', collected_amount: 1100, delivery_fee: 110, cod_fee: 11 });
    await A('GET', `/courier/orders/${d._id}/packages/x/status`);
    o = await orderInDb(d._id);
    before = await cash();
    pay = (await S('GET', '/courier-payouts/overview')).data;
    check('a Pathao parcel is delivered: the courier holds ৳979 for it (1,100 − 110 − 11), on both pages', o.status === 'delivered' && before.bal.courier === 979 && pay?.stillToCome?.value === 979, { status: o.status, book: before.bal.courier, payouts: pay?.stillToCome });
    r = await S('POST', '/courier-payouts/manual', { carrier: 'pathao', amount: 979, paidAt: today, reference: 'PT-HAND-1' });
    after = await cash();
    pay = (await S('GET', '/courier-payouts/overview')).data;
    check('Pathao pays ৳979, written in without parcel numbers: the bank has it and the courier owes ৳0 — never both', r.status < 300 && same(delta(before, after), { bank: 979, courier: -979 }) && after.bal.courier === 0,
        { status: r.status, msg: r.message, delta: delta(before, after), courier: after.bal.courier });
    check('…and the Payouts page says the same: ৳0 still to come, ৳979 paid without parcel numbers', pay?.stillToCome?.value === 0 && pay?.stillToCome?.onAccount?.value === 979 && pay?.stillToCome?.onAccount?.n === 1, pay?.stillToCome);
    const handPayout = r.data?._id;

    // ── 5. The courier's charge on a parcel it brought back ──
    console.log('\n   · the courier charge on returned parcels');
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }] })).data;
    await toCourier(d._id);
    await book(d._id, 'steadfast');
    o = await orderInDb(d._id);
    await hook({ consignment_id: o.consignmentId, invoice: o.orderId, status: 'cancelled', cod_amount: 0, delivery_charge: 60 });
    await move(d._id, 'returned', 'The courier brought it back');
    o = await orderInDb(d._id);
    after = await cash();
    let sum = (await S('GET', `/accounts/summary?${range}`)).data;
    const unsoldNos = new Set((await col('orders').find({ $or: [{ status: { $in: ['cancelled', 'returned', 'refunded'] } }, { paymentStatus: 'refunded' }] }).toArray()).map((x) => x.orderId));
    const bookUnsold = after.all.filter((m) => m.kind === 'courier_charges' && unsoldNos.has(m.ref)).reduce((a, m) => a + m.out, 0);
    const bookAll = after.all.filter((m) => m.kind === 'courier_charges').reduce((a, m) => a + m.out, 0);
    check('the courier brings a parcel back: the order is returned and its charge is in the cash book', o.status === 'returned' && !o.returnedByCustomer && after.of(o.orderId).some((m) => m.kind === 'courier_charges' && m.out > 0), { status: o.status, moves: after.of(o.orderId) });
    check('Accounts shows the courier cost of returned parcels, the same as the cash book', sum?.courierReturned?.amount === bookUnsold && bookUnsold > 0 && sum?.courierReturned?.count === 2, { accounts: sum?.courierReturned, book: bookUnsold });
    check('…courier cost of the sales + of returned parcels = every courier charge in the cash book', sum?.courier + sum?.courierReturned?.amount === bookAll, { sales: sum?.courier, returned: sum?.courierReturned?.amount, book: bookAll });
    check('…and the profit after them is given too', sum?.profitAfterReturned === sum?.profit - sum?.courierReturned?.amount, { profit: sum?.profit, after: sum?.profitAfterReturned });
    let daily = (await S('GET', `/accounts/daily?${range}`)).data;
    check('the day-by-day page has the same figure', daily?.courierReturned === sum?.courierReturned?.amount && daily?.periods?.[0]?.courierReturned === sum?.courierReturned?.amount, { daily: daily?.courierReturned, period: daily?.periods?.[0]?.courierReturned });

    // ── 6. Marked paid by hand while the parcel is with the courier ──
    console.log('\n   · marked paid while the parcel is out');
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }] })).data;      // 1100
    await toCourier(d._id);
    await book(d._id, 'steadfast');
    before = await cash();
    r = await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'paid', note: 'Came by bKash to the office number' });
    o = await orderInDb(d._id);
    after = await cash();
    check('a parcel out for ৳1,100 is marked paid by hand: the courier is to collect ৳0 now and the old figure is kept', r.status === 200 && o.paymentStatus === 'paid' && o.courierCod === 0 && o.courierCodBefore === 1100, { status: r.status, msg: r.message, cod: o.courierCod, was: o.courierCodBefore });
    check('…and the ৳1,100 is in the book at once, not waiting for the courier', same(delta(before, after), { cash: 1100 }), delta(before, after));
    await hook({ consignment_id: o.consignmentId, invoice: o.orderId, status: 'delivered', cod_amount: 0, delivery_charge: 60, cod_charge: 0 });
    before = after;
    after = await cash();
    o = await orderInDb(d._id);
    check('the courier delivers it and collects nothing: only its ৳60 charge is added', o.status === 'delivered' && same(delta(before, after), { courier: -60 }), { status: o.status, delta: delta(before, after) });
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }] })).data;
    await toCourier(d._id);
    await book(d._id, 'steadfast');
    await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'paid', note: 'Came by bKash' });
    r = await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'pending', note: 'Wrong order' });
    o = await orderInDb(d._id);
    check('"paid" taken back on such a parcel: the cash to collect is ৳1,100 again', r.status === 200 && o.paymentStatus === 'pending' && o.courierCod === 1100 && o.courierCodBefore == null, { status: r.status, msg: r.message, cod: o.courierCod, was: o.courierCodBefore });

    // ── 7. The real MRP on a website order ──
    console.log('\n   · MRP on a website order');
    const g = await guest(fx, { items: [{ product: OFFER, quantity: 2 }] });
    o = await orderInDb(g.id);
    check('a website order of an offer product keeps its MRP: sold at ৳1,500, MRP ৳2,000', o.items[0].price === 1500 && o.items[0].originalPrice === 2000, o.items[0]);
    await move(g.id, 'confirmed');
    const lines = (await S('GET', `/accounts/lines?${range}&q=B3&limit=50`)).data;
    const line = (lines?.rows || []).find((x) => x.orderNo === o.orderId);
    check('Accounts shows MRP ৳2,000 and an MRP discount of ৳1,000 on it', line?.mrp === 2000 && line?.mrpDiscount === 1000 && line?.lineSale === 3000, line && { mrp: line.mrp, disc: line.mrpDiscount, sale: line.lineSale });

    // ── 8. A piece that came back leaves its own product's sales ──
    console.log('\n   · part return: the right product');
    d = (await desk({ items: [{ product: MAT, name: 'B4 Mattress 10000', price: 10000, quantity: 1 }, { product: PIL, name: 'B5 Pillow 1000', price: 1000, quantity: 2 }], shipping: { mode: 'custom', amount: 0 } })).data;
    await byHand(d._id);
    o = await orderInDb(d._id);
    const pillow = o.items.find((i) => /Pillow/.test(i.name));
    const back3 = await sendBack(d._id, [{ item: String(pillow._id), quantity: 1 }]);
    await approve(back3);
    before = await cash();
    r = await refund(back3);
    after = await cash();
    o = await orderInDb(d._id);
    check('one of two pillows comes back and ৳1,000 is given back from the cash', r.status === 200 && o.status === 'delivered' && o.returnedAmount === 1000 && same(delta(before, after), { cash: -1000 }), { status: r.status, msg: r.message, order: o.status, back: o.returnedAmount, delta: delta(before, after) });
    const accProducts = (await S('GET', `/accounts/lines?${range}&limit=100`)).data?.rows?.filter((x) => x.orderNo === o.orderId).map((x) => `${x.product}:${x.netSale}`).sort();
    check('Accounts takes it off the pillow, not off every product: mattress ৳10,000, pillow ৳1,000', same(accProducts || [], ['B4 Mattress 10000:10000', 'B5 Pillow 1000:1000']), accProducts);
    const anOf = async (q) => (await S('GET', `/reports/sales?${range}`)).data?.products?.find((x) => String(x.name || '').includes(q));
    const accOf = async (q) => (await S('GET', `/accounts/products?${range}&q=${encodeURIComponent(q)}`)).data?.totals?.netSale;
    const [anMat, anPil] = [await anOf('B4 Mattress'), await anOf('B5 Pillow')];
    check('…the same as Analytics, product by product', anMat && anPil && await accOf('B4 Mattress') === anMat.value && await accOf('B5 Pillow') === anPil.value, { analytics: { mattress: anMat?.value, pillow: anPil?.value }, accounts: { mattress: await accOf('B4 Mattress'), pillow: await accOf('B5 Pillow') } });
    sum = (await S('GET', `/accounts/summary?${range}`)).data;
    const anNow = (await S('GET', `/reports/sales?${range}`)).data;
    check('Accounts sales + delivery still equal Analytics sales, to the taka', sum?.netSale + sum?.deliveryCharged === anNow?.totals?.soldValue, { accounts: sum?.netSale + sum?.deliveryCharged, analytics: anNow?.totals?.soldValue });

    // ── 9. Money in and out for a day: real money only ──
    console.log('\n   · money in and out of a day');
    const web = await started(fx, 'sslcommerz', { items: [{ product: P, quantity: 1 }] });      // 1100 through the gateway
    r = await sslBack(fx, 'success', gateway.sslPay([...gateway.ssl.keys()].pop()));
    o = await orderInDb(web.id);
    check('a ৳1,100 order is paid through the gateway', o.paymentStatus === 'paid' && o.total === 1100, { pay: o.paymentStatus, total: o.total, back: r.status });
    daily = (await S('GET', `/accounts/daily?${range}`)).data;
    after = await cash();
    const INTERNAL = ['payout', 'settlement', 'transfer_in', 'transfer_out'];
    const realIn = after.all.filter((m) => !INTERNAL.includes(m.kind) && m.kind !== 'opening').reduce((a, m) => a + m.in, 0);
    const realOut = after.all.filter((m) => !INTERNAL.includes(m.kind) && m.kind !== 'opening').reduce((a, m) => a + m.out, 0);
    const movedIn = after.all.filter((m) => INTERNAL.includes(m.kind)).reduce((a, m) => a + m.in, 0);
    check('"money in" and "money out" of the day leave out moves between own accounts', daily?.money?.in === realIn && daily?.money?.out === realOut && daily?.periods?.[0]?.money?.moved === movedIn && movedIn > 0,
        { page: daily?.money, moved: daily?.periods?.[0]?.money?.moved, book: { realIn, realOut, movedIn } });
    check('…so in − out is what the accounts really gained today', realIn - realOut === Object.values(after.bal).reduce((a, b) => a + b, 0), { net: realIn - realOut, accounts: after.bal });

    // ── 10. Every order against the book ──
    console.log('\n   · the orders against the cash book');
    let bal = (await S('GET', `/accounts/balance?date=${today}`)).data;
    check('the two sides of the full account are equal', bal?.balanced === true && bal?.left?.total === bal?.right?.total, { left: bal?.left?.total, right: bal?.right?.total });
    check('every order\'s own money (came in − given back) is what the cash book holds for it', bal?.orders?.match === true && bal?.orders?.difference === 0 && bal?.orders?.held === bal?.orders?.inBook && bal?.orders?.held > 0, bal?.orders);
    const all = await col('orders').find({}).toArray();
    const heldByHand = all.reduce((a, x) => {
        const came = x.paymentStatus === 'paid' ? x.total : x.paymentStatus === 'refunded' ? (x.paidAt ? x.total : Math.min(x.total, (x.advancePaid || 0) + (x.courierCollected || 0))) : Math.min(x.total, (x.advancePaid || 0) + (x.courierCollected || 0));
        const backs = (x.timeline || []).filter((t) => ['part_refunded', 'refunded', 'payment_refunded'].includes(t.status)).reduce((s, t) => s + (t.amount || 0), 0);
        return a + came - backs;
    }, 0);
    check('…and that figure is the orders\' own, worked out here from the database', bal?.orders?.held === heldByHand, { page: bal?.orders?.held, here: heldByHand });
    // Now break one order behind the book's back: the courier is said to have collected ৳100 less than the order was paid.
    const victim = all.find((x) => x.carrier && /steadfast/i.test(x.carrier) && x.status === 'delivered' && x.courierCollected === 2200) || all.find((x) => x.courierCollected > 0 && x.status === 'delivered');
    if (victim) {
        await col('orders').updateOne({ _id: victim._id }, { $set: { courierCollected: victim.courierCollected - 100 } });
        bal = (await S('GET', `/accounts/balance?date=${today}`)).data;
        check('an order whose courier cash is ৳100 short of what the order says is found and named', bal?.orders?.match === false && bal?.orders?.difference === -100 && bal?.orders?.rows?.length === 1 && bal?.orders?.rows?.[0]?.orderNo === victim.orderId, bal?.orders);
        await col('orders').updateOne({ _id: victim._id }, { $set: { courierCollected: victim.courierCollected } });
    } else skip('an order whose courier cash is short is found', 'no delivered courier parcel in this run');

    // ── 11. Settings: the opening day, the gateway's own account, the couriers' COD rate ──
    console.log('\n   · settings');
    r = await S('PUT', '/accounts/settings', { openingBalances: { bank: 5000 } });
    check('an opening balance with no opening date is refused, with the reason', r.status === 400 && /opening date/i.test(r.message || ''), { status: r.status, msg: r.message });
    r = await S('PUT', '/accounts/settings', { openingBalances: { bank: 5000 }, openingDate: today });
    before = await cash();
    check('…with the day it is saved, and the bank opens ৳5,000 higher', r.status === 200 && before.bal.bank === after.bal.bank + 5000, { status: r.status, msg: r.message, bank: before.bal.bank, was: after.bal.bank });
    await S('PUT', '/accounts/settings', { openingBalances: { bank: 0 }, openingDate: '' });
    r = await S('PUT', '/accounts/settings', { gatewaySettlesTo: 'gateway' });
    before = await cash();
    check('online money can be kept in the gateway\'s own account', r.status === 200 && before.bal.gateway > 0, { status: r.status, gateway: before.bal.gateway });
    r = await S('POST', '/accounts/entries', { kind: 'expense', amount: 100, date: today, from: 'gateway', note: 'not allowed' });
    check('…nothing can be spent straight out of it', r.status === 400, { status: r.status, msg: r.message });
    const inGateway = before.bal.gateway;
    r = await S('POST', '/accounts/entries', { kind: 'transfer', amount: inGateway, date: today, from: 'gateway', to: 'bank', note: 'Gateway paid out' });
    after = await cash();
    check('…and it can be moved to the bank when the gateway pays out', r.status < 300 && same(delta(before, after), { gateway: -inGateway, bank: inGateway }), { status: r.status, msg: r.message, delta: delta(before, after) });
    bal = (await S('GET', `/accounts/balance?date=${today}`)).data;
    check('the full account is still equal after it', bal?.balanced === true && bal?.orders?.match === true, { balanced: bal?.balanced, orders: bal?.orders?.match });
    if (r.data?._id) await S('DELETE', `/accounts/entries/${r.data._id}`);
    await S('PUT', '/accounts/settings', { gatewaySettlesTo: 'bank' });

    r = await S('POST', '/accounts/entries', { kind: 'transfer', amount: 100, date: today, from: 'gateway', to: 'bank', note: 'Nothing is there' });
    check('with online money going straight to the bank, nothing can be moved out of the gateway account', r.status === 400 && /straight to the bank/.test(r.message || ''), { status: r.status, msg: r.message });
    await S('PUT', '/accounts/settings', { gatewaySettlesTo: 'gateway' });
    r = await S('POST', '/accounts/entries', { kind: 'transfer', amount: inGateway + 1, date: today, from: 'gateway', to: 'bank', note: 'Too much' });
    check('…and never more than it holds', r.status === 400 && /is in the gateway account/.test(r.message || ''), { status: r.status, msg: r.message });
    const moved = await S('POST', '/accounts/entries', { kind: 'transfer', amount: 100, date: today, from: 'gateway', to: 'bank', note: 'Part paid out' });
    r = await S('PUT', '/accounts/settings', { gatewaySettlesTo: 'bank' });
    check('while such a transfer stands, online money cannot be switched back to "straight to the bank" (it would be in the bank twice)', moved.status < 300 && r.status === 400, { transfer: moved.status, status: r.status, msg: r.message });
    if (moved.data?._id) await S('DELETE', `/accounts/entries/${moved.data._id}`);
    r = await S('PUT', '/accounts/settings', { gatewaySettlesTo: 'bank' });
    check('…the transfer deleted: it can', r.status === 200 && r.data?.gatewaySettlesTo === 'bank', { status: r.status, msg: r.message });

    // ── 12. What the review found ──
    console.log('\n   · refunds made by hand');
    // The payment is refunded, then the order's status is set to Refunded too: the refund stays in the book.
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }], shipping: { mode: 'custom', amount: 100 } })).data;      // 1000
    await byHand(d._id);
    before = await cash();
    r = await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'refunded', note: 'Customer changed mind' });
    after = await cash();
    check('a ৳1,000 payment is refunded by hand: ৳1,000 leaves the cash', r.status === 200 && same(delta(before, after), { cash: -1000 }), { status: r.status, msg: r.message, delta: delta(before, after) });
    r = await move(d._id, 'refunded', 'Closed');
    before = after;
    after = await cash();
    o = await orderInDb(d._id);
    const steps = (o.timeline || []).filter((t) => ['refunded', 'payment_refunded'].includes(t.status)).map((t) => `${t.status}:${t.amount ?? ''}`);
    check('…then the order is set to Refunded as well (a second step that says ৳0): the refund is still in the book, once', r.status === 200 && o.status === 'refunded' && same(delta(before, after), {}) && after.of(o.orderId).filter((m) => m.kind === 'refund').reduce((a, m) => a + m.out, 0) === 1000,
        { status: r.status, steps, delta: delta(before, after), refunds: after.of(o.orderId).filter((m) => m.kind === 'refund') });
    // Returned by hand (not through Returns), then refunded by hand: the goods' money, not the delivery charge.
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }], shipping: { mode: 'custom', amount: 100 } })).data;      // 1000
    await byHand(d._id);
    await move(d._id, 'returned', 'Customer brought it back');
    before = await cash();
    r = await move(d._id, 'refunded', 'Money given back');
    after = await cash();
    o = await orderInDb(d._id);
    check('an order returned and refunded from the status menu gives back ৳900 (the goods), and the ৳100 delivery stays', r.status === 200 && o.paymentStatus === 'refunded' && same(delta(before, after), { cash: -900 }), { status: r.status, msg: r.message, delta: delta(before, after) });

    console.log('\n   · a delivered parcel returned from the status menu');
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }], advancePaid: 300, advanceMethod: 'bkash' })).data;      // 1100, courier to collect 800
    await toCourier(d._id);
    await book(d._id, 'pathao');
    for (const s of ['shipped', 'delivered']) await move(d._id, s);      // Pathao says nothing: staff mark it delivered
    o = await orderInDb(d._id);
    before = await cash();
    await move(d._id, 'returned', 'Customer sent it back');
    after = await cash();
    o = await orderInDb(d._id);
    check('marked delivered by hand, then Returned by hand: it stays a delivery for the courier (the cash was collected)', o.status === 'returned' && o.returnedByCustomer === true && same(delta(before, after), {}), { status: o.status, flag: o.returnedByCustomer, delta: delta(before, after) });
    before = after;
    r = await move(d._id, 'refunded', 'Money given back');
    after = await cash();
    check('its ৳900 is given back out of the money that came last: ৳800 of the courier\'s (bank) and ৳100 of the bKash advance', r.status === 200 && same(delta(before, after), { bank: -800, bkash: -100 }), { status: r.status, msg: r.message, delta: delta(before, after) });

    console.log('\n   · more courier cases');
    r = await S('POST', '/courier-payouts/manual', { carrier: 'steadfast', amount: 500, paidAt: today, reference: 'SF-HAND' });
    check('a Steadfast payout cannot be typed in without parcel numbers (Sync brings them, and the money would count twice)', r.status === 400 && /parcel numbers/.test(r.message || ''), { status: r.status, msg: r.message });
    // Marked paid by hand, yet the courier collects the cash as well: both are in the book and the order is named.
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }] })).data;      // 1100
    await toCourier(d._id);
    await book(d._id, 'steadfast');
    await A('PATCH', `/orders/admin/${d._id}/payment`, { paymentStatus: 'paid', note: 'Came by bKash' });
    o = await orderInDb(d._id);
    before = await cash();
    await hook({ consignment_id: o.consignmentId, invoice: o.orderId, status: 'delivered', cod_amount: 1100, delivery_charge: 60, cod_charge: 0 });
    after = await cash();
    bal = (await S('GET', `/accounts/balance?date=${today}`)).data;
    check('paid by hand, and the courier collects ৳1,100 all the same: that cash is in the book too, not swapped for the first payment', same(delta(before, after), { courier: 1040 }), delta(before, after));
    check('…and the orders check names it: ৳1,100 more in the book than the order says', bal?.orders?.match === false && bal?.orders?.rows?.some((x) => x.orderNo === o.orderId && x.inBook - x.held === 1100), bal?.orders);

    // The couriers' COD rate: a delivered Pathao parcel whose COD charge the courier has not reported.
    d = (await desk({ items: [{ product: P, name: 'B1 Plain 900', price: 900, quantity: 1 }], shipping: { mode: 'custom', amount: 100 } })).data;      // 1000
    await toCourier(d._id);
    await book(d._id, 'pathao');
    o = await orderInDb(d._id);
    gateway.pathaoState.set(String(o.consignmentId), { order_status: 'Delivered', collected_amount: 1000, delivery_fee: 80 });
    await A('GET', `/courier/orders/${d._id}/packages/x/status`);
    o = await orderInDb(d._id);
    const chargeOf = async () => (await cash()).of(o.orderId).filter((m) => m.kind === 'courier_charges').reduce((a, m) => a + m.out, 0);
    const fee = o.courierFee || 0;
    check('a delivered Pathao parcel with no COD charge reported: 1% of the cash is assumed', o.status === 'delivered' && o.courierCodCharge == null && await chargeOf() === fee + 10, { status: o.status, fee, codCharge: o.courierCodCharge, charge: await chargeOf() });
    r = await S('PUT', '/accounts/settings', { codChargePct: { pathao: 2 } });
    check('the rate is changed to 2% in Settings: the book and the Payouts page use it', r.status === 200 && r.data?.codChargePct?.pathao === 2 && await chargeOf() === fee + 20, { status: r.status, saved: r.data?.codChargePct, charge: await chargeOf() });
    pay = (await S('GET', '/courier-payouts/overview')).data;
    after = await cash();
    check('…and "still to come" on Payouts is the courier\'s balance in the book', pay?.stillToCome?.value === after.bal.courier, { payouts: pay?.stillToCome?.value, book: after.bal.courier });
    r = await S('PUT', '/accounts/settings', { codChargePct: { pathao: 25 } });
    check('a rate above 20% is refused', r.status === 400, { status: r.status, msg: r.message });
    await S('PUT', '/accounts/settings', { codChargePct: { pathao: 1 } });
    void handPayout; void day;
});

/* ═══ Vendors: campaigns, the locked price and the vendor's money (step 4, 24 Dec 2026) ═══ */
test('vendor: campaigns, the locked price, one money rule', async () => {
    const fx = await startBackend('vendors', { ...KEYS, ORDERS_PER_IP_HOUR: '500' });
    for (const name of ['orders', 'transactions', 'courierpayouts', 'returnrequests', 'moneyentries', 'balancechecks', 'vendorpayments', 'accountssettings', 'vendors', 'vendorprices', 'vendorcampaigns']) await col(name).deleteMany({});
    const S = (method, route, body) => call(fx, method, route, { token: tokens.superadmin, body });
    const A = (method, route, body) => call(fx, method, route, { token: tokens.admin, body });
    const O = (method, route, body) => call(fx, method, route, { token: tokens.online_sales, body });
    const M = (method, route, body) => call(fx, method, route, { token: tokens.manager, body });
    const dayOf = (plus) => new Date(Date.now() + 6 * 36e5 + plus * 864e5).toISOString().slice(0, 10);
    const today = dayOf(0);
    const range = `from=${today}&to=${today}`;
    const move = async (id, status, note) => { const r = await A('PATCH', `/orders/admin/${id}/status`, { status, note }); if (r.status !== 200) console.log(`NOTE  move ${status} failed`, r.status, r.message); return r; };
    const byHand = async (id) => { for (const s of ['confirmed', 'shipped', 'delivered']) await move(id, s); };
    const challan = async (id) => (await A('GET', `/orders/admin/${id}/vendor-challan`)).data;
    let r; let o; let d; let ch;

    // ── 1. The vendor, with its details ──
    console.log('\n   · the vendor and its details');
    r = await O('POST', '/vendors', { name: 'Flow Mart' });
    check('online sales cannot add a vendor', r.status === 403, r.status);
    r = await A('POST', '/vendors', { name: 'Flow Mart', defaultCommission: 5, legalName: 'Flow Mart Ltd', tradeLicense: 'TRAD/DSCC/123', bin: '000123', contactRole: 'Category manager',
        accountsPerson: 'Accounts desk', accountsPhone: '01700000000', settleBy: 'bank', bankName: 'Test Bank', bankAccountNo: '123456', settleCycle: 'Every 15 days', agreementFrom: '2026-01-01', agreementTo: '2027-12-31', returnTerms: '7 days' });
    const vid = r.data?._id;
    check('an admin adds a vendor with its company, settlement and agreement details', r.status === 201 && r.data?.legalName === 'Flow Mart Ltd' && r.data?.settleBy === 'bank' && r.data?.bankAccountNo === '123456' && String(r.data?.agreementTo || '').startsWith('2027-12-31'),
        { status: r.status, msg: r.message, got: r.data });
    r = await A('PATCH', `/vendors/${vid}`, { settleBy: 'cheque' });
    check('a way of settling that does not exist is refused', r.status === 400, { status: r.status, msg: r.message });
    r = await A('PATCH', `/vendors/${vid}`, { agreementFrom: '2027-01-01', agreementTo: '2026-01-01' });
    check('an agreement that ends before it starts is refused', r.status === 400, { status: r.status, msg: r.message });

    // ── 2. Campaigns ──
    console.log('\n   · campaigns');
    r = await O('POST', `/vendors/${vid}/campaigns`, { name: 'Sneaky', validFrom: today, discountPct: 50, commissionValue: 0 });
    check('online sales cannot add or change a campaign', r.status === 403, r.status);
    r = await A('POST', `/vendors/${vid}/campaigns`, { name: 'Regular', validFrom: dayOf(-10), discountPct: 10, commissionType: 'percent', commissionValue: 8 });
    check('a campaign with no end date: 10% off MRP, 8% commission', r.status === 201 && r.data?.state === 'running', { status: r.status, msg: r.message });
    r = await A('POST', `/vendors/${vid}/campaigns`, { name: 'Winter sale', validFrom: today, validTo: dayOf(5), discountPct: 20, commissionType: 'percent', commissionValue: 10 });
    const winter = r.data?._id;
    let list = (await A('GET', `/vendors/${vid}/campaigns`)).data || [];
    const regular = list.find((c) => c.name === 'Regular' && c.state === 'ended');
    const again = list.find((c) => c.name === 'Regular' && c.state !== 'ended');
    check('a dated campaign from today: the open one stops yesterday and carries on by itself the day after this one ends', r.status === 201 && list.length === 3 && !!regular?.validTo && again?.state === 'upcoming' && !again?.validTo,
        { status: r.status, msg: r.message, list: list.map((c) => [c.name, c.state, c.validFrom, c.validTo]) });
    r = await A('POST', `/vendors/${vid}/campaigns`, { name: 'Clash', validFrom: dayOf(2), validTo: dayOf(8), discountPct: 30, commissionValue: 5 });
    check('two campaigns cannot run on the same day', r.status === 400 && /same day/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await A('POST', `/vendors/${vid}/campaigns`, { name: 'Give away', validFrom: dayOf(20), discountPct: 100, commissionValue: 5 });
    check('a discount of 100% is refused', r.status === 400, { status: r.status, msg: r.message });

    const BIG = await addProduct(2000, { name: 'V1 Big 2000' });
    const OFFER = await addProduct(1500, { name: 'V2 Offer 1500 (MRP 2000)', originalPrice: 2000 });
    const ROW = await addProduct(1000, { name: 'V3 Row 1000' });
    const VAR = await addProduct(1000, { name: 'V4 Sizes', variants: [
        { _id: new ObjectId(), color: 'Red', size: 'Small', price: 1000, originalPrice: 0, sku: 'V4-RS', images: [] },
        { _id: new ObjectId(), color: 'Red', size: 'Large', price: 1800, originalPrice: 2200, sku: 'V4-RL', images: [] },
    ] });
    r = await A('POST', `/vendors/${vid}/prices`, { productKey: ROW, productName: 'V3 Row 1000', mrp: 1000, salePrice: 900, commissionType: 'fixed', commissionValue: 40, validFrom: dayOf(-1) });
    check('one product gets its own price with this vendor (MRP 1,000, sells at 900, ৳40 a piece)', r.status === 201, { status: r.status, msg: r.message });

    // ── 3. The price an order line gets ──
    console.log('\n   · the price is filled in and locked');
    r = await O('GET', `/vendors/${vid}/price?product=${BIG}&name=V1%20Big%202000&mrp=1`);
    check('the order form is told the campaign price: MRP 2,000 less 20% = 1,600 (the MRP is read from the product, not from the form)', r.data?.terms?.source === 'campaign' && r.data?.terms?.price === 1600 && r.data?.campaign?.name === 'Winter sale', r.data?.terms);
    r = await O('GET', `/vendors/${vid}/price?product=${BIG}&name=V1%20Big%202000&date=${dayOf(6)}`);
    check('the day after the dated campaign ends, the regular one is back: 10% off = 1,800', r.data?.terms?.price === 1800 && r.data?.campaign?.name === 'Regular', { terms: r.data?.terms, campaign: r.data?.campaign?.name });
    r = await O('GET', `/vendors/${vid}/price?product=${VAR}&name=V4&size=Large`);
    check('a product with sizes: the size\'s own MRP (Large 2,200) less 20% = 1,760', r.data?.terms?.price === 1760 && r.data?.terms?.mrp === 2200, r.data?.terms);
    r = await O('GET', `/vendors/${vid}/price?product=${ROW}&name=V3%20Row%201000&mrp=1000`);
    check('a product with its own price row gets that price, not the campaign', r.data?.terms?.source === 'row' && r.data?.terms?.price === 900, r.data?.terms);

    const deskAs = (who, body) => who('POST', '/orders/admin', { shippingAddress: person(), paymentMethod: 'cod', deliveryArea: 'inside_dhaka', vendor: vid, ...body });
    r = await deskAs(O, { items: [{ product: BIG, name: 'V1 Big 2000', price: 2000, quantity: 1 }] });
    check('online sales cannot sell it through the vendor at another price (2,000 typed)', r.status === 403 && /1600/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1, quantity: 1 }] });
    check('…nor for ৳1', r.status === 403, { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1600, quantity: 1 }], vendorOrderId: 'FM-1' });
    const v1 = r.data;
    ch = v1?._id ? await challan(v1._id) : null;
    check('at the campaign price the order is made: line 1,600, MRP 2,000 kept', r.status === 201 && v1?.items?.[0]?.price === 1600 && v1?.items?.[0]?.originalPrice === 2000 && v1?.total === 1800, { status: r.status, msg: r.message, total: v1?.total, item: v1?.items?.[0] });
    check('its vendor figures: campaign "Winter sale", sale 1,600, commission 10% = 160, Karmo gets 1,440', ch?.lines?.[0]?.terms === 'campaign' && ch?.lines?.[0]?.campaignName === 'Winter sale' && ch?.totals?.sales === 1600 && ch?.totals?.commission === 160 && ch?.totals?.payable === 1440 && !(ch?.flags || []).includes('price_differs'),
        { line: ch?.lines?.[0], totals: ch?.totals, flags: ch?.flags });
    r = await deskAs(O, { items: [{ product: OFFER, name: 'V2 Offer', price: 1500, quantity: 1 }] });
    check('Karmo\'s own offer price (1,500) is not the vendor\'s price: refused', r.status === 403, { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ product: OFFER, name: 'V2 Offer', price: 1600, quantity: 1 }] });
    check('…the campaign takes its percent off the MRP (2,000), so 1,600 is right', r.status === 201, { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ product: ROW, name: 'V3 Row 1000', price: 800, quantity: 2 }] });
    check('a product with its own vendor price cannot be sold lower either', r.status === 403 && /900/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ product: ROW, name: 'V3 Row 1000', price: 900, quantity: 2 }], vendorOrderId: 'FM-2' });
    const v2 = r.data;
    ch = v2?._id ? await challan(v2._id) : null;
    check('at its own vendor price: 2 pieces, commission ৳40 a piece = 80', r.status === 201 && ch?.lines?.[0]?.terms === 'row' && ch?.totals?.sales === 1800 && ch?.totals?.commission === 80, { status: r.status, msg: r.message, totals: ch?.totals });
    r = await deskAs(O, { items: [{ name: 'Hand typed cover', price: 800, quantity: 1 }] });
    check('a product typed by hand needs its MRP under a campaign (800 alone is refused)', r.status === 403, { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ name: 'Hand typed cover', price: 800, originalPrice: 1000, quantity: 1 }] });
    check('…with MRP 1,000 its price 800 is the campaign\'s', r.status === 201, { status: r.status, msg: r.message });
    r = await deskAs(O, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1600, quantity: 1 }], couponCodes: ['ANY10'] });
    check('online sales cannot put a coupon on a vendor\'s order', r.status === 403 && /campaign/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await deskAs(A, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1500, quantity: 1 }], vendorOrderId: 'FM-3' });
    const v3 = r.data;
    ch = v3?._id ? await challan(v3._id) : null;
    check('an admin can change the vendor\'s price on an order: it is flagged, and commission follows the price sold at (10% of 1,500 = 150)', r.status === 201 && (ch?.flags || []).includes('price_differs') && ch?.totals?.sales === 1500 && ch?.totals?.commission === 150,
        { status: r.status, msg: r.message, totals: ch?.totals, flags: ch?.flags });

    // Editing an order keeps the lock.
    o = await orderInDb(v1._id);
    const line1 = String(o.items[0]._id);
    r = await M('PATCH', `/orders/admin/${v1._id}`, { items: [{ line: line1, quantity: 1, unitPrice: 1500 }] });
    check('a manager cannot change the vendor\'s price when editing the order', r.status === 403 && /1600/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await M('PATCH', `/orders/admin/${v1._id}`, { items: [{ line: line1, quantity: 1 }], note: 'Checked with the customer' });
    check('…but can save the order with the price as it is', r.status === 200, { status: r.status, msg: r.message });
    r = await O('PATCH', `/orders/admin/${v1._id}/vendor`, { vendor: vid, vendorOrderId: 'FM-1' });
    check('the order\'s own vendor order ID can be saved again (it is not "already used" by itself)', r.status === 200, { status: r.status, msg: r.message });
    r = await O('PATCH', `/orders/admin/${v1._id}/vendor`, { vendor: vid, vendorOrderId: 'FM-1', vendorCollects: true });
    check('online sales cannot say who collected the money', r.status === 403, { status: r.status, msg: r.message });

    // A size changed on an order: the line takes the new size's vendor price, never the old one.
    r = await deskAs(M, { items: [{ product: VAR, name: 'V4 Sizes', color: 'Red', size: 'Small', price: 800, quantity: 1 }] });
    const v4 = r.data;
    o = v4?._id ? await orderInDb(v4._id) : null;
    const line4 = String(o?.items?.[0]?._id || '');
    check('a manager sells the Small size at its campaign price (MRP 1,000 less 20% = 800)', r.status === 201, { status: r.status, msg: r.message });
    r = await M('PATCH', `/orders/admin/${v4?._id}`, { items: [{ line: line4, quantity: 1, color: 'Red', size: 'Large', unitPrice: 900 }] });
    check('changing it to Large with a typed ৳900 is refused (Large sells for 1,760)', r.status === 403 && /1760/.test(r.message || ''), { status: r.status, msg: r.message });
    r = await M('PATCH', `/orders/admin/${v4?._id}`, { items: [{ line: line4, quantity: 1, color: 'Red', size: 'Large', unitPrice: 800, originalPrice: 1000 }] });
    o = v4?._id ? await orderInDb(v4._id) : null;
    check('…and with the old size\'s price carried over by the form, the line takes Large\'s own vendor price, 1,760', r.status === 200 && o?.items?.[0]?.price === 1760 && o?.items?.[0]?.originalPrice === 2200, { status: r.status, msg: r.message, item: o?.items?.[0] });
    await move(v4._id, 'cancelled', 'Test over');

    // A campaign changed later does not change an order already taken.
    r = await A('PATCH', `/vendors/${vid}/campaigns/${winter}`, { discountPct: 25, commissionValue: 15 });
    ch = await challan(v1._id);
    check('the campaign is changed to 25% / 15%: the order already taken keeps 1,600 and commission 160', r.status === 200 && ch?.totals?.sales === 1600 && ch?.totals?.commission === 160 && ch?.figures === 'saved', { status: r.status, msg: r.message, totals: ch?.totals, figures: ch?.figures });
    r = await M('PATCH', `/orders/admin/${v1._id}`, { items: [{ line: line1, quantity: 2 }] });
    ch = await challan(v1._id);
    check('…also when its quantity is edited afterwards: 2 pieces at 1,600, commission still 10% = 320', r.status === 200 && ch?.totals?.sales === 3200 && ch?.totals?.commission === 320 && ch?.lines?.[0]?.campaignName === 'Winter sale', { status: r.status, msg: r.message, totals: ch?.totals });
    await M('PATCH', `/orders/admin/${v1._id}`, { items: [{ line: line1, quantity: 1 }] });
    r = await deskAs(O, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1600, quantity: 1 }] });
    check('…and a new order must now be at 1,500 (25% off)', r.status === 403 && /1500/.test(r.message || ''), { status: r.status, msg: r.message });
    await A('PATCH', `/vendors/${vid}/campaigns/${winter}`, { discountPct: 20, commissionValue: 10 });

    // ── 4. The money: every page from the one rule ──
    console.log('\n   · the vendor\'s money on every page');
    await byHand(v1._id);      // no courier, paid at delivery: the marketplace collected (the rule)
    await byHand(v2._id);
    r = await A('PATCH', `/orders/admin/${v2._id}/vendor`, { vendor: vid, vendorOrderId: 'FM-2', vendorCollects: false });
    check('an admin marks order 2 as collected by Karmo', r.status === 200, { status: r.status, msg: r.message });
    const pages = async () => {
        const [sum, vend, vlist, perf, an, home] = await Promise.all([
            S('GET', `/accounts/summary?${range}`), S('GET', `/accounts/vendors?${range}`), A('GET', `/vendors?${range}`),
            S('GET', `/vendors/performance?${range}`), S('GET', `/reports/sales?${range}`), S('GET', `/reports/overview?days=7`),
        ]);
        const row = (vend.data || []).find((x) => String(x.vendor) === String(vid)) || {};
        const mine = (vlist.data || []).find((x) => String(x._id) === String(vid)) || {};
        const pf = (perf.data?.vendors || []).find((x) => String(x.vendor) === String(vid)) || {};
        return {
            commission: { accounts: sum.data?.vendor?.commission, vendorAccounts: row.commission, vendors: mine.stats?.commission, performance: pf.commission, analytics: an.data?.vendors?.commission, dashboard: home.data?.vendors?.commission },
            row, analytics: an.data?.vendors, soldValue: an.data?.totals?.soldValue, stats: mine.stats,
        };
    };
    const allSame = (obj, want) => Object.values(obj).every((v) => v === want);
    let p = await pages();
    check('commission 160 + 80 = 240 on six pages: Accounts, Vendor accounts, Vendors, Performance, Analytics, Dashboard', allSame(p.commission, 240), p.commission);
    check('Analytics: 2 vendor orders worth 3,800 with delivery (inside its sold total), products 3,400, the vendor collected 1,800 of it', p.analytics?.orders === 2 && p.analytics?.value === 3800 && p.analytics?.goods === 3400 && p.analytics?.collectedByVendors === 1800 && p.soldValue === 3800,
        { vendors: p.analytics, soldValue: p.soldValue });
    check('"Karmo gets" for the products is 3,160 on Analytics and on the Vendors page alike', p.analytics?.karmoGets === 3160 && p.stats?.karmoGets === 3160 && p.stats?.sales === 3400, { analytics: p.analytics?.karmoGets, vendors: p.stats });
    ch = await challan(v1._id);
    check('the challan of order 1 says the same as Accounts: the vendor collected and owes 1,640', ch?.collected?.by === 'vendor' && ch?.collected?.owedByVendor === 1640 && (ch?.notes || []).some((x) => /1640/.test(x)), { collected: ch?.collected, notes: ch?.notes });
    check('the vendor collected order 1: it owes Karmo everything it took (goods 1,600 + delivery 200) less its commission 160 = 1,640', p.row.owedByVendor === 1640, { owedByVendor: p.row.owedByVendor });
    check('Karmo collected order 2: Karmo owes the vendor its commission, 80', p.row.owedToVendor === 80 && p.row.closing === 1640 - 80, { owedToVendor: p.row.owedToVendor, closing: p.row.closing });

    // One of the two pieces of order 2 comes back and is paid back: the commission on it goes too.
    o = await orderInDb(v2._id);
    const buyer = jwt.sign({ userId: String(o.user), email: 'x@x', role: 'user' }, JWT_SECRET, { expiresIn: '2h' });
    const ret = (await call(fx, 'POST', '/returns', { token: buyer, body: { orderId: String(o._id), items: [{ item: String(o.items[0]._id), quantity: 1 }], reason: 'damaged' } })).data;
    if (!ret?._id) console.log('NOTE  return request failed');
    await A('PATCH', `/returns/admin/${ret?._id}/approve`, {});
    r = await A('PATCH', `/returns/admin/${ret?._id}/refund`, {});
    o = await orderInDb(v2._id);
    ch = await challan(v2._id);
    check('one piece of order 2 is returned and ৳900 paid back', r.status === 200 && o.returnedAmount === 900, { status: r.status, msg: r.message, returnedAmount: o.returnedAmount });
    check('its vendor figures are now for the one piece still sold: sale 900, commission 40', ch?.totals?.sales === 900 && ch?.totals?.commission === 40 && (ch?.flags || []).includes('part_sold'), { totals: ch?.totals, flags: ch?.flags });
    p = await pages();
    check('commission is 160 + 40 = 200 on all six pages', allSame(p.commission, 200), p.commission);
    check('Analytics: the vendor orders are now worth 2,900, products 2,500, Karmo gets 2,300', p.analytics?.value === 2900 && p.analytics?.goods === 2500 && p.analytics?.karmoGets === 2300 && p.soldValue === 2900, { vendors: p.analytics, soldValue: p.soldValue });
    check('Karmo now owes the vendor 40, and the vendor still owes 1,640', p.row.owedToVendor === 40 && p.row.owedByVendor === 1640, { owedToVendor: p.row.owedToVendor, owedByVendor: p.row.owedByVendor });
    check('the Vendors page shows the same: products 1,600 + 900 = 2,500, Karmo gets 2,300', p.stats?.sales === 2500 && p.stats?.karmoGets === 2300, p.stats);

    // The vendor pays what it owes: the books close.
    r = await S('POST', '/accounts/vendor-payments', { vendor: vid, direction: 'in', amount: 1640, date: today, account: 'bank', note: 'Order FM-1' });
    p = await pages();
    check('the vendor pays ৳1,640: its balance is what Karmo owes it, −40', r.status < 300 && p.row.closing === -40, { status: r.status, msg: r.message, closing: p.row.closing, received: p.row.receivedFromVendor });

    // ── 5. An order of Karmo's own moved to the vendor ──
    console.log('\n   · moving an order to the vendor');
    const own = (who, body) => who('POST', '/orders/admin', { shippingAddress: person(), paymentMethod: 'cod', deliveryArea: 'inside_dhaka', ...body });
    const toVendor = (who, id, more = {}) => who('PATCH', `/orders/admin/${id}/vendor`, { vendor: vid, ...more });
    d = (await own(O, { items: [{ product: BIG, name: 'V1 Big 2000', price: 2000, quantity: 1 }] })).data;
    r = await toVendor(O, d?._id);
    check('online sales cannot move an order at Karmo\'s own price (2,000) to the vendor', r.status === 403 && /1600/.test(r.message || ''), { status: r.status, msg: r.message });
    await move(d._id, 'cancelled', 'Test over');
    d = (await own(O, { items: [{ product: OFFER, name: 'V2 Offer', price: 1500, originalPrice: 1875, quantity: 1 }] })).data;
    r = await toVendor(M, d?._id);
    check('…nor one whose line brings its own MRP (1,875, so that 20% off gives its 1,500): the product\'s MRP is 2,000', r.status === 403 && /1600/.test(r.message || ''), { status: r.status, msg: r.message });
    await move(d._id, 'cancelled', 'Test over');
    d = (await own(A, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1600, quantity: 1 }], discount: 100 })).data;
    r = await toVendor(M, d?._id);
    check('…nor one at the right price that has a discount on it', d?.discount === 100 && r.status === 403 && /discount/.test(r.message || ''), { discount: d?.discount, status: r.status, msg: r.message });
    await move(d._id, 'cancelled', 'Test over');
    d = (await own(A, { items: [{ product: BIG, name: 'V1 Big 2000', price: 1600, quantity: 1 }] })).data;
    r = await toVendor(O, d?._id, { vendorOrderId: 'FM-9' });
    ch = d?._id ? await challan(d._id) : null;
    check('an order that already carries the vendor\'s price can be moved: campaign terms, commission 160, no flag', r.status === 200 && ch?.lines?.[0]?.terms === 'campaign' && ch?.totals?.commission === 160 && !(ch?.flags || []).includes('price_differs'), { status: r.status, msg: r.message, totals: ch?.totals, flags: ch?.flags });
    r = await A('PATCH', `/orders/admin/${d?._id}/advance`, { amount: 500, method: 'bkash' });
    r = await toVendor(A, d?._id, { vendorOrderId: 'FM-9', vendorCollects: true });
    check('an order Karmo took an advance for cannot be marked as collected by the vendor', r.status === 400 && /received money/.test(r.message || ''), { status: r.status, msg: r.message });
    await move(d._id, 'cancelled', 'Test over');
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
        gatewayServer.listen(5054 + PART * 40, resolve);
    });
    gateway.port = 5054 + PART * 40;
    await mongoose.connect(DB_URL, { serverSelectionTimeoutMS: 5000 }).catch(() => { throw new Error('MongoDB is not running on localhost:27017'); });
    await dropDb();

    // The staff first, so the two backends do not both try to create them; and the marks
    // that tell the backend its sample data is already there.
    for (const role of ['superadmin', 'admin', 'manager', 'online_sales', 'agency', 'factory', 'user']) {
        tokens[role] = (await addUser(role, ['superadmin', 'admin'].includes(role) ? `${role}@gmail.com` : '')).token;
    }
    PRODUCT = await addProduct();
    await col('orders').insertMany(['KRM-D0001', 'KRM-B0001'].map((orderId) => ({
        orderId, user: new ObjectId(), items: [], shippingAddress: { fullName: 'Mark', phone: '', address: '' }, total: 0, status: 'delivered', createdAt: new Date(2020, 0, 1),
    })));

    siteUp = await fetch(`${WEBSITE}/api/catalogue-quote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"lines":[]}', signal: AbortSignal.timeout(60000) }).then((r) => r.ok).catch(() => false);

    console.log('Starting two copies of the backend…');
    demo = await startBackend('demo', {});
    live = await startBackend('gateway', KEYS);

    for (const g of groups) {
        if (ONLY && !g.name.toLowerCase().includes(ONLY)) continue;
        // In parts (FLOW_PART=1..3, side by side): the coupons group runs in each, the later groups use its coupons.
        if (PART && PART <= 3 && g.name !== 'coupons' && groups.indexOf(g) % 3 !== PART - 1) continue;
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
