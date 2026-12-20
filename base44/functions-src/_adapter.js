// ---- Base44 glue, shared by every function
// The `db` interface the rules expect, on Base44's entities with the service role (the functions check who may do
// what themselves). updateWhere uses updateMany with the conditions that must still hold, and counts what changed.
// Base44's updateMany takes update operators ({ $set: ... }) and answers { success, updated, has_more }.
const { shop, coaching, notify, admin, stats, assistant, layout } = {
  shop: __mods['base44/server/shop.js'], coaching: __mods['base44/server/coaching.js'], layout: __mods['base44/server/mail.js'],
  notify: __mods['base44/server/notify.js'], admin: __mods['base44/server/admin.js'], stats: __mods['base44/server/stats.js'],
  assistant: __mods['base44/server/assistant.js']
};
function makeDb(base44) {
  const E = name => base44.asServiceRole.entities[name];
  const changedCount = r => Number(r?.updated ?? r?.modified ?? r?.modifiedCount ?? r?.count ?? (Array.isArray(r) ? r.length : 0));
  return {
    // `sort` as Base44 writes it ('-created_date': newest first), to read the latest of a long table.
    list: (name, filter, sort) => E(name).filter(filter || {}, sort, 1000),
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
// A secret's value. A secret holding the placeholder « en-attente » (a name registered before its real value exists)
// counts as not set.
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

// Rationing that holds across the function's copies and restarts (Base44 may run several, and restarts them at will):
// a counter per action, day and caller in the Throttle table. `who` is a hash, never the thing itself: of the
// visitor's address as Cloudflare passes it (cf-connecting-ip), or of an e-mail address; « all » counts the whole
// site. Rows older than three days go as new ones come in.
async function hashOf(value) {
  const bytes = new TextEncoder().encode('issolatej|' + (secret('RELAIS_TOKEN') || '') + '|' + String(value));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function callerOf(req) {
  const address = String(req.headers.get('cf-connecting-ip') || '').trim().slice(0, 64);
  return address ? hashOf('ip:' + address) : '';
}
async function forgetOldThrottles(db, day) {
  const cutoff = new Date(Date.parse(day + 'T12:00:00Z') - 3 * 86400000).toISOString().slice(0, 10);
  for (const row of (await db.list('Throttle')).filter(r => String(r.day) < cutoff)) await db.remove('Throttle', row.id).catch(() => {});
}
// One more for `who` today, if it stays within `limit`: true, counted; false when the day's limit is reached.
// Without a caller to go by (no address), only the site-wide limit applies.
async function withinLimit(db, action, who, day, limit) {
  if (!who) return true;
  const key = action + ':' + day + ':' + who;
  for (let tries = 0; tries < 3; tries++) {
    const row = (await db.list('Throttle', { key }))[0];
    if (!row) {
      await db.create('Throttle', { key, day, count: 1 });
      if (Math.random() < 0.05) await forgetOldThrottles(db, day).catch(() => {});
      return true;
    }
    const count = Number(row.count) || 0;
    if (count >= limit) return false;
    if ((await db.updateWhere('Throttle', { id: row.id, count }, { count: count + 1 })) > 0) return true;
  }
  return false;
}

// A form's token (the contact form, a coaching request), as Base44's security check advised: the function issues it
// when the page opens the form (shop, action « form »), signed with a secret, and takes it once, between 2 seconds
// and 2 hours after it was issued. A script must ask for a fresh one before each send and wait; a token can't be made
// up, reused, or used for another form.
// The key is random, made by the functions the first time a form needs it and kept in the ServerKey table (only the
// functions and Rayda's admin can read it); it is never sent anywhere, and no secret written in this code or shared
// with another app signs anything. If two copies make one at the same moment, every copy takes the oldest; a copy
// keeps it in memory once it is a minute old, when no other can still appear. Without it (the table unreachable),
// no token is issued or taken (« setup »).
const FORM_MIN_MS = 2000, FORM_MAX_MS = 2 * 3600000;
let formKeyKept = '';
async function formKey(db) {
  if (formKeyKept) return formKeyKept;
  const oldest = async () => (await db.list('ServerKey', { purpose: 'form' }))
    .filter(row => row.value)
    .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')) || String(a.id).localeCompare(String(b.id)))[0];
  let row = await oldest();
  if (!row) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    await db.create('ServerKey', { purpose: 'form', value: [...bytes].map(b => b.toString(16).padStart(2, '0')).join('') });
    row = await oldest();
  }
  if (!row) return '';
  const made = Date.parse(row.created_date);
  if (Number.isFinite(made) && Date.now() - made > 60000) formKeyKept = row.value;
  return row.value;
}
async function signed(keyText, text) {
  const raw = new TextEncoder().encode('form|' + keyText);
  const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
  return [...mac.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function issueFormToken(db, purpose, nowMs) {
  const key = await formKey(db).catch(() => '');
  if (!key) return '';
  const head = purpose + '.' + nowMs + '.' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return head + '.' + await signed(key, head);
}
// 'ok', or why not: 'form' (none, forged, another form's, too old, already used), 'early' (within 2 seconds) or
// 'setup' (no key on the server).
async function checkFormToken(db, token, purpose, nowMs, day) {
  const key = await formKey(db).catch(() => '');
  if (!key) return 'setup';
  const parts = String(token || '').split('.');
  if (parts.length !== 4 || parts[0] !== purpose) return 'form';
  const issued = Number(parts[1]);
  if (!Number.isFinite(issued) || nowMs - issued > FORM_MAX_MS || issued - nowMs > 60000) return 'form';
  if ((await signed(key, parts.slice(0, 3).join('.'))) !== parts[3]) return 'form';
  if (nowMs - issued < FORM_MIN_MS) return 'early';
  return (await withinLimit(db, 'form', await hashOf('form:' + parts[2]), day, 1)) ? 'ok' : 'form';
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
    email: {
      // Rayda's messages (`mail`) in the shop's layout (17 December 2026); the clients' e-mails as lines of text, except
      // the PDF a client bought (20 December 2026), laid out by base44/server/mail.js (`html`, with its text version).
      async send(to, subject, body, { rtl = false, mail, html: laidOut } = {}) {
        const html = laidOut || (mail ? layout.raydaMail(mail) : rtl ? '<div dir="rtl" style="text-align:right">' + asHtml(body) + '</div>' : asHtml(body));
        const message = { to, subject: String(subject ?? '').replace(/[\r\n]+/g, ' '), body: html };
        if (laidOut && body) message.text = String(body);
        await base44.asServiceRole.integrations.Core.SendEmail(message);
        return { ok: true };
      }
    }
  };
}
// Tells Rayda (agent first, backup e-mail only if the agent fails) and returns the message's log.
function notifyRayda(base44, db, payload) { return notify.notify(db, channels(base44), payload, Date.now()); }
// The site's own address, for links in messages and e-mails (SITE_URL: https://issolatej.com).
const siteOrigin = req => (secret('SITE_URL') || new URL(req.url).origin).replace(/\/$/, '');
// The admin's own link (17 December 2026): with the secret ADMIN_LINK_KEY set, the admin opens only from
// …/admin/login/#cle=<the key>, which Aymen gives to Rayda. The admin function checks the key on each call
// (`sameKey`, the same time whatever the guess), and the addresses of the admin in Rayda's messages carry it after « # »
// (never sent to a server), so their buttons open the admin on any of her devices.
function sameKey(given, expected) {
  const a = String(given ?? ''), b = String(expected ?? '');
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return diff === 0;
}
function adminLink(origin, path) {
  const key = secret('ADMIN_LINK_KEY');
  return origin + path + (key ? '#cle=' + encodeURIComponent(key) : '');
}
// What Rayda reads under each kind of message, by channel: on WhatsApp how to answer her agent, by e-mail where to
// do it in the admin. An e-mail note ends with the admin's address on a line of its own: the e-mail shows it as a
// button (base44/server/mail.js).
const NOTES = {
  // An order paid by Wafa Cash is confirmed in the admin only, once Rayda has seen the receipt: never by an answer to
  // the agent, so no text typed on the site can have it confirmed without the payment (Base44's security check).
  order: (origin, order) => order?.payment === 'wafacash' ? {
    agentNote: 'Paiement par Wafa Cash : confirmez cette commande dans l’espace admin (Commandes) après avoir vu le reçu : ' + adminLink(origin, '/admin/orders/') + ' — pour l’annuler, répondez ici : ANNULER.',
    emailNote: 'Paiement par Wafa Cash : confirmez-la dans l’espace admin (Commandes, statut « Confirmée ») après avoir vu le reçu du transfert. Le stock baisse à la confirmation.\n' + adminLink(origin, '/admin/orders/')
  } : {
    agentNote: 'Pour confirmer cette commande, répondez à ce message : OK. Pour l’annuler : ANNULER.',
    emailNote: 'Confirmez-la dans l’espace admin (Commandes, statut « Confirmée »). Le stock baisse à la confirmation.\n' + adminLink(origin, '/admin/orders/')
  },
  stock: origin => ({
    agentNote: 'Répondez avec le nombre à ajouter (par exemple « +5 »), ou « non » pour laisser ainsi.',
    emailNote: 'Changez le stock dans l’espace admin.\n' + adminLink(origin, '/admin/products/')
  }),
  // A message from the contact page: nothing to answer the agent, Rayda writes to the visitor herself. The agent gets
  // only who wrote; the message itself is read in the admin (or in the backup e-mail, which gets all of it).
  contact: origin => ({
    agentNote: 'Lisez son message dans l’espace admin (Paramètres, Messages à Rayda) : ' + adminLink(origin, '/admin/settings/') + ' — puis répondez-lui directement, par téléphone ou par e-mail. Ce message n’attend rien de l’agent.',
    emailNote: 'Répondez à la personne directement, par téléphone ou à son adresse e-mail : une réponse à cet e-mail ne lui parvient pas.'
  }),
  coaching: origin => ({
    agentNote: 'Quand le paiement Wafa Cash est vérifié, confirmez la séance dans l’espace admin (Coaching, Réservations) : ' + adminLink(origin, '/admin/coaching/'),
    emailNote: 'Quand le paiement Wafa Cash est vérifié, confirmez la séance dans l’espace admin (Coaching, Réservations).\n' + adminLink(origin, '/admin/coaching/')
  })
};
// Pieces left at 2 or fewer after a confirmation made in the admin: Rayda is asked whether she has more.
function lowStockMessage(low) {
  const lines = low.map(l => l.stock === 0
    ? '« ' + l.name + ' » est à 0 : le site l’affiche « Indisponible ».'
    : 'Il ne reste que ' + l.stock + ' « ' + l.name + ' » en stock.');
  return { kind: 'stock', refId: low.map(l => l.productId).join(','), subject: low.length === 1 ? 'Stock bas : ' + low[0].name : 'Stock bas : ' + low.length + ' pièces', body: lines.concat('En avez-vous d’autres ? À 0, le site affiche la pièce « Indisponible ».').join('\n') };
}

// Coaching e-mails to the client (base44/server/coaching.js, clientMail), in the language they booked in. The Wafa Cash
// details come from the shop's settings. A failed e-mail is logged and changes nothing else: Rayda has every request.
// The first e-mail to an address only asks to confirm it (`verify`); the others need the address confirmed.
async function emailClient(base44, db, booking, kind, links) {
  const to = String(booking.client?.email || '').trim();
  if (!to) return null;
  // Until the address is confirmed from the link sent to it, it gets that link only: nothing a stranger typed, and no
  // payment details, ever goes to an address nobody has confirmed (Base44's security check, 15 December).
  if (kind !== 'verify' && !booking.emailVerifiedAt) return null;
  const wafa = shop.wafaOf((await db.list('ShopSettings'))[0]);
  const mail = coaching.clientMail(kind, booking, Object.assign({ wafa }, links));
  try { return await channels(base44).email.send(to, mail.subject, mail.body, { rtl: booking.lang === 'ar' }); }
  catch (error) { console.log('client e-mail failed', kind, error?.message); return null; }
}
// Rayda confirms a session (admin page, or the coaching function as her): the client is told by e-mail, with the link
// to their session; the others who asked for that time are told it was taken, with the link to the agenda.
async function confirmSession(base44, db, id, origin, nowMs) {
  const r = await coaching.confirm(db, id, nowMs);
  if (!r.ok) return r;
  if (r.newlyConfirmed) {
    const b = r.booking, root = origin + (b.lang === 'ar' ? '/ar' : '');
    const page = root + '/coaching/paiement/?r=' + encodeURIComponent(b.id) + '#' + encodeURIComponent(b.clientKey || '');
    await later(Promise.all([emailClient(base44, db, b, 'confirmed', { page })].concat(r.rivals.map(rival =>
      emailClient(base44, db, rival, 'taken', { agenda: origin + (rival.lang === 'ar' ? '/ar' : '') + '/coaching/' })))));
  }
  const { clientKey: _key, ...booking } = r.booking;
  return { ok: true, booking, cancelled: r.rivals.length };
}
