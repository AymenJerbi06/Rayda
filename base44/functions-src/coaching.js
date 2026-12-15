// ---- « coaching »: POST { action, ... }
//   public: agenda · availability { minutes, date? } · hold { minutes, date, start, client, lang } · status { id }
//           cancel { id, key } (a hold still being paid) · confirmDemo { id, key } (only while the demo payment stands
//           in for Konnect). `key` is the one the hold answered with: only the browser that held the time has it.
//   Rayda only: cancelBooking { id } · confirmWeek { week, days }
const dayMonth = date => String(date).slice(8) + '/' + String(date).slice(5, 7);
const sessionLabel = b => 'Séance de ' + (Number(b.minutes) === 60 ? '1 h' : b.minutes + ' min') + ' le ' + dayMonth(b.date) + ' à ' + b.start + ' (heure de Tunis)';
function bookingMessage(b, paid) {
  return [sessionLabel(b), paid,
    'Cliente / client : ' + (b.client?.name || '') + ' · ' + (b.client?.phone || '') + (b.client?.email ? ' · ' + b.client.email : ''),
    b.client?.note ? 'Note : ' + b.client.note : ''].filter(Boolean).join('\n');
}
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  const now = Date.now();
  // The site's address, for Konnect's return pages and webhook (SITE_URL, once a domain is chosen).
  const origin = siteOrigin(req);
  try {
    switch (input.action) {
      // Which payment is on travels with the agenda: the page says « aperçu » while it is the demo step.
      case 'agenda': return json(Object.assign(await coaching.agenda(db, now), { payment: paymentProvider(origin).name }));
      case 'availability': return json(await coaching.availability(db, { minutes: Number(input.minutes) || 60, date: input.date }, now));
      case 'status': return json(await coaching.status(db, String(input.id || ''), now));
      case 'cancel': {
        const r = await coaching.cancel(db, String(input.id || ''), 'client', now, input.key);
        return json(r, r.reason === 'key' ? 403 : 200);
      }
      case 'hold': {
        const client = input.client || {};
        if (!String(client.name || '').trim() || String(client.phone || '').replace(/\D/g, '').length < 8) return json({ ok: false, reason: 'client' }, 400);
        const clean = (v, max) => String(v ?? '').trim().slice(0, max);
        const r = await coaching.hold(db, { minutes: Number(input.minutes), date: String(input.date), start: String(input.start), client: { name: clean(client.name, 120), phone: clean(client.phone, 40), email: clean(client.email, 200), note: clean(client.note, 600) }, lang: input.lang === 'ar' ? 'ar' : 'fr' }, now, () => crypto.randomUUID());
        if (!r.ok) return json(r, 409);
        const b = r.booking;
        const provider = paymentProvider(origin);
        const page = origin + (b.lang === 'ar' ? '/ar' : '') + '/coaching/confirmation/?r=' + encodeURIComponent(b.id);
        const pay = await provider.create({
          amount: b.price, orderId: b.id, description: 'Coaching avec Rayda, ' + b.minutes + ' min, ' + b.date + ' à ' + b.start,
          client: b.client, webhookUrl: origin + '/functions/konnectWebhook?k=' + await konnectWebhookKey(), successUrl: page, failUrl: page, lifespanMinutes: 15
        });
        // The demo step is the site's own page, in the client's language (an address on the same site).
        const payUrl = provider.name === 'demo' ? (b.lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(b.id) : pay.payUrl;
        await db.update('CoachingBooking', b.id, { payment: { provider: provider.name, ref: pay.ref, amount: b.price ?? 0, payUrl } });
        return json({ ok: true, booking: { id: b.id, status: 'pending', date: b.date, start: b.start, end: b.end, minutes: b.minutes, price: b.price ?? null, holdUntil: b.holdUntil, startMs: b.startMs, endMs: b.endMs }, payUrl, provider: provider.name, key: b.holdKey });
      }
      // Until Konnect approves the account, the site's demo step "pays": the session is booked and Rayda is told it
      // was not paid. Refused as soon as Konnect's keys are saved.
      case 'confirmDemo': {
        if (paymentProvider(origin).name !== 'demo') return json({ ok: false, reason: 'live' }, 403);
        const id = String(input.id || '');
        const booking = await db.get('CoachingBooking', id);
        if (!booking) return json({ ok: false, reason: 'missing' }, 404);
        if (!coaching.holdKeyMatches(booking, input.key)) return json({ ok: false, reason: 'key' }, 403);
        const r = await coaching.confirm(db, id, { provider: 'demo', ref: 'DEMO-' + now.toString(36).toUpperCase(), amount: 0 }, now);
        if (r.ok && r.newlyConfirmed) {
          await later(notifyRayda(base44, db, { kind: 'booking', refId: id, subject: 'Séance réservée (aperçu, non payée) : ' + dayMonth(booking.date) + ' à ' + booking.start, body: bookingMessage(r.booking, 'Aperçu : le paiement en ligne n’est pas encore branché, rien n’a été encaissé.') }));
        }
        return json({ ok: r.ok, reason: r.reason }, r.ok ? 200 : 409);
      }
      case 'cancelBooking':
        if (!(await isAdmin(base44))) return json({ error: 'forbidden' }, 403);
        return json(await coaching.cancel(db, String(input.id || ''), 'rayda', now));
      case 'confirmWeek':
        if (!(await isAdmin(base44))) return json({ error: 'forbidden' }, 403);
        return json(await coaching.confirmWeek(db, { week: String(input.week), days: input.days || [] }));
      default: return json({ error: 'unknown action' }, 400);
    }
  } catch (error) {
    console.log('coaching error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
