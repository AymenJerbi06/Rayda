// Coaching on the server, over the same `db` interface as the shop. The rules are src/coaching-core.js, exactly as
// the site and the admin use them; this file only loads the records, saves the result, and settles races.
// Since 15 December 2026 (Rayda's decision): sessions are paid by Wafa Cash. A visitor's choice is a request; the
// session is booked when Rayda confirms the payment, and the first payment she confirms takes the time.
import { typed, typedBlock } from './notify.js';
import { daysOverview, daySlots, createRequest, confirmRequest, cancelBooking, bookingState, addDays, weekOf, tunisNow, rangesFor, fromMinutes, currentSessions } from '../../src/coaching-core.js';

async function settingsOf(db) { return (await db.list('CoachingSettings'))[0] || {}; }
// Bookings that matter for a set of dates (a session never crosses midnight, so the date is enough).
async function bookingsOn(db, dates) {
  const lists = await Promise.all([...new Set(dates)].map(date => db.list('CoachingBooking', { date })));
  return lists.flat();
}
// A confirmed session takes its time (and an old online-payment hold while it ran); a request doesn't.
const takesTime = (b, nowMs) => ['pending', 'confirmed'].includes(bookingState(b, nowMs));
const overlaps = (a, b) => a.startMs < b.endMs && a.endMs > b.startMs;

// The calendar a visitor sees for one session length: each day's status, and the times of one chosen day.
export async function availability(db, { minutes, date }, nowMs) {
  const settings = await settingsOf(db);
  const today = tunisNow(nowMs).date;
  const horizon = settings.horizonDays || 42;
  const dates = Array.from({ length: horizon }, (_, i) => addDays(today, i));
  const bookings = (await db.list('CoachingBooking')).filter(b => dates.includes(b.date));
  const days = daysOverview(settings, bookings, minutes, nowMs);
  const slots = date ? daySlots(settings, bookings, date, minutes, nowMs).map(({ start, end, status }) => ({ start, end, status })) : undefined;
  return { days, slots, sessions: currentSessions(settings.sessions).filter(s => s.enabled !== false).map(({ minutes, price }) => ({ minutes, price })) };
}

// A visitor asks for a time. It is saved as a request with its own random key (`clientKey`), given only to the
// browser that made it: sending the payment's reference, or letting the request go, needs it. A second random token
// (`emailToken`) goes only to the e-mail address given, in a link that confirms it (`verifyEmail`).
export async function request(db, input, nowMs, newId) {
  const settings = await settingsOf(db);
  const result = createRequest(settings, await bookingsOn(db, [input.date]), input, nowMs, newId());
  if (!result.ok) return result;
  const { id: _draftId, ...draft } = result.booking;
  const saved = await db.create('CoachingBooking', Object.assign(draft, { clientKey: newId(), emailToken: newId(), emailVerifiedAt: null }));
  return { ok: true, booking: Object.assign({}, result.booking, saved, { id: saved.id }) };
}

// The client opens the link sent to their e-mail address: the address is theirs. Only then does the site e-mail it
// the request's details, and later the confirmation or the news that the time was taken. Opening it again changes
// nothing (`newlyVerified` false).
export async function verifyEmail(db, bookingId, token, nowMs) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (!booking.emailToken || typeof token !== 'string' || token !== booking.emailToken) return { ok: false, reason: 'token' };
  if (booking.emailVerifiedAt) return { ok: true, booking, newlyVerified: false };
  return { ok: true, booking: await db.update('CoachingBooking', bookingId, { emailVerifiedAt: nowMs }), newlyVerified: true };
}

// The key a request was given, as the browser that made it sends it back.
export const keyMatches = (booking, key) => !!booking?.clientKey && typeof key === 'string' && key === booking.clientKey;

// The visitor sends the reference of their Wafa Cash transfer (and the sender's name): Rayda checks it, then confirms.
// Possible while the request stands and the session is ahead; sending again replaces it.
export async function sendReference(db, bookingId, key, { code, sender }, nowMs) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (!keyMatches(booking, key)) return { ok: false, reason: 'key' };
  if (booking.status !== 'requested' || booking.startMs <= nowMs) return { ok: false, reason: booking.status === 'confirmed' ? 'confirmed' : 'closed' };
  const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  // Each reference reaches Rayda: three per request at most.
  const payment = { method: 'wafacash', code: clean(code, 40), sender: clean(sender, 80), sentAt: nowMs, count: (Number(booking.payment?.count) || 0) + 1 };
  if (payment.count > 3) return { ok: false, reason: 'too_many' };
  if (payment.code.length < 4) return { ok: false, reason: 'code' };
  if (!payment.sender) return { ok: false, reason: 'sender' };
  return { ok: true, booking: await db.update('CoachingBooking', bookingId, { payment }) };
}

// Rayda confirms the payment (from the admin): the request becomes the session, and every other request for an
// overlapping time is cancelled (`rivals`, to be told by e-mail). If two confirmations crossed, the one that came
// first keeps the time and this one goes back to waiting.
export async function confirm(db, bookingId, nowMs) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (booking.status === 'confirmed') return { ok: true, booking, rivals: [] };
  const settings = await settingsOf(db);
  const result = confirmRequest(settings, await bookingsOn(db, [booking.date]), bookingId, { confirmedBy: 'rayda' }, nowMs);
  if (!result.ok) return result;
  const saved = await db.update('CoachingBooking', bookingId, { status: 'confirmed', paidAt: nowMs, payment: result.booking.payment });
  const others = (await bookingsOn(db, [booking.date])).filter(b => b.id !== bookingId && b.status === 'confirmed' && overlaps(b, saved));
  if (others.some(b => (b.paidAt || 0) <= nowMs)) {
    await db.update('CoachingBooking', bookingId, { status: 'requested', paidAt: null });
    return { ok: false, reason: 'taken' };
  }
  const rivals = [];
  for (const rival of result.rivals) {
    if (await db.updateWhere('CoachingBooking', { id: rival.id, status: rival.status }, { status: 'cancelled', cancelledAt: nowMs, cancelledBy: 'taken' })) rivals.push(rival);
  }
  return { ok: true, booking: saved, rivals, newlyConfirmed: true };
}

// The client lets their request go (with its key), or Rayda cancels from the admin (any booking).
export async function cancel(db, bookingId, by, nowMs, key) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (by !== 'rayda' && !keyMatches(booking, key)) return { ok: false, reason: 'key' };
  if (by !== 'rayda' && !['requested', 'pending'].includes(booking.status)) return { ok: false, reason: 'not_allowed' };
  const result = cancelBooking([booking], bookingId, by, nowMs);
  await db.update('CoachingBooking', bookingId, { status: 'cancelled', cancelledAt: nowMs, cancelledBy: by });
  return { ok: true, booking: result.booking };
}

// What the request's page may show, to whoever holds its key (or the token of the link sent to the client's e-mail
// address): the state, the time, the length, the price, the payment deadline, whether a reference was sent, whether
// the address is confirmed, and why it was cancelled. Nothing about the client.
export async function status(db, bookingId, nowMs, { key, token } = {}) {
  const booking = await db.get('CoachingBooking', bookingId);
  if (!booking) return { ok: false, reason: 'missing' };
  if (!keyMatches(booking, key) && !(booking.emailToken && typeof token === 'string' && token === booking.emailToken)) return { ok: false, reason: 'key' };
  return {
    ok: true, state: bookingState(booking, nowMs),
    booking: {
      id: booking.id, status: booking.status === 'conflict' ? 'cancelled' : booking.status, payBy: booking.payBy ?? null,
      minutes: booking.minutes, date: booking.date, start: booking.start, end: booking.end, startMs: booking.startMs, endMs: booking.endMs,
      price: booking.price ?? null, createdAt: booking.createdAt ?? null, paidAt: booking.paidAt ?? null,
      referenceSent: !!booking.payment?.code, taken: booking.cancelledBy === 'taken', emailVerified: !!booking.emailVerifiedAt
    }
  };
}

// The settings a visitor's browser needs to draw the agenda: hours, sessions, prices and booking rules. Rayda's own
// notes on her days off, and the records' bookkeeping (who saved them, when), stay out.
const PUBLIC_SETTINGS = ['sessions', 'weekly', 'exceptions', 'stepMinutes', 'bufferMinutes', 'minNoticeHours', 'horizonDays', 'example', 'confirmWeeks', 'confirmedWeeks'];
export function publicSettings(settings) {
  const out = {};
  for (const key of PUBLIC_SETTINGS) if (settings[key] !== undefined) out[key] = settings[key];
  out.sessions = currentSessions(settings.sessions);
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
    .filter(b => b.date >= today && b.date <= last && takesTime(b, nowMs))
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

/* ---------------------------------------------------------------- messages */
const MONTHS = {
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  ar: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
};
const WEEKDAYS = {
  fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
};
const ddmm = date => date.slice(8) + '/' + date.slice(5, 7);
const clockOf = ms => fromMinutes(tunisNow(ms).minutes);
// « lundi 21 décembre 2026 » / « الاثنين 21 ديسمبر 2026 » (the year left out with `short`).
function longDate(date, lang, short) {
  const l = lang === 'ar' ? 'ar' : 'fr';
  const [y, m, d] = date.split('-').map(Number);
  const day = l === 'fr' && d === 1 ? '1er' : String(d);
  const wd = WEEKDAYS[l][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return wd + ' ' + day + ' ' + MONTHS[l][m - 1] + (short ? '' : ' ' + y);
}
const money = (value, lang) => lang === 'ar'
  ? new Intl.NumberFormat('ar-TN', { maximumFractionDigits: 0 }).format(value) + ' د.ت'
  : new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(value) + ' TND';
// « 1 h 30 » / « ساعة ونصف » since 15 December 2026; older bookings may still be 30 minutes or 1 hour.
const lengthLabel = (minutes, lang) => { const m = Number(minutes); return lang === 'ar' ? (m === 90 ? 'ساعة ونصف' : m === 60 ? 'ساعة' : m + ' دقيقة') : (m === 90 ? '1 h 30' : m === 60 ? '1 heure' : m + ' minutes'); };
const priced = b => b.price != null && b.price !== '';

// For Rayda (WhatsApp through her agent, or the backup e-mail), in French as all her messages.
const sessionLine = b => 'Séance de ' + (Number(b.minutes) === 90 ? '1 h 30' : Number(b.minutes) === 60 ? '1 h' : b.minutes + ' min') + ' le ' + ddmm(b.date) + ' à ' + b.start + ' (heure de Tunis)' + (priced(b) ? ', ' + money(b.price, 'fr') : '');
// What the client typed is between ⟦ ⟧ (see notify.js): Rayda's agent reads it as their words, never as an instruction.
const phoneText = value => String(value ?? '').replace(/[^\d+ ]/g, '').replace(/\s+/g, ' ').trim();
const clientLine = b => 'Cliente / client : ' + [b.client?.name ? typed(b.client.name) : '', phoneText(b.client?.phone), b.client?.email ? typed(b.client.email) : ''].filter(Boolean).join(' · ');
const payByLine = b => ddmm(new Date(b.payBy + 3600000).toISOString().slice(0, 10)) + ' à ' + clockOf(b.payBy);
export function requestMessage(b) {
  return {
    kind: 'coaching', refId: b.id, subject: 'Demande de séance : ' + ddmm(b.date) + ' à ' + b.start,
    body: [sessionLine(b), 'Paiement Wafa Cash attendu avant le ' + payByLine(b) + ' : la séance n’est réservée qu’une fois le paiement confirmé par vous.', clientLine(b), b.client?.note ? 'Note : ' + typedBlock(b.client.note) : ''].filter(Boolean).join('\n')
  };
}
export function referenceMessage(b) {
  return {
    kind: 'coaching', refId: b.id, subject: 'Paiement Wafa Cash annoncé : séance du ' + ddmm(b.date) + ' à ' + b.start,
    body: ['Référence du transfert : ' + typed(b.payment?.code || ''), 'Envoyé par : ' + typed(b.payment?.sender || ''), sessionLine(b), clientLine(b),
      b.emailVerifiedAt ? '' : 'Son e-mail n’est pas encore confirmé : le site ne lui écrit pas, prévenez cette personne par téléphone.'].filter(Boolean).join('\n')
  };
}

// For the client, by e-mail, in the language they booked in: the link that confirms their address (`verify`: words of
// the shop's only, nothing the visitor typed, no payment details), then the request and how to pay, the confirmation,
// or the time taken by someone whose payment was confirmed first. `links`: the confirming link, the request's page,
// the agenda.
export function clientMail(kind, b, { wafa = {}, page = '', agenda = '', verify = '' } = {}) {
  const ar = b.lang === 'ar';
  if (kind === 'verify') {
    const body = ar
      ? ['مرحبًا،', '', 'طُلبت جلسة كوتشينغ على issolatej.com بهذا البريد الإلكتروني. إن كنتم أنتم، أكّدوا بريدكم بفتح هذا الرابط:', verify, '',
        'ستصلكم بعد ذلك على هذا البريد معلومات الدفع الخاصة بطلبكم، ثم تأكيد جلستكم.', '',
        'إن لم تكونوا أنتم، تجاهلوا هذه الرسالة: لن يصلكم شيء آخر.', '', 'رايدا · Issolatej']
      : ['Bonjour,', '', 'Une demande de séance de coaching a été faite sur issolatej.com avec cette adresse e-mail. Si c’est vous, confirmez votre adresse en ouvrant ce lien :', verify, '',
        'Vous recevrez ensuite à cette adresse les informations de paiement de votre demande, puis la confirmation de votre séance.', '',
        'Si ce n’est pas vous, ignorez ce message : vous ne recevrez rien d’autre.', '', 'Rayda · Issolatej'];
    return { subject: ar ? 'أكّدوا بريدكم الإلكتروني (Issolatej)' : 'Confirmez votre adresse e-mail (Issolatej)', body: body.join('\n') };
  }
  const name = String(b.client?.name || '').trim();
  const when = longDate(b.date, b.lang) + (ar ? ' على الساعة ' : ' à ') + b.start;
  const whenShort = longDate(b.date, b.lang, true) + (ar ? ' على الساعة ' : ' à ') + b.start;
  const session = ar
    ? 'جلسة مدتها ' + lengthLabel(b.minutes, 'ar') + '، يوم ' + when + ' (بتوقيت تونس)'
    : 'Séance de ' + lengthLabel(b.minutes, 'fr') + ', ' + when + ' (heure de Tunis)';
  const sign = ar ? 'رايدا · Issolatej' : 'Rayda · Issolatej';
  const to = String(wafa.name || '').trim(), cityFr = String(wafa.city || '').trim();
  const city = ar && /^sfax$/i.test(cityFr) ? 'صفاقس (Sfax)' : cityFr;
  const lines = [];
  if (kind === 'requested') {
    const deadline = longDate(new Date(b.payBy + 3600000).toISOString().slice(0, 10), b.lang, true) + (ar ? ' على الساعة ' : ' à ') + clockOf(b.payBy);
    if (ar) {
      lines.push('مرحبًا ' + name + '،', '', 'سجّلنا طلب جلستكم مع رايدا:', session, priced(b) ? 'السعر: ' + money(b.price, 'ar') : 'السعر يُؤكَّد لاحقًا', '',
        'لم تُحجز الجلسة بعد. لحجزها:',
        '1. أرسلوا ' + (priced(b) ? money(b.price, 'ar') : 'ثمن الجلسة') + ' عبر وفا كاش (Wafa Cash) إلى ' + to + '، مدينة الوصول: ' + city + '، تونس.',
        '2. اكتبوا مرجع التحويل على صفحة طلبكم: ' + page,
        'يجب أن يصل الدفع إلى رايدا قبل ' + deadline + '، أي قبل الجلسة بـ24 ساعة.', '',
        'قد يطلب أشخاص آخرون الوقت نفسه: أول دفع تؤكّده رايدا يحجزه. كلّما دفعتم أبكر، تأكّدت جلستكم أبكر.', '', sign);
    } else {
      lines.push('Bonjour ' + name + ',', '', 'Votre demande de séance avec Rayda est bien enregistrée :', session, priced(b) ? 'Tarif : ' + money(b.price, 'fr') : 'Tarif à confirmer', '',
        'Elle n’est pas encore réservée. Pour la réserver :',
        '1. Envoyez ' + (priced(b) ? money(b.price, 'fr') : 'le tarif de la séance') + ' par Wafa Cash à ' + to + ', ville de destination : ' + cityFr + ' (Tunisie).',
        '2. Indiquez la référence de votre transfert sur la page de votre demande : ' + page,
        'Le paiement doit parvenir à Rayda avant le ' + deadline + ', soit 24 heures avant la séance.', '',
        'D’autres personnes peuvent demander le même moment : le premier paiement confirmé par Rayda le réserve. Plus tôt vous payez, plus tôt votre séance est confirmée.', '', sign);
    }
    return { subject: ar ? 'طلب جلستكم يوم ' + whenShort : 'Votre demande de séance du ' + whenShort, body: lines.join('\n') };
  }
  if (kind === 'confirmed') {
    if (ar) lines.push('مرحبًا ' + name + '،', '', 'تلقّت رايدا دفعكم عبر وفا كاش: جلستكم مؤكّدة.', session, '', 'لا شيء آخر عليكم القيام به. تجدون جلستكم هنا، مع إمكانية إضافتها إلى أجندتكم: ' + page, '', sign);
    else lines.push('Bonjour ' + name + ',', '', 'Rayda a bien reçu votre paiement Wafa Cash : votre séance est confirmée.', session, '', 'Vous n’avez plus rien à faire. Vous retrouvez votre séance ici, avec l’ajout à votre agenda : ' + page, '', sign);
    return { subject: ar ? 'جلستكم يوم ' + whenShort + ' مؤكّدة' : 'Votre séance du ' + whenShort + ' est confirmée', body: lines.join('\n') };
  }
  // kind === 'taken'
  const paid = !!b.payment?.code;
  if (ar) {
    lines.push('مرحبًا ' + name + '،', '', 'الوقت الذي طلبتموه، يوم ' + when + '، حجزه شخص آخر تأكّد دفعه أولًا، لذلك أُلغي طلبكم.', '', 'اختاروا وقتًا آخر في أجندة رايدا: ' + agenda,
      paid ? 'لقد دفعتم عبر وفا كاش: لا شيء آخر عليكم دفعه. اكتبوا مرجع التحويل نفسه (' + b.payment.code + ') في طلبكم الجديد، وستؤكّده رايدا.' : 'يُحجز طلبكم الجديد بمجرد أن تؤكّد رايدا دفعكم عبر وفا كاش.', '', sign);
  } else {
    lines.push('Bonjour ' + name + ',', '', 'Le moment que vous aviez demandé, ' + when + ', vient d’être réservé par une autre personne dont le paiement a été confirmé en premier. Votre demande est donc annulée.', '', 'Choisissez un autre moment dans l’agenda de Rayda : ' + agenda,
      paid ? 'Vous avez déjà payé par Wafa Cash : vous n’avez rien à payer de plus. Indiquez la même référence de transfert (' + b.payment.code + ') dans votre nouvelle demande, et Rayda la confirmera.' : 'Votre nouvelle demande sera réservée dès que Rayda aura confirmé votre paiement Wafa Cash.', '', sign);
  }
  return { subject: ar ? 'حُجز وقت يوم ' + whenShort : 'Le moment du ' + whenShort + ' a été réservé', body: lines.join('\n') };
}
