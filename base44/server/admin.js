// Rayda's admin on the server: orders, stock, added pieces, packs, promo codes, the shop's settings, the coaching
// agenda and the courses. The function checks her Base44 login (role admin) before anything here runs; this file
// only reads and writes the records, over the same `db` interface as the shop and the coaching:
//   list · get · create · update · updateWhere · remove(entity, id)
import { pdfMail } from './mail.js';
import { setOrderStatus, wafaOf } from './shop.js';
import { cancel as cancelBooking, confirmWeek } from './coaching.js';
import { listSessions, saveSession } from './seance.js';

const text = (value, max) => String(value ?? '').trim().slice(0, max);
const amount = value => { const n = Number(value); return value !== '' && value != null && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };
const whole = value => { const n = Number(value); return value !== '' && value != null && Number.isInteger(n) && n >= 0 ? n : null; };
const isEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const newest = (a, b) => String(b.created_date || '').localeCompare(String(a.created_date || ''));
const fail = reason => ({ ok: false, reason });

async function first(db, entity) { return (await db.list(entity))[0] || null; }
async function saveOne(db, entity, data) {
  const row = await first(db, entity);
  return row ? db.update(entity, row.id, data) : db.create(entity, data);
}

// The stock of one piece: how many Rayda has. No number means not counted: that row keeps only « épuisé ». The pieces
// held by orders waiting for her OK (`reserved`) stay held. `soldOut` is her own switch; at 0 left the site says
// « Indisponible » anyway.
export async function setStock(db, productId, stock, soldOut) {
  const rows = await db.list('StockItem', { productId });
  const count = whole(stock);
  const reserved = rows[0]?.reserved || 0;
  const data = count == null ? { productId, soldOut: !!soldOut } : { productId, stock: count, reserved, soldOut: !!soldOut };
  // Base44 can't blank a number, so a piece going back to "not counted" gets a fresh row.
  if (rows.length && count == null && rows[0].stock != null) { for (const r of rows) await db.remove('StockItem', r.id); return db.create('StockItem', data); }
  return rows.length ? db.update('StockItem', rows[0].id, data) : db.create('StockItem', data);
}

// Only what the coaching pages read; anything else sent is ignored.
const COACHING_FIELDS = ['sessions', 'weekly', 'exceptions', 'stepMinutes', 'bufferMinutes', 'minNoticeHours', 'horizonDays', 'confirmWeeks'];

// Books sold as PDF (20 December 2026; Aymen: « she wants to send a pdf version of tajaliyati to … make the sending
// email beautiful too and has the order details »). Rayda uploads each book's file once, in the settings, to the app's
// private storage; from an order she then sends it in one tap. The client's e-mail carries a link made for that order
// (a key of 128 random bits), which the « livre » function turns into a fresh signed address of the file each time it
// is opened (Base44's signed addresses last an hour at most). The file itself is never public.
const PDF_FILES_MAX = 20;
export const pdfProducts = products => (products || []).filter(p => p && p.formatPrices && Object.prototype.hasOwnProperty.call(p.formatPrices, 'PDF'));
// An order's PDFs: the lines saved as `digital` (books ordered as PDF), in their order; the « livre » link's `i` counts them.
// A session in video is digital too, but opens with a password on the site: it is not one of them.
export const digitalItems = order => (order?.items || []).filter(item => item && item.format !== 'Vidéo' && (item.digital || item.format === 'PDF'));
export const PDF_KEY = /^[a-f0-9]{32}$/;
export function newPdfKey() { return [...globalThis.crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); }
export const pdfLink = (origin, key, index = 0) => origin + '/functions/livre?k=' + key + (index ? '&i=' + index : '');
// What the admin may see of the files: their names, sizes and dates, never where they are kept.
const pdfFilesView = files => Object.fromEntries(Object.entries(files || {}).filter(([, f]) => f && f.uri).map(([id, f]) => [id, { name: f.name || '', size: f.size || 0, at: f.at || 0 }]));

const settingsView = s => ({ deliveryFee: s.deliveryFee ?? 7, backupEmail: s.backupEmail || '', notifyAgent: s.notifyAgent !== false, wafa: wafaOf(s), wafaName: s.wafaName || '', wafaCity: s.wafaCity || '', pdfFiles: pdfFilesView(s.pdfFiles) });

// The client's e-mail for an order's PDFs, ready to send, with the key its links carry (made and saved the first time).
async function pdfMailFor(db, input, deps) {
  const order = await db.get('Order', String(input.id || ''));
  if (!order) return fail('missing');
  if (order.status === 'Annulée') return fail('cancelled');
  const items = digitalItems(order);
  if (!items.length) return fail('no_pdf');
  const email = text(order.email, 200).toLowerCase();
  if (!isEmail(email)) return fail('email');
  const files = ((await first(db, 'ShopSettings')) || {}).pdfFiles || {};
  const missing = items.filter(item => !files[item.productId]?.uri);
  if (missing.length) return { ok: false, reason: 'no_file', books: missing.map(item => item.name || item.productId) };
  if (!deps.origin) return fail('unavailable');
  let saved = order;
  if (!PDF_KEY.test(String(order.pdfKey || ''))) saved = await db.update('Order', order.id, { pdfKey: newPdfKey() });
  const names = Object.fromEntries((deps.products || []).map(p => [p.id, p.nameAr]));
  const books = items.map((item, index) => ({ item: Object.assign({ nameAr: names[item.productId] }, item), link: pdfLink(deps.origin, saved.pdfKey, index), size: files[item.productId].size || 0 }));
  const mail = pdfMail({ order: Object.assign({}, saved, { email }), books, lang: saved.lang === 'ar' ? 'ar' : 'fr', origin: deps.origin });
  return { ok: true, order: saved, email, mail, check: pdfLink(deps.origin, saved.pdfKey, 0) };
}

export async function handle(db, input, nowMs, deps = {}) {
  switch (input.action) {
    /* ---------------- orders */
    case 'orders': return { ok: true, orders: (await db.list('Order')).sort(newest) };
    // An order's PDF e-mail: `pdfMail` shows it (and the link it carries, to try before sending), `sendPdf` sends it to
    // the e-mail the client gave and notes when. Sending again sends the same links.
    case 'pdfMail': {
      const r = await pdfMailFor(db, input, deps);
      if (!r.ok) return r;
      return { ok: true, to: r.email, subject: r.mail.subject, html: r.mail.html, link: r.check };
    }
    case 'sendPdf': {
      const r = await pdfMailFor(db, input, deps);
      if (!r.ok) return r;
      if (!deps.sendMail) return fail('unavailable');
      try { await deps.sendMail(r.email, r.mail.subject, r.mail.html, r.mail.text); }
      catch { return fail('send'); }
      return { ok: true, order: await db.update('Order', r.order.id, { pdfSentAt: nowMs, pdfSentTo: r.email }) };
    }
    case 'orderStatus': {
      const r = await setOrderStatus(db, String(input.id || ''), input.status, deps.products, nowMs);
      // Confirmed here rather than through her agent: the agent tells her what is running low.
      if (r.ok && r.low?.length && deps.lowStock) await deps.lowStock(r.low);
      return r;
    }

    /* ---------------- pieces, stock and packs */
    case 'catalog': {
      const [stock, custom, bundles] = await Promise.all([db.list('StockItem'), db.list('CustomProduct'), db.list('Bundle')]);
      return { ok: true, stock, custom: custom.sort(newest), bundles: bundles.sort(newest) };
    }
    case 'stock': {
      const productId = text(input.productId, 80);
      if (!productId) return fail('product');
      return { ok: true, row: await setStock(db, productId, input.stock, input.soldOut) };
    }
    case 'addProduct': {
      const name = text(input.name, 160), price = amount(input.price);
      if (!name || !price) return fail('fields');
      const slug = 'piece-' + nowMs.toString(36) + Math.random().toString(36).slice(2, 5);
      const custom = !!input.custom;
      const product = await db.create('CustomProduct', {
        slug, name, nameAr: text(input.nameAr, 160), eyebrow: 'Ajouté depuis l’espace admin', custom,
        price: { min: price, max: price, currency: 'TND' }, collections: input.collection ? [text(input.collection, 60)] : [], active: true
      });
      if (!custom) await setStock(db, slug, input.stock === '' || input.stock == null ? 0 : input.stock, false);
      return { ok: true, product };
    }
    case 'removeProduct': {
      const slug = text(input.slug, 80);
      for (const p of await db.list('CustomProduct', { slug })) await db.remove('CustomProduct', p.id);
      for (const s of await db.list('StockItem', { productId: slug })) await db.remove('StockItem', s.id);
      return { ok: true };
    }
    case 'addBundle': {
      const name = text(input.name, 160), price = amount(input.price);
      const productIds = [...new Set((input.productIds || []).map(id => text(id, 80)).filter(Boolean))];
      if (!name || !price || productIds.length < 2) return fail('fields');
      return { ok: true, bundle: await db.create('Bundle', { name, price, productIds, active: true }) };
    }
    case 'removeBundle': await db.remove('Bundle', String(input.id || '')); return { ok: true };

    /* ---------------- promo codes */
    case 'promos': return { ok: true, promos: (await db.list('PromoCode')).sort(newest) };
    case 'addPromo': {
      const code = text(input.code, 40).toUpperCase().replace(/\s+/g, '');
      // `delivery` (17 December 2026): free delivery, no value to give.
      const type = input.type === 'amount' ? 'amount' : input.type === 'delivery' ? 'delivery' : 'percent';
      const value = type === 'delivery' ? 0 : amount(input.value), limit = whole(input.limit);
      if (!code || (!value && type !== 'delivery') || (type === 'percent' && value > 100) || !limit) return fail('fields');
      if ((await db.list('PromoCode')).some(p => String(p.code).toUpperCase() === code)) return fail('exists');
      return { ok: true, promo: await db.create('PromoCode', { code, type, value, limit, used: 0, active: true }) };
    }
    case 'promoActive': return { ok: true, promo: await db.update('PromoCode', String(input.id || ''), { active: !!input.active }) };
    case 'removePromo': await db.remove('PromoCode', String(input.id || '')); return { ok: true };

    /* ---------------- the shop's settings and the messages to Rayda */
    case 'settings': {
      const s = (await first(db, 'ShopSettings')) || {};
      return { ok: true, settings: settingsView(s), agentReady: !!deps.agentReady };
    }
    case 'saveSettings': {
      const data = {};
      if ('deliveryFee' in input) { const fee = amount(input.deliveryFee); if (fee == null) return fail('deliveryFee'); data.deliveryFee = fee; }
      if ('backupEmail' in input) { const email = text(input.backupEmail, 200).toLowerCase(); if (email && !isEmail(email)) return fail('backupEmail'); data.backupEmail = email; }
      if ('notifyAgent' in input) data.notifyAgent = !!input.notifyAgent;
      // Wafa Cash: the name a client writes when sending her money, and the city it goes to. Empty: Rayda's own name and Sfax.
      if ('wafaName' in input) data.wafaName = text(input.wafaName, 80);
      if ('wafaCity' in input) data.wafaCity = text(input.wafaCity, 60);
      const saved = await saveOne(db, 'ShopSettings', data);
      return { ok: true, settings: settingsView(saved) };
    }
    // A book's PDF, uploaded from the settings page to the app's private storage: where Base44 keeps it (`uri`), its
    // name and size. Only for a piece sold as PDF; a new file replaces the old one for the links already sent too.
    case 'savePdfFile': {
      const productId = text(input.productId, 80);
      if (!pdfProducts(deps.products).some(p => p.id === productId)) return fail('product');
      const uri = text(input.uri, 500);
      if (!uri || /^https?:/i.test(uri) || /[\r\n<>"]/.test(uri)) return fail('file');
      const s = (await first(db, 'ShopSettings')) || {};
      const files = Object.assign({}, s.pdfFiles || {});
      files[productId] = { uri, name: text(input.name, 160) || 'livre.pdf', size: whole(input.size) || 0, at: nowMs };
      if (Object.keys(files).length > PDF_FILES_MAX) return fail('file');
      const saved = await saveOne(db, 'ShopSettings', { pdfFiles: files });
      return { ok: true, settings: settingsView(saved) };
    }
    case 'notifications': {
      if (deps.confirmRelayed) { try { await deps.confirmRelayed(); } catch { /* the list still shows */ } }
      return { ok: true, notifications: (await db.list('Notification')).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 100) };
    }
    case 'testNotify': {
      if (!deps.notify) return fail('unavailable');
      const log = await deps.notify({ kind: 'test', refId: 'test', subject: 'Message de test — Issolatej', body: 'Ceci est un message de test envoyé depuis l’espace admin. Si vous le lisez, les notifications fonctionnent.' });
      return { ok: true, notification: log };
    }

    /* ---------------- coaching */
    case 'coaching': {
      const [settings, bookings] = await Promise.all([first(db, 'CoachingSettings'), db.list('CoachingBooking')]);
      // The keys that only the client's browser and e-mail should hold stay out of the admin too.
      return { ok: true, settings: settings || {}, bookings: bookings.map(({ clientKey: _k, emailToken: _t, holdKey: _h, ...b }) => b) };
    }
    case 'saveCoaching': {
      const incoming = input.settings || {};
      const data = { example: false };
      for (const key of COACHING_FIELDS) if (key in incoming) data[key] = incoming[key];
      // A session without a price is « Tarif à confirmer »: the price is left out rather than sent empty.
      if (Array.isArray(data.sessions)) data.sessions = data.sessions.map(s => {
        const session = { minutes: Number(s.minutes), enabled: s.enabled !== false };
        if (amount(s.price) != null) session.price = amount(s.price);
        return session;
      });
      return { ok: true, settings: await saveOne(db, 'CoachingSettings', data) };
    }
    case 'cancelBooking': return cancelBooking(db, String(input.id || ''), 'rayda', nowMs);
    // Rayda has the Wafa Cash payment: the session is hers to confirm; the e-mails go out from the function's glue.
    case 'confirmBooking': if (!deps.confirmSession) return fail('unavailable'); return deps.confirmSession(String(input.id || ''));
    case 'confirmWeek': return confirmWeek(db, { week: String(input.week || ''), days: input.days || [] });

    /* ---------------- courses */
    case 'courses': return { ok: true, courses: (await db.list('Course')).sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || ''))) };
    case 'saveCourse': {
      const c = input.course || {};
      const course = {
        courseId: text(c.courseId, 80) || 'formation-' + nowMs.toString(36),
        status: ['soon', 'published', 'hidden'].includes(c.status) ? c.status : 'soon',
        fr: { title: text(c.fr?.title, 120), text: text(c.fr?.text, 600) },
        ar: { title: text(c.ar?.title, 120) || text(c.fr?.title, 120), text: text(c.ar?.text, 600) || text(c.fr?.text, 600) },
        video: text(c.video, 500)
      };
      const price = amount(c.price);
      if (price != null) course.price = price;
      if (!course.fr.title) return fail('fields');
      const rows = await db.list('Course', { courseId: course.courseId });
      // Base44 can't blank a number: a course losing its price is saved afresh.
      if (rows.length && price == null && rows[0].price != null) { await db.remove('Course', rows[0].id); rows.length = 0; }
      return { ok: true, course: rows.length ? await db.update('Course', rows[0].id, course) : await db.create('Course', course) };
    }
    // The sessions in video, opened with a code (30 December 2026: base44/server/seance.js).
    case 'videoSessions': return listSessions(db);
    case 'saveVideoSession': return saveSession(db, input, nowMs);
    case 'removeCourse': {
      for (const r of await db.list('Course', { courseId: text(input.courseId, 80) })) await db.remove('Course', r.id);
      return { ok: true };
    }
    default: return fail('action');
  }
}
