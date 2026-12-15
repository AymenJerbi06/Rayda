// ---- « coaching »: POST { action, ... } (base44/server/coaching.js). Sessions are paid by Wafa Cash (15 December 2026):
//   public: agenda · availability { minutes, date? } · request { minutes, date, start, client, lang } · status { id }
//           reference { id, key, code, sender } (the Wafa Cash transfer) · cancel { id, key } (a request still waiting)
//           `key` is the one the request answered with: only the browser (and the e-mail) of the person who asked has it.
//   Rayda only: confirmBooking { id } (the payment is there) · cancelBooking { id } · confirmWeek { week, days }

// A request reaches Rayda (WhatsApp, or the backup e-mail) and sends an e-mail to the address it gives, so it is
// rationed: two requests waiting per phone number or e-mail, 40 new requests a day for the whole site, and 6 a day from
// one visitor's address (cf-connecting-ip, kept in this copy's memory for the day only, never written anywhere).
const PER_CLIENT = 2, PER_DAY = 40, PER_ADDRESS = 6;
let seenDay = '', seen = new Map();
function oneMoreFrom(req, today) {
  const address = String(req.headers.get('cf-connecting-ip') || '').trim().slice(0, 64);
  if (!address) return true;
  if (seenDay !== today || seen.size > 50000) { seenDay = today; seen = new Map(); }
  const count = (seen.get(address) || 0) + 1;
  seen.set(address, count);
  return count <= PER_ADDRESS;
}
const digits = v => String(v || '').replace(/\D/g, '').slice(-8);
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ''));

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  const now = Date.now();
  const origin = siteOrigin(req);
  const core = __mods['src/coaching-core.js'];
  try {
    switch (input.action) {
      case 'agenda': return json(await coaching.agenda(db, now));
      case 'availability': return json(await coaching.availability(db, { minutes: Number(input.minutes) || 60, date: input.date }, now));
      case 'status': return json(await coaching.status(db, String(input.id || ''), now));
      case 'request': {
        const client = input.client || {};
        const clean = (v, max) => String(v ?? '').trim().slice(0, max);
        if (!clean(client.name, 120) || digits(client.phone).length < 8 || !isEmail(clean(client.email, 200))) return json({ ok: false, reason: 'client' }, 400);
        const today = core.tunisNow(now).date;
        const all = await db.list('CoachingBooking');
        const waiting = all.filter(b => core.bookingState(b, now) === 'requested');
        const mine = waiting.filter(b => digits(b.client?.phone) === digits(client.phone) || String(b.client?.email || '').toLowerCase() === clean(client.email, 200).toLowerCase());
        if (mine.length >= PER_CLIENT) return json({ ok: false, reason: 'too_many' }, 429);
        if (all.filter(b => b.status !== 'confirmed' && core.tunisNow(b.createdAt || 0).date === today).length >= PER_DAY || !oneMoreFrom(req, today)) return json({ ok: false, reason: 'busy' }, 429);
        const r = await coaching.request(db, { minutes: Number(input.minutes), date: String(input.date), start: String(input.start), client: { name: clean(client.name, 120), phone: clean(client.phone, 40), email: clean(client.email, 200).toLowerCase(), note: clean(client.note, 600) }, lang: input.lang === 'ar' ? 'ar' : 'fr' }, now, () => crypto.randomUUID());
        if (!r.ok) return json(r, 409);
        const b = r.booking;
        const page = origin + (b.lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(b.id) + '#' + encodeURIComponent(b.clientKey);
        await later(Promise.all([
          notifyRayda(base44, db, Object.assign(coaching.requestMessage(b), NOTES.coaching(origin))),
          emailClient(base44, db, b, 'requested', { page, agenda: origin + (b.lang === 'ar' ? '/ar' : '') + '/coaching/' })
        ]));
        return json({ ok: true, key: b.clientKey, booking: { id: b.id, status: 'requested', date: b.date, start: b.start, end: b.end, minutes: b.minutes, price: b.price ?? null, payBy: b.payBy, startMs: b.startMs, endMs: b.endMs } });
      }
      case 'reference': {
        const r = await coaching.sendReference(db, String(input.id || ''), input.key, { code: input.code, sender: input.sender }, now);
        if (!r.ok) return json(r, r.reason === 'key' ? 403 : r.reason === 'missing' ? 404 : 409);
        await later(notifyRayda(base44, db, Object.assign(coaching.referenceMessage(r.booking), NOTES.coaching(origin))));
        return json({ ok: true });
      }
      case 'cancel': {
        const r = await coaching.cancel(db, String(input.id || ''), 'client', now, input.key);
        return json(r, r.reason === 'key' ? 403 : 200);
      }
      case 'confirmBooking': {
        if (!(await isAdmin(base44))) return json({ error: 'forbidden' }, 403);
        return json(await confirmSession(base44, db, String(input.id || ''), origin, now));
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
