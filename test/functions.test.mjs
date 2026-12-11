// The generated Base44 functions (base44/functions/*/entry.ts), run in Node against a stand-in for Base44: its
// entities, its e-mail and the caller's login; and a stand-in for Konnect. Run: node test/functions.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { addDays, tunisNow, weekOf } from '../src/coaching-core.js';
// A Monday at least a few days ahead, so the check never depends on today's date.
const MONDAY = addDays(weekOf(addDays(tunisNow(Date.now()).date, 3)), 7);

const tables = {}; let n = 0; const mails = []; let secretValues = {};
const copy = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
const matches = (row, cond) => Object.entries(cond || {}).every(([k, v]) => row[k] === v);
const entity = name => {
  const t = (tables[name] ||= []);
  return {
    filter: async (q) => copy(t.filter(r => matches(r, q))),
    get: async id => { const r = t.find(x => x.id === id); if (!r) throw new Error('not found'); return copy(r); },
    create: async d => { const r = Object.assign(copy(d), { id: name + '-' + (++n) }); t.push(r); return copy(r); },
    update: async (id, d) => { const r = t.find(x => x.id === id); Object.assign(r, copy(d)); return copy(r); },
    // Like Base44's: update operators only, and { success, updated, has_more } back.
    updateMany: async (q, d) => {
      const ops = Object.keys(d || {});
      if (!ops.length || ops.some(k => !k.startsWith('$'))) throw new Error('updateMany takes update operators such as $set');
      const rows = t.filter(r => matches(r, q)); rows.forEach(r => Object.assign(r, copy(d.$set || {})));
      return { success: true, updated: rows.length, has_more: false };
    }
  };
};
globalThis.__b44 = {
  createClientFromRequest: req => ({
    auth: { me: async () => (req.headers.get('x-test-admin') ? { role: 'admin' } : null) },
    asServiceRole: { entities: new Proxy({}, { get: (_, name) => entity(name) }), integrations: { Core: { SendEmail: async m => { mails.push(m); } } } }
  }),
  secrets: { get: k => secretValues[k] }
};
const handlers = {};
globalThis.Deno = { serve: fn => fn };
const dir = mkdtempSync(path.join(tmpdir(), 'b44-'));
for (const name of ['shop', 'adminOrders', 'coaching', 'konnectWebhook', 'agendaReminder']) {
  const src = readFileSync(new URL(`../base44/functions/${name}/entry.ts`, import.meta.url), 'utf8')
    .replace('import { createClientFromRequest } from "npm:@base44/sdk";', 'const { createClientFromRequest } = globalThis.__b44;')
    .replace('import { secrets } from "base44:runtime";', 'const { secrets } = globalThis.__b44;')
    .replace('Deno.serve(', 'export default (');
  const file = path.join(dir, name + '.mjs'); writeFileSync(file, src);
  handlers[name] = (await import(file)).default;
}
const site = 'https://issolatej.base44.app';
const post = (fn, body, headers = {}) => handlers[fn](new Request(site + '/functions/' + fn, { method: 'POST', body: JSON.stringify(body), headers }));
let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); pass++; } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }

await entity('ShopSettings').create({ deliveryFee: 7, notifyEmail: 'rayda@example.tn' });
await entity('StockItem').create({ productId: 'collier-cle', stock: 1, soldOut: false });
await entity('PromoCode').create({ code: 'BIENVENUE10', type: 'percent', value: 10, limit: 50, used: 0, active: true });
await entity('CoachingSettings').create({ sessions: [{ minutes: 60, price: 90, enabled: true }], confirmWeeks: false, example: false });
const client = { name: 'Sirine B.', phone: '20 123 456', phoneConfirm: '+216 20123456', address: '12 Rue de Marseille', city: 'Tunis' };

await check('shop: a quote with a promo code', async () => {
  const r = await (await post('shop', { action: 'quote', items: [{ productId: 'collier-cle', quantity: 1, variant: 'Collier long' }], promoCode: 'bienvenue10' })).json();
  assert.equal(r.ok, true); assert.equal(r.discount.min, 6); assert.equal(r.total.min, 56);
});
await check('shop: an order is saved, the stock goes down, Rayda is told by e-mail', async () => {
  const res = await post('shop', { action: 'order', items: [{ productId: 'collier-cle', quantity: 1, variant: 'Collier long' }], promoCode: 'BIENVENUE10', client });
  const r = await res.json();
  assert.equal(res.status, 200, JSON.stringify(r)); assert.match(r.number, /^IS-\d{6}-[A-Z0-9]{4}$/);
  assert.deepEqual([tables.StockItem[0].stock, tables.StockItem[0].soldOut], [0, true]);
  assert.equal(tables.PromoCode[0].used, 1);
  assert.equal(mails.length, 1); assert.equal(mails[0].to, 'rayda@example.tn'); assert.match(mails[0].body, /Collier Clé \(Collier long\) × 1 : 55 TND/);
  assert.ok(tables.Order[0].notifiedAt);
});
await check('shop: the next buyer of that piece is refused (sold out)', async () => {
  const res = await post('shop', { action: 'order', items: [{ productId: 'collier-cle', quantity: 1 }], client });
  assert.equal(res.status, 409); assert.equal((await res.json()).problems[0].reason, 'sold_out');
});
await check('adminOrders: only Rayda; cancelling gives the piece back', async () => {
  assert.equal((await post('adminOrders', { orderId: tables.Order[0].id, status: 'Annulée' })).status, 403);
  const res = await post('adminOrders', { orderId: tables.Order[0].id, status: 'Annulée' }, { 'x-test-admin': '1' });
  assert.equal(res.status, 200); assert.equal(tables.StockItem[0].stock, 1);
});
let held;
await check('coaching: free slots, then a hold with the demo payment until Konnect is set', async () => {
  const a = await (await post('coaching', { action: 'availability', minutes: 60, date: MONDAY })).json();
  assert.ok(a.slots.some(s => s.status === 'free')); assert.deepEqual(a.sessions, [{ minutes: 60, price: 90 }]);
  const start = a.slots.find(s => s.status === 'free').start;
  const res = await post('coaching', { action: 'hold', minutes: 60, date: MONDAY, start, client: { name: 'A B', phone: '20123456', email: 'a@b.tn' } });
  held = await res.json();
  assert.equal(res.status, 200, JSON.stringify(held)); assert.match(held.payUrl, /\/coaching\/paiement\/\?r=/);
  const again = await post('coaching', { action: 'hold', minutes: 60, date: MONDAY, start, client: { name: 'C D', phone: '20123457' } });
  assert.equal(again.status, 409);
});
await check('konnectWebhook: with Konnect keys, a verified payment confirms the booking once', async () => {
  secretValues = { KONNECT_API_KEY: 'test', KONNECT_WALLET_ID: 'w1', KONNECT_API_URL: 'https://konnect.test/api/v2' };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async url => new Response(JSON.stringify({ payment: { status: 'completed', amount: 90000, orderId: held.booking.id, transactions: [{ status: 'success' }] } }), { status: 200 });
  try {
    const call = () => handlers.konnectWebhook(new Request(site + '/functions/konnectWebhook?payment_ref=p-1'));
    assert.equal((await (await call()).json()).paid, true);
    await call();
    const b = tables.CoachingBooking.find(x => x.id === held.booking.id);
    assert.equal(b.status, 'confirmed');
    assert.equal(mails.filter(m => /Coaching réservé/.test(m.subject)).length, 1);
  } finally { globalThis.fetch = realFetch; }
});
await check('konnectWebhook: an unpaid or unknown payment changes nothing', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ payment: { status: 'pending', transactions: [] } }), { status: 200 });
  try { assert.equal((await (await handlers.konnectWebhook(new Request(site + '/functions/konnectWebhook?payment_ref=p-2'))).json()).paid, false); }
  finally { globalThis.fetch = realFetch; secretValues = {}; }
});
await check('coaching: confirming a week is Rayda\'s only', async () => {
  assert.equal((await post('coaching', { action: 'confirmWeek', week: '2026-12-21', days: [] })).status, 403);
  assert.equal((await post('coaching', { action: 'confirmWeek', week: '2026-12-21', days: [] }, { 'x-test-admin': '1' })).status, 200);
  assert.deepEqual(tables.CoachingSettings[0].confirmedWeeks, ['2026-12-21']);
});
await check('agendaReminder: one e-mail a week, with next week\'s days', async () => {
  const before = mails.length;
  await handlers.agendaReminder(new Request(site + '/functions/agendaReminder', { method: 'POST' }));
  await handlers.agendaReminder(new Request(site + '/functions/agendaReminder', { method: 'POST' }));
  const sent = mails.slice(before);
  assert.equal(sent.length, 1); assert.match(sent[0].subject, /Vos disponibilités pour la semaine du/);
  assert.match(sent[0].body, /lundi \d\d\/\d\d : /);
});

console.log(`function checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
