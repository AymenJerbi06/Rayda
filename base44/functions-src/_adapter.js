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

// Work that goes on after the answer is sent (telling Rayda), so the client never waits for it.
async function later(promise) {
  const guarded = promise.catch(error => console.log('background work failed', error?.message));
  if (typeof waitUntil === 'function') { waitUntil(guarded); return; }
  await guarded;
}

// How messages reach Rayda (base44/server/notify.js decides which, and logs each one):
// - the agent: her Superagent, through Base44's API, which passes the message on to her on WhatsApp and confirms.
//   It is on once two secrets exist: SUPERAGENT_ID and BASE44_API_TOKEN (a personal access token with full access,
//   made in the agent's Agent Settings › Developer). The messages go into the token owner's main conversation with
//   the agent, which Base44 creates on the first call; SUPERAGENT_CONVERSATION_ID can name another one.
//   Out of credits, Base44 answers 400 and the backup e-mail takes over.
// - the backup e-mail: Base44's own e-mail, to ShopSettings.backupEmail, only when the agent fails.
function agentChannel() {
  const agentId = secrets.get('SUPERAGENT_ID'), token = secrets.get('BASE44_API_TOKEN');
  if (!agentId || !token) return null;
  const base = 'https://app.base44.com/api/agents/' + encodeURIComponent(agentId) + '/conversations';
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  let conversationId = secrets.get('SUPERAGENT_CONVERSATION_ID') || '';
  // The main conversation: the same one on every call (Base44 returns it again rather than making a new one).
  async function conversation() {
    if (conversationId) return conversationId;
    const res = await fetch(base, { method: 'POST', headers, body: JSON.stringify({ metadata: { source: 'issolatej' } }), signal: AbortSignal.timeout(30000) });
    const r = await res.json().catch(() => ({}));
    if (!res.ok || !r.id) throw new Error('agent ' + res.status + ' (conversation)' + (r.detail ? ' : ' + String(typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail)).slice(0, 120) : ''));
    return (conversationId = r.id);
  }
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  return {
    async send(text) {
      const url = base + '/' + encodeURIComponent(await conversation()) + '/messages';
      for (let busy = 0; ; busy++) {
        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ content: notify.agentRequest(text) }),
          signal: AbortSignal.timeout(240000)
        });
        const reply = await res.json().catch(() => ({}));
        // Busy with another message, or 20 in a minute: nothing ran, so wait and try again.
        if (res.status === 429 && busy < notify.AGENT_BUSY_WAITS_MS.length) { await pause(notify.AGENT_BUSY_WAITS_MS[busy]); continue; }
        if (!res.ok) {
          const why = reply?.detail || reply?.error?.message || reply?.error || reply?.message;
          return { ok: false, error: 'agent ' + res.status + (why ? ' : ' + (typeof why === 'string' ? why : JSON.stringify(why)).slice(0, 160) : '') };
        }
        return notify.agentDelivered(reply.content) ? { ok: true } : { ok: false, error: 'l’agent n’a pas confirmé l’envoi : ' + String(reply.content || '').slice(0, 160) };
      }
    }
  };
}
function channels(base44) {
  return {
    agent: agentChannel(),
    email: { async send(to, subject, body) { await base44.asServiceRole.integrations.Core.SendEmail({ to, subject, body }); return { ok: true }; } }
  };
}
// Tells Rayda (agent first, backup e-mail only if the agent fails) and returns the message's log.
function notifyRayda(base44, db, payload) { return notify.notify(db, channels(base44), payload, Date.now()); }
// The site's own address, for links in messages and Konnect's return pages (SITE_URL once a domain is chosen).
const siteOrigin = req => (secrets.get('SITE_URL') || new URL(req.url).origin).replace(/\/$/, '');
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

// The payment provider: Konnect once its keys are saved as secrets, else the site's demo step.
function paymentProvider(origin) {
  const apiKey = secrets.get('KONNECT_API_KEY'), walletId = secrets.get('KONNECT_WALLET_ID');
  if (apiKey && walletId) return payments.konnect({ apiUrl: secrets.get('KONNECT_API_URL') || 'https://api.konnect.network/api/v2', apiKey, walletId });
  return payments.demoPayment(origin);
}
