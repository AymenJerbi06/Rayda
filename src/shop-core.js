// The shop's rules for stock, promo codes and an order's total: plain functions, no storage and no screen.
// The checkout, the admin and the server (Base44 functions) all use them, so a total is the same everywhere.
import { priceBounds, needsDelivery, normalizeSelection, isDigital, DIGITAL_FORMAT, DELIVERY_FEE } from './commerce-core.js';

// Stock for one product. `stock` is how many pieces Rayda has; `reserved` is how many are held by orders still waiting
// for her OK. A visitor can order what is left between the two. A product with no stock entry, or a stock left empty
// (null), is not counted: it stays available. Pieces made for one person and PDFs are never counted (countedItems).
export function stockFor(productId, stockMap) {
  const entry = (stockMap || {})[productId];
  const tracked = !!entry && entry.stock != null;
  const stock = tracked ? Math.max(0, Math.floor(Number(entry.stock) || 0)) : null;
  const reserved = tracked ? Math.max(0, Math.floor(Number(entry.reserved) || 0)) : 0;
  const left = tracked ? Math.max(0, stock - reserved) : null;
  const soldOut = !!(entry && entry.soldOut) || (tracked && left === 0);
  return { tracked, stock, reserved, left, soldOut };
}

// The lines that count for stock: a piece composed for one person (custom) and a PDF never do. An order's own lines
// say whether they are custom; a basket's lines are looked up in the products.
export function countedItems(items, products) {
  return (items || []).filter(item => {
    if (isDigital(item)) return false;
    if (typeof item.custom === 'boolean') return !item.custom;
    return !(products || []).find(p => p.id === item.productId)?.custom;
  });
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

// Where an order's pieces are, by its status: held while the order waits for Rayda's OK (« Nouvelle »), taken from her
// stock once she confirms it (« Confirmée », then « Livrée »), back on the shelf when it is cancelled.
export const CANCELLED = 'Annulée';
export const holdOf = status => (status === 'Nouvelle' ? 'held' : status === CANCELLED ? 'none' : 'taken');
// How one product's stock and reserved count change when an order of `qty` pieces goes from one status to another.
export function stockDelta(fromStatus, toStatus, qty) {
  const at = { none: [0, 0], held: [0, qty], taken: [-qty, 0] };
  const [s1, r1] = at[holdOf(fromStatus)], [s2, r2] = at[holdOf(toStatus)];
  return { stock: s2 - s1, reserved: r2 - r1 };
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
// amount never goes below zero. Whole dinars, like every price on the site. A free-delivery code (`delivery`, since 17
// December 2026) takes nothing off the pieces: it removes the delivery fee instead (see quoteOrder).
export function discountFor(promo, subtotal) {
  if (!promo || promo.type === 'delivery') return { min: 0, max: 0 };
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
      custom: !!product.custom, student: !!product.student, digital: isDigital(item)
    };
  });
  const subtotal = lines.reduce((sum, line) => line.unit
    ? { min: sum.min + line.unit.min * line.qty, max: sum.max + line.unit.max * line.qty, unknown: sum.unknown }
    : Object.assign(sum, { unknown: true }), { min: 0, max: 0, unknown: false });
  const promoCheck = promoCode ? findPromo(promoCode, promos) : { ok: false, reason: 'none' };
  const fee = needsDelivery(selection) ? deliveryFee : 0;
  // A free-delivery code (RAIDA77, 17 December 2026) removes the delivery fee and says what it took off
  // (`deliveryOffered`), so the checkout can show the fee struck out. With nothing to deliver (a PDF alone) it has
  // nothing to give: it is refused rather than spent.
  const freeDelivery = promoCheck.ok && promoCheck.promo.type === 'delivery';
  if (freeDelivery && !fee) Object.assign(promoCheck, { ok: false, reason: 'no_delivery' });
  const discount = promoCheck.ok ? discountFor(promoCheck.promo, subtotal) : { min: 0, max: 0 };
  const deliveryOffered = promoCheck.ok && freeDelivery ? fee : 0;
  const delivery = fee - deliveryOffered;
  const total = { min: subtotal.min - discount.min + delivery, max: subtotal.max - discount.max + delivery, unknown: subtotal.unknown };
  const problems = stockProblems(countedItems(selection, products), stockMap);
  if (!selection.length) problems.push({ reason: 'empty' });
  if (promoCode && !promoCheck.ok) problems.push({ reason: 'promo_' + promoCheck.reason, code: promoCode });
  return {
    selection, lines, subtotal, discount, delivery, deliveryOffered, total, problems,
    promo: promoCheck.ok ? { id: promoCheck.promo.id, code: promoCheck.promo.code, type: promoCheck.promo.type === 'delivery' ? 'delivery' : promoCheck.promo.type === 'amount' ? 'amount' : 'percent' } : null,
    needsBirthDate: lines.some(line => line.custom),
    // « Votre excellence est votre choix »: the student's first name and birth date.
    needsStudent: lines.some(line => line.student),
    // Only a PDF goes out by e-mail; the password of a session in video is given on the phone.
    needsEmail: lines.some(line => line.format === DIGITAL_FORMAT)
  };
}
