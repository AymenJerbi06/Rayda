// ---- « agendaReminder »: run by a scheduled Base44 workflow every Sunday at 18:00 (Tunis). It sends Rayda next
// week's days with her usual hours, and the two ways to answer: a button to the admin's week page, or a message to
// her assistant on WhatsApp. With weekly confirmation on, that week opens for booking only once she answers.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const settings = (await db.list('CoachingSettings'))[0] || {};
  const core = __mods['src/coaching-core.js'];
  const today = core.tunisNow(Date.now()).date;
  const monday = core.addDays(core.weekOf(today), 7);
  if (settings.reminderSentFor === monday) return json({ ok: true, already: true });
  const origin = (secrets.get('SITE_URL') || new URL(req.url).origin).replace(/\/$/, '');
  const body = ['Bonsoir Rayda,', '', 'Voici vos horaires habituels pour la semaine du ' + monday.slice(8) + '/' + monday.slice(5, 7) + ' :', '',
    ...coaching.weekSummary(settings, monday), '',
    'Pour les confirmer ou les changer, ouvrez : ' + origin + '/admin/coaching/?semaine=' + monday,
    'Ou écrivez-les à votre assistante sur WhatsApp, par exemple « lundi 10h–13h, mercredi fermé ».',
    settings.confirmWeeks ? 'Tant que la semaine n’est pas confirmée, elle reste fermée aux réservations.' : 'Sans réponse, vos horaires habituels restent ouverts.'].join('\n');
  const log = await notifyRayda(base44, db, { kind: 'agenda', refId: monday, subject: 'Vos disponibilités pour la semaine du ' + monday.slice(8) + '/' + monday.slice(5, 7), body });
  const sent = log?.status === 'sent';
  if (sent && settings.id) await db.update('CoachingSettings', settings.id, { reminderSentFor: monday });
  return json({ ok: true, sent, channel: log?.channel || null });
});
