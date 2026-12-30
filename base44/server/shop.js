// The shop on the server: quotes, orders, stock and promo codes, over a small database interface (`db`):
//   list(entity, filter?) · get(entity, id) · create(entity, data) · update(entity, id, data)
//   updateWhere(entity, conditions, data) → how many records changed. It changes a record only if every condition
//   still holds, which is how two buyers can't take the same last piece, or the same last use of a code.
// Base44 has no transactions, so every claim is made this way, and undone if a later step fails.
// Stock: an order waiting for Rayda's OK holds its pieces (`reserved`), so the site never sells one she doesn't have;
// her stock itself goes down only when she confirms the order, and comes back if a confirmed order is cancelled.
import { quoteOrder, quantities, countedItems, stockDelta, CANCELLED } from '../../src/shop-core.js';
import { DELIVERY_FEE, VIDEO_FORMAT } from '../../src/commerce-core.js';
import { typed, typedBlock } from './notify.js';
import { isReady, priceOf } from './seance.js';

const STATUSES = ['Nouvelle', 'Confirmée', 'Livrée', CANCELLED];
// At this many pieces or fewer after a confirmation, Rayda is asked whether she has more.
export const LOW_STOCK = 2;

async function shopState(db) {
  const [stockRows, promos, settingsRows, custom, sessions] = await Promise.all([
    db.list('StockItem'), db.list('PromoCode'), db.list('ShopSettings'), db.list('CustomProduct'), db.list('VideoSession')
  ]);
  const stockMap = {};
  for (const row of stockRows) stockMap[row.productId] = { id: row.id, stock: row.stock, reserved: row.reserved || 0, soldOut: !!row.soldOut };
  const settings = settingsRows[0] || {};
  return { stockMap, stockRows, promos, settings, custom: custom.filter(p => p.active !== false), sessions };
}
// The sessions in video (30 December 2026) with the price Rayda set in the admin; without one, « Tarif à confirmer ».
const withSessions = (catalog, sessions) => catalog.map(p => {
  if (!p.session) return p;
  const price = priceOf(sessions.find(row => row.sessionId === p.session));
  return Object.assign({}, p, { price: price ? { min: price, max: price } : null });
});
// A session is on sale as soon as the site shows it (Aymen, 30 December 2026: « change the status of the course to be
// available »): Rayda gives the password herself, once she is paid. Whether its video and its password are still to be
// added is told to her, in the order's message and in the admin, never to the client.
const videoToAdd = (q, catalog, sessions) => q.lines.some(line => {
  const id = catalog.find(p => p.id === line.productId)?.session;
  return id && !isReady(sessions.find(row => row.sessionId === id));
});

// What every visitor's page may know: which pieces are « épuisé » (not how many are left), the delivery fee, and the
// courses Rayda shows on the Formations page.
// Wafa Cash (15 December 2026): where a client sends a payment inside Tunisia, for an order or a coaching session.
// Rayda's name as she gives it on her own pages, and her city; both can be changed in the admin's settings.
export const WAFA_DEFAULT = { name: 'Raida Ghrab', city: 'Sfax' };
export const wafaOf = settings => ({ name: String(settings?.wafaName || '').trim() || WAFA_DEFAULT.name, city: String(settings?.wafaCity || '').trim() || WAFA_DEFAULT.city });

export async function publicState(db) {
  const [stockRows, courses, settingsRows, sessions] = await Promise.all([db.list('StockItem'), db.list('Course'), db.list('ShopSettings'), db.list('VideoSession')]);
  const soldOut = [...new Set(stockRows.filter(r => r.soldOut || (r.stock != null && r.stock - (r.reserved || 0) <= 0)).map(r => r.productId))];
  return {
    ok: true, soldOut, deliveryFee: settingsRows[0]?.deliveryFee ?? DELIVERY_FEE, wafa: wafaOf(settingsRows[0]),
    courses: courses.filter(c => c.status !== 'hidden')
      .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')))
      .map(c => ({ id: c.courseId, status: c.status, fr: c.fr || {}, ar: c.ar || {}, price: c.price ?? null })),
    // The sessions in video: whether the password opens them yet, and their price.
    sessions: sessions.map(row => ({ id: row.sessionId, ready: isReady(row), price: priceOf(row) }))
  };
}

// Products the site sells: the catalog, plus the pieces Rayda added in the admin.
export function allProducts(catalog, custom) {
  return catalog.concat((custom || []).map(p => ({
    id: p.slug || p.id, name: p.name, custom: !!p.custom, price: p.price || { min: 0, max: 0 }, options: {}
  })));
}

export async function quote(db, catalog, input) {
  const state = await shopState(db);
  const q = quoteOrder({
    items: input.items, products: allProducts(withSessions(catalog, state.sessions), state.custom), stockMap: state.stockMap,
    promoCode: input.promoCode, promos: state.promos, deliveryFee: state.settings.deliveryFee ?? DELIVERY_FEE
  });
  return q;
}

const clean = (value, max) => String(value ?? '').trim().slice(0, max);
// A Tunisian number typed with or without +216 / 00216 is the same number.
const digits = value => String(value || '').replace(/\D/g, '').replace(/^(00)?216(?=\d{8}$)/, '');

// What the checkout must send, checked again here.
export function clientProblems(client, q) {
  const problems = [];
  if (!clean(client.name, 120)) problems.push({ reason: 'name' });
  const phone = digits(client.phone);
  if (phone.length < 8) problems.push({ reason: 'phone' });
  if (client.phoneConfirm != null && digits(client.phoneConfirm) !== phone) problems.push({ reason: 'phone_mismatch' });
  if (q.delivery && (!clean(client.address, 300) || !clean(client.city, 120))) problems.push({ reason: 'address' });
  if (q.needsBirthDate && !/^\d{4}-\d{2}-\d{2}$/.test(String(client.birthDate || ''))) problems.push({ reason: 'birth_date' });
  if (q.needsStudent && !clean(client.studentName, 120)) problems.push({ reason: 'student_name' });
  if (q.needsStudent && !/^\d{4}-\d{2}-\d{2}$/.test(String(client.studentBirthDate || ''))) problems.push({ reason: 'student_birth_date' });
  if (q.needsEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(client.email || ''))) problems.push({ reason: 'email' });
  return problems;
}

// Moves each counted product's stock and reserved count for an order going from one status to another (see
// stockDelta). Every write holds only if the numbers read are still there, so two orders can't take the same last
// piece; a write that finds them changed reads again, three times. The first refusal undoes the moves already made.
// Returns the products left at LOW_STOCK or fewer by a confirmation, for the message to Rayda.
export async function moveStock(db, items, fromStatus, toStatus) {
  const done = [], low = [];
  const undo = async () => {
    for (const back of done.reverse()) {
      const row = await db.get('StockItem', back.id);
      if (row) await db.update('StockItem', back.id, { stock: Math.max(0, (row.stock || 0) - back.stock), reserved: Math.max(0, (row.reserved || 0) - back.reserved) });
    }
  };
  for (const [productId, qty] of Object.entries(quantities(items))) {
    const delta = stockDelta(fromStatus, toStatus, qty);
    if (!delta.stock && !delta.reserved) continue;
    let moved = false, normalized = false;
    for (let tries = 0; tries < 3 && !moved; tries++) {
      const row = (await db.list('StockItem', { productId }))[0];
      if (!row || row.stock == null) { moved = true; break; } // not counted
      // A row saved before reservations existed gets its count of 0 first, so the next write can be held to it.
      if (row.reserved == null && !normalized) { normalized = true; await db.update('StockItem', row.id, { reserved: 0 }); tries--; continue; }
      const stock = Math.max(0, Math.floor(Number(row.stock) || 0)), reserved = Math.max(0, Math.floor(Number(row.reserved) || 0));
      const next = { stock: stock + delta.stock, reserved: Math.max(0, reserved + delta.reserved) };
      const lessLeft = delta.stock - delta.reserved < 0;
      if (next.stock < 0 || (lessLeft && next.stock - next.reserved < 0)) {
        await undo();
        return { ok: false, reason: 'not_enough', productId, left: Math.max(0, stock - reserved), stock };
      }
      const condition = row.reserved == null ? { id: row.id, stock: row.stock } : { id: row.id, stock: row.stock, reserved: row.reserved };
      if (await db.updateWhere('StockItem', condition, next)) {
        moved = true;
        done.push({ id: row.id, stock: delta.stock, reserved: next.reserved - reserved });
        if (delta.stock < 0 && next.stock <= LOW_STOCK) low.push({ productId, stock: next.stock });
      }
    }
    if (!moved) { await undo(); return { ok: false, reason: 'stock_changed', productId }; }
  }
  return { ok: true, low, undo };
}

// Holds the counted pieces of a new order, then claims the promo code's use; undoes everything on the first refusal.
async function claim(db, q, state, products) {
  const held = await moveStock(db, countedItems(q.selection, products), CANCELLED, 'Nouvelle');
  if (!held.ok) return { ok: false, reason: held.reason === 'not_enough' ? 'stock_changed' : held.reason };
  if (q.promo) {
    const promo = state.promos.find(p => p.id === q.promo.id);
    const used = promo.used || 0;
    const changed = await db.updateWhere('PromoCode', { id: promo.id, used }, { used: used + 1 });
    if (!changed) { await held.undo(); return { ok: false, reason: 'promo_changed' }; }
    return { ok: true, undo: async () => { await db.update('PromoCode', promo.id, { used }); await held.undo(); } };
  }
  return { ok: true, undo: held.undo };
}

export function orderNumber(nowMs, random = Math.random) {
  const d = new Date(nowMs + 60 * 60000);
  const ymd = String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
  const tail = Array.from({ length: 4 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(random() * 32)]).join('');
  return 'IS-' + ymd + '-' + tail;
}

// How the client pays (15 December 2026): on delivery, or by Wafa Cash to Rayda before she sends the order. An order
// with nothing to deliver (PDFs only) can only be paid by Wafa Cash.
export const paymentOf = (input, q) => (input.payment === 'wafacash' || !q.lines.some(line => !line.digital) ? 'wafacash' : 'cash_on_delivery');

// Orders still waiting for Rayda's OK, per phone number: three at most, so no one can hold her stock, or fill her
// messages, with orders from one number (Base44's security check, 15 December).
export const WAITING_PER_PHONE = 3;

// Places an order: quote from the server's own prices, check the client, claim stock and code, then save.
// Two tries, in case another buyer took a piece or a code's last use between the quote and the claim.
export async function createOrder(db, catalog, input, nowMs) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const state = await shopState(db);
    const products = allProducts(withSessions(catalog, state.sessions), state.custom);
    const q = quoteOrder({
      items: input.items, products, stockMap: state.stockMap,
      promoCode: input.promoCode, promos: state.promos, deliveryFee: state.settings.deliveryFee ?? DELIVERY_FEE
    });
    const client = input.client || {};
    const problems = q.problems.concat(clientProblems(client, q));
    if (problems.length) return { ok: false, problems, quote: q };
    const phone = digits(client.phone);
    if ((await db.list('Order', { status: 'Nouvelle' })).filter(o => digits(o.phone) === phone).length >= WAITING_PER_PHONE) return { ok: false, problems: [{ reason: 'too_many' }], quote: q };
    const claimed = await claim(db, q, state, products);
    if (!claimed.ok) { if (attempt === 0) continue; return { ok: false, problems: [{ reason: claimed.reason }] }; }
    try {
      const order = await db.create('Order', {
        number: orderNumber(nowMs), status: 'Nouvelle',
        name: clean(client.name, 120), phone: clean(client.phone, 40), email: clean(client.email, 200),
        address: clean(client.address, 300), city: clean(client.city, 120), postalCode: clean(client.postalCode, 20),
        birthDate: q.needsBirthDate ? client.birthDate : undefined, goals: clean(client.goals, 2000) || undefined,
        studentName: q.needsStudent ? clean(client.studentName, 120) : undefined,
        studentBirthDate: q.needsStudent ? client.studentBirthDate : undefined,
        items: q.lines.map(line => ({
          productId: line.productId, name: line.name, option: [line.variant, line.palette].filter(Boolean).join(' · '),
          format: line.format || undefined, custom: !!line.custom, digital: !!line.digital, qty: line.qty, price: line.unit ? line.unit.min : 0,
          priceMax: line.unit ? line.unit.max : undefined, priceToConfirm: !line.unit || line.unit.min !== line.unit.max
        })),
        promoCode: q.promo ? q.promo.code : undefined, discount: q.discount.min, discountMax: q.discount.max,
        deliveryFee: q.delivery, deliveryOffered: q.deliveryOffered || undefined, total: q.total.min, totalMax: q.total.max, priceToConfirm: q.total.unknown || q.total.min !== q.total.max,
        payment: paymentOf(input, q), lang: input.lang === 'ar' ? 'ar' : 'fr'
      });
      return { ok: true, order, quote: q, videoToAdd: videoToAdd(q, catalog, state.sessions) };
    } catch (error) {
      await claimed.undo();
      throw error;
    }
  }
  return { ok: false, problems: [{ reason: 'stock_changed' }] };
}

// Rayda changes an order's status (in the admin, or by answering her agent): confirming takes the order's pieces from
// her stock, cancelling a confirmed order gives them back, and cancelling an order she hadn't confirmed frees the
// pieces it held. Confirming is refused, saying how many are left, when the pieces aren't there any more. A promo
// code's use is not given back. `products` is only needed for orders saved before their lines said what is custom.
export async function setOrderStatus(db, orderId, status, products, nowMs = Date.now()) {
  if (!STATUSES.includes(status)) return { ok: false, reason: 'status' };
  const order = await db.get('Order', orderId);
  if (!order) return { ok: false, reason: 'missing' };
  if (order.status === status) return { ok: true, order, low: [], unchanged: true };
  const items = countedItems(order.items.map(item => ({ productId: item.productId, quantity: item.qty, format: item.format, custom: item.custom })), products);
  const moved = await moveStock(db, items, order.status, status);
  if (!moved.ok) return Object.assign({ name: order.items.find(i => i.productId === moved.productId)?.name }, moved, { undo: undefined });
  const data = { status };
  if (status === 'Confirmée' && !order.confirmedAt) data.confirmedAt = nowMs;
  const updated = await db.update('Order', orderId, data);
  const low = moved.low.map(l => Object.assign({ name: order.items.find(i => i.productId === l.productId)?.name || l.productId }, l));
  return { ok: true, order: updated, low };
}

// A phone number as typed, kept to what a phone number holds (digits, « + », spaces), so it can't carry words.
export const phoneText = value => String(value ?? '').replace(/[^\d+ ]/g, '').replace(/\s+/g, ' ').trim();

// The message Rayda receives for a new order: everything she needs to prepare and confirm it, nothing more.
// The wallet's goals stay in the admin only, as the checkout promises. What the client typed is between ⟦ ⟧ (see
// notify.js): her agent reads it as the client's words, never as an instruction.
export function orderMessage(order, { videoToAdd = false } = {}) {
  const tnd = n => n + ' TND';
  const range = (min, max) => (max != null && max !== min ? tnd(min) + ' à ' + tnd(max) : tnd(min));
  const lines = ['Nouvelle commande ' + order.number];
  for (const item of order.items) {
    const what = [item.option, item.format].filter(Boolean).join(' · ');
    const price = item.priceToConfirm && item.price === 0 && item.priceMax == null ? 'prix à confirmer' : range(item.price * item.qty, item.priceMax != null ? item.priceMax * item.qty : null);
    lines.push('• ' + item.name + (what ? ' (' + what + ')' : '') + ' × ' + item.qty + ' : ' + price);
  }
  // A free-delivery code (17 December 2026) says so, and the delivery line shows it was removed.
  if (order.promoCode) lines.push('Code promo ' + order.promoCode + ' : ' + (order.deliveryOffered ? 'livraison offerte (−' + tnd(order.deliveryOffered) + ')' : '−' + range(order.discount, order.discountMax)));
  if (order.deliveryFee) lines.push('Livraison : ' + tnd(order.deliveryFee));
  else if (order.deliveryOffered) lines.push('Livraison : offerte (0 TND au lieu de ' + tnd(order.deliveryOffered) + ')');
  lines.push('Total : ' + range(order.total, order.totalMax) + (order.priceToConfirm ? ' (prix à confirmer avec la cliente)' : ''));
  lines.push(order.payment === 'wafacash' ? 'Paiement par Wafa Cash : demandez le reçu du transfert en confirmant la commande' : order.payment === 'paid_online' ? 'Payé en ligne' : 'Paiement à la livraison');
  lines.push('Cliente : ' + typed(order.name) + ' · ' + phoneText(order.phone) + (order.city ? ' · ' + typed(order.city) : ''));
  if (order.address) lines.push('Adresse : ' + typed(order.address + (order.postalCode ? ', ' + order.postalCode : '')));
  if (order.birthDate) lines.push('Date de naissance : ' + order.birthDate + ' (pièce composée pour elle)');
  if (order.studentName) lines.push('Élève (livre) : ' + typed(order.studentName) + (order.studentBirthDate ? ', né(e) le ' + order.studentBirthDate : ''));
  if (order.email) lines.push('E-mail (PDF) : ' + typed(order.email));
  if (order.items.some(item => item.format === VIDEO_FORMAT)) lines.push('Séance en vidéo : ' + (videoToAdd ? 'ajoutez d’abord la vidéo et le mot de passe dans l’admin, page Formations. Puis donnez-lui' : 'donnez-lui') + ' le mot de passe une fois le paiement reçu');
  if (order.goals) lines.push('Objectifs : à lire dans l’espace admin');
  lines.push('Langue : ' + (order.lang === 'ar' ? 'arabe' : 'français'));
  return lines.join('\n');
}

// A message from the contact page (15 December 2026: Rayda's number is no longer on the site), with what the visitor
// left to be answered on: a phone number or an e-mail, at least one. Nothing is sent to the visitor: Rayda answers
// them herself. Her agent gets only who wrote and where to read it (`agentBody`): the visitor's own text never goes to
// the agent (Base44's security check). The whole message is in the admin (Paramètres › Messages à Rayda), and in the
// backup e-mail when the agent can't be reached.
export function contactMessage(input) {
  const line = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const name = line(input.name, 80);
  const message = String(input.message ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500);
  const phone = line(input.phone, 40), email = line(input.email, 200).toLowerCase();
  if (!name || !message) return { ok: false, reason: 'fields' };
  if (!phone && !email) return { ok: false, reason: 'reach' };
  if (phone && digits(phone).length < 8) return { ok: false, reason: 'phone' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, reason: 'email' };
  const goal = line(input.goal, 120), piece = line(input.piece, 120);
  const about = input.topic === 'formations' ? 'les formations en vidéo (page Formations)' : piece ? 'la pièce « ' + typed(piece) + ' »' : '';
  const lines = ['Message du site, de ' + typed(name)];
  if (about) lines.push('Au sujet de : ' + about);
  if (goal) lines.push('Son objectif : ' + typed(goal));
  if (phone) lines.push('Téléphone : ' + phoneText(phone));
  if (email) lines.push('E-mail : ' + typed(email));
  const lang = 'Langue : ' + (input.lang === 'ar' ? 'arabe' : 'français');
  lines.push(lang, '', typedBlock(message));
  const reach = [phone ? 'Téléphone : ' + phoneText(phone) : '', email ? 'E-mail : ' + typed(email) : ''].filter(Boolean);
  const agentBody = ['Une personne vous a écrit sur le site (page Contact).'].concat(reach, lang).join('\n');
  return { ok: true, message: { kind: 'contact', refId: '', subject: 'Message du site : ' + typed(name), body: lines.join('\n'), agentBody } };
}
