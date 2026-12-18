// The coaching pages at work: the agenda on /coaching/ (a request for a time) and the request's page on
// /coaching/paiement/ (how to pay by Wafa Cash, the transfer's reference, then the confirmed session), in French and
// Arabic. The rules live in coaching-core.js and the agenda on the server (coaching-store.js); this file only draws
// them and reacts to clicks.
import { daysOverview, daySlots, sessionFor, bookingState, tunisNow, weekday, icsFor } from './coaching-core.js';
import { coachingStore as store, requestUrl } from './coaching-store.js';
import { call } from './backend.js';

const root = document.querySelector('[data-coaching]');
const ar = root?.dataset.lang === 'ar';
// The time this browser holds while paying: its booking's id and the key the server gave with the hold (letting the
// time go, or the demo step, needs the key). Kept for this tab only.
const HOLD_KEY = 'coaching-hold';
function heldHold() {
  try { const held = JSON.parse(sessionStorage.getItem(HOLD_KEY) || 'null'); return held && held.id ? held : null; } catch { return null; }
}

const T = ar ? {
  months: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  weekdays: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  narrow: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'],
  prev: 'الشهر السابق', next: 'الشهر الموالي',
  minutes: m => (Number(m) === 90 ? 'ساعة ونصف' : Number(m) === 60 ? 'ساعة' : m + ' دقيقة'),
  money: v => new Intl.NumberFormat('ar-TN', { maximumFractionDigits: 0 }).format(v) + ' د.ت',
  priceUnknown: 'السعر يُؤكَّد لاحقًا',
  free: n => (n === 1 ? 'وقت واحد متاح' : n === 2 ? 'وقتان متاحان' : n <= 10 ? n + ' أوقات متاحة' : n + ' وقتًا متاحًا'),
  dayStatus: { full: 'محجوز بالكامل', closed: 'غير متاح', soon: 'قريب جدًا للحجز' },
  progress: n => 'المرحلة ' + n + ' من 5', change: 'تغيير',
  noSlots: 'لا يوجد وقت متاح في هذا اليوم.', pickDay: 'اختاروا يومًا أولًا.', taken: 'محجوز',
  noDays: 'لا توجد أوقات متاحة حاليًا. أعيدوا المحاولة لاحقًا.',
  chooseSlot: 'اختاروا يومًا وساعة.', holding: 'جارٍ إرسال طلبكم…',
  errors: { taken: 'تمّ حجز هذا الوقت للتوّ. اختاروا وقتًا آخر.', closed: 'هذا الوقت لم يعد متاحًا. اختاروا وقتًا آخر.', horizon: 'هذا الوقت لم يعد متاحًا. اختاروا وقتًا آخر.', session: 'هذه المدة لم تعد مقترحة.', client: 'تثبّتوا من الاسم ورقم الهاتف والبريد الإلكتروني.', offline: 'تعذّر إرسال الطلب. تثبّتوا من الاتصال وأعيدوا المحاولة.', too_many: 'لديكم طلبان في انتظار الدفع. ادفعوا أحدهما أو ألغوه قبل طلب وقت آخر.', busy: 'تلقّينا طلبات كثيرة اليوم. أعيدوا المحاولة غدًا.', crowded: 'طلبات كثيرة تنتظر هذا الوقت: اختاروا وقتًا آخر.', form: 'انتهت صلاحية الصفحة. أعيدوا تحميلها ثم أرسلوا طلبكم من جديد.', early: 'انتهت صلاحية الصفحة. أعيدوا تحميلها ثم أرسلوا طلبكم من جديد.', setup: 'تعذّر إرسال الطلب. أعيدوا المحاولة بعد قليل.' },
  cancelledNotice: 'أُلغي طلبكم.',
  heldNotice: (day, time) => 'طلبكم ليوم ' + day + ' على الساعة ' + time + ' ينتظر دفعكم عبر وفا كاش.', resume: 'عرض طلبي', release: 'إلغاء طلبي',
  session: 'جلسة كوتشينغ مع رايدا', duration: 'المدة', day: 'اليوم', time: 'الساعة', price: 'السعر', to: ' – ',
  reqTitle: 'سجّلنا طلبكم.', notBooked: 'لم تُحجز الجلسة بعد: يصبح الوقت لكم بمجرد أن تؤكّد رايدا دفعكم عبر وفا كاش.',
  howTitle: 'لحجزها',
  step1: (amount, name, city) => 'أرسلوا <b>' + amount + '</b> عبر وفا كاش (Wafa Cash) إلى <b dir="ltr">' + name + '</b>، مدينة الوصول: ' + city + '، تونس.',
  step2: 'اكتبوا أدناه مرجع التحويل المكتوب على وصلكم.',
  deadline: date => 'يجب أن يصل الدفع إلى رايدا قبل ' + date + '، أي قبل الجلسة بـ24 ساعة.',
  firstWins: 'قد يطلب أشخاص آخرون الوقت نفسه: أول دفع تؤكّده رايدا يحجزه. كلّما دفعتم أبكر، تأكّدت جلستكم أبكر.',
  emailSent: 'تمّ تأكيد بريدكم الإلكتروني: وصلتكم عليه هذه المعلومات، وسيصلكم عليه تأكيد جلستكم.',
  emailCheck: 'خطوة أخيرة: أرسلنا إليكم رسالة عبر البريد الإلكتروني. افتحوها واضغطوا على الرابط لتأكيد بريدكم: يصل طلبكم عندها إلى رايدا، وتصلكم عبر البريد هذه المعلومات ثم تأكيد جلستكم.',
  emailNowVerified: 'شكرًا، تمّ تأكيد بريدكم الإلكتروني.',
  refCode: 'مرجع تحويل وفا كاش', refCodePh: 'الرمز المكتوب على الوصل', refSender: 'اسم الشخص الذي أرسل المبلغ', refSenderPh: 'الاسم واللقب',
  refSend: 'أرسلوا المرجع', refSending: 'جارٍ الإرسال…', refAgain: 'تصحيح المرجع',
  refSent: 'وصل المرجع. تتحقّق رايدا من دفعكم، وتصلكم رسالة عبر البريد الإلكتروني بمجرد تأكيد جلستكم.',
  refNoKey: 'لإرسال المرجع، افتحوا هذه الصفحة من الرابط الذي وصلكم عبر البريد الإلكتروني.',
  refErrors: { code: 'تثبّتوا من مرجع التحويل.', sender: 'اكتبوا اسم الشخص الذي أرسل المبلغ.', closed: 'لم يعد هذا الطلب يقبل مرجعًا.', confirmed: 'جلستكم مؤكّدة بالفعل.', too_many: 'أرسلتم المرجع ثلاث مرات: ستتحقّق منه رايدا.', offline: 'تعذّر إرسال المرجع. تثبّتوا من الاتصال وأعيدوا المحاولة.' },
  cancel: 'إلغاء طلبي', priceUnknownPay: 'ثمن الجلسة',
  missing: 'لم نجد هذا الطلب. افتحوه من الرابط الذي وصلكم في البريد الإلكتروني.', expired: 'انتهت مهلة الدفع: لم يُحجز هذا الطلب. اختاروا وقتًا آخر.', cancelled: 'أُلغي هذا الطلب.',
  takenText: 'حجز هذا الوقت شخص آخر تأكّد دفعه أولًا. اختاروا وقتًا آخر.', back: 'العودة إلى الأجندة',
  doneTitle: 'جلستكم مؤكّدة.', doneText: 'تلقّت رايدا دفعكم عبر وفا كاش: لا شيء آخر عليكم القيام به. يقع الاتصال بكم قبل الجلسة لإعطائكم تفاصيلها.',
  addCalendar: 'أضيفوها إلى أجندتي', home: 'العودة إلى الصفحة الرئيسية',
  calendarTitle: 'جلسة كوتشينغ مع رايدا', file: 'جلسة-رايدا.ics'
} : {
  months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  weekdays: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  narrow: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
  prev: 'Mois précédent', next: 'Mois suivant',
  minutes: m => (Number(m) === 90 ? '1 h 30' : Number(m) === 60 ? '1 heure' : m + ' minutes'),
  money: v => new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(v) + ' TND',
  priceUnknown: 'Tarif à confirmer',
  free: n => (n === 1 ? '1 créneau libre' : n + ' créneaux libres'),
  dayStatus: { full: 'complet', closed: 'indisponible', soon: 'trop proche pour réserver' },
  progress: n => 'Étape ' + n + ' sur 5', change: 'Modifier',
  noSlots: 'Aucun créneau libre ce jour-là.', pickDay: 'Choisissez d’abord un jour.', taken: 'Réservé',
  noDays: 'Aucun créneau libre pour le moment. Revenez bientôt.',
  chooseSlot: 'Choisissez un jour et une heure.', holding: 'Envoi de votre demande…',
  errors: { taken: 'Ce créneau vient d’être pris. Choisissez-en un autre.', closed: 'Ce créneau n’est plus disponible. Choisissez-en un autre.', horizon: 'Ce créneau n’est plus disponible. Choisissez-en un autre.', session: 'Cette durée n’est plus proposée.', client: 'Vérifiez votre prénom, votre numéro de téléphone et votre e-mail.', offline: 'La demande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.', too_many: 'Vous avez déjà deux demandes en attente de paiement. Payez-en une ou annulez-la avant d’en faire une autre.', busy: 'Nous avons reçu beaucoup de demandes aujourd’hui. Réessayez demain.', crowded: 'Beaucoup de demandes attendent déjà pour ce moment : choisissez-en un autre.', form: 'La page a expiré. Rechargez-la, puis envoyez à nouveau votre demande.', early: 'La page a expiré. Rechargez-la, puis envoyez à nouveau votre demande.', setup: 'La demande n’a pas pu être envoyée. Réessayez dans un moment.' },
  cancelledNotice: 'Votre demande est annulée.',
  heldNotice: (day, time) => 'Votre demande pour le ' + day + ' à ' + time + ' attend votre paiement Wafa Cash.', resume: 'Voir ma demande', release: 'Annuler ma demande',
  session: 'Séance de coaching avec Rayda', duration: 'Durée', day: 'Jour', time: 'Heure', price: 'Tarif', to: ' – ',
  reqTitle: 'Votre demande est enregistrée.', notBooked: 'La séance n’est pas encore réservée : le moment est à vous dès que Rayda confirme votre paiement Wafa Cash.',
  howTitle: 'Pour la réserver',
  step1: (amount, name, city) => 'Envoyez <b>' + amount + '</b> par Wafa Cash à <b>' + name + '</b>, ville de destination : ' + city + ' (Tunisie).',
  step2: 'Indiquez ci-dessous la référence inscrite sur votre reçu.',
  deadline: date => 'Le paiement doit parvenir à Rayda avant le ' + date + ', soit 24 heures avant la séance.',
  firstWins: 'D’autres personnes peuvent demander le même moment : le premier paiement confirmé par Rayda le réserve. Plus tôt vous payez, plus tôt votre séance est confirmée.',
  emailSent: 'Votre adresse e-mail est confirmée : ces informations vous y ont été envoyées, et la confirmation de votre séance y arrivera.',
  emailCheck: 'Dernière étape : nous vous avons envoyé un e-mail. Ouvrez-le et touchez le lien pour confirmer votre adresse : votre demande part alors chez Rayda, et vous recevez par e-mail ces informations, puis la confirmation de votre séance.',
  emailNowVerified: 'Merci, votre adresse e-mail est confirmée.',
  refCode: 'Référence du transfert Wafa Cash', refCodePh: 'Le code inscrit sur le reçu', refSender: 'Nom de la personne qui a envoyé l’argent', refSenderPh: 'Prénom et nom',
  refSend: 'Envoyer la référence', refSending: 'Envoi…', refAgain: 'Corriger la référence',
  refSent: 'Référence reçue. Rayda vérifie votre paiement : vous recevez un e-mail dès que votre séance est confirmée.',
  refNoKey: 'Pour envoyer la référence, ouvrez cette page depuis le lien reçu par e-mail.',
  refErrors: { code: 'Vérifiez la référence du transfert.', sender: 'Indiquez le nom de la personne qui a envoyé l’argent.', closed: 'Cette demande ne peut plus recevoir de référence.', confirmed: 'Votre séance est déjà confirmée.', too_many: 'Vous avez déjà envoyé la référence trois fois : Rayda la vérifie.', offline: 'La référence n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.' },
  cancel: 'Annuler ma demande', priceUnknownPay: 'le tarif de la séance',
  missing: 'Cette demande est introuvable. Ouvrez-la depuis le lien reçu par e-mail.', expired: 'Le délai de paiement est passé : cette demande n’a pas été réservée. Choisissez un autre moment.', cancelled: 'Cette demande a été annulée.',
  takenText: 'Ce moment a été réservé par une autre personne dont le paiement a été confirmé en premier. Choisissez un autre moment.', back: 'Retour à l’agenda',
  doneTitle: 'Votre séance est confirmée.', doneText: 'Rayda a bien reçu votre paiement Wafa Cash : vous n’avez plus rien à faire. Nous vous contactons avant la séance pour vous en donner les détails.',
  addCalendar: 'Ajouter à mon agenda', home: 'Retour à l’accueil',
  calendarTitle: 'Séance de coaching avec Rayda', file: 'seance-rayda.ics'
};

const lang = ar ? 'ar' : 'fr';
const bookHref = (ar ? '/ar' : '') + '/coaching/';
const arrow = '<span aria-hidden="true">↗</span>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = (url, from) => (window.IssolatejLeaf ? window.IssolatejLeaf.go(url, from) : (location.href = url));
const loader = (label, onForest) => window.IssolatejLeaf?.loader(label, onForest) || Object.assign(document.createElement('p'), { textContent: label });

function dayLabel(date, withYear) {
  const [y, m, d] = date.split('-').map(Number);
  const day = !ar && d === 1 ? '1er' : String(d);
  return T.weekdays[weekday(date)] + ' ' + day + ' ' + T.months[m - 1] + (withYear ? ' ' + y : '');
}
// A day at the start of a line or a label begins with a capital (French weekdays are written in lower case).
const cap = text => text.charAt(0).toUpperCase() + text.slice(1);
const priceLabel = price => (price == null || price === '' ? T.priceUnknown : T.money(price));
const timeLabel = booking => booking.start + T.to + booking.end;
const tunisTime = ms => { const t = tunisNow(ms); return String(Math.floor(t.minutes / 60)).padStart(2, '0') + ':' + String(t.minutes % 60).padStart(2, '0'); };

function summaryList(booking) {
  return `<dl class="c-summary-list"><div><dt>${T.duration}</dt><dd>${T.minutes(booking.minutes)}</dd></div><div><dt>${T.day}</dt><dd>${cap(dayLabel(booking.date, true))}</dd></div><div><dt>${T.time}</dt><dd><bdi>${timeLabel(booking)}</bdi></dd></div><div><dt>${T.price}</dt><dd>${priceLabel(booking.price)}</dd></div></dl>`;
}

/* ---------------------------------------------------------------- The agenda: /coaching/ ---------------------------------------------------------------- */
// One question at a time: 1 duration, 2 day, 3 time, 4 details, 5 check and pay. "Continuer" moves on once the step
// is answered, "Retour" and the phone's back button go back, and the choices made so far stay above the question.
async function bookPage() {
  const card = root.querySelector('.c-booking-card');
  const calendar = root.querySelector('[data-calendar]');
  const slotsBox = root.querySelector('[data-slots]');
  const dayText = root.querySelector('[data-day-label]');
  const form = root.querySelector('[data-booking-form]');
  const error = root.querySelector('[data-booking-error]');
  const choices = root.querySelector('[data-choices]');
  const progressText = root.querySelector('[data-progress-text]');
  const stepper = root.querySelector('.c-stepper');
  const progressBlock = root.querySelector('.c-progress') || card;
  const header = document.querySelector('.g-header');
  const panels = [...root.querySelectorAll('[data-panel]')];
  const payButton = form.querySelector('[type="submit"]');
  const payLabel = payButton.innerHTML;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const labels = [...stepper.querySelectorAll('em')].map(el => el.textContent);
  const state = { step: 1, minutes: Number(root.querySelector('input[name="minutes"]:checked')?.value || 90), date: null, start: null, month: null, settings: null, bookings: [] };

  const wait = calendar.querySelector('[data-loading]');
  if (wait) wait.appendChild(loader(wait.dataset.loading));
  const params = new URLSearchParams(location.search);

  // The choices so far sit with the question; a message sits above the answer it is about.
  function placeHelpers(step) {
    const panel = panels[step - 1];
    panel.querySelector('.c-panel-lead').prepend(choices);
    panel.querySelector('.c-panel-body').prepend(error);
  }
  placeHelpers(1);

  // On a phone the step's buttons stay at the bottom of the screen while its answer is longer than the screen; they
  // get a shadow only while they float over it (their own place, marked by .c-bar-end, is still below the screen).
  // The site's "back to top" button steps aside meanwhile.
  // With the site's bar at the foot of the screen (body.g-tabbed), they float just above it, and only once the step's
  // card has come up far enough to hold them there: until then (on arrival, only the card's top shows) they keep their
  // own place (.is-low) instead of waiting half under the bar, then rise from behind it.
  const phone = window.matchMedia('(max-width: 979px)');
  let pinTick = false;
  function markPinned() {
    pinTick = false;
    const bar = panels[state.step - 1].querySelector('.c-panel-actions');
    const end = bar && bar.nextElementSibling;
    if (!end) return;
    const tabbed = phone.matches && document.body.classList.contains('g-tabbed');
    if (tabbed) {
      // The bar's height, measured by src/tabbar.js (0 while it steps aside); the buttons stop 1px into it.
      const room = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--g-tabbar-room'));
      const foot = window.innerHeight - Math.max(0, (Number.isFinite(room) ? room : 76) - 1);
      // As high as a sticky element may go: the top of the step's card, less its own margin.
      const box = bar.parentElement;
      const highest = box.getBoundingClientRect().top + (parseFloat(getComputedStyle(box).paddingTop) || 0) + (parseFloat(getComputedStyle(bar).marginTop) || 0);
      const low = highest + bar.offsetHeight > foot + 0.5;
      if (low !== bar.classList.contains('is-low')) {
        const before = bar.getBoundingClientRect().top;
        bar.classList.toggle('is-low', low);
        const rise = before - bar.getBoundingClientRect().top;
        // Rising into place: from just under the screen's edge, however far below their own place was.
        if (!low && rise > 0 && !reduce.matches && bar.animate) {
          bar.animate([{ transform: `translateY(${Math.min(rise, window.innerHeight - foot + bar.offsetHeight)}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1.08)' });
        }
      }
    } else bar.classList.remove('is-low');
    // Stuck when its own place is below what it floats over: the screen's foot, or the bar's top when the bar is there.
    const over = parseFloat(getComputedStyle(bar).bottom) || 0;
    bar.classList.toggle('is-stuck', !bar.classList.contains('is-low') && end.getBoundingClientRect().top > window.innerHeight - Math.max(0, over) + 0.5);
  }
  window.addEventListener('scroll', () => { if (!pinTick) { pinTick = true; requestAnimationFrame(markPinned); } }, { passive: true });
  window.addEventListener('resize', markPinned);
  // The bar grows, shrinks or steps aside (the buttons' bottom follows it), and the fonts can change the card's height.
  root.addEventListener('transitionend', event => { if (event.propertyName === 'bottom' && event.target.classList.contains('c-panel-actions')) markPinned(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(markPinned);
  markPinned();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => document.body.classList.toggle('c-booking-on', entry.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(card);
  }
  if (params.get('annule')) showNotice(T.cancelledNotice);

  function showNotice(text, actions) {
    let notice = root.querySelector('.c-notice');
    if (!notice) { notice = document.createElement('div'); notice.className = 'c-notice'; notice.setAttribute('role', 'status'); card.prepend(notice); }
    notice.innerHTML = `<p>${esc(text)}</p>`;
    if (actions) notice.appendChild(actions);
  }
  function showError(text) { error.textContent = text; error.hidden = !text; }

  async function load() {
    const agenda = await store.load();
    state.settings = agenda.settings;
    state.bookings = agenda.busy;
  }

  const fields = () => ['name', 'phone', 'email'].map(name => form.elements[name]);
  const detailsDone = () => fields().every(field => field.value.trim() && field.checkValidity());
  // The furthest step the answers so far allow.
  const reachable = () => (!state.date ? 2 : !state.start ? 3 : !detailsDone() ? 4 : 5);
  const endOf = start => { const end = Number(start.slice(0, 2)) * 60 + Number(start.slice(3)) + state.minutes; return String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0'); };

  function render() {
    const now = Date.now();
    const s = state.settings;
    // The hours shown are an example until Rayda saves her own.
    root.querySelector('[data-coaching-preview]').hidden = !s.example;
    // The session (since 15 December 2026, one: 1 h 30): its price, here and in the page's first lines, and whether
    // Rayda offers it.
    root.querySelectorAll('input[name="minutes"]').forEach(input => {
      const session = sessionFor(s, input.value);
      const off = !session || session.enabled === false;
      input.disabled = off;
      input.closest('.c-duration').hidden = off;
      if (session) document.querySelectorAll(`[data-price-for="${input.value}"]`).forEach(price => { price.textContent = priceLabel(session.price); });
    });
    if (!sessionFor(s, state.minutes) || sessionFor(s, state.minutes).enabled === false) {
      const first = s.sessions.find(x => x.enabled !== false);
      if (first) { state.minutes = first.minutes; const radio = root.querySelector(`input[name="minutes"][value="${first.minutes}"]`); if (radio) radio.checked = true; }
    }
    const days = daysOverview(s, state.bookings, state.minutes, now);
    const open = days.filter(d => d.status === 'open');
    // A day or a time that someone else took (or that Rayda closed) is let go.
    if (state.date && !open.some(d => d.date === state.date)) { state.date = null; state.start = null; }
    if (!state.month) state.month = (open[0] || days[0]).date.slice(0, 7);
    drawCalendar(days);
    drawSlots(now, open.length === 0);
    drawSummary();
    drawProgress();
  }

  function drawCalendar(days) {
    const byDate = Object.fromEntries(days.map(d => [d.date, d]));
    const [y, m] = state.month.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (first.getUTCDay() + 6) % 7; // weeks start on Monday
    const months = [...new Set(days.map(d => d.date.slice(0, 7)))];
    const index = months.indexOf(state.month);
    const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>';
    let cells = [1, 2, 3, 4, 5, 6, 0].map(n => `<span class="c-cal-weekday" title="${T.weekdays[n]}" aria-hidden="true">${T.narrow[n]}</span>`).join('');
    cells += '<span class="c-cal-blank"></span>'.repeat(offset);
    for (let d = 1; d <= count; d++) {
      const date = state.month + '-' + String(d).padStart(2, '0');
      const day = byDate[date];
      const status = day ? day.status : 'out';
      const selected = date === state.date;
      const label = dayLabel(date) + (day ? ' · ' + (status === 'open' ? T.free(day.free) : T.dayStatus[status]) : '');
      cells += status === 'open'
        ? `<button type="button" class="c-day is-open${selected ? ' is-selected' : ''}" data-date="${date}" aria-pressed="${selected}" aria-label="${esc(label)}"><span>${d}</span><i aria-hidden="true"></i></button>`
        : `<span class="c-day is-${status}" title="${esc(label)}"><span>${d}</span></span>`;
    }
    calendar.innerHTML = `<div class="c-cal-head"><button type="button" class="c-cal-nav" data-cal-step="-1" aria-label="${T.prev}"${index <= 0 ? ' disabled' : ''}>${chevron}</button><p class="c-cal-month" aria-live="polite">${T.months[m - 1]} ${y}</p><button type="button" class="c-cal-nav is-next" data-cal-step="1" aria-label="${T.next}"${index >= months.length - 1 ? ' disabled' : ''}>${chevron}</button></div><div class="c-cal-grid">${cells}</div>`;
  }

  function drawSlots(now, nothingOpen) {
    if (!state.date) {
      dayText.textContent = nothingOpen ? T.noDays : T.pickDay;
      slotsBox.innerHTML = '';
      return;
    }
    const slots = daySlots(state.settings, state.bookings, state.date, state.minutes, now);
    const free = slots.filter(x => x.status === 'free').length;
    dayText.textContent = cap(dayLabel(state.date)) + ' · ' + (free ? T.free(free) : T.noSlots);
    if (state.start && !slots.some(x => x.start === state.start && x.status === 'free')) state.start = null;
    slotsBox.innerHTML = slots.map(slot => slot.status === 'free'
      ? `<button type="button" class="c-slot${slot.start === state.start ? ' is-selected' : ''}" role="radio" aria-checked="${slot.start === state.start}" data-start="${slot.start}"><bdi>${slot.start}</bdi></button>`
      : `<span class="c-slot is-taken" aria-disabled="true"><bdi>${slot.start}</bdi><small>${T.taken}</small></span>`).join('');
  }

  function drawSummary() {
    const session = sessionFor(state.settings, state.minutes);
    const set = (key, value) => { const el = root.querySelector(`[data-sum="${key}"]`); if (el) el.innerHTML = value; };
    set('duration', T.minutes(state.minutes));
    set('day', state.date ? cap(dayLabel(state.date, true)) : '—');
    set('time', state.start ? `<bdi>${state.start}${T.to}${endOf(state.start)}</bdi>` : '—');
    set('price', session ? priceLabel(session.price) : '—');
    // Isolated, so a phone number or an e-mail keeps its own order on the Arabic page.
    ['name', 'phone', 'email'].forEach(name => {
      const value = esc(form.elements[name].value.trim());
      set(name, value ? `<bdi${name === 'name' ? '' : ' dir="ltr"'}>${value}</bdi>` : '—');
    });
  }

  // The progress line, the stepper's leaves, the choices so far, and which "Continuer" can be pressed.
  function drawProgress() {
    progressText.textContent = T.progress(state.step) + ' · ' + labels[state.step - 1];
    stepper.style.setProperty('--progress', (state.step - 1) / 4);
    stepper.querySelectorAll('[data-dot]').forEach(dot => {
      const n = Number(dot.dataset.dot);
      dot.classList.toggle('is-done', n < state.step);
      dot.classList.toggle('is-current', n === state.step);
      if (n === state.step) dot.setAttribute('aria-current', 'step'); else dot.removeAttribute('aria-current');
    });
    const chips = [];
    if (state.step > 1) chips.push([1, T.minutes(state.minutes)]);
    if (state.step > 2 && state.date) chips.push([2, cap(dayLabel(state.date))]);
    if (state.step > 3 && state.start) chips.push([3, state.start + T.to + endOf(state.start)]);
    choices.hidden = !chips.length;
    choices.innerHTML = chips.map(([n, text]) => `<button type="button" class="c-choice" data-goto="${n}" aria-label="${esc(T.change + ' : ' + text)}"><bdi>${esc(text)}</bdi><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4ZM14 6l4 4"/></svg></button>`).join('');
    const ready = { 1: true, 2: !!state.date, 3: !!state.start, 4: true }[state.step];
    const nextButton = root.querySelector(`[data-panel="${state.step}"] [data-next]`);
    if (nextButton) nextButton.disabled = !ready;
  }

  // Show a step: it slides in from the side it comes from, its question takes the focus, and the card's top comes
  // into view so nobody has to look for it.
  function showStep(step, { push = true } = {}) {
    const target = Math.max(1, Math.min(step, reachable()));
    const back = target < state.step;
    state.step = target;
    showError('');
    panels.forEach(panel => {
      const on = Number(panel.dataset.panel) === target;
      panel.hidden = !on;
      panel.classList.remove('is-in', 'is-back');
      if (on && !reduce.matches) { void panel.offsetWidth; panel.classList.add(back ? 'is-back' : 'is-in'); }
    });
    placeHelpers(target);
    drawSummary();
    drawProgress();
    if (push) history.pushState({ coachingStep: target }, '');
    else history.replaceState({ coachingStep: target }, '');
    root.querySelector(`#c-q${target}`)?.focus({ preventScroll: true });
    bringIntoView();
    markPinned();
  }

  // Each step starts at the top of the screen: the progress line, the question, then the choices, so a phone
  // shows the whole step without hunting for it. Going down, the site's floating header tucks away; going back
  // up, it slides in, so the line stops just under it.
  function bringIntoView() {
    let offset = 16;
    const top = progressBlock.getBoundingClientRect().top;
    if (top - offset < 0 && header && header.classList.contains('is-floating')) offset += header.offsetHeight;
    if (Math.abs(top - offset) < 12) return;
    window.scrollTo({ top: Math.max(0, window.scrollY + top - offset), behavior: reduce.matches ? 'auto' : 'smooth' });
  }

  function next() {
    if (state.step === 2 && !state.date) return showError(T.pickDay);
    if (state.step === 3 && !state.start) return showError(T.chooseSlot);
    if (state.step === 4) {
      const wrong = fields().find(field => !field.value.trim() || !field.checkValidity());
      if (wrong) { wrong.reportValidity(); return; }
    }
    showStep(state.step + 1);
  }

  calendar.addEventListener('click', event => {
    const step = event.target.closest('[data-cal-step]');
    if (step) {
      const [y, m] = state.month.split('-').map(Number);
      const month = new Date(Date.UTC(y, m - 1 + Number(step.dataset.calStep), 1));
      state.month = month.getUTCFullYear() + '-' + String(month.getUTCMonth() + 1).padStart(2, '0');
      render();
      return;
    }
    const day = event.target.closest('[data-date]');
    if (!day) return;
    if (state.date !== day.dataset.date) state.start = null;
    state.date = day.dataset.date;
    showError('');
    render();
    calendar.querySelector('.is-selected')?.focus({ preventScroll: true });
  });
  slotsBox.addEventListener('click', event => {
    const slot = event.target.closest('[data-start]');
    if (!slot) return;
    state.start = slot.dataset.start;
    showError('');
    render();
    slotsBox.querySelector('.is-selected')?.focus({ preventScroll: true });
  });
  root.querySelectorAll('input[name="minutes"]').forEach(input => input.addEventListener('change', () => {
    state.minutes = Number(input.value);
    state.start = null;
    render();
  }));
  root.addEventListener('click', event => {
    if (event.target.closest('[data-next]')) next();
    else if (event.target.closest('[data-back]')) showStep(state.step - 1);
    else if (event.target.closest('[data-goto]')) showStep(Number(event.target.closest('[data-goto]').dataset.goto));
  });
  form.addEventListener('input', () => { if (state.step === 4) showError(''); });
  // The phone's back button steps back through the questions instead of leaving the page.
  window.addEventListener('popstate', event => { if (event.state && event.state.coachingStep) showStep(event.state.coachingStep, { push: false }); });

  // Enter in a field moves on; on the last step, the form sends the request and opens its page (how to pay by Wafa
  // Cash, and where to send the transfer's reference).
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (state.step < 5) { next(); return; }
    if (!state.date || !state.start) { showStep(!state.date ? 2 : 3); return; }
    payButton.disabled = true;
    payButton.innerHTML = '';
    payButton.appendChild(loader(T.holding, true));
    const data = new FormData(form);
    const client = { name: String(data.get('name')).trim(), phone: String(data.get('phone')).trim(), email: String(data.get('email')).trim(), note: String(data.get('note') || '').trim() };
    // The form's token: asked for when the page opened; a fresh one if it was refused (too old, already used), and a
    // short wait if the page was filled in less than 2 seconds.
    let result = await store.request({ minutes: state.minutes, date: state.date, start: state.start, client, lang, form: await formToken });
    if (!result.ok && (result.reason === 'form' || result.reason === 'early')) {
      if (result.reason === 'form') formToken = store.formToken();
      await new Promise(done => setTimeout(done, 2200));
      result = await store.request({ minutes: state.minutes, date: state.date, start: state.start, client, lang, form: await formToken });
    }
    formToken = store.formToken();
    if (!result.ok) {
      payButton.disabled = false;
      payButton.innerHTML = payLabel;
      await load();
      state.start = null;
      render();
      showStep(result.reason === 'session' ? 1 : result.reason === 'client' ? 4 : ['too_many', 'busy', 'form', 'early', 'setup'].includes(result.reason) ? 5 : 3);
      showError(T.errors[result.reason] || T.errors.closed);
      return;
    }
    try { sessionStorage.setItem(HOLD_KEY, JSON.stringify({ id: result.booking.id, key: result.key })); } catch { /* the request still stands */ }
    // The request's page gets the key after « # », which never leaves the browser.
    go(requestUrl(result.booking, lang, result.key), payButton);
  });

  // A request this visitor made (they came back to the agenda): see it again, or let it go.
  async function heldSlot() {
    const held = heldHold();
    if (!held || params.get('annule')) return false;
    const { id, key } = held;
    const booking = await store.booking(id, { key });
    if (!booking || bookingState(booking, Date.now()) !== 'requested') return false;
    const actions = document.createElement('div');
    actions.className = 'c-notice-actions';
    actions.innerHTML = `<a class="g-button" href="${requestUrl(booking, lang, key)}">${T.resume} ${arrow}</a><button type="button" class="g-text-link">${T.release}</button>`;
    actions.querySelector('button').addEventListener('click', async () => {
      await store.cancel(id, key);
      try { sessionStorage.removeItem(HOLD_KEY); } catch { /* gone anyway */ }
      root.querySelector('.c-notice')?.remove();
      await load(); render();
    });
    showNotice(T.heldNotice(dayLabel(booking.date), booking.start), actions);
    return true;
  }

  let formToken = store.formToken();
  await load();
  history.replaceState({ coachingStep: 1 }, '');
  render();
  heldSlot();
  // Someone else books, a hold lapses, or Rayda changes her hours: the agenda follows. If the chosen time is gone,
  // the visitor is brought back to the times.
  const refresh = async () => {
    await load();
    const had = state.start;
    render();
    if (had && !state.start && state.step >= 3) {
      if (state.step > 3 || !state.date) showStep(state.date ? 3 : 2, { push: false });
      showError(T.errors.taken);
    }
  };
  store.subscribe(refresh);
  setInterval(refresh, 30000);

  // Back from the request's page, the browser can bring this page back exactly as it was left, the button still
  // waiting. Wake it up: the visitor sees the times again, with the notice to see their request or let it go.
  window.addEventListener('pageshow', async event => {
    if (!event.persisted) return;
    payButton.disabled = false;
    payButton.innerHTML = payLabel;
    await load();
    state.start = null;
    render();
    if (state.step > 3) showStep(3, { push: false });
    if (await heldSlot()) card.scrollIntoView({ block: 'start' });
  });
}

/* ---------------------------------------------------------------- A request's page: /coaching/paiement/ ---------------------------------------------------------------- */
// Where a request stands: how to pay by Wafa Cash and the transfer's reference to send while it waits, the session
// once Rayda has confirmed the payment, or why it ended. The key (after « # », or kept by this tab) sends the
// reference or lets the request go; without it the page only shows the state.
async function payPage() {
  const body = root.querySelector('[data-pay-body]');
  const id = new URLSearchParams(location.search).get('r');
  const held = heldHold();
  let key = '';
  try { key = decodeURIComponent(location.hash.slice(1)); } catch { /* a broken address: the tab's copy below */ }
  if (!key && held && held.id === id) key = held.key || '';
  if (key && id) { try { sessionStorage.setItem(HOLD_KEY, JSON.stringify({ id, key })); } catch { /* the address keeps it */ } }
  // Opened from the link sent to the client's e-mail address (`v`): the address is confirmed, and `v` leaves the
  // address bar so a shared or reloaded page doesn't carry it; this tab keeps it to read the request without its key.
  const params = new URLSearchParams(location.search);
  const TOKEN_KEY = 'issolatej-email-token';
  let token = params.get('v') || '';
  let justVerified = false;
  if (token && id) {
    justVerified = (await store.verify(id, token)).ok;
    try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ id, token })); } catch { /* this page only */ }
    params.delete('v');
    history.replaceState(history.state, '', location.pathname + '?' + params.toString() + location.hash);
  } else {
    try { const kept = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null'); if (kept && kept.id === id) token = kept.token; } catch { /* none kept */ }
  }
  const backLink = `<a class="g-button" href="${bookHref}">${T.back} ${arrow}</a>`;
  const message = text => { body.innerHTML = `<p class="c-message">${esc(text)}</p>${backLink}`; };
  const wafa = store.wafa();

  async function render() {
    const booking = id ? await store.booking(id, { key, token }) : null;
    if (!booking) return message(T.missing);
    const state = bookingState(booking, Date.now());
    if (state === 'confirmed') return showConfirmed(booking);
    if (state === 'cancelled') return message(booking.taken ? T.takenText : T.cancelled);
    if (state !== 'requested') return message(T.expired);
    const w = (await wafa) || { name: '', city: '' };
    const amount = booking.price == null || booking.price === '' ? T.priceUnknownPay : T.money(booking.price);
    const city = ar && /^sfax$/i.test(w.city) ? 'صفاقس (Sfax)' : esc(w.city);
    const deadline = dayLabel(tunisNow(booking.payBy).date) + (ar ? ' على الساعة ' : ' à ') + tunisTime(booking.payBy);
    const form = key ? `<form class="g-contact-form c-ref-form" data-ref-form novalidate><label>${T.refCode}<input name="code" required minlength="4" maxlength="40" autocomplete="off" dir="ltr" placeholder="${T.refCodePh}" /></label><label>${T.refSender}<input name="sender" required maxlength="80" autocomplete="name" placeholder="${T.refSenderPh}" /></label><p class="c-error" data-ref-error role="alert" hidden></p><div class="c-pay-actions"><button class="g-button" type="submit">${booking.referenceSent ? T.refAgain : T.refSend} ${arrow}</button><button type="button" class="g-text-link" data-pay-cancel>${T.cancel}</button></div></form>` : `<p class="c-message">${T.refNoKey}</p>`;
    body.innerHTML = `<h2 class="c-pay-session">${T.reqTitle}</h2><p>${T.notBooked}</p>${summaryList(booking)}
<div class="c-wafa"><h3>${T.howTitle}</h3><ol><li>${T.step1(esc(amount), esc(w.name), city)}</li><li>${T.step2}</li></ol><p class="c-deadline">${esc(T.deadline(deadline))}</p><p class="s-small">${T.firstWins}</p></div>
${booking.referenceSent ? `<p class="c-notice c-ref-done" role="status">${T.refSent}</p>` : ''}${form}<p class="s-small">${booking.emailVerified ? T.emailSent : T.emailCheck}</p>`;
    if (justVerified) { body.insertAdjacentHTML('afterbegin', `<p class="c-notice c-email-done" role="status">${T.emailNowVerified}</p>`); justVerified = false; }
    const refForm = body.querySelector('[data-ref-form]');
    if (!refForm) return;
    const refError = refForm.querySelector('[data-ref-error]');
    refForm.addEventListener('input', () => { refError.hidden = true; });
    refForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!refForm.reportValidity()) return;
      const button = refForm.querySelector('[type="submit"]'), label = button.innerHTML;
      button.disabled = true; button.innerHTML = ''; button.appendChild(loader(T.refSending, true));
      const data = new FormData(refForm);
      const r = await store.reference(booking.id, key, String(data.get('code') || '').trim(), String(data.get('sender') || '').trim());
      if (!r.ok) {
        button.disabled = false; button.innerHTML = label;
        refError.textContent = T.refErrors[r.reason] || T.refErrors.offline; refError.hidden = false;
        if (r.reason === 'confirmed' || r.reason === 'closed') render();
        return;
      }
      render();
    });
    body.querySelector('[data-pay-cancel]').addEventListener('click', async event => {
      await store.cancel(booking.id, key);
      try { sessionStorage.removeItem(HOLD_KEY); } catch { /* nothing to clear */ }
      go(bookHref + '?annule=1', event.currentTarget);
    });
  }

  // The session, once Rayda has the payment: its details, and a file to add it to one's calendar.
  function showConfirmed(booking) {
    try { sessionStorage.removeItem(HOLD_KEY); } catch { /* nothing to clear */ }
    body.innerHTML = `<h2 class="c-pay-session">${T.doneTitle}</h2>${summaryList(booking)}<p>${T.doneText}</p><div class="c-pay-actions"><a class="g-button" data-ics download="${T.file}">${T.addCalendar} ${arrow}</a><a class="g-text-link" href="${ar ? '/ar/' : '/'}">${T.home}</a></div>`;
    const ics = icsFor(Object.assign({}, booking, { createdAt: booking.createdAt || Date.now() }), T.calendarTitle, '');
    body.querySelector('[data-ics]').href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    window.IssolatejLeaf?.bloom(body);
  }

  render();
  // Back from another page, this one may come back as it was left: read the request again.
  window.addEventListener('pageshow', event => { if (event.persisted) render(); });
}

/* ---------------------------------------------------------------- The confirmation: /coaching/confirmation/ ---------------------------------------------------------------- */
// The address older messages and calendars point to: the request's own page shows everything now.
function donePage() {
  location.replace((ar ? '/ar' : '') + '/coaching/paiement/' + location.search + location.hash);
}

/* ---------------------------------------------------------------- Formations: the list Rayda keeps in the admin ---------------------------------------------------------------- */
// The courses come from the server once Rayda has saved her own list in the admin; until then the page keeps the list
// it was built with.
const courseGrid = document.querySelector('[data-courses]');
if (courseGrid) {
  call('shop', { action: 'state' }).then(r => {
    const saved = r.ok ? r.data.courses : null;
    const template = courseGrid.querySelector('.c-course');
    if (!Array.isArray(saved) || !saved.length || !template) return;
    const arabic = document.documentElement.lang === 'ar';
    courseGrid.replaceChildren(...saved.map(course => {
      const card = template.cloneNode(true);
      card.removeAttribute('data-reveal');
      card.removeAttribute('style');
      const text = (arabic ? course.ar : course.fr) || course.fr || {};
      card.querySelector('h3').textContent = text.title || course.fr?.title || '';
      card.querySelector('p').textContent = text.text || course.fr?.text || '';
      // Every course says « Bientôt » for now (Rayda, 15 December 2026): none can be bought yet, whatever the admin says.
      const badge = card.querySelector('.c-soon');
      if (badge) badge.textContent = arabic ? 'قريبًا' : 'Bientôt';
      return card;
    }));
  });
}

if (root) {
  const page = root.dataset.coaching;
  if (page === 'book') bookPage();
  else if (page === 'pay') payPage();
  else if (page === 'done') donePage();
}
