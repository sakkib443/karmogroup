/**
 * READ ONLY. Runs the Staff section's service (modules/user/staff.service.ts) on the database in
 * .env and checks its numbers against the raw orders and the older Analytics staff report.
 *   npx ts-node --transpile-only scripts/check-staff.ts
 */
require('dotenv').config();
const mongoose = require('mongoose');
(async () => {
  mongoose.set('autoIndex', false); mongoose.set('autoCreate', false);
  await mongoose.connect(process.env.DATABASE_URL, { autoIndex: false, autoCreate: false });
  const S = require('../src/app/modules/user/staff.service').default;
  const { Order } = require('../src/app/modules/order/order.model');
  let fail = 0; const ck = (n: string, a: any, b: any) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', n, a, ok ? '' : `!= ${b}`); };
  let t = Date.now();
  const team = await S.team(); console.log('team', team.rows.length, 'ms', Date.now() - t, team.rows.map((r: any) => `${r.name}|${r.role}|${r.lastActive ? new Date(r.lastActive).toISOString() : '-'}|today ${r.today}`).join('\n'));
  const range = { from: '2026-01-01', to: '2026-12-22' };
  t = Date.now(); const perf = await S.performance(range); console.log('perf ms', Date.now() - t, 'totals', JSON.stringify(perf.totals));
  const from = new Date('2026-01-01T00:00:00+06:00'), end = new Date('2026-12-23T00:00:00+06:00');
  for (const r of perf.rows.filter((x: any) => x.total)) {
    const id = new mongoose.Types.ObjectId(r.id);
    ck(`${r.name} confirmed`, r.confirmed, await Order.countDocuments({ 'confirmedBy.id': id, confirmedAt: { $gte: from, $lt: end } }));
    ck(`${r.name} cancelled`, r.cancelled, await Order.countDocuments({ 'cancelledBy.id': id, cancelledAt: { $gte: from, $lt: end } }));
    ck(`${r.name} taken`, r.taken, await Order.countDocuments({ 'createdBy.id': id, source: 'manual', createdAt: { $gte: from, $lt: end } }));
    const sh = await Order.aggregate([{ $unwind: '$timeline' }, { $match: { 'timeline.status': 'shipped', 'timeline.by.id': id, 'timeline.createdAt': { $gte: from, $lt: end } } }, { $count: 'n' }]);
    ck(`${r.name} shipped`, r.shipped, sh[0]?.n || 0);
  }
  const R = require('../src/app/modules/report/report.service').default;
  const old = await R.staff(range);
  for (const o of old.rows.filter((x: any) => x.total)) { const n = perf.rows.find((x: any) => x.id === o.id); ck(`vs report ${o.name} scans/challans`, [n.scans, n.challans], [o.scans, o.challans]); ck(`${o.name} inquiries >= handledBy-only count`, n.inquiries >= o.inquiries, true); }
  const top = perf.rows[0];
  t = Date.now(); const p = await S.profile(top.id, range); console.log('profile ms', Date.now() - t, p.staff.name, JSON.stringify(p.counts), 'reasons', JSON.stringify(p.cancelReasons), 'feed', p.feedTotal, 'days', p.daily.length);
  ck('profile counts = perf row', p.counts.total, top.total);
  t = Date.now(); const a = await S.activity({ ...range, page: 1, limit: 5 }); console.log('activity ms', Date.now() - t, JSON.stringify(a.meta), JSON.stringify(a.byGroup)); console.log(JSON.stringify(a.data.slice(0, 3)));
  const a2 = await S.activity({ ...range, actor: top.id, group: 'confirm', limit: 100 }); ck('feed confirm rows all by actor', a2.data.every((r: any) => r.by?.id === top.id && r.group === 'confirm'), true);
  const a3 = await S.activity({ ...range, order: 'B018' }); console.log('order search', a3.meta.total, a3.data.slice(0, 3).map((r: any) => r.orderId));
  ck('order search matches', a3.data.every((r: any) => /B018/i.test(r.orderId || '')), true);
  const { Inquiry } = require('../src/app/modules/inquiry/inquiry.model');
  const { ActivityLog } = require('../src/app/modules/activityLog/activityLog.model');
  for (const r of perf.rows) {
    const id = new mongoose.Types.ObjectId(r.id);
    const inq = await Inquiry.find({ $or: [{ 'handledBy.id': id, handledAt: { $gte: from, $lt: end } }, { log: { $elemMatch: { 'by.id': id, at: { $gte: from, $lt: end } } } }] }).lean();
    const touched = inq.filter((q: any) => (q.handledBy?.id && String(q.handledBy.id) === r.id && q.handledAt >= from && q.handledAt < end) || (q.log || []).some((l: any) => String(l.by?.id) === r.id && l.at >= from && l.at < end)).length;
    ck(`${r.name} inquiries = raw`, r.inquiries, touched);
    ck(`${r.name} reviews = raw`, r.reviews, await ActivityLog.countDocuments({ actor: id, action: /^review_/, createdAt: { $gte: from, $lt: end } }));
  }
  const rv = await S.activity({ ...range, group: 'review', limit: 3 }); console.log('review feed', rv.meta.total, JSON.stringify(rv.data[0] || null));
  const iq = await S.activity({ ...range, group: 'inquiry', limit: 3 }); console.log('inquiry feed', iq.meta.total, JSON.stringify(iq.data[0] || null));
  console.log(fail ? `${fail} FAILED` : 'ALL PASS');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
