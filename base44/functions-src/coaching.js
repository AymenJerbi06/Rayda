// ---- « coaching »: POST { action, ... }
//   public: availability { minutes, date? } · hold { minutes, date, start, client, lang } · status { id } · cancel { id }
//   Rayda only: cancelBooking { id } · confirmWeek { week, days }
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  const now = Date.now();
  const origin = new URL(req.url).origin;
  try {
    switch (input.action) {
      case 'availability': return json(await coaching.availability(db, { minutes: Number(input.minutes) || 60, date: input.date }, now));
      case 'status': return json(await coaching.status(db, String(input.id || ''), now));
      case 'cancel': return json(await coaching.cancel(db, String(input.id || ''), 'client', now));
      case 'hold': {
        const client = input.client || {};
        if (!String(client.name || '').trim() || String(client.phone || '').replace(/\D/g, '').length < 8) return json({ ok: false, reason: 'client' }, 400);
        const r = await coaching.hold(db, { minutes: Number(input.minutes), date: String(input.date), start: String(input.start), client, lang: input.lang === 'ar' ? 'ar' : 'fr' }, now, () => crypto.randomUUID());
        if (!r.ok) return json(r, 409);
        const b = r.booking;
        const provider = paymentProvider(origin);
        const page = origin + (b.lang === 'ar' ? '/ar' : '') + '/coaching/confirmation/?r=' + encodeURIComponent(b.id);
        const pay = await provider.create({
          amount: b.price, orderId: b.id, description: 'Coaching avec Rayda, ' + b.minutes + ' min, ' + b.date + ' à ' + b.start,
          client, webhookUrl: origin + '/functions/konnectWebhook', successUrl: page, failUrl: page, lifespanMinutes: 15
        });
        await db.update('CoachingBooking', b.id, { payment: { provider: provider.name, ref: pay.ref, amount: b.price } });
        return json({ ok: true, booking: { id: b.id, date: b.date, start: b.start, end: b.end, minutes: b.minutes, price: b.price, holdUntil: b.holdUntil }, payUrl: pay.payUrl });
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
