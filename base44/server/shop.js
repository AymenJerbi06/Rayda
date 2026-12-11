// The shop on the server: quotes, orders, stock and promo codes, over a small database interface (`db`):
//   list(entity, filter?) · get(entity, id) · create(entity, data) · update(entity, id, data)
//   updateWhere(entity, conditions, data) → how many records changed. It changes a record only if every condition
//   still holds, which is how two buyers can't take the same last piece, or the same last use of a code.
// Base44 has no transactions, so every claim is made this way, and undone if a later step fails.
import { quoteOrder, stockMoves, stockEffect, stockProblems, CANCELLED } from '../../src/shop-core.js';
import { DELIVERY_FEE } from '../../src/commerce-core.js';

const STATUSES = ['Nouvelle', 'Confirmée', 'Livrée', CANCELLED];

async function shopState(db) {
  const [stockRows, promos, settingsRows, custom] = await Promise.all([
    db.list('StockItem'), db.list('PromoCode'), db.list('ShopSettings'), db.list('CustomProduct')
  ]);
  const stockMap = {};
  for (const row of stockRows) stockMap[row.productId] = { id: row.id, stock: row.stock, soldOut: !!row.soldOut };
  const settings = settingsRows[0] || {};
  return { stockMap, stockRows, promos, settings, custom: custom.filter(p => p.active !== false) };
}

// What every visitor's page may know: which pieces are « épuisé » (not how many are left), the delivery fee, and the
// courses Rayda shows on the Formations page.
export async function publicState(db) {
  const [stockRows, courses, settingsRows] = await Promise.all([db.list('StockItem'), db.list('Course'), db.list('ShopSettings')]);
  const soldOut = [...new Set(stockRows.filter(r => r.soldOut || r.stock === 0).map(r => r.productId))];
  return {
    ok: true, soldOut, deliveryFee: settingsRows[0]?.deliveryFee ?? DELIVERY_FEE,
    courses: courses.filter(c => c.status !== 'hidden')
      .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')))
      .map(c => ({ id: c.courseId, status: c.status, fr: c.fr || {}, ar: c.ar || {}, price: c.price ?? null }))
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
  return quoteOrder({
    items: input.items, products: allProducts(catalog, state.custom), stockMap: state.stockMap,
    promoCode: input.promoCode, promos: state.promos, deliveryFee: state.settings.deliveryFee ?? DELIVERY_FEE
  });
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
  if (q.needsEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(client.email || ''))) problems.push({ reason: 'email' });
  return problems;
}

// Claims each counted piece, then the promo code's use; undoes everything on the first refusal.
async function claim(db, q, state) {
  const done = [];
  const undo = async () => { for (const step of done.reverse()) await step(); };
  for (const move of stockMoves(q.selection, state.stockMap, -1)) {
    const row = state.stockMap[move.productId];
    const changed = await db.updateWhere('StockItem', { id: row.id, stock: move.from }, { stock: move.to, soldOut: move.soldOut });
    if (!changed) { await undo(); return { ok: false, reason: 'stock_changed' }; }
    done.push(() => db.update('StockItem', row.id, { stock: move.from, soldOut: move.from === 0 }));
  }
  if (q.promo) {
    const promo = state.promos.find(p => p.id === q.promo.id);
    const used = promo.used || 0;
    const changed = await db.updateWhere('PromoCode', { id: promo.id, used }, { used: used + 1 });
    if (!changed) { await undo(); return { ok: false, reason: 'promo_changed' }; }
    done.push(() => db.update('PromoCode', promo.id, { used }));
  }
  return { ok: true, undo };
}

export function orderNumber(nowMs, random = Math.random) {
  const d = new Date(nowMs + 60 * 60000);
  const ymd = String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
  const tail = Array.from({ length: 4 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(random() * 32)]).join('');
  return 'IS-' + ymd + '-' + tail;
}

// Places an order: quote from the server's own prices, check the client, claim stock and code, then save.
// Two tries, in case another buyer took a piece or a code's last use between the quote and the claim.
export async function createOrder(db, catalog, input, nowMs) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const state = await shopState(db);
    const q = quoteOrder({
      items: input.items, products: allProducts(catalog, state.custom), stockMap: state.stockMap,
      promoCode: input.promoCode, promos: state.promos, deliveryFee: state.settings.deliveryFee ?? DELIVERY_FEE
    });
    const client = input.client || {};
    const problems = q.problems.concat(clientProblems(client, q));
    if (problems.length) return { ok: false, problems, quote: q };
    const claimed = await claim(db, q, state);
    if (!claimed.ok) { if (attempt === 0) continue; return { ok: false, problems: [{ reason: claimed.reason }] }; }
    try {
      const order = await db.create('Order', {
        number: orderNumber(nowMs), status: 'Nouvelle',
        name: clean(client.name, 120), phone: clean(client.phone, 40), email: clean(client.email, 200),
        address: clean(client.address, 300), city: clean(client.city, 120), postalCode: clean(client.postalCode, 20),
        birthDate: q.needsBirthDate ? client.birthDate : undefined, goals: clean(client.goals, 2000) || undefined,
        items: q.lines.map(line => ({
          productId: line.productId, name: line.name, option: [line.variant, line.palette].filter(Boolean).join(' · '),
          format: line.format || undefined, qty: line.qty, price: line.unit ? line.unit.min : 0,
          priceMax: line.unit ? line.unit.max : undefined, priceToConfirm: !line.unit || line.unit.min !== line.unit.max
        })),
        promoCode: q.promo ? q.promo.code : undefined, discount: q.discount.min, discountMax: q.discount.max,
        deliveryFee: q.delivery, total: q.total.min, totalMax: q.total.max, priceToConfirm: q.total.unknown || q.total.min !== q.total.max,
        payment: 'cash_on_delivery', lang: input.lang === 'ar' ? 'ar' : 'fr'
      });
      return { ok: true, order, quote: q };
    } catch (error) {
      await claimed.undo();
      throw error;
    }
  }
  return { ok: false, problems: [{ reason: 'busy' }] };
}

// Rayda changes an order's status in the admin: cancelling gives the counted pieces back, un-cancelling takes them
// again (refused if they are no longer there). A promo code's use is not given back.
export async function setOrderStatus(db, orderId, status) {
  if (!STATUSES.includes(status)) return { ok: false, reason: 'status' };
  const order = await db.get('Order', orderId);
  if (!order) return { ok: false, reason: 'missing' };
  const sign = stockEffect(order.status, status);
  if (sign) {
    const state = await shopState(db);
    const items = order.items.map(item => ({ productId: item.productId, quantity: item.qty }));
    // Taking pieces again: every counted piece must still be there before anything moves.
    if (sign < 0) {
      const short = stockProblems(items, state.stockMap)[0];
      if (short) return { ok: false, reason: 'not_enough', productId: short.productId, left: short.left };
    }
    const done = [];
    for (const move of stockMoves(items, state.stockMap, sign)) {
      const row = state.stockMap[move.productId];
      const changed = await db.updateWhere('StockItem', { id: row.id, stock: move.from }, { stock: move.to, soldOut: move.soldOut });
      if (!changed) {
        for (const back of done.reverse()) await db.update('StockItem', back.id, { stock: back.from, soldOut: back.from === 0 });
        return { ok: false, reason: 'stock_changed' };
      }
      done.push({ id: row.id, from: move.from });
    }
  }
  const updated = await db.update('Order', orderId, { status });
  return { ok: true, order: updated };
}

// The message Rayda receives for a new order: everything she needs to prepare and confirm it, nothing more.
// The wallet's goals stay in the admin only, as the checkout promises.
export function orderMessage(order) {
  const tnd = n => n + ' TND';
  const range = (min, max) => (max != null && max !== min ? tnd(min) + ' à ' + tnd(max) : tnd(min));
  const lines = ['Nouvelle commande ' + order.number];
  for (const item of order.items) {
    const what = [item.option, item.format].filter(Boolean).join(' · ');
    const price = item.priceToConfirm && item.price === 0 && item.priceMax == null ? 'prix à confirmer' : range(item.price * item.qty, item.priceMax != null ? item.priceMax * item.qty : null);
    lines.push('• ' + item.name + (what ? ' (' + what + ')' : '') + ' × ' + item.qty + ' : ' + price);
  }
  if (order.promoCode) lines.push('Code promo ' + order.promoCode + ' : −' + range(order.discount, order.discountMax));
  if (order.deliveryFee) lines.push('Livraison : ' + tnd(order.deliveryFee));
  lines.push('Total : ' + range(order.total, order.totalMax) + (order.priceToConfirm ? ' (prix à confirmer avec la cliente)' : ''));
  lines.push(order.payment === 'paid_online' ? 'Payé en ligne' : 'Paiement à la livraison');
  lines.push('Cliente : ' + order.name + ' · ' + order.phone + (order.city ? ' · ' + order.city : ''));
  if (order.address) lines.push('Adresse : ' + order.address + (order.postalCode ? ', ' + order.postalCode : ''));
  if (order.birthDate) lines.push('Date de naissance : ' + order.birthDate + ' (pièce composée pour elle)');
  if (order.email) lines.push('E-mail (PDF) : ' + order.email);
  if (order.goals) lines.push('Objectifs : à lire dans l’espace admin');
  lines.push('Langue : ' + (order.lang === 'ar' ? 'arabe' : 'français'));
  return lines.join('\n');
}
