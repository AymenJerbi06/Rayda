// Rayda's agent at work on the site. Her Superagent calls the « assistant » function with one of these actions when she
// answers it on WhatsApp: « OK » to an order, a new stock count, a promo code, her hours for next week, the week's
// numbers. Every answer carries `say`: what to tell her, in French, word for word. The function lets only Rayda (an
// admin of the app) in. Over the same `db` interface as the shop and the coaching.
// What touches money is done in the admin, never through the agent (Base44's security check, 15 December 2026: the
// agent also reads what visitors type, so a text written on the site must not be able to have it act): an order paid
// by Wafa Cash is confirmed there once Rayda has seen the receipt, and promo codes are created or restarted there. By
// message she can still cancel any order, confirm one paid on delivery, and stop a code.
import { allProducts, setOrderStatus, LOW_STOCK } from './shop.js';
import { setStock } from './admin.js';
import { confirmWeek } from './coaching.js';
import { numbers, reportLines, lastWeek } from './stats.js';
import { stockFor } from '../../src/shop-core.js';
import { tunisNow, addDays, weekOf, rangesFor, fromMinutes } from '../../src/coaching-core.js';

const fold = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[«»"'’`.,;:!?()]/g, ' ').replace(/\s+/g, ' ').trim();
const ddmm = date => date.slice(8) + '/' + date.slice(5, 7);
const tnd = n => n + ' TND';
const plural = (n, word) => n + ' ' + word + (n > 1 ? 's' : '');
const shortNumber = order => String(order.number || '').slice(-4);
const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const DAY_WORDS = {
  lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, dimanche: 0,
  monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0,
  'الاثنين': 1, 'الإثنين': 1, 'الثلاثاء': 2, 'الأربعاء': 3, 'الاربعاء': 3, 'الخميس': 4, 'الجمعة': 5, 'السبت': 6, 'الأحد': 0, 'الاحد': 0
};

/* ---------------------------------------------------------------- finding what she means */

// An order by its number, or the last four characters of it (« K98F »).
function findOrder(orders, ref) {
  const want = String(ref || '').toUpperCase().replace(/\s+/g, '');
  if (!want) return { none: true };
  const exact = orders.find(o => String(o.number).toUpperCase() === want);
  if (exact) return { order: exact };
  const tail = orders.filter(o => String(o.number).toUpperCase().endsWith(want.slice(-4)) && want.length >= 4);
  return tail.length === 1 ? { order: tail[0] } : tail.length ? { candidates: tail } : { none: true };
}

// A piece by its id or its name, in any case, with or without accents; a few words of the name are enough if they
// point to one piece only.
function findProduct(products, ref) {
  const want = fold(ref);
  if (!want) return { none: true };
  const byId = products.find(p => p.id === String(ref).trim());
  if (byId) return { product: byId };
  const exact = products.filter(p => fold(p.name) === want);
  if (exact.length === 1) return { product: exact[0] };
  const words = want.split(' ');
  const some = products.filter(p => { const name = fold(p.name + ' ' + p.id.replace(/-/g, ' ')); return words.every(w => name.includes(w)); });
  return some.length === 1 ? { product: some[0] } : some.length ? { candidates: some } : { none: true };
}

const orderLine = o => shortNumber(o) + ' — ' + o.name + ', ' + tnd(o.total) + (o.totalMax && o.totalMax !== o.total ? ' à ' + tnd(o.totalMax) : '') + ' (' + (o.items || []).map(i => i.name + (i.qty > 1 ? ' × ' + i.qty : '')).join(', ') + ')';

function lowText(low) {
  return low.map(l => l.stock === 0
    ? '« ' + l.name + ' » est maintenant à 0 : le site l’affiche « Indisponible ». En avez-vous d’autres ? Dites-moi combien en ajouter.'
    : 'Il ne reste que ' + l.stock + ' « ' + l.name + ' ». En avez-vous d’autres ? Dites-moi combien en ajouter, ou répondez « non » pour laisser ainsi : à 0, le site l’affichera « Indisponible ».').join('\n');
}

/* ---------------------------------------------------------------- her hours */

// « 10h », « 10h30 », « 10:30 », « 9 » → minutes.
function minutesOf(text) {
  const m = String(text).trim().toLowerCase().match(/^(\d{1,2})(?:\s*(?:h|:|\.)\s*(\d{2})?)?\s*(?:h)?$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2] || 0);
  return h <= 24 && min < 60 ? h * 60 + min : null;
}
// A range as ['10:00', '13:00'] or « 10h-13h », « 10h à 13h30 ».
function rangeOf(value) {
  const parts = Array.isArray(value) ? value : String(value).split(/\s*(?:-|–|—|à|a|to|jusqu'à|jusqu’à)\s*/i);
  if (parts.length !== 2) return null;
  const [a, b] = parts.map(minutesOf);
  return a != null && b != null && b > a ? [fromMinutes(a), fromMinutes(b)] : null;
}
// One day of the week she gave: its date (or its name, in French, English or Arabic) and its hours, or closed.
function dayOf(day, monday) {
  let date = /^\d{4}-\d{2}-\d{2}$/.test(String(day.date || '')) ? day.date : null;
  if (!date) {
    const n = DAY_WORDS[fold(day.day || day.date)] ?? DAY_WORDS[String(day.day || '').trim()];
    if (n == null) return { error: 'jour « ' + (day.day || day.date || '?') + ' »' };
    date = addDays(monday, (n + 6) % 7);
  }
  if (weekOf(date) !== monday) return { error: ddmm(date) + ' n’est pas dans la semaine du ' + ddmm(monday) };
  const raw = day.closed ? [] : [].concat(day.ranges || day.hours || []);
  const ranges = [];
  for (const r of raw) { const range = rangeOf(r); if (!range) return { error: 'horaire « ' + (Array.isArray(r) ? r.join('–') : r) + ' »' }; ranges.push(range); }
  return ranges.length ? { date, ranges } : { date, closed: true };
}

function weekLines(settings, monday) {
  const lines = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const ranges = rangesFor(settings, date).map(([a, b]) => fromMinutes(a) + '–' + fromMinutes(b));
    lines.push(DAY_NAMES[(i + 1) % 7] + ' ' + ddmm(date) + ' : ' + (ranges.length ? ranges.join(', ') : 'fermé'));
  }
  return lines;
}

// The week she means: the one she named (any date in it), or the next one to come (from Saturday, the coming Monday).
function targetWeek(input, nowMs) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(input.week || ''))) return weekOf(input.week);
  return weekOf(addDays(tunisNow(nowMs).date, 7));
}

/* ---------------------------------------------------------------- the actions */

export const ACTIONS = ['help', 'pending', 'orders', 'confirm', 'cancel', 'delivered', 'stock', 'setStock', 'addStock', 'soldOut', 'promos', 'createPromo', 'promoActive', 'week', 'setWeek', 'report'];

export async function handle(db, catalog, input, nowMs) {
  const action = String(input.action || '');
  const [orders, custom, stockRows] = await Promise.all([db.list('Order'), db.list('CustomProduct'), db.list('StockItem')]);
  // The sessions in video have no stock to speak of: the agent's lists are the shop's pieces.
  const products = allProducts(catalog.filter(p => !p.session), custom.filter(p => p.active !== false));
  const stockMap = Object.fromEntries(stockRows.map(r => [r.productId, r]));
  const say = (ok, text, extra) => Object.assign({ ok, say: text }, extra || {});
  const pending = orders.filter(o => o.status === 'Nouvelle').sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')));

  const orderFor = ref => {
    if (!ref) return pending.length === 1 ? { order: pending[0] } : pending.length ? { candidates: pending } : { none: true };
    return findOrder(orders, ref);
  };
  const askWhich = (list, verb) => say(false, 'Laquelle ' + verb + ' ? ' + list.map(orderLine).join(' ; ') + '. Répondez avec les 4 derniers caractères du numéro.', { reason: 'which', candidates: list.map(o => o.number) });

  async function changeStatus(ref, status, verb, done) {
    const found = orderFor(ref);
    if (found.candidates) return askWhich(found.candidates, verb);
    if (!found.order) return say(false, ref ? 'Je ne trouve pas la commande « ' + ref + ' ».' : 'Aucune commande n’attend votre OK.', { reason: 'missing' });
    const order = found.order;
    if (order.status === status) return say(true, 'La commande ' + order.number + ' est déjà « ' + status + ' ».', { number: order.number });
    if (order.payment === 'wafacash' && (status === 'Confirmée' || (status === 'Livrée' && order.status !== 'Confirmée'))) {
      return say(false, 'La commande ' + order.number + ' est payée par Wafa Cash : confirmez-la vous-même dans l’espace admin (Commandes), après avoir vu le reçu du transfert. Par message, je peux seulement l’annuler.', { reason: 'admin_only', number: order.number });
    }
    const r = await setOrderStatus(db, order.id, status, products, nowMs);
    if (!r.ok && r.reason === 'not_enough') return say(false, 'Je ne peux pas passer ' + order.number + ' à « ' + status + ' » : il ne reste que ' + (r.stock ?? r.left ?? 0) + ' « ' + (r.name || r.productId) + ' » en stock. Dites-moi combien en ajouter, ou annulez la commande.', { reason: 'not_enough', number: order.number });
    if (!r.ok) return say(false, 'La commande ' + order.number + ' n’a pas changé (' + r.reason + '). Réessayez dans un instant.', { reason: r.reason });
    const counted = (order.items || []).filter(i => !i.custom && !i.digital).map(i => i.productId);
    const after = await db.list('StockItem');
    const stockNow = [...new Set(counted)].map(id => after.find(s => s.productId === id)).filter(s => s && s.stock != null)
      .map(s => (products.find(p => p.id === s.productId)?.name || s.productId) + ' : ' + s.stock);
    const lines = [done(order)];
    if (stockNow.length && status !== 'Livrée') lines.push('Stock : ' + stockNow.join(', ') + '.');
    if (r.low.length) lines.push(lowText(r.low));
    return say(true, lines.join('\n'), { number: order.number, low: r.low });
  }

  async function stockChange(ref, count, soldOut) {
    const found = findProduct(products, ref);
    if (found.candidates) return say(false, 'Quelle pièce ? ' + found.candidates.map(p => '« ' + p.name + ' »').join(', ') + '.', { reason: 'which' });
    if (!found.product) return say(false, 'Je ne trouve pas la pièce « ' + ref + ' ».', { reason: 'missing' });
    const p = found.product;
    if (p.custom) return say(false, '« ' + p.name + ' » est composée sur mesure pour chaque cliente : elle n’a pas de stock.', { reason: 'custom' });
    const row = stockMap[p.id] || {};
    const target = count === undefined ? row.stock ?? '' : count;
    const saved = await setStock(db, p.id, target, soldOut === undefined ? !!row.soldOut : soldOut);
    const s = stockFor(p.id, { [p.id]: saved });
    const text = !s.tracked ? '« ' + p.name + ' » n’est pas comptée' + (s.soldOut ? ' et elle est marquée épuisée : le site l’affiche « Indisponible ».' : ' : le site la montre disponible.')
      : 'Stock de « ' + p.name + ' » : ' + s.stock + (s.reserved ? ' (dont ' + s.reserved + ' réservée' + (s.reserved > 1 ? 's' : '') + ' par des commandes qui attendent votre OK)' : '') + '. '
        + (s.soldOut ? 'Le site l’affiche « Indisponible ».' : 'Le site la montre disponible (' + s.left + ' à commander).');
    return say(true, text, { productId: p.id, stock: s.stock, reserved: s.reserved, left: s.left, soldOut: s.soldOut });
  }

  switch (action) {
    case 'help': {
      const general = products.filter(p => !p.custom).map(p => { const s = stockFor(p.id, stockMap); return { id: p.id, name: p.name, stock: s.stock, reserved: s.reserved, left: s.left, soldOut: s.soldOut }; });
      return say(true, 'Je peux : confirmer une commande payée à la livraison, annuler ou marquer livrée une commande ; changer le stock d’une pièce ; arrêter un code promo ; mettre en ligne vos horaires de coaching de la semaine ; donner les chiffres de la semaine. Une commande payée par Wafa Cash se confirme dans l’espace admin, comme la création d’un code promo.', {
        actions: ACTIONS, general, custom: products.filter(p => p.custom).map(p => ({ id: p.id, name: p.name }))
      });
    }
    case 'pending':
      return say(true, pending.length ? plural(pending.length, 'commande') + ' attend' + (pending.length > 1 ? 'ent' : '') + ' votre OK : ' + pending.map(orderLine).join(' ; ') + '.' : 'Aucune commande n’attend votre OK.', { orders: pending.map(o => o.number) });
    case 'orders': {
      const recent = orders.slice().sort((a, b) => String(b.created_date || '').localeCompare(String(a.created_date || ''))).slice(0, 10);
      return say(true, recent.length ? recent.map(o => orderLine(o) + ' : ' + o.status).join('\n') : 'Aucune commande pour l’instant.', { orders: recent.map(o => ({ number: o.number, status: o.status })) });
    }
    case 'confirm': return changeStatus(input.order, 'Confirmée', 'confirmer', o => 'Commande ' + o.number + ' confirmée : ' + o.name + ', ' + tnd(o.total) + '.');
    case 'cancel': return changeStatus(input.order, 'Annulée', 'annuler', o => 'Commande ' + o.number + ' annulée (' + o.name + ').' + (o.status === 'Confirmée' || o.status === 'Livrée' ? ' Ses pièces reviennent dans le stock.' : ''));
    case 'delivered': return changeStatus(input.order, 'Livrée', 'marquer livrée', o => 'Commande ' + o.number + ' marquée livrée (' + o.name + ').');

    case 'stock': {
      const lines = [], notCounted = [];
      for (const p of products.filter(x => !x.custom)) {
        const s = stockFor(p.id, stockMap);
        if (!s.tracked) { notCounted.push(p.name + (s.soldOut ? ' (épuisée)' : '')); continue; }
        lines.push(p.name + ' : ' + s.stock + (s.reserved ? ' (' + s.reserved + ' réservée' + (s.reserved > 1 ? 's' : '') + ')' : '') + (s.soldOut ? ' — indisponible sur le site' : s.stock <= LOW_STOCK ? ' — bientôt épuisée' : ''));
      }
      const text = (lines.length ? lines.join('\n') : 'Aucune pièce n’a encore de stock compté.')
        + (notCounted.length ? '\nPas encore comptées (toujours disponibles sur le site) : ' + notCounted.join(', ') + '. Dites-moi combien vous en avez.' : '')
        + '\nSur mesure, sans stock : ' + products.filter(p => p.custom).map(p => p.name).join(', ') + '.';
      return say(true, text);
    }
    case 'setStock': {
      const n = Number(input.stock);
      if (!Number.isInteger(n) || n < 0) return say(false, 'Donnez un nombre entier (0 ou plus).', { reason: 'number' });
      return stockChange(input.product, n);
    }
    case 'addStock': {
      const add = Number(input.add);
      if (!Number.isInteger(add) || !add) return say(false, 'Donnez combien en ajouter (par exemple 5, ou -1 pour en retirer).', { reason: 'number' });
      const found = findProduct(products, input.product);
      const current = found.product ? stockFor(found.product.id, stockMap).stock ?? 0 : 0;
      return stockChange(input.product, Math.max(0, current + add));
    }
    case 'soldOut': return stockChange(input.product, undefined, input.soldOut !== false);

    case 'promos': {
      const promos = await db.list('PromoCode');
      return say(true, promos.length ? promos.map(p => p.code + ' : ' + (p.type === 'amount' ? '−' + tnd(p.value) : '−' + p.value + ' %') + ', ' + (p.used || 0) + (p.limit != null ? ' / ' + p.limit : '') + ' utilisation' + ((p.used || 0) > 1 ? 's' : '') + (p.active === false ? ', arrêté' : ', actif')).join('\n') : 'Aucun code promo pour l’instant.');
    }
    case 'createPromo':
      return say(false, 'Un code promo se crée dans l’espace admin (Codes promo), plus par message : c’est plus sûr pour la boutique. Par message, je peux vous dire les codes en cours ou en arrêter un.', { reason: 'admin_only' });
    case 'promoActive': {
      const code = String(input.code || '').trim().toUpperCase();
      if (input.active !== false) return say(false, 'Un code se remet en marche dans l’espace admin (Codes promo), plus par message. Par message, je peux en arrêter un.', { reason: 'admin_only' });
      const promo = (await db.list('PromoCode')).find(p => String(p.code).toUpperCase() === code);
      if (!promo) return say(false, 'Je ne trouve pas le code « ' + code + ' ».', { reason: 'missing' });
      await db.update('PromoCode', promo.id, { active: false });
      return say(true, 'Code ' + promo.code + ' arrêté : le site le refuse désormais.', { code: promo.code });
    }

    case 'week': {
      const monday = targetWeek(input, nowMs);
      const settings = (await db.list('CoachingSettings'))[0] || {};
      const confirmed = (settings.confirmedWeeks || []).includes(monday);
      return say(true, 'Semaine du ' + ddmm(monday) + ' au ' + ddmm(addDays(monday, 6)) + (confirmed ? ' (en ligne)' : settings.confirmWeeks ? ' (pas encore en ligne)' : '') + ' :\n' + weekLines(settings, monday).join('\n'), { week: monday, confirmed });
    }
    case 'setWeek': {
      const monday = targetWeek(input, nowMs);
      const given = [], errors = [];
      for (const d of input.days || []) { const day = dayOf(d, monday); if (day.error) errors.push(day.error); else given.push(day); }
      if (errors.length) return say(false, 'Je n’ai pas compris : ' + errors.join(', ') + '. Redites-moi ces jours, par exemple « lundi 10h–13h ».', { reason: 'parse' });
      if (!given.length) return say(false, 'Quels jours et quelles heures êtes-vous libre la semaine du ' + ddmm(monday) + ' ?', { reason: 'empty' });
      // Her message covers the whole week: a day she didn't name is closed, unless she asked to keep her usual hours.
      const named = new Set(given.map(d => d.date));
      const days = given.slice();
      if (input.rest !== 'usual') for (let i = 0; i < 7; i++) { const date = addDays(monday, i); if (!named.has(date)) days.push({ date, closed: true }); }
      const r = await confirmWeek(db, { week: monday, days });
      const bookings = (await db.list('CoachingBooking')).filter(b => b.status === 'confirmed' && weekOf(b.date) === monday);
      return say(true, 'C’est en ligne : la semaine du ' + ddmm(monday) + ' au ' + ddmm(addDays(monday, 6)) + ' est ouverte aux réservations avec ces horaires :\n' + weekLines(r.settings, monday).join('\n')
        + (bookings.length ? '\nDéjà réservé cette semaine : ' + bookings.map(b => DAY_NAMES[new Date(b.date + 'T12:00:00Z').getUTCDay()] + ' ' + ddmm(b.date) + ' ' + b.start + '–' + b.end).join(', ') + '.' : ''), { week: monday });
    }

    case 'report': {
      const span = /^\d{4}-\d{2}-\d{2}$/.test(String(input.from || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(input.to || '')) ? { from: input.from, to: input.to } : lastWeek(nowMs);
      const n = await numbers(db, span.from, span.to);
      return say(true, reportLines(n).join('\n'), { numbers: n });
    }
    default:
      return say(false, 'Action inconnue. Actions possibles : ' + ACTIONS.join(', ') + '.', { reason: 'action' });
  }
}

