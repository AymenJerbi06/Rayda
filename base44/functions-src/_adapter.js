// ---- Base44 glue, shared by every function
// The `db` interface the rules expect, on Base44's entities with the service role (the functions check who may do
// what themselves). updateWhere uses updateMany with the conditions that must still hold, and counts what changed.
// Base44's updateMany takes update operators ({ $set: ... }) and answers { success, updated, has_more }.
const { shop, coaching, payments } = {
  shop: __mods['base44/server/shop.js'], coaching: __mods['base44/server/coaching.js'], payments: __mods['base44/server/payments.js']
};
function makeDb(base44) {
  const E = name => base44.asServiceRole.entities[name];
  const changedCount = r => Number(r?.updated ?? r?.modified ?? r?.modifiedCount ?? r?.count ?? (Array.isArray(r) ? r.length : 0));
  return {
    list: (name, filter) => E(name).filter(filter || {}, undefined, 1000),
    get: async (name, id) => { try { return await E(name).get(id); } catch { return null; } },
    create: (name, data) => E(name).create(data),
    update: (name, id, data) => E(name).update(id, data),
    updateWhere: async (name, conditions, data) => changedCount(await E(name).updateMany(conditions, { $set: data }))
  };
}
const json = (body, status = 200) => Response.json(body, { status });
async function readBody(req) { try { return await req.json(); } catch { return {}; } }
async function isAdmin(base44) { try { const user = await base44.auth.me(); return user?.role === 'admin'; } catch { return false; } }
async function shopSettings(db) { return (await db.list('ShopSettings'))[0] || {}; }
// Tells Rayda by e-mail; her Superagent passes it on to WhatsApp (see BASE44_MOVE.md). Never fails the request.
async function tellRayda(base44, db, subject, body) {
  try {
    const to = (await shopSettings(db)).notifyEmail;
    if (!to) return false;
    await base44.asServiceRole.integrations.Core.SendEmail({ to, subject, body });
    return true;
  } catch (error) { console.log('notify failed', error?.message); return false; }
}
// The payment provider: Konnect once its keys are saved as secrets, else the site's demo step.
function paymentProvider(origin) {
  const apiKey = secrets.get('KONNECT_API_KEY'), walletId = secrets.get('KONNECT_WALLET_ID');
  if (apiKey && walletId) return payments.konnect({ apiUrl: secrets.get('KONNECT_API_URL') || 'https://api.konnect.network/api/v2', apiKey, walletId });
  return payments.demoPayment(origin);
}
