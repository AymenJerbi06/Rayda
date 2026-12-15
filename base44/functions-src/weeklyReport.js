// ---- « weeklyReport »: run by a scheduled Base44 workflow every Saturday at 10:00 (Tunis). Rayda gets the last seven
// days (visits, orders, best sellers, promo codes, coaching) and the question about her hours for next week. She
// answers her agent in her own words; it puts the week online (« assistant », setWeek). On Sunday, « agendaReminder »
// asks once more if the week isn't online yet.
// Anyone can reach its address, so it sends only on Saturday from 09:00 (Tunis), or when Rayda herself (signed in) runs
// it, and once a week at most: the week is claimed before the message goes, and given back only if every channel failed.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const now = Date.now();
  const core = __mods['src/coaching-core.js'];
  const today = core.tunisNow(now);
  const onTime = core.weekday(today.date) === 6 && today.minutes >= 9 * 60;
  if (!onTime && !(await isAdmin(base44))) return json({ ok: true, skipped: 'not_now' });
  const monday = core.addDays(core.weekOf(today.date), 7);
  const settings = (await db.list('CoachingSettings'))[0] || await db.create('CoachingSettings', { reportSentFor: '' });
  const before = settings.reportSentFor ?? '';
  if (before === monday) return json({ ok: true, already: true });
  const span = stats.lastWeek(now);
  const n = await stats.numbers(db, span.from, span.to);
  const ddmm = d => d.slice(8) + '/' + d.slice(5, 7);
  const span7 = 'la semaine du ' + ddmm(monday) + ' au ' + ddmm(core.addDays(monday, 6));
  // Already given (she can answer before Saturday): the week is shown, and she can still change it.
  const online = (settings.confirmedWeeks || []).includes(monday);
  const body = ['Bonjour Rayda, voici votre semaine sur Issolatej.', '', ...stats.reportLines(n), '',
    ...(online ? ['Vos horaires de coaching pour ' + span7 + ' sont déjà en ligne :', ...coaching.weekSummary(settings, monday)]
      : ['Et pour le coaching : quand êtes-vous libre ' + span7 + ' ?'])].join('\n');
  if (!(await takeTurn(db, 'CoachingSettings', settings, 'reportSentFor', '', monday))) return json({ ok: true, already: true });
  const log = await notifyRayda(base44, db, {
    kind: 'report', refId: monday, subject: 'Votre semaine sur Issolatej, et vos horaires du ' + ddmm(monday), body,
    agentNote: online ? 'Pour les changer, écrivez-moi vos nouveaux horaires.'
      : 'Répondez-moi vos jours et vos heures, par exemple : « lundi 10h–13h et 15h–18h, mercredi 9h–12h, le reste fermé ». Je les mets en ligne sur le site dès votre réponse.',
    emailNote: (online ? 'Pour les changer : ' : 'Mettez vos horaires en ligne dans l’espace admin : ') + siteOrigin(req) + '/admin/coaching/?semaine=' + monday
  });
  if (log?.status === 'failed') await db.updateWhere('CoachingSettings', { id: settings.id, reportSentFor: monday }, { reportSentFor: before });
  return json({ ok: true, status: log?.status || null, channel: log?.channel || null });
});
