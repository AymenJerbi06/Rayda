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
    const r = await attempt(() => channels.agent.send(agentText(log) + (log.agentNote ? '\n\n' + log.agentNote : '')));
    if (r.ok) return db.update('Notification', log.id, { status: 'sent', channel: 'agent', sentAt: nowMs, error: '' });
    agentError = r.error || 'erreur de l’agent';
  }
  const to = String(settings.backupEmail || '').trim();
  if (!to) return db.update('Notification', log.id, { status: 'failed', channel: 'none', error: agentError + ' · aucun e-mail de secours' });
  const r = await attempt(() => channels.email.send(to, log.subject, log.body + (log.emailNote ? '\n\n' + log.emailNote : '')));
  return db.update('Notification', log.id, r.ok
    ? { status: 'sent', channel: 'email', sentAt: nowMs, error: agentError }
    : { status: 'failed', channel: 'email', error: agentError + ' · e-mail : ' + (r.error || 'erreur') });
}

// Sends one message (agent first, the backup e-mail only if the agent fails) and returns its log. A note can follow
// the message on one channel only: on WhatsApp, how to answer the agent (« répondez OK »); by e-mail, where to do
// it in the admin, since answering an e-mail changes nothing.
export async function notify(db, channels, { kind, refId, subject, body, agentNote, emailNote }, nowMs) {
  const log = await db.create('Notification', {
    kind, refId: String(refId || ''), subject: String(subject).slice(0, 200), body: String(body).slice(0, 4000),
    agentNote: agentNote ? String(agentNote).slice(0, 600) : undefined, emailNote: emailNote ? String(emailNote).slice(0, 600) : undefined,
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

// The text Rayda reads on WhatsApp: the subject, then the body, without saying the first line twice (an order's
// body already starts with « Nouvelle commande IS-… »).
export function agentText(log) {
  const subject = String(log.subject || '').trim(), body = String(log.body || '').trim();
  return !subject || body.startsWith(subject) ? body : subject + '\n\n' + body;
}

// What the agent is asked to do with a message: pass it on to Rayda on WhatsApp, word for word, then confirm.
// Its answer must say ENVOYÉ, or the message counts as not delivered and goes to the backup e-mail.
export function agentRequest(text) {
  return [
    'Envoie le message ci-dessous à Rayda sur WhatsApp (la discussion WhatsApp reliée à toi), mot pour mot, sans rien ajouter ni enlever.',
    'Quand il est parti, réponds seulement : ENVOYÉ. Si tu ne peux pas l’envoyer, réponds : ÉCHEC, puis la raison.',
    '',
    '-----',
    text
  ].join('\n');
}

// « ENVOYÉ » as a word of its own (not « envoyer »), with no « ÉCHEC » and no « pas envoyé » / « non envoyé ».
export function agentDelivered(reply) {
  const s = String(reply || '').normalize('NFC');
  if (/[ÉE]CHEC/i.test(s)) return false;
  if (/\b(pas|non|jamais|impossible|aucun|rien)\b[^.!?\n]{0,40}envoy/i.test(s)) return false;
  return /(^|[^\p{L}])ENVOY[ÉE](?!\p{L})/iu.test(s);
}

// Base44 answers 429 when the agent is already taking another message (or after 20 messages in a minute): nothing
// ran, so the same message is tried again after these pauses before the backup e-mail takes over. Other errors
// go straight to the e-mail: after a 5xx or a timeout the agent may have sent it already, and trying again would
// risk a second WhatsApp message.
export const AGENT_BUSY_WAITS_MS = [10000, 20000, 40000];
