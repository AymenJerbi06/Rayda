// The shop's rules for stock, promo codes and an order's total: plain functions, no storage and no screen.
// The checkout, the admin and the server (Base44 functions) all use them, so a total is the same everywhere.
import { priceBounds, needsDelivery, normalizeSelection, isDigital, DELIVERY_FEE } from './commerce-core.js';

// Stock for one product. A product with no stock entry, or a stock left empty (null), is not counted: it stays
// available, like every piece today and every piece made to order. Rayda counts a piece by typing a number in the admin.
export function stockFor(productId, stockMap) {
  const entry = (stockMap || {})[productId];
  const tracked = !!entry && entry.stock != null;
  const left = tracked ? Math.max(0, Math.floor(Number(entry.stock) || 0)) : null;
  const soldOut = !!(entry && entry.soldOut) || (tracked && left === 0);
  return { tracked, left, soldOut };
}

// Quantities per product in a selection (the same piece can be in the basket twice, with two options).
export function quantities(items) {
  const totals = {};
  for (const item of items || []) totals[item.productId] = (totals[item.productId] || 0) + (item.quantity || item.qty || 0);
  return totals;
}

// What stops an order: a piece marked sold out, or more pieces asked than are left.
export function stockProblems(items, stockMap) {
  const problems = [];
  for (const [productId, qty] of Object.entries(quantities(items))) {
    const s = stockFor(productId, stockMap);
    if (s.soldOut) problems.push({ productId, reason: 'sold_out', left: s.left ?? 0 });
    else if (s.tracked && qty > s.left) problems.push({ productId, reason: 'not_enough', left: s.left });
  }
  return problems;
}

// How each counted product's stock moves: an order takes pieces, a cancelled order gives them back.
// Products not counted don't move. sign is -1 to take and +1 to give back.
export function stockMoves(items, stockMap, sign) {
  const moves = [];
  for (const [productId, qty] of Object.entries(quantities(items))) {
    const s = stockFor(productId, stockMap);
    if (!s.tracked) continue;
    const to = Math.max(0, s.left + sign * qty);
    moves.push({ productId, from: s.left, to, soldOut: to === 0 });
  }
  return moves;
}

// An order's status change and its effect on stock: leaving « Annulée » takes the pieces again, entering it gives
// them back, and every other change leaves the stock alone.
export const CANCELLED = 'Annulée';
export function stockEffect(fromStatus, toStatus) {
  if (fromStatus === toStatus) return 0;
  if (toStatus === CANCELLED) return +1;
  if (fromStatus === CANCELLED) return -1;
  return 0;
}

// A promo code, checked: it must exist (any letter case), be switched on and have uses left.
export function findPromo(code, promos) {
  const wanted = String(code || '').trim().toUpperCase();
  if (!wanted) return { ok: false, reason: 'empty' };
  const promo = (promos || []).find(p => String(p.code || '').trim().toUpperCase() === wanted);
  if (!promo) return { ok: false, reason: 'unknown' };
  if (promo.active === false) return { ok: false, reason: 'inactive', promo };
  if (promo.limit != null && (promo.used || 0) >= promo.limit) return { ok: false, reason: 'used_up', promo };
  return { ok: true, promo };
}

// The discount on the pieces' price (never on delivery). A percentage is taken from each end of a price range; an
// amount never goes below zero. Whole dinars, like every price on the site.
export function discountFor(promo, subtotal) {
  if (!promo) return { min: 0, max: 0 };
  const cut = value => promo.type === 'percent'
    ? Math.round(value * Math.min(100, Math.max(0, Number(promo.value) || 0)) / 100)
    : Math.min(value, Math.max(0, Number(promo.value) || 0));
  return { min: cut(subtotal.min), max: cut(subtotal.max) };
}

// An order's full quote, as the server computes it from the catalog: the client's own prices are never trusted.
// Prices still « à confirmer » (a range, or a PDF with no price yet) are kept as a range or flagged unknown, the way the
// checkout shows them; Rayda confirms the final price by phone, as today.
export function quoteOrder({ items, products, stockMap, promoCode, promos, deliveryFee = DELIVERY_FEE }) {
  const selection = normalizeSelection(items, products);
  const lines = selection.map(item => {
    const product = products.find(p => p.id === item.productId);
    const bounds = priceBounds(product, item.variant, item.format);
    return {
      productId: item.productId, name: product.name, variant: item.variant, palette: item.palette, format: item.format,
      qty: item.quantity, unit: bounds ? { min: bounds.min, max: bounds.max } : null,
      custom: !!product.custom, digital: isDigital(item)
    };
  });
  const subtotal = lines.reduce((sum, line) => line.unit
    ? { min: sum.min + line.unit.min * line.qty, max: sum.max + line.unit.max * line.qty, unknown: sum.unknown }
    : Object.assign(sum, { unknown: true }), { min: 0, max: 0, unknown: false });
  const promoCheck = promoCode ? findPromo(promoCode, promos) : { ok: false, reason: 'none' };
  const discount = promoCheck.ok ? discountFor(promoCheck.promo, subtotal) : { min: 0, max: 0 };
  const delivery = needsDelivery(selection) ? deliveryFee : 0;
  const total = { min: subtotal.min - discount.min + delivery, max: subtotal.max - discount.max + delivery, unknown: subtotal.unknown };
  const problems = stockProblems(selection, stockMap);
  if (!selection.length) problems.push({ reason: 'empty' });
  if (promoCode && !promoCheck.ok) problems.push({ reason: 'promo_' + promoCheck.reason, code: promoCode });
  return {
    selection, lines, subtotal, discount, delivery, total, problems,
    promo: promoCheck.ok ? { id: promoCheck.promo.id, code: promoCheck.promo.code } : null,
    needsBirthDate: lines.some(line => line.custom),
    needsEmail: lines.some(line => line.digital)
  };
}
