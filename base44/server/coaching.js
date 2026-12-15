// Coaching on the server, over the same `db` interface as the shop. The rules are src/coaching-core.js, exactly as
// the site and the admin use them; this file only loads the records, saves the result, and settles races.
import { daysOverview, daySlots, createHold, confirmBooking, cancelBooking, bookingState, addDays, weekOf, tunisNow, rangesFor, fromMinutes } from '../../src/coaching-core.js';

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
export async function availability(db, { minutes, date }, nowMs) {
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
export async function hold(db, request, nowMs, newId) {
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
export async function confirm(db, bookingId, payment, nowMs) {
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
export const holdKeyMatches = (booking, key) => !!booking?.holdKey && typeof key === 'string' && key === booking.holdKey;

// The client gives up on paying (only a hold, with its key), or Rayda cancels from the admin (any booking).
export async function cancel(db, bookingId, by, nowMs, key) {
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
export async function status(db, bookingId, nowMs) {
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
export function publicSettings(settings) {
  const out = {};
  for (const key of PUBLIC_SETTINGS) if (settings[key] !== undefined) out[key] = settings[key];
  if (out.exceptions) out.exceptions = out.exceptions.map(({ note, ...day }) => day);
  return out;
}

// What the coaching page draws the agenda from, in the browser, with the same rules as here: Rayda's settings, and
// the times already taken (paid, or held while someone pays). Nothing about who took them, nor the bookings' ids.
export async function agenda(db, nowMs) {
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
export async function confirmWeek(db, { week, days }) {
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
export function weekSummary(settings, monday) {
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
