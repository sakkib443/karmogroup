import { TrackingDay, TrackingProductDay, TrackingVisitor } from './tracking.log';

/**
 * The visitor counters, added up in memory and written together every few seconds. Every page
 * view used to be two to four writes of its own; with many visitors at once those held up the
 * orders. A restart writes what is waiting first (server.ts); a crash loses a few seconds of
 * counts, never an order.
 */
const FLUSH_MS = 5000;

type Inc = Record<string, number>;
const days = new Map<string, Inc>();
const visitors = new Map<string, { day: string; v: string; g?: string }>();
const products = new Map<string, { day: string; product: string; name: string; inc: Inc }>();
let timer: NodeJS.Timeout | null = null;
let writing: Promise<void> | null = null;

const addTo = (into: Inc, inc: Inc) => { for (const [k, n] of Object.entries(inc)) into[k] = (into[k] || 0) + n; };
const later = () => {
    if (timer) return;
    timer = setTimeout(() => { flushSignals().catch((e) => console.error('[tracking] count:', e?.message || e)); }, FLUSH_MS);
    timer.unref();
};

export function countDay(day: string, inc: Inc): void {
    if (!Object.keys(inc).length) return;
    const row = days.get(day) || {};
    addTo(row, inc);
    days.set(day, row);
    later();
}

/** One visitor of a day; the first platform known for them stays. */
export function countVisitor(day: string, v: string, g?: string): void {
    const key = `${day}|${v}`;
    const row = visitors.get(key) || { day, v };
    if (!row.g && g) row.g = g;
    visitors.set(key, row);
    later();
}

export function countProduct(day: string, product: string, name: string, inc: Inc): void {
    const key = `${day}|${product}`;
    const row = products.get(key) || { day, product, name: '', inc: {} };
    if (name) row.name = name;
    addTo(row.inc, inc);
    products.set(key, row);
    later();
}

/** Write what is waiting. The report calls it first, so it never shows old numbers. */
export async function flushSignals(): Promise<void> {
    if (writing) await writing.catch(() => undefined);
    if (timer) { clearTimeout(timer); timer = null; }
    if (!days.size && !visitors.size && !products.size) return;
    const [d, v, p] = [[...days], [...visitors.values()], [...products.values()]];
    days.clear(); visitors.clear(); products.clear();
    writing = (async () => {
        const at = new Date();
        const jobs: [Promise<unknown>, () => void][] = [];
        if (d.length) {
            jobs.push([TrackingDay.bulkWrite(d.map(([_id, $inc]) => ({ updateOne: { filter: { _id }, update: { $inc }, upsert: true } })), { ordered: false }),
                () => d.forEach(([day, inc]) => countDay(day, inc))]);
        }
        if (v.length) {
            jobs.push([TrackingVisitor.bulkWrite(v.flatMap((r) => [
                { updateOne: { filter: { day: r.day, v: r.v }, update: { $setOnInsert: { at, ...(r.g ? { g: r.g } : {}) } }, upsert: true } },
                ...(r.g ? [{ updateOne: { filter: { day: r.day, v: r.v, g: { $exists: false } }, update: { $set: { g: r.g } } } }] : []),
            ])), () => v.forEach((r) => countVisitor(r.day, r.v, r.g))]);
        }
        if (p.length) {
            jobs.push([TrackingProductDay.bulkWrite(p.map((r) => ({
                updateOne: { filter: { day: r.day, product: r.product }, update: { $inc: r.inc, $set: { name: r.name }, $setOnInsert: { at } }, upsert: true },
            })), { ordered: false }), () => p.forEach((r) => countProduct(r.day, r.product, r.name, r.inc))]);
        }
        const done = await Promise.allSettled(jobs.map(([job]) => job));
        done.forEach((r, i) => {
            if (r.status !== 'rejected') return;
            console.error('[tracking] count:', r.reason?.message || r.reason);
            // The database was away: keep them for the next try, unless too many are waiting already.
            if (!r.reason?.writeErrors && days.size + visitors.size + products.size < 20000) jobs[i][1]();
        });
    })();
    try { await writing; } finally { writing = null; }
}
