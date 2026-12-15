// ---- Base44 glue, shared by every function
// The `db` interface the rules expect, on Base44's entities with the service role (the functions check who may do
// what themselves). updateWhere uses updateMany with the conditions that must still hold, and counts what changed.
// Base44's updateMany takes update operators ({ $set: ... }) and answers { success, updated, has_more }.
const { shop, coaching, payments, notify, admin, stats, assistant } = {
  shop: __mods['base44/server/shop.js'], coaching: __mods['base44/server/coaching.js'], payments: __mods['base44/server/payments.js'],
  notify: __mods['base44/server/notify.js'], admin: __mods['base44/server/admin.js'], stats: __mods['base44/server/stats.js'],
  assistant: __mods['base44/server/assistant.js']
};
function makeDb(base44) {
  const E = name => base44.asServiceRole.entities[name];
  const changedCount = r => Number(r?.updated ?? r?.modified ?? r?.modifiedCount ?? r?.count ?? (Array.isArray(r) ? r.length : 0));
  return {
    list: (name, filter) => E(name).filter(filter || {}, undefined, 1000),
    get: async (name, id) => { try { return await E(name).get(id); } catch { return null; } },
    create: (name, data) => E(name).create(data),
    update: (name, id, data) => E(name).update(id, data),
    updateWhere: async (name, conditions, data) => changedCount(await E(name).updateMany(conditions, { $set: data })),
    remove: (name, id) => E(name).delete(id)
  };
}
const json = (body, status = 200) => Response.json(body, { status });
async function readBody(req) { try { return await req.json(); } catch { return {}; } }
// Who is calling: Rayda's Base44 login travels with the admin's requests (Authorization: Bearer …).
async function currentUser(base44) { try { return await base44.auth.me(); } catch { return null; } }
async function isAdmin(base44) { return (await currentUser(base44))?.role === 'admin'; }
// A secret's value. Base44 wants every secret the code reads registered in the app, even one that comes later (the
// Konnect keys): until the real value exists, the secret holds the placeholder « en-attente », which counts as not set.
const PLACEHOLDER = /^(en[-\s]?attente|pending)?$/i;
function secret(name) { const value = String(secrets.get(name) ?? '').trim(); return PLACEHOLDER.test(value) ? '' : value; }
// A turn taken on a settings record (this week's message, the watchdog's run): `field` moves from the value read to
// `next` only if no one changed it in between, so of two calls at the same moment only one goes on. A record without
// the field gets its empty value first, so the condition always has a value to compare.
async function takeTurn(db, table, row, field, empty, next) {
  let seen = row[field];
  if (seen === undefined || seen === null) { await db.update(table, row.id, { [field]: empty }); seen = empty; }
  return (await db.updateWhere(table, { id: row.id, [field]: seen }, { [field]: next })) > 0;
}

// Work that goes on after the answer is sent (telling Rayda), so the client never waits for it.
async function later(promise) {
  const guarded = promise.catch(error => console.log('background work failed', error?.message));
  if (typeof waitUntil === 'function') { waitUntil(guarded); return; }
  await guarded;
}

// How messages reach Rayda (base44/server/notify.js decides which, and logs each one):
// - the agent: her Superagent's relay, a function in the agent's own space. It takes { token, body, agentNote } and
//   answers { ok: true, id }; a workflow there writes the text and the note to her on WhatsApp, then marks it sent.
//   { token, action: 'status', ids } answers { ok: true, status: { [id]: 'sent' | 'pending' | 'unknown' } }.
//   It is on once two secrets exist: RELAIS_URL (the relay's address) and RELAIS_TOKEN (the code the site and the
//   agent share). (The agent can't start a WhatsApp message from a chat, only from a workflow: hence the relay.)
// - the backup e-mail: Base44's own e-mail, to ShopSettings.backupEmail, only when the agent fails.
function relayChannel() {
  const url = secret('RELAIS_URL'), token = secret('RELAIS_TOKEN');
  if (!url || !token) return null;
  async function call(payload) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ token }, payload)),
      signal: AbortSignal.timeout(30000)
    });
    const r = await res.json().catch(() => ({}));
    const why = 'relais ' + res.status + (r?.error ? ' : ' + String(typeof r.error === 'string' ? r.error : JSON.stringify(r.error)).slice(0, 120) : '');
    return { ok: res.ok && r?.ok === true, r, why };
  }
  return {
    async send(text, note) {
      const { ok, r, why } = await call({ body: text, agentNote: note || '' });
      return ok && r.id ? { ok: true, id: String(r.id) } : { ok: false, error: why };
    },
    async status(ids) {
      const { ok, r, why } = await call({ action: 'status', ids });
      return ok ? { ok: true, status: r.status } : { ok: false, error: why };
    }
  };
}
// Base44's e-mail reads its body as HTML, and a message carries what visitors typed (names, addresses, notes): every
// character that means something in HTML is written out as text, and each line ends with a line break. Nothing a
// visitor types can become a link, an image or a fake line in Rayda's e-mail.
const asHtml = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/\r?\n/g, '<br>\n');
function channels(base44) {
  return {
    relay: relayChannel(),
    email: { async send(to, subject, body) { await base44.asServiceRole.integrations.Core.SendEmail({ to, subject: String(subject ?? '').replace(/[\r\n]+/g, ' '), body: asHtml(body) }); return { ok: true }; } }
  };
}
// Tells Rayda (agent first, backup e-mail only if the agent fails) and returns the message's log.
function notifyRayda(base44, db, payload) { return notify.notify(db, channels(base44), payload, Date.now()); }
// The site's own address, for links in messages and Konnect's return pages (SITE_URL once a domain is chosen).
const siteOrigin = req => (secret('SITE_URL') || new URL(req.url).origin).replace(/\/$/, '');
// What Rayda reads under each kind of message, by channel: on WhatsApp how to answer her agent, by e-mail where to
// do it in the admin.
const NOTES = {
  order: origin => ({
    agentNote: 'Pour confirmer cette commande, répondez à ce message : OK. Pour l’annuler : ANNULER.',
    emailNote: 'Confirmez-la dans l’espace admin (Commandes, statut « Confirmée ») : ' + origin + '/admin/orders/ — le stock baisse à la confirmation.'
  }),
  stock: origin => ({
    agentNote: 'Répondez avec le nombre à ajouter (par exemple « +5 »), ou « non » pour laisser ainsi.',
    emailNote: 'Changez le stock dans l’espace admin : ' + origin + '/admin/products/'
  })
};
// Pieces left at 2 or fewer after a confirmation made in the admin: Rayda is asked whether she has more.
function lowStockMessage(low) {
  const lines = low.map(l => l.stock === 0
    ? '« ' + l.name + ' » est à 0 : le site l’affiche « Indisponible ».'
    : 'Il ne reste que ' + l.stock + ' « ' + l.name + ' » en stock.');
  return { kind: 'stock', refId: low.map(l => l.productId).join(','), subject: low.length === 1 ? 'Stock bas : ' + low[0].name : 'Stock bas : ' + low.length + ' pièces', body: lines.concat('En avez-vous d’autres ? À 0, le site affiche la pièce « Indisponible ».').join('\n') };
}

// Two keys compared in a time that doesn't depend on where they differ.
function sameKey(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Konnect signs nothing it sends, so the webhook address given to it carries a key of ours, checked on every call
// (Base44's advice for such providers). It is drawn from the Konnect API key, so it needs no secret of its own and
// changes with it; without real Konnect keys there is no key, and the webhook refuses every call.
async function konnectWebhookKey() {
  const apiKey = secret('KONNECT_API_KEY');
  if (!apiKey) return '';
  const enc = new TextEncoder();
  const hmac = await crypto.subtle.importKey('raw', enc.encode(apiKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', hmac, enc.encode('issolatej · webhook Konnect')));
  return Array.from(mac, b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

// The payment provider: Konnect once its real keys replace « en-attente » in the secrets, else the site's demo step.
function paymentProvider(origin) {
  const apiKey = secret('KONNECT_API_KEY'), walletId = secret('KONNECT_WALLET_ID');
  if (apiKey && walletId) return payments.konnect({ apiUrl: secret('KONNECT_API_URL') || 'https://api.konnect.network/api/v2', apiKey, walletId });
  return payments.demoPayment(origin);
}
