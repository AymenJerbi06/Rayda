// Base44 backend function « coaching », written by scripts/build-functions.mjs from base44/functions-src/coaching.js.
// Do not edit: change the sources and run the script again.
import { createClientFromRequest } from "npm:@base44/sdk";
import { secrets, waitUntil } from "base44:runtime";
// ---- shared rules, inlined from the repository (do not edit here; edit the sources and rebuild)
const __mods = {};
__mods["src/commerce-core.js"] = (() => {
// Shared by the static renderer and browser. No customer information is stored here.
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const money = value => new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(value) + ' TND';
// Delivery in Tunisia costs 7 TND, as Rayda set it: added to every order and shown wherever delivery is mentioned.
const DELIVERY_FEE = 7;
const deliveryLabel = money(DELIVERY_FEE);
// Every product photo has a lighter 480px copy (scripts/make-product-thumbnails.ps1) used by cards,
// gallery thumbnails and the cart; the full photo stays for the main product image and the zoom view.
const thumbSrc = src => String(src).replace('/assets/products/organized/', '/assets/products/organized/480/');
// Books come as a printed book or a PDF (catalog.js options.format). A PDF is sent by email after payment: an order
// made only of PDFs has no delivery fee and no address, and asks for an email instead.
const DIGITAL_FORMAT = 'PDF';
const isDigital = item => item?.format === DIGITAL_FORMAT;
const needsDelivery = items => items.some(item => !isDigital(item));
const hasDigital = items => items.some(isDigital);
// Labels for the two formats; the values stay the catalogue's French strings.
const formatLabels = { fr: { 'Livre imprimé': 'Livre imprimé', 'PDF': 'PDF par e-mail' }, ar: { 'Livre imprimé': 'كتاب ورقي', 'PDF': 'PDF عبر البريد الإلكتروني' } };
function priceBounds(product, variant = '', format = '') {
  if (format && product.formatPrices && Object.hasOwn(product.formatPrices, format)) {
    const value = product.formatPrices[format];
    return value == null ? null : { min: value, max: value };
  }
  if (product.variantPrices && Object.hasOwn(product.variantPrices, variant)) {
    const value = product.variantPrices[variant];
    return value == null ? null : { min: value, max: value };
  }
  return product.price;
}
function priceLabel(product, variant = '', format = '') {
  const price = priceBounds(product, variant, format);
  return !price ? 'Tarif à confirmer' : price.min === price.max ? money(price.min) : money(price.min) + ' – ' + money(price.max);
}
const moneyAr = value => new Intl.NumberFormat('ar-TN', { maximumFractionDigits: 0 }).format(value) + ' د.ت';
const deliveryLabelAr = moneyAr(DELIVERY_FEE);
function priceLabelAr(product, variant = '', format = '') {
  const price = priceBounds(product, variant, format);
  return !price ? 'السعر يُؤكَّد لاحقًا' : price.min === price.max ? moneyAr(price.min) : moneyAr(price.min) + ' – ' + moneyAr(price.max);
}
function sumSelection(items, products) {
  let min = 0, max = 0, unknown = false;
  for (const item of items) {
    const product = products.find(p => p.id === item.productId);
    if (!product) continue;
    const price = priceBounds(product, item.variant, item.format);
    if (!price) { unknown = true; continue; }
    min += price.min * item.quantity; max += price.max * item.quantity;
  }
  return { min, max, unknown };
}
function selectionTotal(items, products) {
  const { min, max, unknown } = sumSelection(items, products);
  if (unknown) return min ? money(min) + ' + tarifs à confirmer' : 'Tarifs à confirmer';
  return min === max ? money(min) : money(min) + ' – ' + money(max);
}
function selectionTotalAr(items, products) {
  const { min, max, unknown } = sumSelection(items, products);
  if (unknown) return min ? moneyAr(min) + ' + أسعار تُؤكَّد لاحقًا' : 'الأسعار تُؤكَّد لاحقًا';
  return min === max ? moneyAr(min) : moneyAr(min) + ' – ' + moneyAr(max);
}
// What the customer pays: the pieces plus the delivery fee, which applies as soon as one piece is delivered (anything
// but a PDF). An order of PDFs only has no fee. A range with nothing known yet stays "to confirm", fee or not.
const totalRange = (min, max, fee, unknown, fmt, later, laterOnly) => {
  if (unknown && !min && !fee) return laterOnly;
  const low = min + fee, high = max + fee;
  const range = low === high ? fmt(low) : fmt(low) + ' – ' + fmt(high);
  return unknown ? range + later : range;
};
function selectionTotalWithDelivery(items, products, fee = needsDelivery(items) ? DELIVERY_FEE : 0) {
  const { min, max, unknown } = sumSelection(items, products);
  return totalRange(min, max, fee, unknown, money, ' + tarifs à confirmer', 'Tarifs à confirmer');
}
function selectionTotalWithDeliveryAr(items, products, fee = needsDelivery(items) ? DELIVERY_FEE : 0) {
  const { min, max, unknown } = sumSelection(items, products);
  return totalRange(min, max, fee, unknown, moneyAr, ' + أسعار تُؤكَّد لاحقًا', 'الأسعار تُؤكَّد لاحقًا');
}
function normalizeSelection(value, products) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 100).flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const p = products.find(product => product.id === item.productId);
    if (!p) return [];
    const variant = p.options?.variant?.includes(item.variant) ? item.variant : p.options?.variant?.[0] || '';
    const palette = p.options?.palettes?.includes(item.palette) ? item.palette : '';
    // A book saved before formats existed (or with a format it doesn't have) is the printed book.
    const format = p.options?.format?.includes(item.format) ? item.format : p.options?.format?.[0] || '';
    return [{ productId: p.id, quantity: Math.min(20, Math.max(1, Math.floor(Number(item.quantity) || 1))), variant, palette, format }];
  });
}
function filterProducts(products, { search = '', mode = 'all', sort = 'featured', extraText = () => '' } = {}) {
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = normalize(search.trim());
  const list = products.filter(p => (mode === 'all' || (mode === 'custom' ? p.custom : !p.custom)) && normalize(p.name + ' ' + p.eyebrow + ' ' + p.description + ' ' + extraText(p)).includes(query));
  if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name, 'fr'));
  if (sort === 'price-asc' || sort === 'price-desc') list.sort((a,b) => {
    if (!a.price) return b.price ? 1 : 0;
    if (!b.price) return -1;
    return sort === 'price-asc' ? a.price.min - b.price.min : b.price.min - a.price.min;
  });
  return list;
}

return { escapeHtml, money, DELIVERY_FEE, deliveryLabel, thumbSrc, DIGITAL_FORMAT, isDigital, needsDelivery, hasDigital, formatLabels, priceBounds, priceLabel, deliveryLabelAr, priceLabelAr, selectionTotal, selectionTotalAr, selectionTotalWithDelivery, selectionTotalWithDeliveryAr, normalizeSelection, filterProducts };
})();

__mods["src/shop-core.js"] = (() => {
// The shop's rules for stock, promo codes and an order's total: plain functions, no storage and no screen.
// The checkout, the admin and the server (Base44 functions) all use them, so a total is the same everywhere.
const { priceBounds, needsDelivery, normalizeSelection, isDigital, DELIVERY_FEE } = __mods["src/commerce-core.js"];
// Stock for one product. `stock` is how many pieces Rayda has; `reserved` is how many are held by orders still waiting
// for her OK. A visitor can order what is left between the two. A product with no stock entry, or a stock left empty
// (null), is not counted: it stays available. Pieces made for one person and PDFs are never counted (countedItems).
function stockFor(productId, stockMap) {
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
function countedItems(items, products) {
  return (items || []).filter(item => {
    if (isDigital(item)) return false;
    if (typeof item.custom === 'boolean') return !item.custom;
    return !(products || []).find(p => p.id === item.productId)?.custom;
  });
}

// Quantities per product in a selection (the same piece can be in the basket twice, with two options).
function quantities(items) {
  const totals = {};
  for (const item of items || []) totals[item.productId] = (totals[item.productId] || 0) + (item.quantity || item.qty || 0);
  return totals;
}

// What stops an order: a piece marked sold out, or more pieces asked than are left.
function stockProblems(items, stockMap) {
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
const CANCELLED = 'Annulée';
const holdOf = status => (status === 'Nouvelle' ? 'held' : status === CANCELLED ? 'none' : 'taken');
// How one product's stock and reserved count change when an order of `qty` pieces goes from one status to another.
function stockDelta(fromStatus, toStatus, qty) {
  const at = { none: [0, 0], held: [0, qty], taken: [-qty, 0] };
  const [s1, r1] = at[holdOf(fromStatus)], [s2, r2] = at[holdOf(toStatus)];
  return { stock: s2 - s1, reserved: r2 - r1 };
}

// A promo code, checked: it must exist (any letter case), be switched on and have uses left.
function findPromo(code, promos) {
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
function discountFor(promo, subtotal) {
  if (!promo) return { min: 0, max: 0 };
  const cut = value => promo.type === 'percent'
    ? Math.round(value * Math.min(100, Math.max(0, Number(promo.value) || 0)) / 100)
    : Math.min(value, Math.max(0, Number(promo.value) || 0));
  return { min: cut(subtotal.min), max: cut(subtotal.max) };
}

// An order's full quote, as the server computes it from the catalog: the client's own prices are never trusted.
// Prices still « à confirmer » (a range, or a PDF with no price yet) are kept as a range or flagged unknown, the way the
// checkout shows them; Rayda confirms the final price by phone, as today.
function quoteOrder({ items, products, stockMap, promoCode, promos, deliveryFee = DELIVERY_FEE }) {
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
  const discount = promoCheck.ok ? discountFor(promoCheck.promo, subtotal) : { min: 0, max: 0 };
  const delivery = needsDelivery(selection) ? deliveryFee : 0;
  const total = { min: subtotal.min - discount.min + delivery, max: subtotal.max - discount.max + delivery, unknown: subtotal.unknown };
  const problems = stockProblems(countedItems(selection, products), stockMap);
  if (!selection.length) problems.push({ reason: 'empty' });
  if (promoCode && !promoCheck.ok) problems.push({ reason: 'promo_' + promoCheck.reason, code: promoCode });
  return {
    selection, lines, subtotal, discount, delivery, total, problems,
    promo: promoCheck.ok ? { id: promoCheck.promo.id, code: promoCheck.promo.code } : null,
    needsBirthDate: lines.some(line => line.custom),
    // « Votre excellence est votre choix »: the student's first name and birth date.
    needsStudent: lines.some(line => line.student),
    needsEmail: lines.some(line => line.digital)
  };
}

return { stockFor, countedItems, quantities, stockProblems, CANCELLED, holdOf, stockDelta, findPromo, discountFor, quoteOrder };
})();

__mods["src/coaching-core.js"] = (() => {
// Coaching sessions with Rayda: the booking rules, as plain functions with no storage and no screen. The coaching
// pages, the admin and the tests all use them, and a server can run the very same code later
// (COACHING_LOGIC.md explains the whole flow).
//
// The rules, in short:
// - Rayda sets her weekly hours, the days she is closed (or open at other hours), the two sessions (30 minutes and
//   1 hour, each with its own price) and a few rules (notice, how far ahead, a pause between sessions).
// - A slot is free when it fits inside her hours and touches no session that is paid or being paid.
// - Booking is pay first: choosing a slot only holds it for the few minutes the payment takes (holdMinutes).
//   It becomes a booking only once the payment is confirmed. An unpaid hold lapses on its own and the slot is free again.
// - A paid slot is gone for everyone, and stays gone after a refresh, until Rayda cancels it in the admin.
//
// Times are Tunis wall-clock times ("2026-12-02", "10:30"). Tunisia has kept UTC+1 all year since 2009 (no summer
// time), so a fixed offset is exact and every visitor sees Rayda's own hours, wherever they are.
const TUNIS_OFFSET_MINUTES = 60;
const MINUTE = 60000;
const DAY = 1440 * MINUTE;

const DEFAULT_COACHING = {
  sessions: [
    { minutes: 30, price: null, enabled: true },
    { minutes: 60, price: null, enabled: true }
  ],
  // Weekly hours by JavaScript day number (0 Sunday … 6 Saturday), as [from, to]. These are an example until Rayda
  // saves her own hours in the admin (`example` then turns false).
  weekly: {
    0: [],
    1: [['10:00', '12:30'], ['15:00', '18:00']],
    2: [['10:00', '12:30'], ['15:00', '18:00']],
    3: [['10:00', '12:30']],
    4: [['10:00', '12:30'], ['15:00', '18:00']],
    5: [['10:00', '12:00'], ['15:00', '18:00']],
    6: [['10:00', '13:00']]
  },
  exceptions: [],          // { date: '2026-12-25', closed: true, note } or { date, ranges: [['14:00', '17:00']], note }
  stepMinutes: 30,         // sessions start on the hour and the half hour
  bufferMinutes: 0,        // a pause Rayda keeps between two sessions
  minNoticeHours: 24,      // no session is booked less than a day ahead
  horizonDays: 42,         // and none more than six weeks ahead
  holdMinutes: 15,         // how long a slot is kept for someone who is paying
  // Weekly confirmation: when on, a week (Monday to Sunday) opens for booking only once Rayda has confirmed it. The
  // reminder asks her each Sunday; her usual hours are filled in, so confirming takes one tap or one message.
  confirmWeeks: false,
  confirmedWeeks: [],      // the Monday of each confirmed week, '2026-12-14'
  example: true
};

const toMinutes = time => { const [h, m] = String(time).split(':').map(Number); return h * 60 + (m || 0); };
const fromMinutes = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const pad = n => String(n).padStart(2, '0');

// "Now" in Tunis: the date and the minute of the day.
function tunisNow(nowMs) {
  const d = new Date(nowMs + TUNIS_OFFSET_MINUTES * MINUTE);
  return { date: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d) + days * DAY);
  return next.getUTCFullYear() + '-' + pad(next.getUTCMonth() + 1) + '-' + pad(next.getUTCDate());
}
function weekday(date) { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
// The Monday of a date's week: Rayda's weeks run Monday to Sunday.
function weekOf(date) { return addDays(date, -((weekday(date) + 6) % 7)); }
// The real instant of a Tunis date and time, in milliseconds.
function instant(date, minutes) { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d) + (minutes - TUNIS_OFFSET_MINUTES) * MINUTE; }
const isoTunis = (date, minutes) => date + 'T' + fromMinutes(minutes) + ':00+01:00';

function settingsWithDefaults(settings) { return Object.assign({}, DEFAULT_COACHING, settings || {}); }

// Rayda's hours on one date, in minutes: a date she set apart wins over her usual week.
function rangesFor(settings, date) {
  const s = settingsWithDefaults(settings);
  if (s.confirmWeeks && !(s.confirmedWeeks || []).includes(weekOf(date))) return [];
  const exception = (s.exceptions || []).find(item => item.date === date);
  const ranges = exception ? (exception.closed ? [] : exception.ranges || []) : (s.weekly[weekday(date)] || []);
  return ranges.map(([from, to]) => [toMinutes(from), toMinutes(to)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
}

function sessionFor(settings, minutes) {
  return settingsWithDefaults(settings).sessions.find(session => session.minutes === Number(minutes)) || null;
}

// Where a booking stands now. A hold that was not paid in time lapses on its own.
function bookingState(booking, nowMs) {
  if (booking.status === 'confirmed') return 'confirmed';
  if (booking.status === 'cancelled') return 'cancelled';
  if (booking.status === 'pending') return booking.holdUntil > nowMs ? 'pending' : 'expired';
  return 'cancelled';
}
const takesTime = (booking, nowMs) => { const state = bookingState(booking, nowMs); return state === 'confirmed' || state === 'pending'; };

// The time each paid or being-paid session keeps out of the agenda, pause included. The page's copy of the agenda has
// no ids (who booked stays private), so only a booking being checked against the others is left out, by its id.
function busyTimes(bookings, nowMs, bufferMinutes, exceptId) {
  return (bookings || []).filter(b => (exceptId === undefined || b.id !== exceptId) && takesTime(b, nowMs))
    .map(b => [b.startMs - bufferMinutes * MINUTE, b.endMs + bufferMinutes * MINUTE]);
}

// Every slot of a session length on one date, free or taken. Slots too soon (or already past) are left out.
function daySlots(settings, bookings, date, minutes, nowMs) {
  const s = settingsWithDefaults(settings);
  const length = Number(minutes);
  const earliest = nowMs + s.minNoticeHours * 60 * MINUTE;
  const busy = busyTimes(bookings, nowMs, s.bufferMinutes);
  const slots = [];
  for (const [from, to] of rangesFor(s, date)) {
    for (let start = from; start + length <= to; start += s.stepMinutes) {
      const startMs = instant(date, start), endMs = startMs + length * MINUTE;
      if (startMs < earliest) continue;
      const taken = busy.some(([a, b]) => startMs < b && endMs > a);
      slots.push({ date, start: fromMinutes(start), end: fromMinutes(start + length), startMs, endMs, status: taken ? 'taken' : 'free' });
    }
  }
  return slots;
}

// The days a visitor can look at, from today to the end of the booking horizon.
// open: at least one free slot · full: every slot is taken · soon: Rayda works that day but it is too close to book
// · closed: no hours that day (or none long enough for this session).
function daysOverview(settings, bookings, minutes, nowMs) {
  const s = settingsWithDefaults(settings);
  const today = tunisNow(nowMs).date;
  const days = [];
  for (let i = 0; i < s.horizonDays; i++) {
    const date = addDays(today, i);
    const slots = daySlots(s, bookings, date, minutes, nowMs);
    const free = slots.filter(slot => slot.status === 'free').length;
    const works = rangesFor(s, date).some(([a, b]) => b - a >= Number(minutes));
    const status = free ? 'open' : slots.length ? 'full' : works ? 'soon' : 'closed';
    days.push({ date, weekday: weekday(date), status, free, taken: slots.length - free });
  }
  return days;
}

// Can this exact slot be taken now? The answer a server gives right before it holds the slot.
function checkSlot(settings, bookings, request, nowMs) {
  const s = settingsWithDefaults(settings);
  const session = sessionFor(s, request.minutes);
  if (!session || session.enabled === false) return { ok: false, reason: 'session' };
  const today = tunisNow(nowMs).date;
  if (request.date < today || request.date > addDays(today, s.horizonDays - 1)) return { ok: false, reason: 'horizon' };
  const slot = daySlots(s, bookings, request.date, session.minutes, nowMs).find(item => item.start === request.start);
  if (!slot) return { ok: false, reason: 'closed' };
  if (slot.status !== 'free') return { ok: false, reason: 'taken' };
  return { ok: true, slot, session };
}

// Choosing a slot and going to pay: the slot is held for holdMinutes, for this person only.
function createHold(settings, bookings, request, nowMs, id) {
  const s = settingsWithDefaults(settings);
  const check = checkSlot(s, bookings, request, nowMs);
  if (!check.ok) return check;
  const booking = {
    id, minutes: check.session.minutes, date: request.date, start: check.slot.start, end: check.slot.end,
    startMs: check.slot.startMs, endMs: check.slot.endMs, price: check.session.price,
    status: 'pending', createdAt: nowMs, holdUntil: nowMs + s.holdMinutes * MINUTE,
    client: request.client || {}, lang: request.lang || 'fr'
  };
  return { ok: true, booking, bookings: (bookings || []).concat(booking) };
}

// The payment went through: the hold becomes a booking. Payment providers can report twice, so a second report
// changes nothing. A payment that arrives after the hold lapsed still books the slot if nobody took it meanwhile;
// otherwise it must be refunded (reason "conflict").
function confirmBooking(settings, bookings, id, payment, nowMs) {
  const s = settingsWithDefaults(settings);
  const booking = (bookings || []).find(b => b.id === id);
  if (!booking) return { ok: false, reason: 'missing' };
  if (booking.status === 'confirmed') return { ok: true, booking, bookings };
  if (booking.status === 'cancelled') return { ok: false, reason: 'cancelled' };
  const clash = busyTimes(bookings, nowMs, s.bufferMinutes, id).some(([a, b]) => booking.startMs < b && booking.endMs > a);
  if (clash) return { ok: false, reason: 'conflict' };
  const confirmed = Object.assign({}, booking, { status: 'confirmed', paidAt: nowMs, payment: payment || {} });
  return { ok: true, booking: confirmed, bookings: bookings.map(b => (b.id === id ? confirmed : b)) };
}

// Rayda cancels a session, or a client gives up on the payment: the slot is free again.
function cancelBooking(bookings, id, by, nowMs) {
  const booking = (bookings || []).find(b => b.id === id);
  if (!booking) return { ok: false, reason: 'missing' };
  if (booking.status === 'cancelled') return { ok: true, booking, bookings };
  const cancelled = Object.assign({}, booking, { status: 'cancelled', cancelledAt: nowMs, cancelledBy: by || 'client' });
  return { ok: true, booking: cancelled, bookings: bookings.map(b => (b.id === id ? cancelled : b)) };
}

// A calendar file for the client's agenda (.ics), in UTC so every calendar app places it right.
function icsFor(booking, title, location) {
  const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const text = value => String(value || '').replace(/[\\;,]/g, match => '\\' + match).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Issolatej//Coaching//FR', 'BEGIN:VEVENT', 'UID:' + booking.id + '@issolatej',
    'DTSTAMP:' + stamp(booking.paidAt || booking.createdAt), 'DTSTART:' + stamp(booking.startMs), 'DTEND:' + stamp(booking.endMs),
    'SUMMARY:' + text(title), location ? 'LOCATION:' + text(location) : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}

return { TUNIS_OFFSET_MINUTES, DEFAULT_COACHING, toMinutes, fromMinutes, tunisNow, addDays, weekday, weekOf, instant, isoTunis, rangesFor, sessionFor, bookingState, daySlots, daysOverview, checkSlot, createHold, confirmBooking, cancelBooking, icsFor };
})();

__mods["base44/server/shop.js"] = (() => {
// The shop on the server: quotes, orders, stock and promo codes, over a small database interface (`db`):
//   list(entity, filter?) · get(entity, id) · create(entity, data) · update(entity, id, data)
//   updateWhere(entity, conditions, data) → how many records changed. It changes a record only if every condition
//   still holds, which is how two buyers can't take the same last piece, or the same last use of a code.
// Base44 has no transactions, so every claim is made this way, and undone if a later step fails.
// Stock: an order waiting for Rayda's OK holds its pieces (`reserved`), so the site never sells one she doesn't have;
// her stock itself goes down only when she confirms the order, and comes back if a confirmed order is cancelled.
const { quoteOrder, quantities, countedItems, stockDelta, CANCELLED } = __mods["src/shop-core.js"];
const { DELIVERY_FEE } = __mods["src/commerce-core.js"];
const STATUSES = ['Nouvelle', 'Confirmée', 'Livrée', CANCELLED];
// At this many pieces or fewer after a confirmation, Rayda is asked whether she has more.
const LOW_STOCK = 2;

async function shopState(db) {
  const [stockRows, promos, settingsRows, custom] = await Promise.all([
    db.list('StockItem'), db.list('PromoCode'), db.list('ShopSettings'), db.list('CustomProduct')
  ]);
  const stockMap = {};
  for (const row of stockRows) stockMap[row.productId] = { id: row.id, stock: row.stock, reserved: row.reserved || 0, soldOut: !!row.soldOut };
  const settings = settingsRows[0] || {};
  return { stockMap, stockRows, promos, settings, custom: custom.filter(p => p.active !== false) };
}

// What every visitor's page may know: which pieces are « épuisé » (not how many are left), the delivery fee, and the
// courses Rayda shows on the Formations page.
async function publicState(db) {
  const [stockRows, courses, settingsRows] = await Promise.all([db.list('StockItem'), db.list('Course'), db.list('ShopSettings')]);
  const soldOut = [...new Set(stockRows.filter(r => r.soldOut || (r.stock != null && r.stock - (r.reserved || 0) <= 0)).map(r => r.productId))];
  return {
    ok: true, soldOut, deliveryFee: settingsRows[0]?.deliveryFee ?? DELIVERY_FEE,
    courses: courses.filter(c => c.status !== 'hidden')
      .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')))
      .map(c => ({ id: c.courseId, status: c.status, fr: c.fr || {}, ar: c.ar || {}, price: c.price ?? null }))
  };
}

// Products the site sells: the catalog, plus the pieces Rayda added in the admin.
function allProducts(catalog, custom) {
  return catalog.concat((custom || []).map(p => ({
    id: p.slug || p.id, name: p.name, custom: !!p.custom, price: p.price || { min: 0, max: 0 }, options: {}
  })));
}

async function quote(db, catalog, input) {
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
function clientProblems(client, q) {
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
async function moveStock(db, items, fromStatus, toStatus) {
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

function orderNumber(nowMs, random = Math.random) {
  const d = new Date(nowMs + 60 * 60000);
  const ymd = String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
  const tail = Array.from({ length: 4 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(random() * 32)]).join('');
  return 'IS-' + ymd + '-' + tail;
}

// Places an order: quote from the server's own prices, check the client, claim stock and code, then save.
// Two tries, in case another buyer took a piece or a code's last use between the quote and the claim.
async function createOrder(db, catalog, input, nowMs) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const state = await shopState(db);
    const products = allProducts(catalog, state.custom);
    const q = quoteOrder({
      items: input.items, products, stockMap: state.stockMap,
      promoCode: input.promoCode, promos: state.promos, deliveryFee: state.settings.deliveryFee ?? DELIVERY_FEE
    });
    const client = input.client || {};
    const problems = q.problems.concat(clientProblems(client, q));
    if (problems.length) return { ok: false, problems, quote: q };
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

// Rayda changes an order's status (in the admin, or by answering her agent): confirming takes the order's pieces from
// her stock, cancelling a confirmed order gives them back, and cancelling an order she hadn't confirmed frees the
// pieces it held. Confirming is refused, saying how many are left, when the pieces aren't there any more. A promo
// code's use is not given back. `products` is only needed for orders saved before their lines said what is custom.
async function setOrderStatus(db, orderId, status, products, nowMs = Date.now()) {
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

// The message Rayda receives for a new order: everything she needs to prepare and confirm it, nothing more.
// The wallet's goals stay in the admin only, as the checkout promises.
function orderMessage(order) {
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
  if (order.studentName) lines.push('Élève (livre) : ' + order.studentName + (order.studentBirthDate ? ', né(e) le ' + order.studentBirthDate : ''));
  if (order.email) lines.push('E-mail (PDF) : ' + order.email);
  if (order.goals) lines.push('Objectifs : à lire dans l’espace admin');
  lines.push('Langue : ' + (order.lang === 'ar' ? 'arabe' : 'français'));
  return lines.join('\n');
}

return { LOW_STOCK, publicState, allProducts, quote, clientProblems, moveStock, orderNumber, createOrder, setOrderStatus, orderMessage };
})();

__mods["base44/server/coaching.js"] = (() => {
// Coaching on the server, over the same `db` interface as the shop. The rules are src/coaching-core.js, exactly as
// the site and the admin use them; this file only loads the records, saves the result, and settles races.
const { daysOverview, daySlots, createHold, confirmBooking, cancelBooking, bookingState, addDays, weekOf, tunisNow, rangesFor, fromMinutes } = __mods["src/coaching-core.js"];
async function settingsOf(db) { return (await db.list('CoachingSettings'))[0] || {}; }
// Bookings that matter for a set of dates (a session never crosses midnight, so the date is enough).
async function bookingsOn(db, dates) {
  const lists = await Promise.all([...new Set(dates)].map(date => db.list('CoachingBooking', { date })));
  return lists.flat();
}
const active = (b, nowMs) => ['pending', 'confirmed'].includes(bookingState(b, nowMs));
const overlaps = (a, b) => a.startMs < b.endMs && a.endMs > b.startMs;
// Who was first: the earlier hold wins; at the same millisecond, the smaller id.
const before = (a, b) => (a.createdAt - b.createdAt) || String(a.id).localeCompare(String(b.id));

// The calendar a visitor sees for one session length: each day's status, and the times of one chosen day.
async function availability(db, { minutes, date }, nowMs) {
  const settings = await settingsOf(db);
  const today = tunisNow(nowMs).date;
  const horizon = settings.horizonDays || 42;
  const dates = Array.from({ length: horizon }, (_, i) => addDays(today, i));
  const bookings = (await db.list('CoachingBooking')).filter(b => dates.includes(b.date));
  const days = daysOverview(settings, bookings, minutes, nowMs);
  const slots = date ? daySlots(settings, bookings, date, minutes, nowMs).map(({ start, end, status }) => ({ start, end, status })) : undefined;
  return { days, slots, sessions: (settings.sessions || []).filter(s => s.enabled !== false).map(({ minutes, price }) => ({ minutes, price })) };
}

// Holding a slot while the client pays. The hold is saved first, then checked against everyone else's: if another
// hold or booking overlapping it was made first, ours is cancelled at once and the client is told the time was
// just taken. Two people pressing at the same moment can't both keep the slot.
// The hold gets its own random key (`holdKey`), given only to the browser that made it: letting the time go, or the
// demo step's « payment », needs it, so no one else can free or book someone's slot by its id.
async function hold(db, request, nowMs, newId) {
  const settings = await settingsOf(db);
  const existing = await bookingsOn(db, [request.date]);
  const result = createHold(settings, existing, request, nowMs, newId());
  if (!result.ok) return result;
  const { id: _draftId, ...draft } = result.booking;
  const saved = await db.create('CoachingBooking', Object.assign(draft, { holdKey: newId() }));
  const mine = Object.assign({}, result.booking, saved, { id: saved.id });
  const rivals = (await bookingsOn(db, [request.date])).filter(b => b.id !== mine.id && active(b, nowMs) && overlaps(b, mine));
  if (rivals.some(b => b.status === 'confirmed' || before(b, mine) < 0)) {
    await db.update('CoachingBooking', mine.id, { status: 'cancelled', cancelledAt: nowMs, cancelledBy: 'taken' });
    return { ok: false, reason: 'taken' };
  }
  return { ok: true, booking: mine };
}

// The payment went through (from the webhook, after checking it with the payment provider). Safe to call twice.
async function confirm(db, bookingId, payment, nowMs) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (booking.status === 'confirmed') return { ok: true, booking };
  const settings = await settingsOf(db);
  const result = confirmBooking(settings, await bookingsOn(db, [booking.date]), bookingId, payment, nowMs);
  if (!result.ok) {
    if (result.reason === 'conflict') await db.update('CoachingBooking', bookingId, { status: 'conflict', payment });
    return result;
  }
  const saved = await db.update('CoachingBooking', bookingId, { status: 'confirmed', paidAt: nowMs, payment });
  return { ok: true, booking: saved, newlyConfirmed: true };
}

// The key a hold was given, as the browser that made it sends it back.
const holdKeyMatches = (booking, key) => !!booking?.holdKey && typeof key === 'string' && key === booking.holdKey;

// The client gives up on paying (only a hold, with its key), or Rayda cancels from the admin (any booking).
async function cancel(db, bookingId, by, nowMs, key) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (by !== 'rayda' && !holdKeyMatches(booking, key)) return { ok: false, reason: 'key' };
  if (by !== 'rayda' && booking.status !== 'pending') return { ok: false, reason: 'not_allowed' };
  const result = cancelBooking([booking], bookingId, by, nowMs);
  await db.update('CoachingBooking', bookingId, { status: 'cancelled', cancelledAt: nowMs, cancelledBy: by });
  return { ok: true, booking: result.booking };
}

// What the payment and confirmation pages may show, to whoever holds the booking's id: the state, the time, the
// length, the price and where to pay. Nothing about the client.
async function status(db, bookingId, nowMs) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  return {
    ok: true, state: bookingState(booking, nowMs),
    booking: {
      id: booking.id, status: booking.status === 'conflict' ? 'cancelled' : booking.status, holdUntil: booking.holdUntil,
      minutes: booking.minutes, date: booking.date, start: booking.start, end: booking.end, startMs: booking.startMs, endMs: booking.endMs,
      price: booking.price ?? null, createdAt: booking.createdAt ?? null, paidAt: booking.paidAt ?? null,
      provider: booking.payment?.provider || null, payUrl: booking.status === 'pending' ? booking.payment?.payUrl || null : null,
      conflict: booking.status === 'conflict'
    }
  };
}

// The settings a visitor's browser needs to draw the agenda: hours, sessions, prices and booking rules. Rayda's own
// notes on her days off, and the records' bookkeeping (who saved them, when), stay out.
const PUBLIC_SETTINGS = ['sessions', 'weekly', 'exceptions', 'stepMinutes', 'bufferMinutes', 'minNoticeHours', 'horizonDays', 'holdMinutes', 'example', 'confirmWeeks', 'confirmedWeeks'];
function publicSettings(settings) {
  const out = {};
  for (const key of PUBLIC_SETTINGS) if (settings[key] !== undefined) out[key] = settings[key];
  if (out.exceptions) out.exceptions = out.exceptions.map(({ note, ...day }) => day);
  return out;
}

// What the coaching page draws the agenda from, in the browser, with the same rules as here: Rayda's settings, and
// the times already taken (paid, or held while someone pays). Nothing about who took them, nor the bookings' ids.
async function agenda(db, nowMs) {
  const settings = await settingsOf(db);
  const today = tunisNow(nowMs).date;
  const last = addDays(today, Number(settings.horizonDays) || 42);
  const busy = (await db.list('CoachingBooking'))
    .filter(b => b.date >= today && b.date <= last && active(b, nowMs))
    .map(b => ({ date: b.date, startMs: b.startMs, endMs: b.endMs, status: b.status, holdUntil: b.holdUntil }));
  return { ok: true, settings: publicSettings(settings), busy };
}

// Rayda confirms a week (from the admin, the weekly e-mail's button, or the WhatsApp agent): the Monday is added to
// the confirmed weeks, and any day she changes is saved as an exception for that date.
async function confirmWeek(db, { week, days }) {
  const monday = weekOf(week);
  const rows = await db.list('CoachingSettings');
  const settings = rows[0] || {};
  const confirmedWeeks = [...new Set((settings.confirmedWeeks || []).concat(monday))].sort();
  const changed = new Map((days || []).map(d => [d.date, d]));
  const exceptions = (settings.exceptions || []).filter(e => !changed.has(e.date))
    .concat([...changed.values()].map(d => (d.closed ? { date: d.date, closed: true } : { date: d.date, ranges: d.ranges || [] })));
  const data = { confirmedWeeks, exceptions };
  const saved = rows[0] ? await db.update('CoachingSettings', rows[0].id, data) : await db.create('CoachingSettings', data);
  return { ok: true, settings: saved };
}

// The weekly question to Rayda: next week's days with her usual hours filled in, for the reminder's message.
function weekSummary(settings, monday) {
  const names = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const lines = [];
  const open = Object.assign({}, settings, { confirmWeeks: false });
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const ranges = rangesFor(open, date).map(([a, b]) => fromMinutes(a) + '–' + fromMinutes(b));
    lines.push(names[(i + 1) % 7] + ' ' + date.slice(8) + '/' + date.slice(5, 7) + ' : ' + (ranges.length ? ranges.join(', ') : 'fermé'));
  }
  return lines;
}

return { availability, hold, confirm, holdKeyMatches, cancel, status, publicSettings, agenda, confirmWeek, weekSummary };
})();

__mods["base44/server/payments.js"] = (() => {
// Online payment, behind one small interface so the provider can change (Konnect today; Flouci, Paymee or ClicToPay
// would each be another adapter with the same two methods):
//   create({ amount, orderId, description, client, webhookUrl, successUrl, failUrl, lifespanMinutes }) → { payUrl, ref }
//   verify(ref) → { paid, amount, raw }
// The webhook never trusts what it is told: it asks the provider again with verify().

// Konnect (https://docs.konnect.network): POST /payments/init-payment and GET /payments/:id, with the x-api-key header.
// Amounts are in millimes. The base URL and keys come from Base44 secrets: KONNECT_API_URL, KONNECT_API_KEY,
// KONNECT_WALLET_ID (sandbox first, then production once Konnect approves the account).
function konnect({ apiUrl, apiKey, walletId, fetchImpl = fetch }) {
  const call = async (path, init = {}) => {
    const res = await fetchImpl(apiUrl.replace(/\/$/, '') + path, Object.assign({}, init, {
      headers: Object.assign({ 'x-api-key': apiKey, 'Content-Type': 'application/json' }, init.headers || {})
    }));
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Konnect ' + res.status + ': ' + (body.errors ? JSON.stringify(body.errors) : res.statusText));
    return body;
  };
  return {
    name: 'konnect',
    async create({ amount, orderId, description, client = {}, webhookUrl, successUrl, failUrl, lifespanMinutes = 15 }) {
      const [firstName, ...rest] = String(client.name || '').trim().split(/\s+/);
      const body = await call('/payments/init-payment', {
        method: 'POST',
        body: JSON.stringify({
          receiverWalletId: walletId, token: 'TND', amount: Math.round(amount * 1000), type: 'immediate',
          description, acceptedPaymentMethods: ['wallet', 'bank_card', 'e-DINAR'], lifespan: lifespanMinutes,
          checkoutForm: false, addPaymentFeesToAmount: false,
          firstName: firstName || undefined, lastName: rest.join(' ') || undefined,
          phoneNumber: client.phone || undefined, email: client.email || undefined,
          orderId, webhook: webhookUrl, successUrl, failUrl, theme: 'light'
        })
      });
      return { payUrl: body.payUrl, ref: body.paymentRef };
    },
    async verify(ref) {
      const { payment = {} } = await call('/payments/' + encodeURIComponent(ref));
      const okTransaction = (payment.transactions || []).some(t => t.status === 'success');
      const paid = payment.status === 'completed' && okTransaction;
      return { paid, amount: (payment.amount || 0) / 1000, orderId: payment.orderId, raw: { status: payment.status } };
    }
  };
}

// The stand-in used until Konnect approves the account: the site's own demo payment step, as today.
function demoPayment(siteUrl) {
  return {
    name: 'demo',
    async create({ orderId }) { return { payUrl: siteUrl + '/coaching/paiement/?r=' + encodeURIComponent(orderId), ref: 'demo-' + orderId }; },
    async verify(ref) { return { paid: false, amount: 0, raw: { demo: true, ref } }; }
  };
}

// A parameter of the webhook's address. Read from the address as written: our webhook address already carries its key
// (?k=…), and a provider that adds its own part with a second « ? » instead of « & » must still be understood.
function webhookParam(url, ...names) {
  for (const name of names) {
    const found = String(url).match(new RegExp('[?&]' + name + '=([^&?#]*)'));
    if (found && found[1]) { try { return decodeURIComponent(found[1].replace(/\+/g, ' ')); } catch { return found[1]; } }
  }
  return '';
}
// The payment reference in Konnect's webhook call. Its docs say the webhook is a GET to our URL; the parameter's
// name is checked against the sandbox before going live, so the usual spellings are all accepted.
function webhookRef(url) {
  return webhookParam(url, 'payment_ref', 'paymentRef', 'payment_id', 'ref');
}

return { konnect, demoPayment, webhookParam, webhookRef };
})();

__mods["base44/server/notify.js"] = (() => {
// Telling Rayda: a new order, a booked session, the weekly question about her hours.
// First through her agent: the site hands each message to the agent's relay (a function in the agent's own space),
// and a workflow there writes it to her on WhatsApp, then marks it sent. The backup e-mail (ShopSettings.backupEmail)
// gets the message only when the agent can't take it: not set up yet, switched off, the relay refusing it, or no word
// from the agent that it went out on WhatsApp (out of credits, for one). Never both.
// Every message is logged in Notification, so the admin shows what went where. The watchdog asks the relay which
// messages went out, and picks up a message whose sending was cut short (the function stopped half-way).
//
// The channels come from the function's glue (base44/functions-src/_adapter.js):
//   relay: { send(text, note) → { ok, id?, error? }, status(ids) → { ok, status?: { [id]: 'sent' | 'pending' | 'unknown' }, error? } }
//          (absent until its address and code are saved as secrets)
//   email: { send(to, subject, body) → { ok, error? } }

const STALE_MS = 10 * 60000;        // a message still "sending" after this was cut short
const CONFIRM_MS = 10 * 60000;      // the agent sends within a minute or two: no word after this, the e-mail takes over
const UNREACHABLE_MS = 60 * 60000;  // the relay can't even be asked: wait this long before the e-mail takes over
const MAX_TRIES = 3;

async function attempt(fn) {
  try { const r = await fn(); return r && typeof r === 'object' ? r : { ok: !!r }; }
  catch (error) { return { ok: false, error: String(error?.message || error).slice(0, 300) }; }
}
const settingsOf = async db => (await db.list('ShopSettings'))[0] || {};

// The backup e-mail, once the agent couldn't take the message.
async function byEmail(db, channels, log, settings, agentError, nowMs) {
  const to = String(settings.backupEmail || '').trim();
  if (!to) return db.update('Notification', log.id, { status: 'failed', channel: 'none', error: agentError + ' · aucun e-mail de secours' });
  const r = await attempt(() => channels.email.send(to, log.subject, log.body + (log.emailNote ? '\n\n' + log.emailNote : '')));
  return db.update('Notification', log.id, r.ok
    ? { status: 'sent', channel: 'email', sentAt: nowMs, error: agentError }
    : { status: 'failed', channel: 'email', error: agentError + ' · e-mail : ' + (r.error || 'erreur') });
}

// The relay takes the message (it answers with its own id) → « relayed »: the agent has it and writes to her; the
// watchdog later asks whether it went out. The relay refuses it or doesn't answer → the backup e-mail, at once.
async function deliver(db, channels, log, nowMs) {
  const settings = await settingsOf(db);
  let agentError = !channels.relay ? 'agent pas encore branché' : settings.notifyAgent === false ? 'agent désactivé' : '';
  if (!agentError) {
    await db.update('Notification', log.id, { agentTriedAt: nowMs });
    const r = await attempt(() => channels.relay.send(agentText(log), log.agentNote || ''));
    if (r.ok && r.id) return db.update('Notification', log.id, { status: 'relayed', channel: 'agent', relayId: String(r.id), relayedAt: nowMs, error: '' });
    agentError = r.error || 'le relais de l’agent n’a pas pris le message';
  }
  return byEmail(db, channels, log, settings, agentError, nowMs);
}

// Sends one message (agent first, the backup e-mail only if the agent fails) and returns its log. A note can follow
// the message on one channel only: on WhatsApp, how to answer the agent (« répondez OK »); by e-mail, where to do
// it in the admin, since answering an e-mail changes nothing.
async function notify(db, channels, { kind, refId, subject, body, agentNote, emailNote }, nowMs) {
  const log = await db.create('Notification', {
    kind, refId: String(refId || ''), subject: String(subject).slice(0, 200), body: String(body).slice(0, 4000),
    agentNote: agentNote ? String(agentNote).slice(0, 600) : undefined, emailNote: emailNote ? String(emailNote).slice(0, 600) : undefined,
    status: 'sending', createdAt: nowMs, tries: 1
  });
  return deliver(db, channels, log, nowMs);
}

// Asks the relay which of the messages handed to the agent went out on WhatsApp; those are marked sent. With
// `fallback` (the watchdog), a message with no word after CONFIRM_MS (UNREACHABLE_MS when the relay can't be asked)
// goes to the backup e-mail instead, once. The admin asks without it, only to show what went out.
async function confirmRelayed(db, channels, nowMs, { fallback = false } = {}) {
  const waiting = await db.list('Notification', { status: 'relayed' });
  if (!waiting.length) return [];
  const asked = channels.relay
    ? await attempt(() => channels.relay.status(waiting.map(n => n.relayId).filter(Boolean)))
    : { ok: false, error: 'agent pas encore branché' };
  if (asked.ok && (!asked.status || typeof asked.status !== 'object')) Object.assign(asked, { ok: false, error: 'réponse du relais illisible' });
  const done = [];
  for (const log of waiting) {
    const state = asked.ok ? asked.status[log.relayId] : null;
    if (state === 'sent') { done.push(await db.update('Notification', log.id, { status: 'sent', sentAt: log.relayedAt || nowMs, error: '' })); continue; }
    if (!fallback) continue;
    const ageMs = nowMs - (log.relayedAt || log.createdAt || 0), minutes = Math.round(ageMs / 60000);
    if (ageMs < (asked.ok ? CONFIRM_MS : UNREACHABLE_MS)) continue;
    // Claimed first, so two watchdog runs never e-mail the same message twice.
    const claimed = await db.updateWhere('Notification', { id: log.id, status: 'relayed' }, { status: 'sending' });
    if (!claimed) continue;
    const why = asked.ok
      ? 'l’agent ne l’a pas envoyé sur WhatsApp (' + (state || 'inconnu') + ' après ' + minutes + ' min)'
      : 'relais injoignable depuis ' + minutes + ' min : ' + (asked.error || 'erreur');
    done.push(await byEmail(db, channels, log, await settingsOf(db), why, nowMs));
  }
  return done;
}

// Run every few minutes by a scheduled workflow: a message still "sending" after 10 minutes was cut short, so it is
// sent again, through the agent first, as always; one the agent already had goes to the e-mail, so it never reaches
// her WhatsApp twice. After three tries it is left for the admin to see.
async function retryStale(db, channels, nowMs) {
  const stale = (await db.list('Notification', { status: 'sending' }))
    .filter(n => nowMs - (n.createdAt || 0) > STALE_MS);
  const done = [];
  for (const log of stale) {
    if ((log.tries || 1) >= MAX_TRIES) { done.push(await db.update('Notification', log.id, { status: 'failed', error: (log.error ? log.error + ' · ' : '') + 'abandonné après 3 essais' })); continue; }
    const claimed = await db.updateWhere('Notification', { id: log.id, status: 'sending', tries: log.tries || 1 }, { tries: (log.tries || 1) + 1 });
    if (!claimed) continue; // another run took it
    const again = Object.assign({}, log, { tries: (log.tries || 1) + 1 });
    done.push(await (log.relayId
      ? byEmail(db, channels, again, await settingsOf(db), 'coupé pendant le passage à l’e-mail de secours', nowMs)
      : deliver(db, channels, again, nowMs)));
  }
  return done;
}

// The text Rayda reads on WhatsApp: the subject, then the body, without saying the first line twice (an order's
// body already starts with « Nouvelle commande IS-… »). The relay adds the note under it.
function agentText(log) {
  const subject = String(log.subject || '').trim(), body = String(log.body || '').trim();
  return !subject || body.startsWith(subject) ? body : subject + '\n\n' + body;
}

return { notify, confirmRelayed, retryStale, agentText };
})();

__mods["base44/server/admin.js"] = (() => {
// Rayda's admin on the server: orders, stock, added pieces, packs, promo codes, the shop's settings, the coaching
// agenda and the courses. The function checks her Base44 login (role admin) before anything here runs; this file
// only reads and writes the records, over the same `db` interface as the shop and the coaching:
//   list · get · create · update · updateWhere · remove(entity, id)
const { setOrderStatus } = __mods["base44/server/shop.js"];
const { cancel: cancelBooking, confirmWeek } = __mods["base44/server/coaching.js"];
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
async function setStock(db, productId, stock, soldOut) {
  const rows = await db.list('StockItem', { productId });
  const count = whole(stock);
  const reserved = rows[0]?.reserved || 0;
  const data = count == null ? { productId, soldOut: !!soldOut } : { productId, stock: count, reserved, soldOut: !!soldOut };
  // Base44 can't blank a number, so a piece going back to "not counted" gets a fresh row.
  if (rows.length && count == null && rows[0].stock != null) { for (const r of rows) await db.remove('StockItem', r.id); return db.create('StockItem', data); }
  return rows.length ? db.update('StockItem', rows[0].id, data) : db.create('StockItem', data);
}

// Only what the coaching pages read; anything else sent is ignored.
const COACHING_FIELDS = ['sessions', 'weekly', 'exceptions', 'stepMinutes', 'bufferMinutes', 'minNoticeHours', 'horizonDays', 'holdMinutes', 'confirmWeeks'];

async function handle(db, input, nowMs, deps = {}) {
  switch (input.action) {
    /* ---------------- orders */
    case 'orders': return { ok: true, orders: (await db.list('Order')).sort(newest) };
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
      const type = input.type === 'amount' ? 'amount' : 'percent';
      const value = amount(input.value), limit = whole(input.limit);
      if (!code || !value || (type === 'percent' && value > 100) || !limit) return fail('fields');
      if ((await db.list('PromoCode')).some(p => String(p.code).toUpperCase() === code)) return fail('exists');
      return { ok: true, promo: await db.create('PromoCode', { code, type, value, limit, used: 0, active: true }) };
    }
    case 'promoActive': return { ok: true, promo: await db.update('PromoCode', String(input.id || ''), { active: !!input.active }) };
    case 'removePromo': await db.remove('PromoCode', String(input.id || '')); return { ok: true };

    /* ---------------- the shop's settings and the messages to Rayda */
    case 'settings': {
      const s = (await first(db, 'ShopSettings')) || {};
      return { ok: true, settings: { deliveryFee: s.deliveryFee ?? 7, backupEmail: s.backupEmail || '', notifyAgent: s.notifyAgent !== false }, agentReady: !!deps.agentReady };
    }
    case 'saveSettings': {
      const data = {};
      if ('deliveryFee' in input) { const fee = amount(input.deliveryFee); if (fee == null) return fail('deliveryFee'); data.deliveryFee = fee; }
      if ('backupEmail' in input) { const email = text(input.backupEmail, 200).toLowerCase(); if (email && !isEmail(email)) return fail('backupEmail'); data.backupEmail = email; }
      if ('notifyAgent' in input) data.notifyAgent = !!input.notifyAgent;
      const saved = await saveOne(db, 'ShopSettings', data);
      return { ok: true, settings: { deliveryFee: saved.deliveryFee ?? 7, backupEmail: saved.backupEmail || '', notifyAgent: saved.notifyAgent !== false } };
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
      return { ok: true, settings: settings || {}, bookings };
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
    case 'removeCourse': {
      for (const r of await db.list('Course', { courseId: text(input.courseId, 80) })) await db.remove('Course', r.id);
      return { ok: true };
    }
    default: return fail('action');
  }
}

return { setStock, handle };
})();

__mods["base44/server/stats.js"] = (() => {
// The site's numbers for Rayda: visits (counted once per browser session by the pages), and each week's orders, best
// sellers, promo codes and coaching sessions, for her Saturday message. Over the same `db` interface as the shop.
const { tunisNow, addDays } = __mods["src/coaching-core.js"];
const SOURCES = [
  ['Instagram', /(^|\.)instagram\.com$/],
  ['Facebook', /(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/],
  ['TikTok', /(^|\.)tiktok\.com$/],
  ['Google', /(^|\.)google\.[a-z.]+$/],
  ['WhatsApp', /(^|\.)(whatsapp\.com|wa\.me)$/]
];

// Where a visit came from, by the page that sent it: a known network, « direct » (typed, a bookmark, an app that sends
// no address, or the site itself), or « autre ».
function sourceOf(referrer, ownHost) {
  let host = '';
  try { host = new URL(String(referrer || '')).hostname.toLowerCase(); } catch { host = ''; }
  if (!host || host === String(ownHost || '').toLowerCase()) return 'direct';
  for (const [name, test] of SOURCES) if (test.test(host)) return name;
  return 'autre';
}

// The most visits counted in one day: far above the shop's real days, it bounds what calls made outside the site could
// add. Past it, nothing more is counted that day, and the day is marked so the report says its number isn't reliable.
const MAX_VISITS_A_DAY = 5000;

// One more visit today (Tunis time). Each write holds only if the count read is still there, so two visits at the same
// moment are both counted; two first visits of a day can make two rows, which the report adds up.
async function recordVisit(db, { first, referrer, host }, nowMs) {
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
async function numbers(db, from, to) {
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
function reportLines(n) {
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
function lastWeek(nowMs) {
  const today = tunisNow(nowMs).date;
  return { from: addDays(today, -7), to: addDays(today, -1) };
}

return { sourceOf, MAX_VISITS_A_DAY, recordVisit, numbers, reportLines, lastWeek };
})();

__mods["base44/server/assistant.js"] = (() => {
// Rayda's agent at work on the site. Her Superagent calls the « assistant » function with one of these actions when she
// answers it on WhatsApp: « OK » to an order, a new stock count, a promo code, her hours for next week, the week's
// numbers. Every answer carries `say`: what to tell her, in French, word for word. The function lets only Rayda (an
// admin of the app) in. Over the same `db` interface as the shop and the coaching.
const { allProducts, setOrderStatus, LOW_STOCK } = __mods["base44/server/shop.js"];
const { setStock, handle: adminHandle } = __mods["base44/server/admin.js"];
const { confirmWeek } = __mods["base44/server/coaching.js"];
const { numbers, reportLines, lastWeek } = __mods["base44/server/stats.js"];
const { stockFor } = __mods["src/shop-core.js"];
const { tunisNow, addDays, weekOf, rangesFor, fromMinutes } = __mods["src/coaching-core.js"];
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

const ACTIONS = ['help', 'pending', 'orders', 'confirm', 'cancel', 'delivered', 'stock', 'setStock', 'addStock', 'soldOut', 'promos', 'createPromo', 'promoActive', 'week', 'setWeek', 'report'];

async function handle(db, catalog, input, nowMs) {
  const action = String(input.action || '');
  const [orders, custom, stockRows] = await Promise.all([db.list('Order'), db.list('CustomProduct'), db.list('StockItem')]);
  const products = allProducts(catalog, custom.filter(p => p.active !== false));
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
      return say(true, 'Je peux : confirmer, annuler ou marquer livrée une commande ; changer le stock d’une pièce ; créer ou arrêter un code promo ; mettre en ligne vos horaires de coaching de la semaine ; donner les chiffres de la semaine.', {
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
    case 'createPromo': {
      const r = await adminHandle(db, { action: 'addPromo', code: input.code, type: input.type === 'amount' ? 'amount' : 'percent', value: input.value, limit: input.limit ?? 100 }, nowMs);
      if (!r.ok) return say(false, r.reason === 'exists' ? 'Le code « ' + String(input.code || '').toUpperCase() + ' » existe déjà.' : 'Il me faut le code, la réduction (en % jusqu’à 100, ou en TND) et le nombre d’utilisations.', { reason: r.reason });
      const p = r.promo;
      return say(true, 'Code ' + p.code + ' créé : ' + (p.type === 'amount' ? '−' + tnd(p.value) : '−' + p.value + ' %') + ' sur les pièces (pas sur la livraison), ' + p.limit + ' utilisations. Il marche dès maintenant sur le site.', { code: p.code });
    }
    case 'promoActive': {
      const code = String(input.code || '').trim().toUpperCase();
      const promo = (await db.list('PromoCode')).find(p => String(p.code).toUpperCase() === code);
      if (!promo) return say(false, 'Je ne trouve pas le code « ' + code + ' ».', { reason: 'missing' });
      await db.update('PromoCode', promo.id, { active: input.active !== false });
      return say(true, 'Code ' + promo.code + (input.active !== false ? ' remis en marche.' : ' arrêté : le site le refuse désormais.'), { code: promo.code });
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


return { ACTIONS, handle };
})();

const CATALOG = [{"id":"bracelet-bazi","name":"Bracelet BaZi sur mesure","custom":true,"price":{"min":180,"max":180,"currency":"TND","confirmationRequired":false},"options":{"variant":["Composition sur mesure"]},"availability":"made-to-order"},{"id":"collier-bazi","name":"Collier BaZi complet","custom":true,"price":{"min":320,"max":320,"currency":"TND","confirmationRequired":false},"options":{"variant":["Composition sur mesure"]},"availability":"made-to-order"},{"id":"bracelet-amour","name":"Bracelet Énergie Amour","custom":false,"price":{"min":100,"max":100,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-pierre","name":"Porte-clés Pierre","custom":true,"price":{"min":200,"max":200,"currency":"TND","confirmationRequired":false},"options":{},"availability":"made-to-order"},{"id":"portefeuille-hafidha","name":"Portefeuille Hafidha El Mel","custom":true,"price":{"min":120,"max":120,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"carte-million-dollar","name":"Carte Million Dollar dorée","custom":false,"price":{"min":45,"max":50,"currency":"TND","confirmationRequired":false},"variantPrices":{"Petite · 16 × 5,5 cm":45,"Grande · 19 × 6 cm":50},"options":{"variant":["Petite · 16 × 5,5 cm","Grande · 19 × 6 cm"]},"availability":"quote"},{"id":"billet-cash","name":"Le Cash","custom":false,"price":{"min":20,"max":20,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"decor-abondance","name":"Décor Abondance doré","custom":false,"price":{"min":60,"max":60,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"cle-de-vie","name":"Clé de Vie dorée · Ankh","custom":false,"price":{"min":70,"max":70,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"fleur-de-vie","name":"Décor Fleur de Vie dorée","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"pendentif-voiture-fleur","name":"Pendentif voiture · Fleur de Vie","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"pendentif-voiture-ankh","name":"Pendentif voiture · Clé de Vie","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"livre-tajalliyati-2027","name":"Livre « Tajalliyati 2027 »","custom":false,"price":{"min":60,"max":60,"currency":"TND","confirmationRequired":false},"formatPrices":{"PDF":null},"options":{"format":["Livre imprimé","PDF"]},"availability":"quote"},{"id":"livre-excellence","name":"Livre « Votre excellence est votre choix »","custom":false,"student":true,"price":{"min":35,"max":45,"currency":"TND","confirmationRequired":false},"variantPrices":{"Primaire":35,"Collège et lycée":42,"Baccalauréat":45},"formatPrices":{"PDF":null},"options":{"variant":["Primaire","Collège et lycée","Baccalauréat"],"format":["Livre imprimé","PDF"]},"availability":"quote"},{"id":"accessoires-apprentissage","name":"Accessoires Énergie d’apprentissage","custom":true,"price":{"min":100,"max":130,"currency":"TND","confirmationRequired":false},"variantPrices":{"Bracelet":100,"Collier sur cordon":100,"Collier sur chaîne dorée":130},"options":{"variant":["Bracelet","Collier sur cordon","Collier sur chaîne dorée"]},"availability":"made-to-order"},{"id":"bouteille-verre","name":"Bouteille d’eau en verre","custom":false,"price":{"min":55,"max":55,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"collier-cle","name":"Collier Clé","custom":false,"price":{"min":45,"max":55,"currency":"TND","confirmationRequired":false},"variantPrices":{"Collier standard":45,"Collier long":55},"options":{"variant":["Collier standard","Collier long"]},"availability":"quote"},{"id":"pieces-feng-shui","name":"Pièces chinoises Feng Shui","custom":false,"price":{"min":45,"max":45,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"grenouille-fortune","name":"Grenouille de la fortune","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"trophee-amour","name":"Trophée d’Amour","custom":false,"price":{"min":115,"max":115,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"bouteille-amour","name":"Bouteille de l’Amour","custom":false,"price":{"min":55,"max":55,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-amour","name":"Porte-clés Amour","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-chance","name":"Porte-clés Chance","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-voyage","name":"Porte-clés Voyage","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-protection","name":"Porte-clés Protection","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"}];

// ---- Base44 glue, shared by every function
// The `db` interface the rules expect, on Base44's entities with the service role (the functions check who may do
// what themselves). updateWhere uses updateMany with the conditions that must still hold, and counts what changed.
// Base44's updateMany takes update operators ({ $set: ... }) and answers { success, updated, has_more }.
const { shop, coaching, payments, notify, admin, stats, assistant } = {
  shop: __mods['base44/server/shop.js'], coaching: __mods['base44/server/coaching.js'], payments: __mods['base44/server/payments.js'],
  notify: __mods['base44/server/notify.js'], admin: __mods['base44/server/admin.js'], stats: __mods['base44/server/stats.js'],
  assistant: __mods['base44/server/assistant.js']
};
function makeDb(base44) {
  const E = name => base44.asServiceRole.entities[name];
  const changedCount = r => Number(r?.updated ?? r?.modified ?? r?.modifiedCount ?? r?.count ?? (Array.isArray(r) ? r.length : 0));
  return {
    list: (name, filter) => E(name).filter(filter || {}, undefined, 1000),
    get: async (name, id) => { try { return await E(name).get(id); } catch { return null; } },
    create: (name, data) => E(name).create(data),
    update: (name, id, data) => E(name).update(id, data),
    updateWhere: async (name, conditions, data) => changedCount(await E(name).updateMany(conditions, { $set: data })),
    remove: (name, id) => E(name).delete(id)
  };
}
const json = (body, status = 200) => Response.json(body, { status });
async function readBody(req) { try { return await req.json(); } catch { return {}; } }
// Who is calling: Rayda's Base44 login travels with the admin's requests (Authorization: Bearer …).
async function currentUser(base44) { try { return await base44.auth.me(); } catch { return null; } }
async function isAdmin(base44) { return (await currentUser(base44))?.role === 'admin'; }
// A secret's value. Base44 wants every secret the code reads registered in the app, even one that comes later (the
// Konnect keys): until the real value exists, the secret holds the placeholder « en-attente », which counts as not set.
const PLACEHOLDER = /^(en[-\s]?attente|pending)?$/i;
function secret(name) { const value = String(secrets.get(name) ?? '').trim(); return PLACEHOLDER.test(value) ? '' : value; }
// A turn taken on a settings record (this week's message, the watchdog's run): `field` moves from the value read to
// `next` only if no one changed it in between, so of two calls at the same moment only one goes on. A record without
// the field gets its empty value first, so the condition always has a value to compare.
async function takeTurn(db, table, row, field, empty, next) {
  let seen = row[field];
  if (seen === undefined || seen === null) { await db.update(table, row.id, { [field]: empty }); seen = empty; }
  return (await db.updateWhere(table, { id: row.id, [field]: seen }, { [field]: next })) > 0;
}

// Work that goes on after the answer is sent (telling Rayda), so the client never waits for it.
async function later(promise) {
  const guarded = promise.catch(error => console.log('background work failed', error?.message));
  if (typeof waitUntil === 'function') { waitUntil(guarded); return; }
  await guarded;
}

// How messages reach Rayda (base44/server/notify.js decides which, and logs each one):
// - the agent: her Superagent's relay, a function in the agent's own space. It takes { token, body, agentNote } and
//   answers { ok: true, id }; a workflow there writes the text and the note to her on WhatsApp, then marks it sent.
//   { token, action: 'status', ids } answers { ok: true, status: { [id]: 'sent' | 'pending' | 'unknown' } }.
//   It is on once two secrets exist: RELAIS_URL (the relay's address) and RELAIS_TOKEN (the code the site and the
//   agent share). (The agent can't start a WhatsApp message from a chat, only from a workflow: hence the relay.)
// - the backup e-mail: Base44's own e-mail, to ShopSettings.backupEmail, only when the agent fails.
function relayChannel() {
  const url = secret('RELAIS_URL'), token = secret('RELAIS_TOKEN');
  if (!url || !token) return null;
  async function call(payload) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ token }, payload)),
      signal: AbortSignal.timeout(30000)
    });
    const r = await res.json().catch(() => ({}));
    const why = 'relais ' + res.status + (r?.error ? ' : ' + String(typeof r.error === 'string' ? r.error : JSON.stringify(r.error)).slice(0, 120) : '');
    return { ok: res.ok && r?.ok === true, r, why };
  }
  return {
    async send(text, note) {
      const { ok, r, why } = await call({ body: text, agentNote: note || '' });
      return ok && r.id ? { ok: true, id: String(r.id) } : { ok: false, error: why };
    },
    async status(ids) {
      const { ok, r, why } = await call({ action: 'status', ids });
      return ok ? { ok: true, status: r.status } : { ok: false, error: why };
    }
  };
}
// Base44's e-mail reads its body as HTML, and a message carries what visitors typed (names, addresses, notes): every
// character that means something in HTML is written out as text, and each line ends with a line break. Nothing a
// visitor types can become a link, an image or a fake line in Rayda's e-mail.
const asHtml = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/\r?\n/g, '<br>\n');
function channels(base44) {
  return {
    relay: relayChannel(),
    email: { async send(to, subject, body) { await base44.asServiceRole.integrations.Core.SendEmail({ to, subject: String(subject ?? '').replace(/[\r\n]+/g, ' '), body: asHtml(body) }); return { ok: true }; } }
  };
}
// Tells Rayda (agent first, backup e-mail only if the agent fails) and returns the message's log.
function notifyRayda(base44, db, payload) { return notify.notify(db, channels(base44), payload, Date.now()); }
// The site's own address, for links in messages and Konnect's return pages (SITE_URL once a domain is chosen).
const siteOrigin = req => (secret('SITE_URL') || new URL(req.url).origin).replace(/\/$/, '');
// What Rayda reads under each kind of message, by channel: on WhatsApp how to answer her agent, by e-mail where to
// do it in the admin.
const NOTES = {
  order: origin => ({
    agentNote: 'Pour confirmer cette commande, répondez à ce message : OK. Pour l’annuler : ANNULER.',
    emailNote: 'Confirmez-la dans l’espace admin (Commandes, statut « Confirmée ») : ' + origin + '/admin/orders/ — le stock baisse à la confirmation.'
  }),
  stock: origin => ({
    agentNote: 'Répondez avec le nombre à ajouter (par exemple « +5 »), ou « non » pour laisser ainsi.',
    emailNote: 'Changez le stock dans l’espace admin : ' + origin + '/admin/products/'
  })
};
// Pieces left at 2 or fewer after a confirmation made in the admin: Rayda is asked whether she has more.
function lowStockMessage(low) {
  const lines = low.map(l => l.stock === 0
    ? '« ' + l.name + ' » est à 0 : le site l’affiche « Indisponible ».'
    : 'Il ne reste que ' + l.stock + ' « ' + l.name + ' » en stock.');
  return { kind: 'stock', refId: low.map(l => l.productId).join(','), subject: low.length === 1 ? 'Stock bas : ' + low[0].name : 'Stock bas : ' + low.length + ' pièces', body: lines.concat('En avez-vous d’autres ? À 0, le site affiche la pièce « Indisponible ».').join('\n') };
}

// Two keys compared in a time that doesn't depend on where they differ.
function sameKey(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Konnect signs nothing it sends, so the webhook address given to it carries a key of ours, checked on every call
// (Base44's advice for such providers). It is drawn from the Konnect API key, so it needs no secret of its own and
// changes with it; without real Konnect keys there is no key, and the webhook refuses every call.
async function konnectWebhookKey() {
  const apiKey = secret('KONNECT_API_KEY');
  if (!apiKey) return '';
  const enc = new TextEncoder();
  const hmac = await crypto.subtle.importKey('raw', enc.encode(apiKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', hmac, enc.encode('issolatej · webhook Konnect')));
  return Array.from(mac, b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

// The payment provider: Konnect once its real keys replace « en-attente » in the secrets, else the site's demo step.
function paymentProvider(origin) {
  const apiKey = secret('KONNECT_API_KEY'), walletId = secret('KONNECT_WALLET_ID');
  if (apiKey && walletId) return payments.konnect({ apiUrl: secret('KONNECT_API_URL') || 'https://api.konnect.network/api/v2', apiKey, walletId });
  return payments.demoPayment(origin);
}

// ---- « coaching »: POST { action, ... }
//   public: agenda · availability { minutes, date? } · hold { minutes, date, start, client, lang } · status { id }
//           cancel { id, key } (a hold still being paid) · confirmDemo { id, key } (only while the demo payment stands
//           in for Konnect). `key` is the one the hold answered with: only the browser that held the time has it.
//   Rayda only: cancelBooking { id } · confirmWeek { week, days }
const dayMonth = date => String(date).slice(8) + '/' + String(date).slice(5, 7);
const sessionLabel = b => 'Séance de ' + (Number(b.minutes) === 60 ? '1 h' : b.minutes + ' min') + ' le ' + dayMonth(b.date) + ' à ' + b.start + ' (heure de Tunis)';
function bookingMessage(b, paid) {
  return [sessionLabel(b), paid,
    'Cliente / client : ' + (b.client?.name || '') + ' · ' + (b.client?.phone || '') + (b.client?.email ? ' · ' + b.client.email : ''),
    b.client?.note ? 'Note : ' + b.client.note : ''].filter(Boolean).join('\n');
}
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  const now = Date.now();
  // The site's address, for Konnect's return pages and webhook (SITE_URL, once a domain is chosen).
  const origin = siteOrigin(req);
  try {
    switch (input.action) {
      // Which payment is on travels with the agenda: the page says « aperçu » while it is the demo step.
      case 'agenda': return json(Object.assign(await coaching.agenda(db, now), { payment: paymentProvider(origin).name }));
      case 'availability': return json(await coaching.availability(db, { minutes: Number(input.minutes) || 60, date: input.date }, now));
      case 'status': return json(await coaching.status(db, String(input.id || ''), now));
      case 'cancel': {
        const r = await coaching.cancel(db, String(input.id || ''), 'client', now, input.key);
        return json(r, r.reason === 'key' ? 403 : 200);
      }
      case 'hold': {
        const client = input.client || {};
        if (!String(client.name || '').trim() || String(client.phone || '').replace(/\D/g, '').length < 8) return json({ ok: false, reason: 'client' }, 400);
        const clean = (v, max) => String(v ?? '').trim().slice(0, max);
        const r = await coaching.hold(db, { minutes: Number(input.minutes), date: String(input.date), start: String(input.start), client: { name: clean(client.name, 120), phone: clean(client.phone, 40), email: clean(client.email, 200), note: clean(client.note, 600) }, lang: input.lang === 'ar' ? 'ar' : 'fr' }, now, () => crypto.randomUUID());
        if (!r.ok) return json(r, 409);
        const b = r.booking;
        const provider = paymentProvider(origin);
        const page = origin + (b.lang === 'ar' ? '/ar' : '') + '/coaching/confirmation/?r=' + encodeURIComponent(b.id);
        const pay = await provider.create({
          amount: b.price, orderId: b.id, description: 'Coaching avec Rayda, ' + b.minutes + ' min, ' + b.date + ' à ' + b.start,
          client: b.client, webhookUrl: origin + '/functions/konnectWebhook?k=' + await konnectWebhookKey(), successUrl: page, failUrl: page, lifespanMinutes: 15
        });
        // The demo step is the site's own page, in the client's language (an address on the same site).
        const payUrl = provider.name === 'demo' ? (b.lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(b.id) : pay.payUrl;
        await db.update('CoachingBooking', b.id, { payment: { provider: provider.name, ref: pay.ref, amount: b.price ?? 0, payUrl } });
        return json({ ok: true, booking: { id: b.id, status: 'pending', date: b.date, start: b.start, end: b.end, minutes: b.minutes, price: b.price ?? null, holdUntil: b.holdUntil, startMs: b.startMs, endMs: b.endMs }, payUrl, provider: provider.name, key: b.holdKey });
      }
      // Until Konnect approves the account, the site's demo step "pays": the session is booked and Rayda is told it
      // was not paid. Refused as soon as Konnect's keys are saved.
      case 'confirmDemo': {
        if (paymentProvider(origin).name !== 'demo') return json({ ok: false, reason: 'live' }, 403);
        const id = String(input.id || '');
        const booking = await db.get('CoachingBooking', id);
        if (!booking) return json({ ok: false, reason: 'missing' }, 404);
        if (!coaching.holdKeyMatches(booking, input.key)) return json({ ok: false, reason: 'key' }, 403);
        const r = await coaching.confirm(db, id, { provider: 'demo', ref: 'DEMO-' + now.toString(36).toUpperCase(), amount: 0 }, now);
        if (r.ok && r.newlyConfirmed) {
          await later(notifyRayda(base44, db, { kind: 'booking', refId: id, subject: 'Séance réservée (aperçu, non payée) : ' + dayMonth(booking.date) + ' à ' + booking.start, body: bookingMessage(r.booking, 'Aperçu : le paiement en ligne n’est pas encore branché, rien n’a été encaissé.') }));
        }
        return json({ ok: r.ok, reason: r.reason }, r.ok ? 200 : 409);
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
