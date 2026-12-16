// ---- « coaching »: POST { action, ... } (base44/server/coaching.js). Sessions are paid by Wafa Cash (15 December 2026):
//   public: agenda · availability { minutes, date? } · request { minutes, date, start, client, lang, form }
//           status { id, key | token } (the request's page: its key, or the token of the link that confirmed the e-mail)
//           verify { id, token } (the link sent to the client's e-mail address, which confirms it)
//           reference { id, key, code, sender } (the Wafa Cash transfer) · cancel { id, key } (a request still waiting)
//           `key` is the one the request answered with: only the browser (and the e-mail) of the person who asked has it.
//   Rayda only: confirmBooking { id } (the payment is there) · cancelBooking { id } · confirmWeek { week, days }

// A request e-mails the address it gives a link to confirm it, so it is rationed: two requests waiting per phone
// number or e-mail, 40 new requests a day for the whole site, 6 a day from one visitor's address, and 3 confirming
// e-mails a day to one e-mail address. The last two are counted in the Throttle table (hashed), so they hold across
// the function's copies and restarts. Until the client opens that link, the site e-mails the address nothing else
// (_adapter.js, emailClient), and Rayda hears of the request only once it is opened, or once the transfer's reference
// arrives (Base44's security check, 15 December): a script can't fill her WhatsApp with requests from addresses
// nobody reads.
// A request also needs the form's token (shop « form », _adapter.js), and one time can't have more than 5 requests
// waiting at once, so a burst of requests can't pile up on one time.
const PER_CLIENT = 2, PER_DAY = 40, PER_ADDRESS = 6, MAILS_PER_EMAIL = 3, PER_TIME = 5;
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
      case 'availability': return json(await coaching.availability(db, { minutes: Number(input.minutes) || 90, date: input.date }, now));
      case 'status': {
        const r = await coaching.status(db, String(input.id || ''), now, { key: input.key, token: input.token });
        return json(r, r.ok ? 200 : r.reason === 'key' ? 403 : 404);
      }
      case 'request': {
        const client = input.client || {};
        const clean = (v, max) => String(v ?? '').trim().slice(0, max);
        if (!clean(client.name, 120) || digits(client.phone).length < 8 || !isEmail(clean(client.email, 200))) return json({ ok: false, reason: 'client' }, 400);
        const today = core.tunisNow(now).date;
        const form = await checkFormToken(db, input.form, 'coaching', now, today);
        if (form !== 'ok') return json({ ok: false, reason: form }, form === 'setup' ? 503 : 409);
        const all = await db.list('CoachingBooking');
        const waiting = all.filter(b => core.bookingState(b, now) === 'requested');
        const mine = waiting.filter(b => digits(b.client?.phone) === digits(client.phone) || String(b.client?.email || '').toLowerCase() === clean(client.email, 200).toLowerCase());
        if (mine.length >= PER_CLIENT) return json({ ok: false, reason: 'too_many' }, 429);
        if (waiting.filter(b => b.date === String(input.date) && b.start === String(input.start)).length >= PER_TIME) return json({ ok: false, reason: 'crowded' }, 409);
        if (all.filter(b => b.status !== 'confirmed' && core.tunisNow(b.createdAt || 0).date === today).length >= PER_DAY) return json({ ok: false, reason: 'busy' }, 429);
        if (!(await withinLimit(db, 'coaching', await callerOf(req), today, PER_ADDRESS))) return json({ ok: false, reason: 'busy' }, 429);
        if (!(await withinLimit(db, 'coaching-mail', await hashOf('mail:' + clean(client.email, 200).toLowerCase()), today, MAILS_PER_EMAIL))) return json({ ok: false, reason: 'too_many' }, 429);
        const r = await coaching.request(db, { minutes: Number(input.minutes), date: String(input.date), start: String(input.start), client: { name: clean(client.name, 120), phone: clean(client.phone, 40), email: clean(client.email, 200).toLowerCase(), note: clean(client.note, 600) }, lang: input.lang === 'ar' ? 'ar' : 'fr' }, now, () => crypto.randomUUID());
        if (!r.ok) return json(r, 409);
        const b = r.booking;
        const verify = origin + (b.lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(b.id) + '&v=' + encodeURIComponent(b.emailToken);
        await later(emailClient(base44, db, b, 'verify', { verify }));
        return json({ ok: true, key: b.clientKey, booking: { id: b.id, status: 'requested', date: b.date, start: b.start, end: b.end, minutes: b.minutes, price: b.price ?? null, payBy: b.payBy, startMs: b.startMs, endMs: b.endMs } });
      }
      case 'verify': {
        // The address is confirmed: Rayda hears of the request now, unless its reference already told her, and the
        // address gets the request's details (how to pay, the link to the request's page).
        const r = await coaching.verifyEmail(db, String(input.id || ''), input.token, now);
        if (!r.ok) return json(r, r.reason === 'missing' ? 404 : 403);
        const b = r.booking, root = origin + (b.lang === 'ar' ? '/ar' : '');
        if (r.newlyVerified && core.bookingState(b, now) === 'requested') {
          await later(Promise.all([
            b.payment?.code ? null : notifyRayda(base44, db, Object.assign(coaching.requestMessage(b), NOTES.coaching(origin))),
            emailClient(base44, db, b, 'requested', { page: root + '/coaching/paiement/?r=' + encodeURIComponent(b.id) + '#' + encodeURIComponent(b.clientKey || ''), agenda: root + '/coaching/' })
          ]));
        }
        return json({ ok: true });
      }
      case 'reference': {
        const r = await coaching.sendReference(db, String(input.id || ''), input.key, { code: input.code, sender: input.sender }, now);
        if (!r.ok) return json(r, r.reason === 'key' ? 403 : r.reason === 'missing' ? 404 : r.reason === 'too_many' ? 429 : 409);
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
