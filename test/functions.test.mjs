// The generated Base44 functions (base44/functions/*/entry.ts), run in Node against a stand-in for Base44: its
// entities, its e-mail, the caller's login, its secrets and its after-the-answer work; and stand-ins for Konnect and
// for Rayda's agent (Base44's Superagent API). Run: node test/functions.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { addDays, tunisNow, weekOf } from '../src/coaching-core.js';
// A Monday at least a few days ahead, so the check never depends on today's date.
const MONDAY = addDays(weekOf(addDays(tunisNow(Date.now()).date, 3)), 7);

const tables = {}; let n = 0; const mails = []; let secretValues = {}; const background = [];
const copy = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
const matches = (row, cond) => Object.entries(cond || {}).every(([k, v]) => row[k] === v);
const entity = name => {
  const t = (tables[name] ||= []);
  return {
    filter: async (q) => copy(t.filter(r => matches(r, q))),
    get: async id => { const r = t.find(x => x.id === id); if (!r) throw new Error('not found'); return copy(r); },
    create: async d => { const r = Object.assign(copy(d), { id: name + '-' + (++n), created_date: new Date(Date.now() + n).toISOString(), created_by: 'owner@example.tn' }); t.push(r); return copy(r); },
    update: async (id, d) => { const r = t.find(x => x.id === id); Object.assign(r, copy(d)); return copy(r); },
    delete: async id => { const i = t.findIndex(x => x.id === id); if (i >= 0) t.splice(i, 1); return { success: true }; },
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
    auth: {
      me: async () => {
        if (req.headers.get('x-test-admin')) return { role: 'admin', full_name: 'Rayda', email: 'rayda@example.tn' };
        if (req.headers.get('x-test-user')) return { role: 'user', full_name: 'Client', email: 'client@example.tn' };
        throw new Error('401');
      }
    },
    asServiceRole: { entities: new Proxy({}, { get: (_, name) => entity(name) }), integrations: { Core: { SendEmail: async m => { if (secretValues.EMAIL_DOWN) throw new Error('email down'); mails.push(m); } } } }
  }),
  secrets: { get: k => secretValues[k] },
  waitUntil: p => { background.push(p); }
};
const settle = async () => { while (background.length) await Promise.all(background.splice(0)); };
const handlers = {};
globalThis.Deno = { serve: fn => fn };
const dir = mkdtempSync(path.join(tmpdir(), 'b44-'));
for (const name of ['shop', 'admin', 'coaching', 'konnectWebhook', 'agendaReminder', 'notifyWatchdog']) {
  const src = readFileSync(new URL(`../base44/functions/${name}/entry.ts`, import.meta.url), 'utf8')
    .replace('import { createClientFromRequest } from "npm:@base44/sdk";', 'const { createClientFromRequest } = globalThis.__b44;')
    .replace('import { secrets, waitUntil } from "base44:runtime";', 'const { secrets, waitUntil } = globalThis.__b44;')
    .replace('Deno.serve(', 'export default (');
  const file = path.join(dir, name + '.mjs'); writeFileSync(file, src);
  handlers[name] = (await import(file)).default;
}
const site = 'https://issolatej.base44.app';
const post = (fn, body, headers = {}) => handlers[fn](new Request(site + '/functions/' + fn, { method: 'POST', body: JSON.stringify(body), headers }));
const asRayda = { 'x-test-admin': '1' };
const admin = async (body, headers = asRayda) => { const res = await post('admin', body, headers); return { status: res.status, body: await res.json() }; };
let pass = 0, fail = 0;
async function check(name, fn) { try { await fn(); pass++; } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
// Rayda's agent, as Base44's Superagent API answers: a reply, an error, or nothing usable.
const realFetch = globalThis.fetch;
let agentCalls = [];
function agentAnswers(status, content) {
  globalThis.fetch = async (url, init) => {
    if (/\/api\/agents\/[^/]+\/conversations$/.test(String(url))) { conversationCalls.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: 'conv-main', title: null, metadata: {} }), { status: 200 }); }
    if (String(url).startsWith('https://app.base44.com/api/agents/')) { agentCalls.push({ url: String(url), body: JSON.parse(init.body) }); return new Response(JSON.stringify(status === 200 ? { id: 'm1', role: 'assistant', content } : { detail: content }), { status }); }
    return realFetch(url, init);
  };
}
let conversationCalls = [];
const agentSecrets = { SUPERAGENT_ID: 'agent-1', SUPERAGENT_CONVERSATION_ID: 'conv-1', BASE44_API_TOKEN: 'token-1' };

await entity('ShopSettings').create({ deliveryFee: 7, backupEmail: 'backup@example.tn' });
await entity('StockItem').create({ productId: 'collier-cle', stock: 1, soldOut: false });
await entity('PromoCode').create({ code: 'BIENVENUE10', type: 'percent', value: 10, limit: 50, used: 0, active: true });
await entity('CoachingSettings').create({ sessions: [{ minutes: 60, price: 90, enabled: true }], confirmWeeks: false, example: false, exceptions: [{ date: addDays(MONDAY, 1), closed: true, note: 'Rendez-vous chez le médecin' }] });
const client = { name: 'Sirine B.', phone: '20 123 456', phoneConfirm: '+216 20123456', address: '12 Rue de Marseille', city: 'Tunis' };

/* ---------------------------------------------------------------- the shop */
await check('shop: a quote with a promo code, without the code\'s record', async () => {
  const r = await (await post('shop', { action: 'quote', items: [{ productId: 'collier-cle', quantity: 1, variant: 'Collier long' }], promoCode: 'bienvenue10' })).json();
  assert.equal(r.ok, true); assert.equal(r.discount.min, 6); assert.equal(r.total.min, 56);
  assert.deepEqual(r.promo, { code: 'BIENVENUE10' });
});
await check('shop: an order is saved and the stock goes down; with no agent yet, Rayda is told by the backup e-mail', async () => {
  const res = await post('shop', { action: 'order', items: [{ productId: 'collier-cle', quantity: 1, variant: 'Collier long' }], promoCode: 'BIENVENUE10', client });
  const r = await res.json();
  assert.equal(res.status, 200, JSON.stringify(r)); assert.match(r.number, /^IS-\d{6}-[A-Z0-9]{4}$/);
  await settle();
  assert.deepEqual([tables.StockItem[0].stock, tables.StockItem[0].soldOut], [0, true]);
  assert.equal(tables.PromoCode[0].used, 1);
  assert.equal(mails.length, 1); assert.equal(mails[0].to, 'backup@example.tn'); assert.match(mails[0].body, /Collier Clé \(Collier long\) × 1 : 55 TND/);
  const log = tables.Notification.at(-1);
  assert.deepEqual([log.kind, log.status, log.channel], ['order', 'sent', 'email']); assert.match(log.error, /pas encore branché/);
  assert.ok(tables.Order[0].notifiedAt);
});
await check('shop: the public state says the piece is sold out, and not how many are left', async () => {
  const r = await (await post('shop', { action: 'state' })).json();
  assert.deepEqual(r.soldOut, ['collier-cle']); assert.equal(JSON.stringify(r).includes('"stock"'), false);
});
await check('shop: the next buyer of that piece is refused (sold out)', async () => {
  const res = await post('shop', { action: 'order', items: [{ productId: 'collier-cle', quantity: 1 }], client });
  assert.equal(res.status, 409); assert.equal((await res.json()).problems[0].reason, 'sold_out');
});

/* ---------------------------------------------------------------- the agent first, the backup e-mail only if it fails */
await check('agent: once set up, an order goes to Rayda through the agent only, and the e-mail stays quiet', async () => {
  secretValues = Object.assign({}, agentSecrets); agentCalls = []; agentAnswers(200, 'ENVOYÉ');
  const before = mails.length;
  try {
    const res = await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client });
    assert.equal(res.status, 200); await settle();
  } finally { globalThis.fetch = realFetch; }
  assert.equal(agentCalls.length, 1); assert.match(agentCalls[0].url, /\/api\/agents\/agent-1\/conversations\/conv-1\/messages$/);
  assert.match(agentCalls[0].body.content, /WhatsApp/); assert.match(agentCalls[0].body.content, /Bracelet/);
  assert.equal(mails.length, before);
  assert.deepEqual([tables.Notification.at(-1).channel, tables.Notification.at(-1).status], ['agent', 'sent']);
});
await check('agent: with only the agent and the token saved, the main conversation is asked for once, then used', async () => {
  secretValues = { SUPERAGENT_ID: 'agent-1', BASE44_API_TOKEN: 'token-1' }; agentCalls = []; conversationCalls = []; agentAnswers(200, 'ENVOYÉ');
  const before = mails.length;
  try { assert.equal((await admin({ action: 'testNotify' })).status, 200); await settle(); }
  finally { globalThis.fetch = realFetch; secretValues = Object.assign({}, agentSecrets); }
  assert.equal(conversationCalls.length, 1); assert.equal(agentCalls.length, 1);
  assert.match(agentCalls[0].url, /\/api\/agents\/agent-1\/conversations\/conv-main\/messages$/);
  assert.equal(mails.length, before); assert.equal(tables.Notification.at(-1).channel, 'agent');
});
await check('agent: out of credits (Base44 answers 400), the backup e-mail takes over, once', async () => {
  agentCalls = []; agentAnswers(400, 'workspace out of credits');
  const before = mails.length;
  try { await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client }); await settle(); }
  finally { globalThis.fetch = realFetch; }
  assert.equal(agentCalls.length, 1); assert.equal(mails.length, before + 1);
  const log = tables.Notification.at(-1);
  assert.deepEqual([log.channel, log.status], ['email', 'sent']); assert.match(log.error, /agent 400/);
});
await check('agent: busy with another message (429), the same message is tried again, and the e-mail stays quiet', async () => {
  let calls = 0; agentCalls = [];
  const realTimeout = globalThis.setTimeout; const waits = [];
  globalThis.setTimeout = (fn, ms, ...rest) => { waits.push(ms); return realTimeout(fn, 0, ...rest); };
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith('https://app.base44.com/api/agents/')) return realFetch(url, init);
    agentCalls.push({ url: String(url), body: JSON.parse(init.body) });
    return ++calls < 3 ? new Response(JSON.stringify({ detail: 'busy' }), { status: 429 }) : new Response(JSON.stringify({ id: 'm2', role: 'assistant', content: 'ENVOYÉ' }), { status: 200 });
  };
  const before = mails.length;
  try { await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client }); await settle(); }
  finally { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; }
  assert.equal(agentCalls.length, 3); assert.deepEqual(waits.filter(ms => ms >= 10000), [10000, 20000]);
  assert.equal(mails.length, before);
  assert.deepEqual([tables.Notification.at(-1).channel, tables.Notification.at(-1).status], ['agent', 'sent']);
  assert.equal(agentCalls[0].body.content.match(/Nouvelle commande IS-/g).length, 1, 'the first line is not doubled');
});
await check('agent: still busy after three pauses, the backup e-mail takes over', async () => {
  agentCalls = []; agentAnswers(429, 'busy');
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...rest) => realTimeout(fn, 0, ...rest);
  const before = mails.length;
  try { await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client }); await settle(); }
  finally { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; }
  assert.equal(agentCalls.length, 4); assert.equal(mails.length, before + 1); assert.match(tables.Notification.at(-1).error, /agent 429/);
});
await check('agent: « je ne peux pas envoyer » is not a confirmation', async () => {
  agentAnswers(200, 'Je ne peux pas envoyer ce message : WhatsApp n’est pas relié.');
  const before = mails.length;
  try { await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client }); await settle(); }
  finally { globalThis.fetch = realFetch; }
  assert.equal(mails.length, before + 1); assert.equal(tables.Notification.at(-1).channel, 'email');
});
await check('agent: a reply that does not confirm the sending counts as a failure', async () => {
  agentAnswers(200, 'ÉCHEC : WhatsApp n’est pas connecté');
  const before = mails.length;
  try { await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client }); await settle(); }
  finally { globalThis.fetch = realFetch; }
  assert.equal(mails.length, before + 1); assert.match(tables.Notification.at(-1).error, /pas confirmé/);
});
await check('agent: switched off in the settings, messages go to the backup e-mail', async () => {
  agentCalls = []; agentAnswers(200, 'ENVOYÉ');
  try {
    assert.equal((await admin({ action: 'saveSettings', notifyAgent: false })).status, 200);
    await admin({ action: 'testNotify' });
    assert.equal(agentCalls.length, 0); assert.equal(tables.Notification.at(-1).channel, 'email');
    await admin({ action: 'saveSettings', notifyAgent: true });
  } finally { globalThis.fetch = realFetch; secretValues = {}; }
});
await check('watchdog: a message cut short is sent again later; a fresh one is left alone', async () => {
  const stale = await entity('Notification').create({ kind: 'order', refId: 'x', subject: 'Nouvelle commande IS-TEST', body: 'Test', status: 'sending', createdAt: Date.now() - 20 * 60000, tries: 1 });
  const fresh = await entity('Notification').create({ kind: 'order', refId: 'y', subject: 'Nouvelle commande IS-NEW', body: 'Test', status: 'sending', createdAt: Date.now(), tries: 1 });
  const before = mails.length;
  const r = await (await handlers.notifyWatchdog(new Request(site + '/functions/notifyWatchdog', { method: 'POST' }))).json();
  assert.equal(r.retried, 1); assert.equal(mails.length, before + 1);
  assert.equal(tables.Notification.find(x => x.id === stale.id).status, 'sent');
  assert.equal(tables.Notification.find(x => x.id === fresh.id).status, 'sending');
  tables.Notification.splice(tables.Notification.findIndex(x => x.id === fresh.id), 1);
});

/* ---------------------------------------------------------------- the admin: Rayda only */
await check('admin: signed out 401, another user 403, Rayda in', async () => {
  assert.equal((await admin({ action: 'orders' }, {})).status, 401);
  assert.equal((await admin({ action: 'orders' }, { 'x-test-user': '1' })).status, 403);
  const me = await admin({ action: 'me' });
  assert.equal(me.status, 200); assert.equal(me.body.user.name, 'Rayda');
});
await check('admin: the orders, newest first', async () => {
  const r = await admin({ action: 'orders' });
  assert.equal(r.body.orders.length, tables.Order.length); assert.ok(r.body.orders[0].created_date >= r.body.orders.at(-1).created_date);
});
await check('admin: cancelling an order gives the counted piece back; un-cancelling takes it again', async () => {
  const order = tables.Order[0];
  assert.equal((await admin({ action: 'orderStatus', id: order.id, status: 'Annulée' })).status, 200);
  assert.equal(tables.StockItem[0].stock, 1);
  assert.equal((await admin({ action: 'orderStatus', id: order.id, status: 'Confirmée' })).status, 200);
  assert.equal(tables.StockItem[0].stock, 0);
});
await check('admin: stock, back to « sur commande », and a sold-out switch', async () => {
  await admin({ action: 'stock', productId: 'collier-cle', stock: 4, soldOut: false });
  let row = tables.StockItem.find(r => r.productId === 'collier-cle');
  assert.deepEqual([row.stock, row.soldOut], [4, false]);
  await admin({ action: 'stock', productId: 'collier-cle', stock: '', soldOut: true });
  row = tables.StockItem.find(r => r.productId === 'collier-cle');
  assert.deepEqual([row.stock, row.soldOut], [undefined, true]);
  assert.deepEqual((await (await post('shop', { action: 'state' })).json()).soldOut, ['collier-cle']);
  await admin({ action: 'stock', productId: 'collier-cle', stock: 3, soldOut: false });
});
await check('admin: a promo code, refused twice under the same name', async () => {
  assert.equal((await admin({ action: 'addPromo', code: 'ete 20', type: 'percent', value: 20, limit: 10 })).status, 200);
  assert.equal(tables.PromoCode.at(-1).code, 'ETE20');
  assert.equal((await admin({ action: 'addPromo', code: 'ete20', type: 'amount', value: 5, limit: 1 })).body.reason, 'exists');
  assert.equal((await admin({ action: 'addPromo', code: 'TROP', type: 'percent', value: 120, limit: 1 })).body.reason, 'fields');
});
await check('admin: settings check the backup e-mail and the delivery fee', async () => {
  assert.equal((await admin({ action: 'saveSettings', backupEmail: 'pas-un-email' })).body.reason, 'backupEmail');
  const r = await admin({ action: 'saveSettings', deliveryFee: 8, backupEmail: 'Backup@Example.tn' });
  assert.deepEqual(r.body.settings, { deliveryFee: 8, backupEmail: 'backup@example.tn', notifyAgent: true });
  assert.equal((await (await post('shop', { action: 'quote', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }] })).json()).delivery, 8);
  await admin({ action: 'saveSettings', deliveryFee: 7 });
  assert.equal((await admin({ action: 'settings' })).body.agentReady, false);
});
await check('admin: a test message goes out like the real ones', async () => {
  const before = mails.length;
  const r = await admin({ action: 'testNotify' });
  assert.equal(r.status, 200); assert.equal(r.body.notification.channel, 'email'); assert.equal(mails.length, before + 1);
  assert.ok((await admin({ action: 'notifications' })).body.notifications.length >= 5);
});
await check('admin: courses saved there show on the site; a hidden one does not', async () => {
  await admin({ action: 'saveCourse', course: { courseId: 'objectifs', status: 'published', fr: { title: 'Atteindre vos objectifs', text: 'Une méthode.' }, ar: {}, price: 40 } });
  await admin({ action: 'saveCourse', course: { courseId: 'brouillon', status: 'hidden', fr: { title: 'Brouillon' } } });
  const state = await (await post('shop', { action: 'state' })).json();
  assert.deepEqual(state.courses.map(c => [c.id, c.status, c.ar.title, c.price]), [['objectifs', 'published', 'Atteindre vos objectifs', 40]]);
});

/* ---------------------------------------------------------------- coaching */
await check('coaching: the agenda is public, without clients, ids, Rayda\'s notes or who saved what', async () => {
  const r = await (await post('coaching', { action: 'agenda' })).json();
  assert.equal(r.ok, true); assert.equal(r.settings.exceptions[0].note, undefined); assert.equal(r.settings.created_by, undefined);
  assert.deepEqual(r.busy, []);
});
let held;
await check('coaching: a hold, then the agenda shows the time taken, anonymously', async () => {
  const a = await (await post('coaching', { action: 'availability', minutes: 60, date: MONDAY })).json();
  const start = a.slots.find(s => s.status === 'free').start;
  const res = await post('coaching', { action: 'hold', minutes: 60, date: MONDAY, start, client: { name: 'A B', phone: '20123456', email: 'a@b.tn' } });
  held = await res.json();
  assert.equal(res.status, 200, JSON.stringify(held)); assert.equal(held.payUrl, '/coaching/paiement/?r=' + held.booking.id); assert.equal(held.provider, 'demo');
  const busy = (await (await post('coaching', { action: 'agenda' })).json()).busy;
  assert.equal(busy.length, 1); assert.deepEqual(Object.keys(busy[0]).sort(), ['date', 'endMs', 'holdUntil', 'startMs', 'status']);
  assert.equal((await post('coaching', { action: 'hold', minutes: 60, date: MONDAY, start, client: { name: 'C D', phone: '20123457' } })).status, 409);
});
await check('coaching: the payment page reads its booking, without the client', async () => {
  const r = await (await post('coaching', { action: 'status', id: held.booking.id })).json();
  assert.equal(r.state, 'pending'); assert.equal(r.booking.price, 90); assert.equal(r.booking.payUrl, held.payUrl); assert.equal(r.booking.client, undefined);
});
await check('coaching: the demo step books the session and Rayda is told it was not paid', async () => {
  const before = mails.length;
  const res = await post('coaching', { action: 'confirmDemo', id: held.booking.id });
  assert.equal(res.status, 200); await settle();
  assert.equal(tables.CoachingBooking.find(b => b.id === held.booking.id).status, 'confirmed');
  assert.equal(mails.length, before + 1); assert.match(mails.at(-1).subject, /aperçu, non payée/);
  await post('coaching', { action: 'confirmDemo', id: held.booking.id }); await settle();
  assert.equal(mails.length, before + 1);
});
await check('coaching: with Konnect\'s keys, the demo step is refused', async () => {
  secretValues = { KONNECT_API_KEY: 'test', KONNECT_WALLET_ID: 'w1' };
  try { assert.equal((await post('coaching', { action: 'confirmDemo', id: held.booking.id })).status, 403); }
  finally { secretValues = {}; }
});
await check('admin: the coaching page reads every booking with its client, saves hours, cancels', async () => {
  const r = await admin({ action: 'coaching' });
  assert.equal(r.body.bookings.find(b => b.id === held.booking.id).client.name, 'A B');
  const saved = await admin({ action: 'saveCoaching', settings: { sessions: [{ minutes: 30, price: '', enabled: true }, { minutes: 60, price: 95, enabled: true }], created_by: 'x' } });
  assert.deepEqual(saved.body.settings.sessions, [{ minutes: 30, enabled: true }, { minutes: 60, enabled: true, price: 95 }]);
  assert.equal(tables.CoachingSettings[0].created_by, 'owner@example.tn');
  assert.equal((await admin({ action: 'cancelBooking', id: held.booking.id })).body.ok, true);
});
let paid;
await check('konnectWebhook: with Konnect keys, a verified payment confirms the booking once, and Rayda is told once', async () => {
  const a = await (await post('coaching', { action: 'availability', minutes: 60, date: MONDAY })).json();
  const start = a.slots.find(s => s.status === 'free').start;
  secretValues = { KONNECT_API_KEY: 'test', KONNECT_WALLET_ID: 'w1', KONNECT_API_URL: 'https://konnect.test/api/v2' };
  globalThis.fetch = async url => (String(url).endsWith('/payments/init-payment')
    ? new Response(JSON.stringify({ payUrl: 'https://pay.konnect.test/x', paymentRef: 'p-1' }), { status: 200 })
    : new Response(JSON.stringify({ payment: { status: 'completed', amount: 95000, orderId: paid.booking.id, transactions: [{ status: 'success' }] } }), { status: 200 }));
  try {
    paid = await (await post('coaching', { action: 'hold', minutes: 60, date: MONDAY, start, client: { name: 'E F', phone: '20123458' } })).json();
    assert.equal(paid.payUrl, 'https://pay.konnect.test/x');
    const before = mails.length;
    const call = () => handlers.konnectWebhook(new Request(site + '/functions/konnectWebhook?payment_ref=p-1'));
    assert.equal((await (await call()).json()).paid, true); await settle();
    await call(); await settle();
    assert.equal(tables.CoachingBooking.find(x => x.id === paid.booking.id).status, 'confirmed');
    assert.equal(mails.length, before + 1); assert.match(mails.at(-1).subject, /Coaching réservé/);
  } finally { globalThis.fetch = realFetch; secretValues = {}; }
});
await check('coaching: confirming a week is Rayda\'s only', async () => {
  assert.equal((await post('coaching', { action: 'confirmWeek', week: '2026-12-21', days: [] })).status, 403);
  assert.equal((await admin({ action: 'confirmWeek', week: '2026-12-21', days: [] })).status, 200);
  assert.deepEqual(tables.CoachingSettings[0].confirmedWeeks, ['2026-12-21']);
});
await check('agendaReminder: one message a week, with next week\'s days', async () => {
  const before = mails.length;
  await handlers.agendaReminder(new Request(site + '/functions/agendaReminder', { method: 'POST' }));
  await handlers.agendaReminder(new Request(site + '/functions/agendaReminder', { method: 'POST' }));
  const sent = mails.slice(before);
  assert.equal(sent.length, 1); assert.match(sent[0].subject, /Vos disponibilités pour la semaine du/);
  assert.match(sent[0].body, /lundi \d\d\/\d\d : /);
});
await check('every message failed: the backup e-mail down too, the log says so and nothing breaks', async () => {
  secretValues = { EMAIL_DOWN: '1' };
  try {
    const res = await post('shop', { action: 'order', items: [{ productId: 'bracelet-amour', quantity: 1, variant: 'Quartz rose uni' }], client });
    assert.equal(res.status, 200); await settle();
    const log = tables.Notification.at(-1);
    assert.deepEqual([log.status, log.channel], ['failed', 'email']); assert.match(log.error, /email down/);
  } finally { secretValues = {}; }
});

console.log(`function checks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
