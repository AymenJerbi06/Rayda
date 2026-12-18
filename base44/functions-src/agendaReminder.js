// ---- « agendaReminder »: run by a scheduled Base44 workflow every Sunday at 12:00 (Tunis). If Rayda hasn't put next
// week's hours online yet (she answers the Saturday message, « weeklyReport »), she is asked once more. With weekly
// confirmation on, that week stays closed to bookings until she does; otherwise her usual hours stay open.
// Admin only, as Base44 asks of every scheduled function: its workflows run it as the app's admin, and anyone else is
// refused. Once a week at most: the week is claimed before the message goes, and given back only if every channel
// failed.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await currentUser(base44);
  if (!user) return json({ error: 'signed_out' }, 401);
  if (user.role !== 'admin') return json({ error: 'forbidden' }, 403);
  const db = makeDb(base44);
  const core = __mods['src/coaching-core.js'];
  const monday = core.addDays(core.weekOf(core.tunisNow(Date.now()).date), 7);
  const settings = (await db.list('CoachingSettings'))[0] || await db.create('CoachingSettings', { reminderSentFor: '' });
  if ((settings.confirmedWeeks || []).includes(monday)) return json({ ok: true, online: true });
  const before = settings.reminderSentFor ?? '';
  if (before === monday || !(await takeTurn(db, 'CoachingSettings', settings, 'reminderSentFor', '', monday))) return json({ ok: true, already: true });
  const ddmm = d => d.slice(8) + '/' + d.slice(5, 7);
  const body = ['Bonjour Rayda,', '', 'Vos horaires de coaching pour la semaine du ' + ddmm(monday) + ' au ' + ddmm(core.addDays(monday, 6)) + ' ne sont pas encore en ligne.',
    ...(settings.confirmWeeks
      ? ['Tant qu’ils ne le sont pas, cette semaine reste fermée aux réservations.']
      : ['Sans réponse, vos horaires habituels restent ouverts :', '', ...coaching.weekSummary(settings, monday)])].join('\n');
  const log = await notifyRayda(base44, db, {
    kind: 'agenda', refId: monday, subject: 'Vos horaires de la semaine du ' + ddmm(monday), body,
    agentNote: 'Répondez-moi vos jours et vos heures, par exemple : « lundi 10h–13h et 15h–18h, mercredi 9h–12h, le reste fermé ».',
    emailNote: 'Mettez-les en ligne dans l’espace admin.\n' + adminLink(siteOrigin(req), '/admin/coaching/?semaine=' + monday)
  });
  if (log?.status === 'failed') await db.updateWhere('CoachingSettings', { id: settings.id, reminderSentFor: monday }, { reminderSentFor: before });
  return json({ ok: true, status: log?.status || null, channel: log?.channel || null });
});
