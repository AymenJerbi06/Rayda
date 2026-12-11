// Telling Rayda: a new order, a booked session, the weekly question about her hours.
// First through her agent, which writes to her on WhatsApp. The backup e-mail (ShopSettings.backupEmail) gets the
// message only when the agent can't take it: not set up yet, switched off, out of credits, an error, or no
// confirmation that it went out. Never both.
// Every message is logged in Notification, so the admin shows what went where. A message whose sending was cut
// short (the function stopped half-way) is picked up again by the watchdog.
//
// The channels come from the function's glue (base44/functions-src/_adapter.js):
//   agent: { send(text) } → { ok, error? }   (absent until its keys are saved as secrets)
//   email: { send(to, subject, body) } → { ok, error? }

const STALE_MS = 10 * 60000;
const MAX_TRIES = 3;

async function attempt(fn) {
  try { const r = await fn(); return r && typeof r === 'object' ? r : { ok: !!r }; }
  catch (error) { return { ok: false, error: String(error?.message || error).slice(0, 300) }; }
}

async function deliver(db, channels, log, nowMs) {
  const settings = (await db.list('ShopSettings'))[0] || {};
  let agentError = !channels.agent ? 'agent pas encore branché' : settings.notifyAgent === false ? 'agent désactivé' : '';
  if (!agentError) {
    await db.update('Notification', log.id, { agentTriedAt: nowMs });
    const r = await attempt(() => channels.agent.send(log.subject + '\n\n' + log.body));
    if (r.ok) return db.update('Notification', log.id, { status: 'sent', channel: 'agent', sentAt: nowMs, error: '' });
    agentError = r.error || 'erreur de l’agent';
  }
  const to = String(settings.backupEmail || '').trim();
  if (!to) return db.update('Notification', log.id, { status: 'failed', channel: 'none', error: agentError + ' · aucun e-mail de secours' });
  const r = await attempt(() => channels.email.send(to, log.subject, log.body));
  return db.update('Notification', log.id, r.ok
    ? { status: 'sent', channel: 'email', sentAt: nowMs, error: agentError }
    : { status: 'failed', channel: 'email', error: agentError + ' · e-mail : ' + (r.error || 'erreur') });
}

// Sends one message (agent first, the backup e-mail only if the agent fails) and returns its log.
export async function notify(db, channels, { kind, refId, subject, body }, nowMs) {
  const log = await db.create('Notification', {
    kind, refId: String(refId || ''), subject: String(subject).slice(0, 200), body: String(body).slice(0, 4000),
    status: 'sending', createdAt: nowMs, tries: 1
  });
  return deliver(db, channels, log, nowMs);
}

// Run every few minutes by a scheduled workflow: a message still "sending" after 10 minutes was cut short, so it is
// sent again, through the agent first, as always. After three tries it is left for the admin to see.
export async function retryStale(db, channels, nowMs) {
  const stale = (await db.list('Notification', { status: 'sending' }))
    .filter(n => nowMs - (n.createdAt || 0) > STALE_MS);
  const done = [];
  for (const log of stale) {
    if ((log.tries || 1) >= MAX_TRIES) { done.push(await db.update('Notification', log.id, { status: 'failed', error: (log.error ? log.error + ' · ' : '') + 'abandonné après 3 essais' })); continue; }
    const claimed = await db.updateWhere('Notification', { id: log.id, status: 'sending', tries: log.tries || 1 }, { tries: (log.tries || 1) + 1 });
    if (!claimed) continue; // another run took it
    done.push(await deliver(db, channels, Object.assign({}, log, { tries: (log.tries || 1) + 1 }), nowMs));
  }
  return done;
}

// What the agent is asked to do with a message: pass it on to Rayda on WhatsApp, word for word, then confirm.
// Its answer must contain ENVOYÉ, or the message counts as not delivered and goes to the backup e-mail.
export function agentRequest(text) {
  return [
    'Transmets le message ci-dessous à Rayda sur WhatsApp, mot pour mot, sans rien ajouter.',
    'Quand c’est fait, réponds seulement : ENVOYÉ. Si tu ne peux pas l’envoyer, réponds : ÉCHEC, puis la raison.',
    '',
    '-----',
    text
  ].join('\n');
}
export const agentDelivered = reply => /ENVOY[ÉE]/i.test(String(reply || '')) && !/ÉCHEC|ECHEC/i.test(String(reply || ''));
