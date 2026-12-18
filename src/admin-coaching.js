// The admin's coaching and courses pages (and the next sessions on the dashboard), read and saved on Base44 through
// the « admin » function: whatever Rayda saves here, the coaching page shows at once, from the same server.
import { rangesFor, bookingState, tunisNow, addDays, weekday, toMinutes, fromMinutes, weekOf, DEFAULT_COACHING, currentSessions } from './coaching-core.js';
import { admin, reasonText, esc, money, flashSaved, twoStep, loadError, ACCESS } from './admin-api.js';

const page = document.body.dataset.adminPage;
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const SHORT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const dateLabel = date => { const [y, m, d] = date.split('-').map(Number); return SHORT[weekday(date)] + ' ' + d + ' ' + MONTHS[m - 1] + ' ' + y; };
const duration = minutes => (Number(minutes) === 90 ? '1 h 30' : Number(minutes) === 60 ? '1 h' : minutes + ' min');
const tunisClock = ms => fromMinutes(tunisNow(ms).minutes);
// Where a booking stands (15 December 2026: requests paid by Wafa Cash, confirmed by Rayda). A request shows its
// payment deadline and, once the client sent it, the transfer's reference to check before confirming.
const deadline = ms => { const t = tunisNow(ms); return dateLabel(t.date) + ' à ' + fromMinutes(t.minutes); };
function statusBadge(booking, now) {
  const state = bookingState(booking, now);
  if (state === 'confirmed') return booking.payment?.provider === 'demo' ? '<span class="a-badge warn">Réservée · aperçu, non payée</span>' : '<span class="a-badge ok">Payée · confirmée</span>';
  if (state === 'requested') {
    const ref = booking.payment?.code ? '<small class="a-note">Référence Wafa Cash : <b>' + esc(booking.payment.code) + '</b>' + (booking.payment.sender ? ' · envoyé par ' + esc(booking.payment.sender) : '') + '</small>' : '';
    return (booking.payment?.code ? '<span class="a-badge warn">Paiement annoncé : à vérifier</span>' : '<span class="a-badge warn">Demande · paiement attendu</span>') + '<small class="a-note">Avant le ' + deadline(booking.payBy) + '</small>' + ref;
  }
  if (state === 'pending') return '<span class="a-badge warn">En cours de paiement · jusqu’à ' + tunisClock(booking.holdUntil) + '</span>';
  if (state === 'expired') return '<span class="a-badge off">Non payée (expirée)</span>' + (booking.payment?.code ? '<small class="a-note">Référence annoncée : ' + esc(booking.payment.code) + '</small>' : '');
  if (booking.cancelledBy === 'taken') return '<span class="a-badge off">Annulée : moment pris par un paiement confirmé</span>';
  return '<span class="a-badge off">' + (booking.status === 'conflict' ? 'Payée trop tard : à rembourser' : 'Annulée') + '</span>';
}

// The agenda as the server keeps it: Rayda's settings (with the site's defaults for anything not saved yet) and every
// booking, with its client. Settings saved before 15 December 2026 list the two earlier sessions: the admin shows her
// session of 1 h 30 instead (currentSessions), and saving keeps that one.
const withDefaults = saved => { const s = Object.assign({}, DEFAULT_COACHING, saved); s.sessions = currentSessions(s.sessions); return s; };
const store = {
  async load() {
    const r = await admin('coaching');
    if (!r.ok) { loadError(reasonText(r)); return null; }
    loadError('');
    return { settings: withDefaults(r.data.settings), bookings: r.data.bookings || [] };
  },
  async save(settings) {
    const r = await admin('saveCoaching', { settings });
    if (!r.ok) { loadError(reasonText(r)); return null; }
    loadError('');
    return withDefaults(r.data.settings);
  }
};

/* ---------------------------------------------------------------- Coaching & agenda ---------------------------------------------------------------- */
async function coachingPage() {
  const first = await store.load();
  if (!first) return;
  let { settings, bookings } = first;
  const today = tunisNow(Date.now()).date;
  // The Sunday message links here with ?semaine=<Monday>: that week shows first.
  const asked = new URLSearchParams(location.search).get('semaine');
  let weekStart = /^\d{4}-\d{2}-\d{2}$/.test(asked || '') ? weekOf(asked) : weekOf(today);
  const exampleBadge = document.querySelector('[data-example-badge]');
  const reload = async () => { const data = await store.load(); if (data) ({ settings, bookings } = data); drawAll(); };
  async function saveSettings(changes, form) {
    const saved = await store.save(Object.assign({}, settings, changes));
    if (!saved) return;
    settings = saved;
    drawAll();
    flashSaved(form);
  }

  function drawWeek() {
    const now = Date.now();
    const days = [...Array(7)].map((_, i) => addDays(weekStart, i));
    const [, m1, d1] = days[0].split('-').map(Number);
    const [y2, m2, d2] = days[6].split('-').map(Number);
    document.querySelector('[data-week-label]').textContent = d1 + ' ' + MONTHS[m1 - 1] + ' – ' + d2 + ' ' + MONTHS[m2 - 1] + ' ' + y2;
    // The hours as Rayda set them, even for a week not confirmed yet (it shows what confirming would open).
    const open = Object.assign({}, settings, { confirmWeeks: false });
    // The visible hours: from the earliest opening or session to the latest, at least 9:00 to 18:00.
    let from = 9 * 60, to = 18 * 60;
    days.forEach(date => rangesFor(open, date).forEach(([a, b]) => { from = Math.min(from, a); to = Math.max(to, b); }));
    // Confirmed sessions take their time; requests waiting for payment show too, lighter (several may ask for one time).
    const active = bookings.filter(b => b.date >= days[0] && b.date <= days[6] && ['confirmed', 'pending', 'requested'].includes(bookingState(b, now)));
    active.forEach(b => { from = Math.min(from, toMinutes(b.start)); to = Math.max(to, toMinutes(b.end)); });
    from = Math.floor(from / 60) * 60; to = Math.ceil(to / 60) * 60;
    const row = 22; // pixels per half hour
    const y = minutes => ((minutes - from) / 30) * row;
    const hours = [];
    for (let t = from; t <= to; t += 60) hours.push(`<span style="top:${y(t)}px">${fromMinutes(t)}</span>`);
    const columns = days.map(date => {
      const ranges = rangesFor(open, date);
      const exception = (settings.exceptions || []).find(e => e.date === date);
      const blocks = ranges.map(([a, b]) => `<div class="a-block is-open" style="top:${y(a)}px;height:${y(b) - y(a)}px"><span>${fromMinutes(a)}–${fromMinutes(b)}</span></div>`).join('');
      const sessions = active.filter(b => b.date === date).map(b => {
        const pending = ['pending', 'requested'].includes(bookingState(b, now));
        return `<div class="a-block ${pending ? 'is-pending' : 'is-booked'}" style="top:${y(toMinutes(b.start))}px;height:${y(toMinutes(b.end)) - y(toMinutes(b.start))}px" title="${esc(b.start + '–' + b.end + ' · ' + (b.client?.name || ''))}"><b>${b.start}–${b.end}</b><span>${esc(b.client?.name || '')}${pending ? ' · demande, paiement attendu' : ''}</span></div>`;
      }).join('');
      const closed = !ranges.length ? `<div class="a-day-closed">${exception?.closed ? 'Fermé' + (exception.note ? ' · ' + esc(exception.note) : '') : 'Fermé'}</div>` : '';
      return `<div class="a-day${date === today ? ' is-today' : ''}${date < today ? ' is-past' : ''}"><p class="a-day-head"><b>${SHORT[weekday(date)]}</b> ${Number(date.slice(8))}${exception && !exception.closed ? ' <em>horaires spéciaux</em>' : ''}</p><div class="a-day-body" style="height:${y(to)}px">${blocks}${sessions}${closed}</div></div>`;
    }).join('');
    document.querySelector('[data-week]').innerHTML = `<div class="a-hours" style="height:${y(to)}px">${hours.join('')}</div>${columns}`;
    drawConfirm();
  }

  // Weekly confirmation: with it on, a week opens for booking only once Rayda confirms it (the Sunday message asks).
  function drawConfirm() {
    const box = document.querySelector('[data-week-confirm]');
    const past = addDays(weekStart, 6) < today;
    box.hidden = !settings.confirmWeeks || past;
    if (box.hidden) return;
    const done = (settings.confirmedWeeks || []).includes(weekStart);
    box.classList.toggle('is-done', done);
    box.querySelector('[data-week-confirm-text]').textContent = done
      ? 'Semaine confirmée : elle est ouverte aux réservations, avec les heures ci-dessous.'
      : 'Cette semaine n’est pas encore confirmée : elle reste fermée aux réservations. Vérifiez les heures ci-dessous (un jour différent se règle dans « Jours fermés et horaires spéciaux »), puis confirmez.';
    box.querySelector('[data-confirm-week]').hidden = done;
  }
  document.querySelector('[data-confirm-week]').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    const r = await admin('confirmWeek', { week: weekStart, days: [] });
    button.disabled = false;
    if (!r.ok) { loadError(reasonText(r)); return; }
    await reload();
  });

  function drawBookings() {
    const now = Date.now();
    const list = bookings.slice().sort((a, b) => (b.startMs || 0) - (a.startMs || 0));
    document.querySelector('[data-bookings-empty]').hidden = list.length > 0;
    const body = document.querySelector('[data-bookings-table]');
    body.innerHTML = list.map(b => {
      const state = bookingState(b, now);
      // Whether the client confirmed their e-mail address: until then the site sends them no e-mail but the link that
      // confirms it, so Rayda knows when to tell them herself, by phone.
      const mailNote = b.client?.email && !b.emailVerifiedAt && ['requested', 'confirmed'].includes(b.status) ? '<br /><small class="a-note">E-mail pas encore confirmé : prévenez par téléphone</small>' : '';
      const contact = [b.client?.phone, b.client?.email].filter(Boolean).map(esc).join('<br />') + mailNote;
      // A request: Rayda confirms it once the Wafa Cash payment is there (the client gets the confirmation by e-mail, and
      // the others who asked for that time are told it was taken), or cancels it.
      const confirm = state === 'requested' || (state === 'expired' && b.status === 'requested' && b.startMs > now) ? `<button type="button" class="g-button a-wide-btn" data-confirm-paid="${esc(b.id)}">Paiement reçu : confirmer</button>` : '';
      const action = confirm + (['confirmed', 'pending', 'requested'].includes(state) ? `<button type="button" class="a-icon-btn danger a-wide-btn" data-cancel="${esc(b.id)}">Annuler</button>` : '');
      return `<tr class="${state === 'cancelled' || state === 'expired' ? 'is-muted' : ''}"><td>${dateLabel(b.date)}</td><td>${b.start}–${b.end}</td><td>${duration(b.minutes)}</td><td><b>${esc(b.client?.name || '—')}</b>${b.client?.note ? `<small class="a-note">${esc(b.client.note)}</small>` : ''}</td><td>${contact || '—'}</td><td>${money(b.price)}</td><td>${statusBadge(b, now)}</td><td class="a-row-actions">${action}</td></tr>`;
    }).join('');
    body.querySelectorAll('[data-cancel]').forEach(button => twoStep(button, 'Confirmer ?', async () => {
      const r = await admin('cancelBooking', { id: button.dataset.cancel });
      if (!r.ok) loadError(reasonText(r));
      await reload();
    }));
    body.querySelectorAll('[data-confirm-paid]').forEach(button => twoStep(button, 'Oui, le paiement est là', async () => {
      const r = await admin('confirmBooking', { id: button.dataset.confirmPaid });
      // The table then shows the session confirmed and the other requests for that time cancelled.
      if (!r.ok) loadError(r.data?.reason === 'taken' ? 'Ce moment est déjà pris par une séance confirmée : annulez cette demande, ou proposez un autre moment à la cliente.' : reasonText(r));
      await reload();
    }));
  }

  function rangeRow(from = '10:00', to = '12:00') {
    return `<div class="a-range"><input type="time" step="900" value="${from}" aria-label="De" /><span>à</span><input type="time" step="900" value="${to}" aria-label="À" /><button type="button" class="a-icon-btn danger" data-remove-range title="Retirer cette plage">✕</button></div>`;
  }
  function drawWeekly() {
    exampleBadge.hidden = !settings.example;
    const rows = ORDER.map(day => {
      const ranges = settings.weekly[day] || [];
      return `<div class="a-weekly-row" data-day="${day}"><label class="a-switch-line"><span class="a-switch"><input type="checkbox" data-open ${ranges.length ? 'checked' : ''} /><span></span></span><b>${DAYS[day]}</b></label><div class="a-ranges">${ranges.map(([a, b]) => rangeRow(a, b)).join('')}<button type="button" class="a-btn-ghost a-add-range" data-add-range>+ Ajouter une plage</button></div></div>`;
    }).join('');
    const box = document.querySelector('[data-weekly-rows]');
    box.innerHTML = rows;
    box.querySelectorAll('.a-weekly-row').forEach(row => {
      const sync = () => row.classList.toggle('is-off', !row.querySelector('[data-open]').checked);
      sync();
      row.querySelector('[data-open]').addEventListener('change', () => {
        if (row.querySelector('[data-open]').checked && !row.querySelector('.a-range')) row.querySelector('[data-add-range]').insertAdjacentHTML('beforebegin', rangeRow());
        sync();
      });
    });
  }
  document.querySelector('[data-weekly-rows]').addEventListener('click', event => {
    if (event.target.closest('[data-add-range]')) event.target.closest('[data-add-range]').insertAdjacentHTML('beforebegin', rangeRow('15:00', '18:00'));
    if (event.target.closest('[data-remove-range]')) event.target.closest('.a-range').remove();
  });
  document.querySelector('[data-weekly-form]').addEventListener('submit', event => {
    event.preventDefault();
    const weekly = {};
    event.target.querySelectorAll('.a-weekly-row').forEach(row => {
      const open = row.querySelector('[data-open]').checked;
      weekly[row.dataset.day] = !open ? [] : [...row.querySelectorAll('.a-range')].map(r => [...r.querySelectorAll('input')].map(i => i.value))
        .filter(([a, b]) => a && b && toMinutes(b) > toMinutes(a)).sort((x, y) => toMinutes(x[0]) - toMinutes(y[0]));
    });
    saveSettings({ weekly }, event.target);
  });

  function drawExceptions() {
    const list = (settings.exceptions || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    document.querySelector('[data-exceptions-empty]').hidden = list.length > 0;
    const body = document.querySelector('[data-exceptions-table]');
    body.innerHTML = list.map(item => `<tr class="${item.date < today ? 'is-muted' : ''}"><td>${dateLabel(item.date)}</td><td>${item.closed ? 'Fermé toute la journée' : 'Ouvert de ' + (item.ranges || []).map(r => r.join(' à ')).join(', ')}</td><td>${esc(item.note || '—')}</td><td class="a-row-actions"><button type="button" class="a-icon-btn danger" data-remove-exception="${item.date}" title="Retirer">✕</button></td></tr>`).join('');
    body.querySelectorAll('[data-remove-exception]').forEach(button => button.addEventListener('click', () => {
      saveSettings({ exceptions: settings.exceptions.filter(e => e.date !== button.dataset.removeException) }, null);
    }));
  }
  const exceptionForm = document.querySelector('[data-exception-form]');
  const syncKind = () => { const hours = exceptionForm.elements.kind.value === 'hours'; exceptionForm.elements.from.disabled = !hours; exceptionForm.elements.to.disabled = !hours; };
  exceptionForm.elements.kind.addEventListener('change', syncKind);
  syncKind();
  exceptionForm.elements.date.min = today;
  exceptionForm.addEventListener('submit', async event => {
    event.preventDefault();
    const f = exceptionForm.elements;
    const hours = f.kind.value === 'hours';
    if (hours && !(f.from.value && f.to.value && toMinutes(f.to.value) > toMinutes(f.from.value))) { f.to.setCustomValidity('L’heure de fin doit venir après l’heure de début.'); f.to.reportValidity(); setTimeout(() => f.to.setCustomValidity(''), 2000); return; }
    const item = hours ? { date: f.date.value, ranges: [[f.from.value, f.to.value]], note: f.note.value.trim() } : { date: f.date.value, closed: true, note: f.note.value.trim() };
    await saveSettings({ exceptions: (settings.exceptions || []).filter(e => e.date !== item.date).concat(item) }, exceptionForm);
    exceptionForm.reset(); syncKind();
  });

  function drawSessions() {
    document.querySelector('[data-session-rows]').innerHTML = settings.sessions.map(s => `<div class="a-session" data-minutes="${s.minutes}"><p><b>Séance de ${duration(s.minutes)}</b></p><label class="a-field">Tarif (TND)<input name="price-${s.minutes}" type="number" min="0" step="1" value="${s.price ?? ''}" placeholder="À confirmer" /></label><label class="a-field a-checkbox"><span class="a-switch"><input type="checkbox" name="enabled-${s.minutes}" ${s.enabled !== false ? 'checked' : ''} /><span></span></span> Proposée sur le site</label></div>`).join('');
  }
  document.querySelector('[data-sessions-form]').addEventListener('submit', event => {
    event.preventDefault();
    const f = event.target.elements;
    const sessions = settings.sessions.map(s => ({ minutes: s.minutes, price: f['price-' + s.minutes].value === '' ? null : Math.max(0, Number(f['price-' + s.minutes].value)), enabled: f['enabled-' + s.minutes].checked }));
    if (!sessions.some(s => s.enabled)) { const first = f['enabled-' + settings.sessions[0].minutes]; first.setCustomValidity('Gardez la séance proposée : sans elle, plus personne ne peut demander de séance.'); first.reportValidity(); setTimeout(() => first.setCustomValidity(''), 2000); return; }
    saveSettings({ sessions }, event.target);
  });

  const rules = document.querySelector('[data-rules-form]');
  const RULES = ['minNoticeHours', 'horizonDays', 'bufferMinutes', 'stepMinutes'];
  function drawRules() {
    RULES.forEach(key => { rules.elements[key].value = settings[key]; });
    rules.elements.confirmWeeks.checked = !!settings.confirmWeeks;
  }
  rules.addEventListener('submit', event => {
    event.preventDefault();
    const values = { confirmWeeks: rules.elements.confirmWeeks.checked };
    RULES.forEach(key => { values[key] = Number(rules.elements[key].value); });
    saveSettings(values, rules);
  });

  function drawAll() { drawWeek(); drawBookings(); drawWeekly(); drawExceptions(); drawSessions(); drawRules(); }
  document.querySelectorAll('[data-week-step]').forEach(button => button.addEventListener('click', () => { weekStart = addDays(weekStart, 7 * Number(button.dataset.weekStep)); drawWeek(); }));
  drawAll();
  // New bookings from the site appear without reloading the page.
  setInterval(async () => { const data = await store.load(); if (!data) return; bookings = data.bookings; drawWeek(); drawBookings(); }, 30000);
}

/* ---------------------------------------------------------------- Dashboard: the next sessions ---------------------------------------------------------------- */
async function dashboard() {
  const data = await store.load();
  if (!data) return;
  const now = Date.now();
  const next = data.bookings.filter(b => bookingState(b, now) === 'confirmed' && b.endMs > now).sort((a, b) => a.startMs - b.startMs).slice(0, 6);
  const panel = document.querySelector('[data-next-sessions]');
  if (!panel) return;
  panel.hidden = false;
  document.querySelector('[data-next-sessions-empty]').hidden = next.length > 0;
  document.querySelector('[data-next-sessions-table]').innerHTML = next.map(b => `<tr><td>${dateLabel(b.date)}</td><td>${b.start}–${b.end}</td><td>${duration(b.minutes)}</td><td>${esc(b.client?.name || '—')}${isDemo(b) ? ' <small class="a-note">aperçu, non payée</small>' : ''}</td><td>${esc(b.client?.phone || '—')}</td></tr>`).join('');
}

/* ---------------------------------------------------------------- Formations ---------------------------------------------------------------- */
// Until Rayda saves her own list, the page shows the one the site was built with; her first change saves that whole list
// to the server, then applies the change.
const STATUS_WORDS = { soon: 'Bientôt', published: 'Publiée', hidden: 'Masquée' };
async function coursesPage() {
  const body = document.querySelector('[data-courses-table]');
  let list = [];
  let fromServer = false;
  async function load() {
    const r = await admin('courses');
    if (!r.ok) { loadError(reasonText(r)); return; }
    fromServer = r.data.courses.length > 0;
    list = fromServer
      ? r.data.courses.map(c => ({ id: c.courseId, status: c.status, fr: c.fr || {}, ar: c.ar || {}, price: c.price ?? null, video: c.video || '' }))
      : (window.ISSOLATEJ_COURSES || []).map(c => ({ id: c.id, status: c.status === 'published' ? 'published' : 'soon', fr: c.fr || {}, ar: c.ar || {}, price: null, video: '' }));
    draw();
  }
  const toServer = c => ({ courseId: c.id, status: c.status, fr: c.fr, ar: c.ar, price: c.price, video: c.video });
  async function seed() {
    if (fromServer) return;
    for (const c of list) await admin('saveCourse', { course: toServer(c) });
    fromServer = true;
  }
  function draw() {
    body.innerHTML = list.map(c => `<tr${c.status === 'hidden' ? ' class="is-muted"' : ''}><td><b>${esc(c.fr?.title)}</b>${c.ar?.title ? `<small class="a-note" dir="rtl" lang="ar">${esc(c.ar.title)}</small>` : ''}</td><td><select class="a-field a-inline-select" data-course-status="${esc(c.id)}">${Object.entries(STATUS_WORDS).map(([value, word]) => `<option value="${value}"${c.status === value ? ' selected' : ''}>${word}</option>`).join('')}</select></td><td>${money(c.price)}</td><td>${c.video ? `<a href="${esc(c.video)}" target="_blank" rel="noopener noreferrer">Lien ↗</a>` : '—'}</td><td class="a-row-actions"><button type="button" class="a-icon-btn danger" data-remove-course="${esc(c.id)}" title="Retirer">✕</button></td></tr>`).join('');
    body.querySelectorAll('[data-course-status]').forEach(select => select.addEventListener('change', async () => {
      await seed();
      const course = list.find(c => c.id === select.dataset.courseStatus);
      const r = await admin('saveCourse', { course: toServer(Object.assign({}, course, { status: select.value })) });
      if (!r.ok) loadError(reasonText(r));
      load();
    }));
    body.querySelectorAll('[data-remove-course]').forEach(button => twoStep(button, '?', async () => {
      await seed();
      await admin('removeCourse', { courseId: button.dataset.removeCourse });
      load();
    }));
  }
  const form = document.querySelector('[data-add-course-form]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const f = form.elements;
    if (!f.titleFr.value.trim()) return;
    await seed();
    const r = await admin('saveCourse', { course: { status: 'soon', fr: { title: f.titleFr.value, text: f.textFr.value }, ar: { title: f.titleAr.value, text: f.textAr.value }, price: f.price.value, video: f.video.value } });
    if (!r.ok) { loadError(reasonText(r)); return; }
    form.reset();
    flashSaved(form);
    load();
  });
  await load();
}

if (!ACCESS) { /* leaving: no admin link in this browser (src/admin-api.js) */ }
else if (page === 'coaching') coachingPage();
else if (page === 'dashboard') dashboard();
else if (page === 'courses') coursesPage();
