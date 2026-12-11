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
// Stock for one product. A product with no stock entry, or a stock left empty (null), is not counted: it stays
// available, like every piece today and every piece made to order. Rayda counts a piece by typing a number in the admin.
function stockFor(productId, stockMap) {
  const entry = (stockMap || {})[productId];
  const tracked = !!entry && entry.stock != null;
  const left = tracked ? Math.max(0, Math.floor(Number(entry.stock) || 0)) : null;
  const soldOut = !!(entry && entry.soldOut) || (tracked && left === 0);
  return { tracked, left, soldOut };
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

// How each counted product's stock moves: an order takes pieces, a cancelled order gives them back.
// Products not counted don't move. sign is -1 to take and +1 to give back.
function stockMoves(items, stockMap, sign) {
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
const CANCELLED = 'Annulée';
function stockEffect(fromStatus, toStatus) {
  if (fromStatus === toStatus) return 0;
  if (toStatus === CANCELLED) return +1;
  if (fromStatus === CANCELLED) return -1;
  return 0;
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

return { stockFor, quantities, stockProblems, stockMoves, CANCELLED, stockEffect, findPromo, discountFor, quoteOrder };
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

// The time each paid or being-paid session keeps out of the agenda, pause included.
function busyTimes(bookings, nowMs, bufferMinutes, exceptId) {
  return (bookings || []).filter(b => b.id !== exceptId && takesTime(b, nowMs))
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
const { quoteOrder, stockMoves, stockEffect, stockProblems, CANCELLED } = __mods["src/shop-core.js"];
const { DELIVERY_FEE } = __mods["src/commerce-core.js"];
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
async function publicState(db) {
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
async function setOrderStatus(db, orderId, status) {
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
  if (order.email) lines.push('E-mail (PDF) : ' + order.email);
  if (order.goals) lines.push('Objectifs : à lire dans l’espace admin');
  lines.push('Langue : ' + (order.lang === 'ar' ? 'arabe' : 'français'));
  return lines.join('\n');
}

return { publicState, allProducts, quote, clientProblems, orderNumber, createOrder, setOrderStatus, orderMessage };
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
async function hold(db, request, nowMs, newId) {
  const settings = await settingsOf(db);
  const existing = await bookingsOn(db, [request.date]);
  const result = createHold(settings, existing, request, nowMs, newId());
  if (!result.ok) return result;
  const { id: _draftId, ...draft } = result.booking;
  const saved = await db.create('CoachingBooking', draft);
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

// The client gives up on paying (only a hold), or Rayda cancels from the admin (any booking).
async function cancel(db, bookingId, by, nowMs) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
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

return { availability, hold, confirm, cancel, status, publicSettings, agenda, confirmWeek, weekSummary };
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

// The payment reference in Konnect's webhook call. Its docs say the webhook is a GET to our URL; the parameter's
// name is checked against the sandbox before going live, so the usual spellings are all accepted.
function webhookRef(url) {
  const params = new URL(url).searchParams;
  return params.get('payment_ref') || params.get('paymentRef') || params.get('payment_id') || params.get('ref') || '';
}

return { konnect, demoPayment, webhookRef };
})();

__mods["base44/server/notify.js"] = (() => {
// Telling Rayda: a new order, a booked session, the weekly question about her hours.
// First through her agent, which writes to her on WhatsApp. The backup e-mail (ShopSettings.backupEmail) gets the
// message only when the agent can't take it: not set up yet, switched off, out of credits, an error, or no
// confirmation that it went out. Never both.
// Every message is logged in Notification, so the admin shows what went where. A message whose sending was cut
// short (the function stopped half-way) is picked up again by the watchdog.
//
// The channels come from the function's glue (base44/functions-src/_adapter.js):
//   agent: { send(text) } → { ok, error? }   (absent until its keys are saved as secrets)
//   email: { send(to, subject, body) } → { ok, error? }

const STALE_MS = 10 * 60000;
const MAX_TRIES = 3;

async function attempt(fn) {
  try { const r = await fn(); return r && typeof r === 'object' ? r : { ok: !!r }; }
  catch (error) { return { ok: false, error: String(error?.message || error).slice(0, 300) }; }
}

async function deliver(db, channels, log, nowMs) {
  const settings = (await db.list('ShopSettings'))[0] || {};
  let agentError = !channels.agent ? 'agent pas encore branché' : settings.notifyAgent === false ? 'agent désactivé' : '';
  if (!agentError) {
    await db.update('Notification', log.id, { agentTriedAt: nowMs });
    const r = await attempt(() => channels.agent.send(agentText(log)));
    if (r.ok) return db.update('Notification', log.id, { status: 'sent', channel: 'agent', sentAt: nowMs, error: '' });
    agentError = r.error || 'erreur de l’agent';
  }
  const to = String(settings.backupEmail || '').trim();
  if (!to) return db.update('Notification', log.id, { status: 'failed', channel: 'none', error: agentError + ' · aucun e-mail de secours' });
  const r = await attempt(() => channels.email.send(to, log.subject, log.body));
  return db.update('Notification', log.id, r.ok
    ? { status: 'sent', channel: 'email', sentAt: nowMs, error: agentError }
    : { status: 'failed', channel: 'email', error: agentError + ' · e-mail : ' + (r.error || 'erreur') });
}

// Sends one message (agent first, the backup e-mail only if the agent fails) and returns its log.
async function notify(db, channels, { kind, refId, subject, body }, nowMs) {
  const log = await db.create('Notification', {
    kind, refId: String(refId || ''), subject: String(subject).slice(0, 200), body: String(body).slice(0, 4000),
    status: 'sending', createdAt: nowMs, tries: 1
  });
  return deliver(db, channels, log, nowMs);
}

// Run every few minutes by a scheduled workflow: a message still "sending" after 10 minutes was cut short, so it is
// sent again, through the agent first, as always. After three tries it is left for the admin to see.
async function retryStale(db, channels, nowMs) {
  const stale = (await db.list('Notification', { status: 'sending' }))
    .filter(n => nowMs - (n.createdAt || 0) > STALE_MS);
  const done = [];
  for (const log of stale) {
    if ((log.tries || 1) >= MAX_TRIES) { done.push(await db.update('Notification', log.id, { status: 'failed', error: (log.error ? log.error + ' · ' : '') + 'abandonné après 3 essais' })); continue; }
    const claimed = await db.updateWhere('Notification', { id: log.id, status: 'sending', tries: log.tries || 1 }, { tries: (log.tries || 1) + 1 });
    if (!claimed) continue; // another run took it
    done.push(await deliver(db, channels, Object.assign({}, log, { tries: (log.tries || 1) + 1 }), nowMs));
  }
  return done;
}

// The text Rayda reads on WhatsApp: the subject, then the body, without saying the first line twice (an order's
// body already starts with « Nouvelle commande IS-… »).
function agentText(log) {
  const subject = String(log.subject || '').trim(), body = String(log.body || '').trim();
  return !subject || body.startsWith(subject) ? body : subject + '\n\n' + body;
}

// What the agent is asked to do with a message: pass it on to Rayda on WhatsApp, word for word, then confirm.
// Its answer must say ENVOYÉ, or the message counts as not delivered and goes to the backup e-mail.
function agentRequest(text) {
  return [
    'Envoie le message ci-dessous à Rayda sur WhatsApp (la discussion WhatsApp reliée à toi), mot pour mot, sans rien ajouter ni enlever.',
    'Quand il est parti, réponds seulement : ENVOYÉ. Si tu ne peux pas l’envoyer, réponds : ÉCHEC, puis la raison.',
    '',
    '-----',
    text
  ].join('\n');
}

// « ENVOYÉ » as a word of its own (not « envoyer »), with no « ÉCHEC » and no « pas envoyé » / « non envoyé ».
function agentDelivered(reply) {
  const s = String(reply || '').normalize('NFC');
  if (/[ÉE]CHEC/i.test(s)) return false;
  if (/\b(pas|non|jamais|impossible|aucun|rien)\b[^.!?\n]{0,40}envoy/i.test(s)) return false;
  return /(^|[^\p{L}])ENVOY[ÉE](?!\p{L})/iu.test(s);
}

// Base44 answers 429 when the agent is already taking another message (or after 20 messages in a minute): nothing
// ran, so the same message is tried again after these pauses before the backup e-mail takes over. Other errors
// go straight to the e-mail: after a 5xx or a timeout the agent may have sent it already, and trying again would
// risk a second WhatsApp message.
const AGENT_BUSY_WAITS_MS = [10000, 20000, 40000];

return { notify, retryStale, agentText, agentRequest, agentDelivered, AGENT_BUSY_WAITS_MS };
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

// The stock of one piece. No number means made to order (or not counted): that row keeps only « épuisé ».
async function setStock(db, productId, stock, soldOut) {
  const rows = await db.list('StockItem', { productId });
  const count = whole(stock);
  const data = count == null ? { productId, soldOut: !!soldOut } : { productId, stock: count, soldOut: !!soldOut || count === 0 };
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
    case 'orderStatus': return setOrderStatus(db, String(input.id || ''), input.status);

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
    case 'notifications': return { ok: true, notifications: (await db.list('Notification')).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 100) };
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

return { handle };
})();

const CATALOG = [{"id":"bracelet-bazi","name":"Bracelet BaZi sur mesure","custom":true,"price":{"min":140,"max":180,"currency":"TND","confirmationRequired":true},"options":{"variant":["Composition sur mesure"]},"availability":"made-to-order"},{"id":"collier-bazi","name":"Collier BaZi complet","custom":true,"price":{"min":320,"max":320,"currency":"TND","confirmationRequired":false},"options":{"variant":["Composition sur mesure"]},"availability":"made-to-order"},{"id":"bracelet-amour","name":"Bracelet Énergie Amour","custom":false,"price":{"min":100,"max":100,"currency":"TND","confirmationRequired":false},"variantPrices":{"Quartz rose uni · 100 TND":100,"Composition avec cœur · tarif à confirmer":null},"options":{"variant":["Quartz rose uni · 100 TND","Composition avec cœur · tarif à confirmer"]},"availability":"quote"},{"id":"porte-cles-pierre","name":"Porte-clés Pierre","custom":false,"price":null,"options":{},"availability":"quote"},{"id":"porte-cles-arbre-vie","name":"Porte-clés Arbre de Vie","custom":false,"price":null,"options":{},"availability":"quote"},{"id":"portefeuille-hafidha","name":"Portefeuille Hafidha El Mel","custom":true,"price":{"min":120,"max":120,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"carte-million-dollar","name":"Carte Million Dollar dorée","custom":false,"price":{"min":45,"max":50,"currency":"TND","confirmationRequired":false},"variantPrices":{"Petite · 16 × 5,5 cm":45,"Grande · 19 × 6 cm":50},"options":{"variant":["Petite · 16 × 5,5 cm","Grande · 19 × 6 cm"]},"availability":"quote"},{"id":"decor-abondance","name":"Décor Abondance doré","custom":false,"price":{"min":60,"max":60,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"cle-de-vie","name":"Clé de Vie dorée · Ankh","custom":false,"price":{"min":70,"max":70,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"fleur-de-vie","name":"Décor Fleur de Vie dorée","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"pendentif-voiture-fleur","name":"Pendentif voiture · Fleur de Vie","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"pendentif-voiture-ankh","name":"Pendentif voiture · Clé de Vie","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"livre-tajalliyati-2027","name":"Livre « Tajalliyati 2027 »","custom":false,"price":{"min":60,"max":60,"currency":"TND","confirmationRequired":false},"formatPrices":{"PDF":null},"options":{"format":["Livre imprimé","PDF"]},"availability":"quote"},{"id":"livre-excellence","name":"Livre « Votre excellence est votre choix »","custom":false,"price":{"min":35,"max":45,"currency":"TND","confirmationRequired":false},"variantPrices":{"Primaire":35,"Collège et lycée":42,"Baccalauréat":45},"formatPrices":{"PDF":null},"options":{"variant":["Primaire","Collège et lycée","Baccalauréat"],"format":["Livre imprimé","PDF"]},"availability":"quote"},{"id":"accessoires-apprentissage","name":"Accessoires Énergie d’apprentissage","custom":true,"price":{"min":100,"max":130,"currency":"TND","confirmationRequired":false},"variantPrices":{"Bracelet":100,"Collier sur cordon":100,"Collier sur chaîne dorée":130},"options":{"variant":["Bracelet","Collier sur cordon","Collier sur chaîne dorée"]},"availability":"made-to-order"},{"id":"bouteille-verre","name":"Bouteille d’eau en verre","custom":false,"price":{"min":55,"max":55,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"collier-cle","name":"Collier Clé","custom":false,"price":{"min":45,"max":55,"currency":"TND","confirmationRequired":false},"variantPrices":{"Collier standard":45,"Collier long":55},"options":{"variant":["Collier standard","Collier long"]},"availability":"quote"},{"id":"pieces-feng-shui","name":"Pièces chinoises Feng Shui","custom":false,"price":{"min":45,"max":45,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"grenouille-fortune","name":"Grenouille de la fortune","custom":false,"price":{"min":80,"max":80,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"trophee-amour","name":"Trophée d’Amour","custom":false,"price":{"min":115,"max":115,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"bouteille-amour","name":"Bouteille de l’Amour","custom":false,"price":{"min":55,"max":55,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-amour","name":"Porte-clés Amour","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-chance","name":"Porte-clés Chance","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-voyage","name":"Porte-clés Voyage","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"},{"id":"porte-cles-protection","name":"Porte-clés Protection","custom":false,"price":{"min":30,"max":30,"currency":"TND","confirmationRequired":false},"options":{},"availability":"quote"}];

// ---- Base44 glue, shared by every function
// The `db` interface the rules expect, on Base44's entities with the service role (the functions check who may do
// what themselves). updateWhere uses updateMany with the conditions that must still hold, and counts what changed.
// Base44's updateMany takes update operators ({ $set: ... }) and answers { success, updated, has_more }.
const { shop, coaching, payments, notify, admin } = {
  shop: __mods['base44/server/shop.js'], coaching: __mods['base44/server/coaching.js'], payments: __mods['base44/server/payments.js'],
  notify: __mods['base44/server/notify.js'], admin: __mods['base44/server/admin.js']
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

// Work that goes on after the answer is sent (telling Rayda), so the client never waits for it.
async function later(promise) {
  const guarded = promise.catch(error => console.log('background work failed', error?.message));
  if (typeof waitUntil === 'function') { waitUntil(guarded); return; }
  await guarded;
}

// How messages reach Rayda (base44/server/notify.js decides which, and logs each one):
// - the agent: her Superagent, through Base44's API, which passes the message on to her on WhatsApp and confirms.
//   It is on once two secrets exist: SUPERAGENT_ID and BASE44_API_TOKEN (a personal access token with full access,
//   made in the agent's Agent Settings › Developer). The messages go into the token owner's main conversation with
//   the agent, which Base44 creates on the first call; SUPERAGENT_CONVERSATION_ID can name another one.
//   Out of credits, Base44 answers 400 and the backup e-mail takes over.
// - the backup e-mail: Base44's own e-mail, to ShopSettings.backupEmail, only when the agent fails.
function agentChannel() {
  const agentId = secrets.get('SUPERAGENT_ID'), token = secrets.get('BASE44_API_TOKEN');
  if (!agentId || !token) return null;
  const base = 'https://app.base44.com/api/agents/' + encodeURIComponent(agentId) + '/conversations';
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  let conversationId = secrets.get('SUPERAGENT_CONVERSATION_ID') || '';
  // The main conversation: the same one on every call (Base44 returns it again rather than making a new one).
  async function conversation() {
    if (conversationId) return conversationId;
    const res = await fetch(base, { method: 'POST', headers, body: JSON.stringify({ metadata: { source: 'issolatej' } }), signal: AbortSignal.timeout(30000) });
    const r = await res.json().catch(() => ({}));
    if (!res.ok || !r.id) throw new Error('agent ' + res.status + ' (conversation)' + (r.detail ? ' : ' + String(typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail)).slice(0, 120) : ''));
    return (conversationId = r.id);
  }
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  return {
    async send(text) {
      const url = base + '/' + encodeURIComponent(await conversation()) + '/messages';
      for (let busy = 0; ; busy++) {
        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ content: notify.agentRequest(text) }),
          signal: AbortSignal.timeout(240000)
        });
        const reply = await res.json().catch(() => ({}));
        // Busy with another message, or 20 in a minute: nothing ran, so wait and try again.
        if (res.status === 429 && busy < notify.AGENT_BUSY_WAITS_MS.length) { await pause(notify.AGENT_BUSY_WAITS_MS[busy]); continue; }
        if (!res.ok) {
          const why = reply?.detail || reply?.error?.message || reply?.error || reply?.message;
          return { ok: false, error: 'agent ' + res.status + (why ? ' : ' + (typeof why === 'string' ? why : JSON.stringify(why)).slice(0, 160) : '') };
        }
        return notify.agentDelivered(reply.content) ? { ok: true } : { ok: false, error: 'l’agent n’a pas confirmé l’envoi : ' + String(reply.content || '').slice(0, 160) };
      }
    }
  };
}
function channels(base44) {
  return {
    agent: agentChannel(),
    email: { async send(to, subject, body) { await base44.asServiceRole.integrations.Core.SendEmail({ to, subject, body }); return { ok: true }; } }
  };
}
// Tells Rayda (agent first, backup e-mail only if the agent fails) and returns the message's log.
function notifyRayda(base44, db, payload) { return notify.notify(db, channels(base44), payload, Date.now()); }

// The payment provider: Konnect once its keys are saved as secrets, else the site's demo step.
function paymentProvider(origin) {
  const apiKey = secrets.get('KONNECT_API_KEY'), walletId = secrets.get('KONNECT_WALLET_ID');
  if (apiKey && walletId) return payments.konnect({ apiUrl: secrets.get('KONNECT_API_URL') || 'https://api.konnect.network/api/v2', apiKey, walletId });
  return payments.demoPayment(origin);
}

// ---- « coaching »: POST { action, ... }
//   public: agenda · availability { minutes, date? } · hold { minutes, date, start, client, lang } · status { id }
//           cancel { id } (a hold still being paid) · confirmDemo { id } (only while the demo payment stands in for Konnect)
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
  const origin = (secrets.get('SITE_URL') || new URL(req.url).origin).replace(/\/$/, '');
  try {
    switch (input.action) {
      // Which payment is on travels with the agenda: the page says « aperçu » while it is the demo step.
      case 'agenda': return json(Object.assign(await coaching.agenda(db, now), { payment: paymentProvider(origin).name }));
      case 'availability': return json(await coaching.availability(db, { minutes: Number(input.minutes) || 60, date: input.date }, now));
      case 'status': return json(await coaching.status(db, String(input.id || ''), now));
      case 'cancel': return json(await coaching.cancel(db, String(input.id || ''), 'client', now));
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
          client: b.client, webhookUrl: origin + '/functions/konnectWebhook', successUrl: page, failUrl: page, lifespanMinutes: 15
        });
        // The demo step is the site's own page, in the client's language (an address on the same site).
        const payUrl = provider.name === 'demo' ? (b.lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(b.id) : pay.payUrl;
        await db.update('CoachingBooking', b.id, { payment: { provider: provider.name, ref: pay.ref, amount: b.price ?? 0, payUrl } });
        return json({ ok: true, booking: { id: b.id, status: 'pending', date: b.date, start: b.start, end: b.end, minutes: b.minutes, price: b.price ?? null, holdUntil: b.holdUntil, startMs: b.startMs, endMs: b.endMs }, payUrl, provider: provider.name });
      }
      // Until Konnect approves the account, the site's demo step "pays": the session is booked and Rayda is told it
      // was not paid. Refused as soon as Konnect's keys are saved.
      case 'confirmDemo': {
        if (paymentProvider(origin).name !== 'demo') return json({ ok: false, reason: 'live' }, 403);
        const id = String(input.id || '');
        const booking = await db.get('CoachingBooking', id);
        if (!booking) return json({ ok: false, reason: 'missing' }, 404);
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
