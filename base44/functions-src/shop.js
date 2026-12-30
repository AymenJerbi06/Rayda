// ---- « shop »: public. POST { action: 'state' } · { action: 'quote' | 'order', items, promoCode, client, payment, lang } ·
// { action: 'visit', first, referrer } (once per browser session, from every page) ·
// { action: 'message', name, phone, email, goal, message, lang, piece?, topic?, form } (the contact page) ·
// { action: 'form', purpose: 'message' | 'coaching' } (the token a form sends with it, see _adapter.js)

// A visit or a message counts only when the call comes from one of the site's own pages: the browser names the page's
// address (Origin), and a page elsewhere can't change it. Calls made outside a browser could still pretend: daily
// ceilings bound those (stats.js for visits; the Throttle table for messages and orders, below), and once visits
// reach theirs, this copy of the function stops asking for the rest of that day.
const SITE_HOSTS = ['issolatej.com', 'www.issolatej.com', 'issolatej-a4401c64.base44.app'];
function fromSite(req) {
  let host = '';
  try { host = new URL(req.headers.get('origin') || req.headers.get('referer') || '').hostname.toLowerCase(); } catch { return false; }
  const own = SITE_HOSTS.concat(new URL(req.url).hostname.toLowerCase());
  try { own.push(new URL(secret('SITE_URL')).hostname.toLowerCase()); } catch { /* no SITE_URL yet */ }
  return own.includes(host);
}
let fullDay = '';
// And one caller can't count for many visits: by the visitor's address as Cloudflare, in front of the site, passes it
// on (cf-connecting-ip), 30 a day at most. Visits come from every page, so these stay in this copy's memory for the
// day only, never written anywhere. A call without that header has no address to go by: only the ceiling applies.
function perAddress(limit) {
  let day = '', seen = new Map();
  return (req, today) => {
    const address = String(req.headers.get('cf-connecting-ip') || '').trim().slice(0, 64);
    if (!address) return true;
    if (day !== today || seen.size > 50000) { day = today; seen = new Map(); }
    const count = (seen.get(address) || 0) + 1;
    seen.set(address, count);
    return count <= limit;
  };
}
const visitFrom = perAddress(30);
// What reaches Rayda is rationed in the Throttle table (hashed callers), which holds across the function's copies and
// restarts: messages from the contact page, 5 a day per visitor's address and 30 a day for the whole site; orders,
// 8 a day per address and 60 a day for the whole site (and, in shop.js, three waiting for her OK per phone number).
const MESSAGES_PER_ADDRESS = 5, MESSAGES_A_DAY = 30, ORDERS_PER_ADDRESS = 8, ORDERS_A_DAY = 60;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  try {
    // Which pieces are sold out, and the courses: what every page may know.
    if (input.action === 'state') return json(await shop.publicState(db));
    // A visit, for Rayda's weekly numbers: no name, no address, only the day and where it came from.
    if (input.action === 'visit') {
      const now = Date.now(), today = __mods['src/coaching-core.js'].tunisNow(now).date;
      if (fromSite(req) && fullDay !== today && visitFrom(req, today)) {
        await later((async () => {
          const r = await stats.recordVisit(db, { first: input.first === true, referrer: String(input.referrer || '').slice(0, 300), host: new URL(req.url).hostname }, now);
          if (r.capped) fullDay = today;
        })());
      }
      return json({ ok: true });
    }
    // A form's token, asked for when the page opens the form.
    if (input.action === 'form') {
      if (!fromSite(req)) return json({ ok: false, reason: 'origin' }, 403);
      if (!['message', 'coaching'].includes(input.purpose)) return json({ ok: false, reason: 'purpose' }, 400);
      const token = await issueFormToken(db, input.purpose, Date.now());
      return token ? json({ ok: true, token }) : json({ ok: false, reason: 'setup' }, 503);
    }
    // A message from the contact page: to Rayda, after the answer (she answers the visitor herself).
    if (input.action === 'message') {
      if (!fromSite(req)) return json({ ok: false, reason: 'origin' }, 403);
      const m = shop.contactMessage(input);
      if (!m.ok) return json(m, 400);
      const today = __mods['src/coaching-core.js'].tunisNow(Date.now()).date;
      const form = await checkFormToken(db, input.form, 'message', Date.now(), today);
      if (form !== 'ok') return json({ ok: false, reason: form }, form === 'setup' ? 503 : 409);
      if (!(await withinLimit(db, 'message', await callerOf(req), today, MESSAGES_PER_ADDRESS))) return json({ ok: false, reason: 'busy' }, 429);
      if (!(await withinLimit(db, 'message', 'all', today, MESSAGES_A_DAY))) return json({ ok: false, reason: 'busy' }, 429);
      await later(notifyRayda(base44, db, Object.assign(m.message, NOTES.contact(siteOrigin(req)))));
      return json({ ok: true });
    }
    if (input.action === 'quote') {
      const q = await shop.quote(db, CATALOG, input);
      return json({ ok: !q.problems.length, problems: q.problems, subtotal: q.subtotal, discount: q.discount, delivery: q.delivery, deliveryOffered: q.deliveryOffered, total: q.total, promo: q.promo ? { code: q.promo.code, type: q.promo.type } : null });
    }
    if (input.action === 'order') {
      const today = __mods['src/coaching-core.js'].tunisNow(Date.now()).date;
      if (!(await withinLimit(db, 'order', await callerOf(req), today, ORDERS_PER_ADDRESS))) return json({ ok: false, problems: [{ reason: 'busy' }] }, 429);
      if (!(await withinLimit(db, 'order', 'all', today, ORDERS_A_DAY))) return json({ ok: false, problems: [{ reason: 'busy' }] }, 429);
      const r = await shop.createOrder(db, CATALOG, input, Date.now());
      if (!r.ok) return json({ ok: false, problems: r.problems }, 409);
      // Rayda is told after the answer: the client sees the confirmation at once.
      await later((async () => {
        const log = await notifyRayda(base44, db, Object.assign({ kind: 'order', refId: r.order.id, subject: 'Nouvelle commande ' + r.order.number, body: shop.orderMessage(r.order, r) }, NOTES.order(siteOrigin(req), r.order)));
        if (log?.status === 'sent') await db.update('Order', r.order.id, { notifiedAt: new Date().toISOString() });
      })());
      return json({ ok: true, number: r.order.number, total: r.order.total, totalMax: r.order.totalMax, discount: r.order.discount, priceToConfirm: r.order.priceToConfirm, payment: r.order.payment });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (error) {
    console.log('shop error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
