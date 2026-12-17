// Coaching sessions with Rayda: the booking rules, as plain functions with no storage and no screen. The coaching
// pages, the admin, the server and the tests all use them (COACHING_LOGIC.md explains the whole flow).
//
// The rules, in short (Rayda's, 15 December 2026):
// - Rayda sets her weekly hours, the days she is closed (or open at other hours), her session's price and a few rules
//   (notice, how far ahead, a pause between sessions). Since 15 December 2026 (night) there is one session: 1 h 30, at
//   110 TND by default (SESSION; 100 TND until 17 December 2026); before, there were two, 30 minutes and 1 hour.
// - Sessions are for clients in Tunisia and paid by Wafa Cash. Choosing a time sends a request: it books nothing yet.
//   The time is the client's once Rayda confirms the Wafa Cash payment, which must reach her at least 24 hours before
//   the session (PAY_BEFORE_HOURS). A request not paid by then lapses.
// - Several people may ask for the same time. The first payment Rayda confirms takes it, even if another request came
//   earlier; the other requests for that time are cancelled, and their senders are told so by e-mail.
// - A confirmed session is gone for everyone, and stays gone after a refresh, until Rayda cancels it in the admin.
//
// Times are Tunis wall-clock times ("2026-12-02", "10:30"). Tunisia has kept UTC+1 all year since 2009 (no summer
// time), so a fixed offset is exact and every visitor sees Rayda's own hours, wherever they are.
export const TUNIS_OFFSET_MINUTES = 60;
const MINUTE = 60000;
const DAY = 1440 * MINUTE;
// The Wafa Cash payment must reach Rayda this long before the session; a request can't be made closer than an hour
// before that, whatever the notice she set.
export const PAY_BEFORE_HOURS = 24;
const noticeHours = s => Math.max(Number(s.minNoticeHours) || 0, PAY_BEFORE_HOURS + 1);

// Rayda's session since 15 December 2026 (night): an hour and a half, 110 TND since 17 December 2026 (Aymen; 100 TND
// before). She can change the price in the admin; a price saved there replaces this one.
export const SESSION = Object.freeze({ minutes: 90, price: 110, enabled: true });
// The sessions offered. Settings saved before 15 December list the two earlier lengths (30 minutes and 1 hour) and no
// 1 h 30: those take Rayda's session instead, so the site never offers the old lengths again.
export function currentSessions(sessions) {
  return Array.isArray(sessions) && sessions.some(s => Number(s.minutes) === SESSION.minutes) ? sessions : [Object.assign({}, SESSION)];
}

export const DEFAULT_COACHING = {
  sessions: [Object.assign({}, SESSION)],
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
  minNoticeHours: 48,      // a request at least two days ahead, so there is a day to pay (never under 25 hours)
  horizonDays: 42,         // and none more than six weeks ahead
  // Weekly confirmation: when on, a week (Monday to Sunday) opens for booking only once Rayda has confirmed it. The
  // reminder asks her each Sunday; her usual hours are filled in, so confirming takes one tap or one message.
  confirmWeeks: false,
  confirmedWeeks: [],      // the Monday of each confirmed week, '2026-12-14'
  example: true
};

export const toMinutes = time => { const [h, m] = String(time).split(':').map(Number); return h * 60 + (m || 0); };
export const fromMinutes = minutes => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const pad = n => String(n).padStart(2, '0');

// "Now" in Tunis: the date and the minute of the day.
export function tunisNow(nowMs) {
  const d = new Date(nowMs + TUNIS_OFFSET_MINUTES * MINUTE);
  return { date: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d) + days * DAY);
  return next.getUTCFullYear() + '-' + pad(next.getUTCMonth() + 1) + '-' + pad(next.getUTCDate());
}
export function weekday(date) { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
// The Monday of a date's week: Rayda's weeks run Monday to Sunday.
export function weekOf(date) { return addDays(date, -((weekday(date) + 6) % 7)); }
// The real instant of a Tunis date and time, in milliseconds.
export function instant(date, minutes) { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d) + (minutes - TUNIS_OFFSET_MINUTES) * MINUTE; }
export const isoTunis = (date, minutes) => date + 'T' + fromMinutes(minutes) + ':00+01:00';

function settingsWithDefaults(settings) {
  const s = Object.assign({}, DEFAULT_COACHING, settings || {});
  s.sessions = currentSessions(s.sessions);
  return s;
}

// Rayda's hours on one date, in minutes: a date she set apart wins over her usual week.
export function rangesFor(settings, date) {
  const s = settingsWithDefaults(settings);
  if (s.confirmWeeks && !(s.confirmedWeeks || []).includes(weekOf(date))) return [];
  const exception = (s.exceptions || []).find(item => item.date === date);
  const ranges = exception ? (exception.closed ? [] : exception.ranges || []) : (s.weekly[weekday(date)] || []);
  return ranges.map(([from, to]) => [toMinutes(from), toMinutes(to)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
}

export function sessionFor(settings, minutes) {
  return settingsWithDefaults(settings).sessions.find(session => session.minutes === Number(minutes)) || null;
}

// Where a booking stands now. A request not paid by its deadline lapses on its own. (`pending`: the short holds of the
// online payment the site had before 15 December; older records may still carry it.)
export function bookingState(booking, nowMs) {
  if (booking.status === 'confirmed') return 'confirmed';
  if (booking.status === 'requested') return booking.payBy > nowMs ? 'requested' : 'expired';
  if (booking.status === 'pending') return booking.holdUntil > nowMs ? 'pending' : 'expired';
  return 'cancelled';
}
// Only a confirmed session (or an old hold still running) takes its time: requests don't, since the first payment wins.
const takesTime = (booking, nowMs) => { const state = bookingState(booking, nowMs); return state === 'confirmed' || state === 'pending'; };

// The time each confirmed session keeps out of the agenda, pause included. The page's copy of the agenda has
// no ids (who booked stays private), so only a booking being checked against the others is left out, by its id.
function busyTimes(bookings, nowMs, bufferMinutes, exceptId) {
  return (bookings || []).filter(b => (exceptId === undefined || b.id !== exceptId) && takesTime(b, nowMs))
    .map(b => [b.startMs - bufferMinutes * MINUTE, b.endMs + bufferMinutes * MINUTE]);
}

// Every slot of a session length on one date, free or taken. Slots too soon (or already past) are left out.
export function daySlots(settings, bookings, date, minutes, nowMs) {
  const s = settingsWithDefaults(settings);
  const length = Number(minutes);
  const earliest = nowMs + noticeHours(s) * 60 * MINUTE;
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
export function daysOverview(settings, bookings, minutes, nowMs) {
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

// Can this exact time be asked for now? Free means no confirmed session there; others may have asked for it too.
export function checkSlot(settings, bookings, request, nowMs) {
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

// Asking for a time: a request that waits for its Wafa Cash payment, due PAY_BEFORE_HOURS before the session. It
// books nothing: the time stays open to others until Rayda confirms a payment for it.
export function createRequest(settings, bookings, request, nowMs, id) {
  const s = settingsWithDefaults(settings);
  const check = checkSlot(s, bookings, request, nowMs);
  if (!check.ok) return check;
  const booking = {
    id, minutes: check.session.minutes, date: request.date, start: check.slot.start, end: check.slot.end,
    startMs: check.slot.startMs, endMs: check.slot.endMs, price: check.session.price,
    status: 'requested', createdAt: nowMs, payBy: check.slot.startMs - PAY_BEFORE_HOURS * 60 * MINUTE,
    client: request.client || {}, lang: request.lang || 'fr'
  };
  return { ok: true, booking, bookings: (bookings || []).concat(booking) };
}

// Rayda has the Wafa Cash payment: the request becomes the session, as long as nobody's payment took that time first
// and the session hasn't started (she may confirm a payment that reached her in time after its deadline). Every other
// request for an overlapping time is returned as `rivals`, to be cancelled and told. Confirming twice changes nothing.
export function confirmRequest(settings, bookings, id, payment, nowMs) {
  const s = settingsWithDefaults(settings);
  const booking = (bookings || []).find(b => b.id === id);
  if (!booking) return { ok: false, reason: 'missing' };
  if (booking.status === 'confirmed') return { ok: true, booking, bookings, rivals: [] };
  if (!['requested', 'pending'].includes(booking.status)) return { ok: false, reason: 'cancelled' };
  if (booking.startMs <= nowMs) return { ok: false, reason: 'past' };
  const clash = busyTimes(bookings, nowMs, s.bufferMinutes, id).some(([a, b]) => booking.startMs < b && booking.endMs > a);
  if (clash) return { ok: false, reason: 'taken' };
  const confirmed = Object.assign({}, booking, { status: 'confirmed', paidAt: nowMs, payment: Object.assign({}, booking.payment || {}, payment || {}) });
  const pause = s.bufferMinutes * MINUTE;
  const rivals = bookings.filter(b => b.id !== id && ['requested', 'pending'].includes(b.status) && b.startMs < confirmed.endMs + pause && b.endMs > confirmed.startMs - pause);
  return { ok: true, booking: confirmed, bookings: bookings.map(b => (b.id === id ? confirmed : b)), rivals };
}

// Rayda cancels a session, or a client gives up on the payment: the slot is free again.
export function cancelBooking(bookings, id, by, nowMs) {
  const booking = (bookings || []).find(b => b.id === id);
  if (!booking) return { ok: false, reason: 'missing' };
  if (booking.status === 'cancelled') return { ok: true, booking, bookings };
  const cancelled = Object.assign({}, booking, { status: 'cancelled', cancelledAt: nowMs, cancelledBy: by || 'client' });
  return { ok: true, booking: cancelled, bookings: bookings.map(b => (b.id === id ? cancelled : b)) };
}

// A calendar file for the client's agenda (.ics), in UTC so every calendar app places it right.
export function icsFor(booking, title, location) {
  const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const text = value => String(value || '').replace(/[\\;,]/g, match => '\\' + match).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Issolatej//Coaching//FR', 'BEGIN:VEVENT', 'UID:' + booking.id + '@issolatej',
    'DTSTAMP:' + stamp(booking.paidAt || booking.createdAt), 'DTSTART:' + stamp(booking.startMs), 'DTEND:' + stamp(booking.endMs),
    'SUMMARY:' + text(title), location ? 'LOCATION:' + text(location) : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}
