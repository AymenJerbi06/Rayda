// ---- Base44 glue, shared by every function
// The `db` interface the rules expect, on Base44's entities with the service role (the functions check who may do
// what themselves). updateWhere uses updateMany with the conditions that must still hold, and counts what changed.
// Base44's updateMany takes update operators ({ $set: ... }) and answers { success, updated, has_more }.
const { shop, coaching, payments, notify, admin } = {
  shop: __mods['base44/server/shop.js'], coaching: __mods['base44/server/coaching.js'], payments: __mods['base44/server/payments.js'],
  notify: __mods['base44/server/notify.js'], admin: __mods['base44/server/admin.js']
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
//   It is on once three secrets exist: SUPERAGENT_ID, SUPERAGENT_CONVERSATION_ID and BASE44_API_TOKEN (a personal
//   access token with full access). Out of credits, Base44 answers 400 and the backup e-mail takes over.
// - the backup e-mail: Base44's own e-mail, to ShopSettings.backupEmail, only when the agent fails.
function agentChannel() {
  const agentId = secrets.get('SUPERAGENT_ID'), conversationId = secrets.get('SUPERAGENT_CONVERSATION_ID'), token = secrets.get('BASE44_API_TOKEN');
  if (!agentId || !conversationId || !token) return null;
  return {
    async send(text) {
      const res = await fetch('https://app.base44.com/api/agents/' + encodeURIComponent(agentId) + '/conversations/' + encodeURIComponent(conversationId) + '/messages', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: notify.agentRequest(text) }),
        signal: AbortSignal.timeout(240000)
      });
      const reply = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: 'agent ' + res.status + (reply?.detail || reply?.error ? ' : ' + String(reply.detail || reply.error?.message || reply.error).slice(0, 160) : '') };
      return notify.agentDelivered(reply.content) ? { ok: true } : { ok: false, error: 'l’agent n’a pas confirmé l’envoi : ' + String(reply.content || '').slice(0, 160) };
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

// The payment provider: Konnect once its keys are saved as secrets, else the site's demo step.
function paymentProvider(origin) {
  const apiKey = secrets.get('KONNECT_API_KEY'), walletId = secrets.get('KONNECT_WALLET_ID');
  if (apiKey && walletId) return payments.konnect({ apiUrl: secrets.get('KONNECT_API_URL') || 'https://api.konnect.network/api/v2', apiKey, walletId });
  return payments.demoPayment(origin);
}
