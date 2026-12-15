// The site's numbers for Rayda: visits (counted once per browser session by the pages), and each week's orders, best
// sellers, promo codes and coaching sessions, for her Saturday message. Over the same `db` interface as the shop.
import { tunisNow, addDays } from '../../src/coaching-core.js';

const SOURCES = [
  ['Instagram', /(^|\.)instagram\.com$/],
  ['Facebook', /(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/],
  ['TikTok', /(^|\.)tiktok\.com$/],
  ['Google', /(^|\.)google\.[a-z.]+$/],
  ['WhatsApp', /(^|\.)(whatsapp\.com|wa\.me)$/]
];

// Where a visit came from, by the page that sent it: a known network, « direct » (typed, a bookmark, an app that sends
// no address, or the site itself), or « autre ».
export function sourceOf(referrer, ownHost) {
  let host = '';
  try { host = new URL(String(referrer || '')).hostname.toLowerCase(); } catch { host = ''; }
  if (!host || host === String(ownHost || '').toLowerCase()) return 'direct';
  for (const [name, test] of SOURCES) if (test.test(host)) return name;
  return 'autre';
}

// The most visits counted in one day: far above the shop's real days, it bounds what calls made outside the site could
// add. Past it, nothing more is counted that day, and the day is marked so the report says its number isn't reliable.
export const MAX_VISITS_A_DAY = 5000;

// One more visit today (Tunis time). Each write holds only if the count read is still there, so two visits at the same
// moment are both counted; two first visits of a day can make two rows, which the report adds up.
export async function recordVisit(db, { first, referrer, host }, nowMs) {
  const date = tunisNow(nowMs).date;
  const source = sourceOf(referrer, host);
  for (let tries = 0; tries < 4; tries++) {
    const row = (await db.list('DailyStat', { date }))[0];
    if (!row) { await db.create('DailyStat', { date, visits: 1, newVisitors: first ? 1 : 0, sources: { [source]: 1 } }); return { ok: true }; }
    if ((row.visits || 0) >= MAX_VISITS_A_DAY) {
      if (!row.capped) await db.update('DailyStat', row.id, { capped: true });
      return { ok: false, capped: true };
    }
    const sources = Object.assign({}, row.sources || {});
    sources[source] = (sources[source] || 0) + 1;
    const next = { visits: (row.visits || 0) + 1, newVisitors: (row.newVisitors || 0) + (first ? 1 : 0), sources };
    if (await db.updateWhere('DailyStat', { id: row.id, visits: row.visits || 0 }, next)) return { ok: true };
  }
  return { ok: false };
}

const dayOf = record => tunisNow(Date.parse(record.created_date || '') || record.createdAt || 0).date;
const within = (date, from, to) => date >= from && date <= to;

// The numbers for the days from `from` to `to` (Tunis dates, both included).
export async function numbers(db, from, to) {
  const [stats, orders, bookings] = await Promise.all([db.list('DailyStat'), db.list('Order'), db.list('CoachingBooking')]);
  const days = stats.filter(s => within(s.date, from, to));
  const sources = {};
  for (const d of days) for (const [name, n] of Object.entries(d.sources || {})) sources[name] = (sources[name] || 0) + n;
  const placed = orders.filter(o => within(dayOf(o), from, to));
  const kept = placed.filter(o => o.status !== 'Annulée');
  const sold = {};
  for (const o of kept) for (const item of o.items || []) sold[item.name || item.productId] = (sold[item.name || item.productId] || 0) + (item.qty || 0);
  const codes = {};
  for (const o of kept) if (o.promoCode) codes[o.promoCode] = (codes[o.promoCode] || 0) + 1;
  const visits = days.reduce((n, d) => n + (d.visits || 0), 0);
  return {
    from, to, visits, newVisitors: days.reduce((n, d) => n + (d.newVisitors || 0), 0), sources,
    capped: [...new Set(days.filter(d => d.capped).map(d => d.date))].sort(),
    orders: placed.length,
    confirmed: placed.filter(o => o.status === 'Confirmée' || o.status === 'Livrée').length,
    cancelled: placed.length - kept.length,
    waiting: orders.filter(o => o.status === 'Nouvelle').length,
    revenue: placed.filter(o => o.status === 'Confirmée' || o.status === 'Livrée').reduce((n, o) => n + (o.total || 0), 0),
    conversion: visits ? Math.round(kept.length / visits * 1000) / 10 : null,
    best: Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 3),
    codes: Object.entries(codes).sort((a, b) => b[1] - a[1]),
    sessions: bookings.filter(b => b.status === 'confirmed' && b.paidAt && within(tunisNow(b.paidAt).date, from, to)).length
  };
}

const ddmm = date => date.slice(8) + '/' + date.slice(5, 7);

// The numbers as lines of Rayda's message.
export function reportLines(n) {
  const lines = ['Du ' + ddmm(n.from) + ' au ' + ddmm(n.to) + ' :'];
  lines.push('• Visites : ' + n.visits + (n.newVisitors ? ' (dont ' + n.newVisitors + ' première' + (n.newVisitors > 1 ? 's' : '') + ' visite' + (n.newVisitors > 1 ? 's' : '') + ')' : ''));
  const from = Object.entries(n.sources).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  if (from.length && n.visits) lines.push('• Elles viennent de : ' + from.map(([k, v]) => k + ' ' + Math.round(v / n.visits * 100) + ' %').join(', '));
  // A day whose count reached the ceiling: calls from outside the site may have inflated it.
  const capped = (n.capped || []).map(ddmm);
  if (capped.length) lines.push('• ' + (capped.length > 1 ? 'Les ' + capped.slice(0, -1).join(', ') + ' et ' + capped.at(-1) : 'Le ' + capped[0])
    + ', le compteur des visites a atteint son plafond : le nombre de ' + (capped.length > 1 ? 'ces jours' : 'ce jour') + ' n’est pas fiable.');
  lines.push('• Commandes : ' + n.orders + (n.orders ? ' (' + [n.confirmed + ' confirmée' + (n.confirmed > 1 ? 's' : ''), n.cancelled ? n.cancelled + ' annulée' + (n.cancelled > 1 ? 's' : '') : '', n.orders - n.confirmed - n.cancelled ? (n.orders - n.confirmed - n.cancelled) + ' en attente' : ''].filter(Boolean).join(', ') + ')' : ''));
  if (n.conversion != null && n.orders) lines.push('• ' + String(n.conversion).replace('.', ',') + ' % des visites ont commandé');
  lines.push('• Montant des commandes confirmées : ' + n.revenue + ' TND');
  if (n.best.length) lines.push('• Les plus commandés : ' + n.best.map(([name, qty]) => name + ' (' + qty + ')').join(', '));
  if (n.codes.length) lines.push('• Codes promo : ' + n.codes.map(([code, k]) => code + ' (' + k + ')').join(', '));
  lines.push('• Séances de coaching réservées : ' + n.sessions);
  if (n.waiting) lines.push('• ' + n.waiting + ' commande' + (n.waiting > 1 ? 's attendent' : ' attend') + ' encore votre OK');
  return lines;
}

// The last seven days up to yesterday, as Tunis dates.
export function lastWeek(nowMs) {
  const today = tunisNow(nowMs).date;
  return { from: addDays(today, -7), to: addDays(today, -1) };
}
