// A session in video (30 December 2026), on two pages (src/session-pages.mjs):
// - on the Formations page, its overview: buy it by Wafa Cash, or enter the password, which leads to the session;
// - on its own page, behind the same password: it plays there, or downloads.
// The password is kept in this browser, so it is typed once; the server gives a pass good for twelve hours in exchange
// (base44/server/seance.js), and a new one is asked for here when it is over. The film comes from the site's worker
// (/seance/<session>); if the worker can't, from the function itself.
import { call, shopState } from './backend.js';

const ar = document.documentElement.lang === 'ar';
const slide = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const money = value => new Intl.NumberFormat(ar ? 'ar-TN' : 'fr-TN', { maximumFractionDigits: 0 }).format(value) + (ar ? '\u00a0د.ت' : '\u00a0TND');
const T = ar ? {
  opening: 'جارٍ الفتح…', enter: 'اكتبوا كلمة السر', play: 'تشغيل الجلسة', again: 'إعادة المحاولة', size: mb => mb + ' ميغابايت',
  empty: 'اكتبوا كلمة السر.', code: 'كلمة السر غير صحيحة. تحقّقوا منها، أو اطلبوها من رايدا.',
  changed: 'تغيّرت كلمة السر. اطلبوا الجديدة من رايدا.', busy: 'محاولات كثيرة من هنا اليوم. أعيدوا المحاولة غدًا، أو راسلوا رايدا.',
  soon: 'الفيديو غير متاح بعد. أعيدوا المحاولة لاحقًا.', offline: 'لا يوجد اتصال. تحقّقوا منه ثم أعيدوا المحاولة.',
  server: 'تعذّر فتح الجلسة الآن. أعيدوا المحاولة بعد قليل.', cut: 'انقطع الفيديو. تحقّقوا من اتصالكم ثم أعيدوا المحاولة.',
  ordering: 'جارٍ إرسال طلبكم…', later: 'يُؤكَّد لاحقًا', of: price => ': ' + price,
  order: {
    name: 'اكتبوا اسمكم.', phone: 'أدخلوا رقم هاتف كاملًا.', phone_mismatch: 'الرقمان غير متطابقين.', wafa: 'وافقوا على الدفع عبر وفا كاش لإتمام الطلب.',
    too_many: 'لديكم ثلاث طلبات تنتظر تأكيد رايدا. ستؤكّدها أولًا، ثم يمكنكم الطلب من جديد.', busy: 'أُرسلت طلبات كثيرة من هنا اليوم. أعيدوا المحاولة غدًا، أو راسلوا رايدا.',
    sold_out: 'الجلسة غير متاحة بعد. أعيدوا المحاولة لاحقًا.', offline: 'لم يُرسل الطلب. تحقّقوا من اتصالكم ثم أعيدوا المحاولة.'
  }
} : {
  opening: 'Ouverture…', enter: 'Entrer le mot de passe', play: 'Lire la séance', again: 'Réessayer', size: mb => mb + ' Mo',
  empty: 'Entrez le mot de passe.', code: 'Ce mot de passe n’est pas le bon. Vérifiez-le, ou demandez-le à Rayda.',
  changed: 'Le mot de passe a changé. Demandez le nouveau à Rayda.', busy: 'Trop d’essais depuis cette connexion aujourd’hui. Réessayez demain, ou écrivez à Rayda.',
  soon: 'La vidéo n’est pas encore en ligne. Réessayez un peu plus tard.', offline: 'Pas de connexion. Vérifiez-la, puis réessayez.',
  server: 'La séance ne s’ouvre pas pour le moment. Réessayez dans un instant.', cut: 'La vidéo s’est arrêtée. Vérifiez votre connexion, puis réessayez.',
  ordering: 'Envoi de votre commande…', later: 'à confirmer', of: price => '\u00a0: ' + price,
  order: {
    name: 'Indiquez votre prénom.', phone: 'Entrez un numéro de téléphone complet.', phone_mismatch: 'Les deux numéros ne correspondent pas.', wafa: 'Cochez « Je paie par Wafa Cash » pour commander.',
    too_many: 'Vous avez déjà trois commandes qui attendent la confirmation de Rayda. Elle les confirme d’abord ; vous pourrez commander à nouveau ensuite.', busy: 'Beaucoup de commandes sont parties d’ici aujourd’hui. Réessayez demain, ou écrivez à Rayda.',
    sold_out: 'La séance n’est pas encore en ligne. Réessayez un peu plus tard.', offline: 'La commande n’est pas partie. Vérifiez votre connexion, puis réessayez.'
  }
};
const say = (node, text) => { node.textContent = text; node.hidden = !text; };
const keep = (key, value, store = () => localStorage) => { try { if (value) store().setItem(key, value); else store().removeItem(key); } catch { /* this page only */ } };
const kept = (key, store = () => localStorage) => { try { return store().getItem(key) || ''; } catch { return ''; } };

/* ---------------------------------------------------------------- The password ---------------------------------------------------------------- */
// The password of one session, and the pass it is exchanged for. `ask` answers '' when it is the right one, or why not.
function access(id) {
  const KEY = 'is-seance-' + id, tab = () => sessionStorage;
  let held = kept(KEY);
  return {
    pass: null,
    get code() { return held; },
    keepCode(code) { held = code; keep(KEY, code); },
    async ask(code) {
      const r = await call('seance', { action: 'open', id, code });
      if (r.ok && r.data.ok) { this.pass = Object.assign(r.data, { at: Date.now() }); return ''; }
      return r.status === 0 ? 'offline' : ['code', 'busy', 'soon'].includes(r.data.reason) ? r.data.reason : 'server';
    },
    // From the Formations page to the session's own, the pass goes along: it opens at once.
    hand() { keep(KEY, JSON.stringify(this.pass), tab); },
    take() {
      let pass = null;
      try { pass = JSON.parse(kept(KEY, tab) || 'null'); } catch { /* not ours */ }
      keep(KEY, '', tab);
      if (pass?.pass && Date.now() - pass.at < 600000) this.pass = pass;
      return !!this.pass;
    }
  };
}
// The form that takes it. `opened()` runs with the right password; `state(name)` follows: opening, locked.
function passwordForm(form, entry, opened, state = () => {}) {
  const field = form.elements.code, submit = form.querySelector('[type="submit"]'), label = form.querySelector('[data-session-submit]'), words = label.textContent, error = form.querySelector('[data-session-error]');
  let busy = false;
  const work = on => { busy = on; submit.disabled = on; label.textContent = on ? T.opening : words; };
  const self = {
    // `typed`: by the visitor now; otherwise the one this browser kept.
    async open(code, typed) {
      say(error, '');
      work(true); state('opening');
      const why = await entry.ask(code);
      work(false);
      if (!why) { entry.keepCode(code); opened(typed); return; }
      state('locked');
      if (why === 'code' && !typed) { entry.keepCode(''); field.value = ''; }
      say(error, T[!typed && why === 'code' ? 'changed' : why]);
      if (!typed) return;
      field.setAttribute('aria-invalid', 'true');
      field.focus(); field.select();
      form.classList.remove('is-wrong'); void form.offsetWidth; form.classList.add('is-wrong');
    },
    changed() { entry.keepCode(''); field.value = ''; say(error, T.changed); form.scrollIntoView({ block: 'center', behavior: slide }); },
    focus() { field.focus({ preventScroll: true }); form.scrollIntoView({ block: 'center', behavior: slide }); }
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    const code = field.value.trim();
    if (!code) { say(error, T.empty); field.focus(); return; }
    if (!busy) self.open(code, true);
  });
  field.addEventListener('input', () => { say(error, ''); field.removeAttribute('aria-invalid'); });
  field.disabled = submit.disabled = false;
  return self;
}

/* ---------------------------------------------------------------- On the Formations page: buy it, or enter the password ---------------------------------------------------------------- */
// Meta's Pixel, as the shop's pieces (src/commerce.js): the session looked at, then ordered, with the order's total in
// euros. Never a name, a phone number or a password.
const EUR_PER_TND = 0.3;
const tellMeta = (event, data, eventID) => { if (window.fbq) window.fbq('track', event, data, eventID ? { eventID } : {}); };
// The last moment to pay, in Tunis time.
function payByLabel(ms) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat(ar ? 'ar-TN-u-nu-latn' : 'fr-FR', { timeZone: 'Africa/Tunis', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms).map(p => [p.type, p.value]));
  return parts.weekday + ' ' + (!ar && parts.day === '1' ? '1er' : parts.day) + ' ' + parts.month + (ar ? ' على الساعة ' : ' à ') + parts.hour + ':' + parts.minute;
}
const PAY_WITHIN_MS = 48 * 3600000;

function offer(box) {
  const id = box.dataset.sessionOffer, product = 'seance-' + id, entry = access(id);
  const $ = name => box.querySelector('[data-session-' + name + ']');
  const ways = [...box.querySelectorAll('[data-session-way]')], panels = [...box.querySelectorAll('[data-session-panel]')];
  const wayTo = name => ways.find(button => button.dataset.sessionWay === name);
  const go = from => { const page = box.dataset.page; if (window.IssolatejLeaf) window.IssolatejLeaf.go(page, from); else location.href = page; };
  let looked = false;

  // One way open at a time; pressed again, it folds.
  function choose(name) {
    ways.forEach(button => button.setAttribute('aria-expanded', String(button.dataset.sessionWay === name)));
    $('ways').dataset.open = name;
    panels.forEach(panel => { panel.hidden = panel.dataset.sessionPanel !== name; });
    const panel = panels.find(p => !p.hidden);
    if (!panel) return;
    if (name === 'code') panel.querySelector('input').focus({ preventScroll: true });
    const place = panel.getBoundingClientRect();
    if (place.bottom > innerHeight - 90) panel.scrollIntoView({ block: place.height > innerHeight - 160 ? 'start' : 'center', behavior: slide });
    if (name === 'buy' && !looked) { looked = true; tellMeta('ViewContent', { content_type: 'product', content_ids: [product] }); }
  }
  ways.forEach(button => button.addEventListener('click', () => {
    if (button.dataset.sessionWay === 'code' && entry.code) { go(button); return; }
    choose(button.getAttribute('aria-expanded') === 'true' ? '' : button.dataset.sessionWay);
  }));

  // The password: the right one leads to the session's page. Someone who has already opened it here goes straight there.
  passwordForm($('form'), entry, () => { entry.hand(); go($('form').querySelector('[type="submit"]')); });
  if (entry.code) wayTo('code').textContent = wayTo('code').dataset.mine;

  // Its price, and whether it can be bought yet (the admin has its price, its password and its video).
  let price = null;
  shopState().then(state => {
    if (!state) return; // unreachable: the page as it is
    const row = (state.sessions || []).find(s => s.id === id);
    price = row?.price ?? null;
    if (!row?.ready) {
      $('ways').hidden = true; choose(''); $('soon').hidden = false;
      const badge = document.querySelector('[data-session-badge]'); // in the first section, over the first session
      if (badge && box.id === 'seance') badge.textContent = badge.dataset.sessionBadge;
      return;
    }
    $('price').hidden = false;
    $('price').querySelector('b').textContent = price ? money(price) : T.later;
    $('price-of').textContent = price ? T.of(money(price)) : '';
  });

  /* ---------------- the order */
  const buy = $('buy'), send = buy.querySelector('[type="submit"]'), label = $('order'), words = label.textContent, error = $('buy-error'), field = buy.elements;
  const digits = value => String(value).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
  const BOUGHT = 'is-achat-' + id;
  // What to pay, to whom and by when; it stays on the page until then, for whoever closes it before going to pay.
  function thanks(order, now) {
    $('number').textContent = order.number;
    $('total').textContent = order.total ? money(order.total) : '';
    $('known').hidden = !order.total; $('unknown').hidden = !!order.total;
    $('payby').textContent = payByLabel(order.payBy);
    buy.hidden = true;
    const box = $('bought');
    box.hidden = false;
    if (!now) return;
    window.IssolatejLeaf?.bloom?.(box);
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'center', behavior: slide });
  }
  try { const order = JSON.parse(kept(BOUGHT) || 'null'); if (order && order.payBy > Date.now() && !entry.code) { thanks(order); choose('buy'); } else if (order) keep(BOUGHT, ''); } catch { /* not ours */ }

  function refuse(why, input) {
    say(error, T.order[why] || T.order.offline);
    if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } else error.scrollIntoView({ block: 'center', behavior: slide });
  }
  buy.addEventListener('input', event => { say(error, ''); event.target.removeAttribute('aria-invalid'); });
  buy.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    if (!field.name.value.trim()) return refuse('name', field.name);
    if (digits(field.phone.value).length < 8) return refuse('phone', field.phone);
    if (digits(field.phoneConfirm.value).slice(-8) !== digits(field.phone.value).slice(-8)) return refuse('phone_mismatch', field.phoneConfirm);
    if (!field.wafa.checked) return refuse('wafa', field.wafa);
    send.disabled = true;
    label.textContent = T.ordering;
    const r = await call('shop', {
      action: 'order', items: [{ productId: product, quantity: 1, format: 'Vidéo' }], payment: 'wafacash', lang: ar ? 'ar' : 'fr',
      client: { name: field.name.value.trim(), phone: field.phone.value.trim(), phoneConfirm: field.phoneConfirm.value.trim() }
    });
    send.disabled = false;
    label.textContent = words;
    if (!r.ok) { refuse(r.data?.problems?.[0]?.reason || 'offline'); return; }
    const total = r.data.priceToConfirm ? 0 : Number(r.data.total) || 0;
    tellMeta('Purchase', { value: Math.round(total * EUR_PER_TND * 100) / 100, currency: 'EUR', content_type: 'product', content_ids: [product], num_items: 1 }, String(r.data.number || Date.now()));
    const order = { number: r.data.number || '', total, payBy: Date.now() + PAY_WITHIN_MS };
    keep(BOUGHT, JSON.stringify(order));
    buy.reset();
    thanks(order, true);
  });
  send.disabled = false;
}

/* ---------------------------------------------------------------- Its own page: the film ---------------------------------------------------------------- */
function session(box) {
  const id = box.dataset.session, entry = access(id);
  const $ = name => box.querySelector('[data-session-' + name + ']');
  const screen = $('screen'), cover = $('cover'), disc = $('play'), video = $('video'), download = $('download'), stopped = $('stopped');
  const ways = ['/seance/' + id, '/functions/seance'];
  let way = 0, failures = 0;

  // Whole addresses, not « /seance/… »: the site fetches such links ahead when a pointer comes near (src/motion.js),
  // which would download the film.
  const address = (n, more = '') => location.origin + ways[n] + '?k=' + encodeURIComponent(entry.pass.pass) + more;
  function state(name) {
    box.dataset.state = name;
    disc.setAttribute('aria-label', name === 'open' ? T.play : T.enter);
  }
  const lock = passwordForm($('form'), entry, show, state);

  function show(typed) {
    state('open');
    $('locked').hidden = true;
    $('opened').hidden = false;
    video.poster = cover.currentSrc || cover.src;
    video.hidden = false;
    $('size').textContent = T.size(Math.round(entry.pass.size / 1e6));
    links();
    load(0, false);
    checkWorker();
    if (typed) { // the phone's keyboard goes, and the film comes into view
      disc.focus({ preventScroll: true });
      const seen = screen.getBoundingClientRect();
      if (seen.top < 70 || seen.bottom > innerHeight - 90) screen.scrollIntoView({ block: 'center', behavior: slide });
    }
  }
  // The password changed while the page was open: the film closes, and the page asks for the new one.
  function close() {
    entry.pass = null;
    video.removeAttribute('src'); video.load();
    video.hidden = true;
    box.classList.remove('is-playing');
    $('opened').hidden = true;
    $('locked').hidden = false;
    state('locked');
    lock.changed();
  }
  const links = () => { download.href = address(way, '&dl=1' + (ar ? '&l=ar' : '') + '&n=' + encodeURIComponent(box.dataset.file)); };
  // Where the film is, where it must go back to, where this loading of it began, and whether it was playing.
  let last = 0, wanted = 0, began = 0, playing = false;
  function load(at, play) {
    say(stopped, '');
    wanted = began = at;
    video.src = address(way);
    if (at > 0) video.addEventListener('loadedmetadata', () => { video.currentTime = at; if (play) video.play().catch(() => {}); }, { once: true });
    video.load();
  }
  // Once: can the worker read the film? Otherwise the player and the download take the second way.
  async function checkWorker() {
    if (way) return;
    let ok = false;
    try { ok = (await (await fetch('/seance/ok?k=' + encodeURIComponent(entry.pass.pass), { cache: 'no-store' })).text()).trim() === 'ok'; } catch { /* no worker */ }
    box.dataset.way = ok ? 'worker' : 'function';
    if (ok || way || !entry.pass) return;
    way = 1;
    links();
    if (video.paused && !video.currentTime) load(0, false);
  }

  disc.addEventListener('click', () => {
    if (box.dataset.state !== 'open') { lock.focus(); return; }
    if (video.error) { failures = 0; resume(); } else video.play().catch(() => { video.controls = true; });
  });
  // The browser's own controls from the first play on: before it, the page's button is the only one.
  video.addEventListener('play', () => { playing = true; video.controls = true; box.classList.add('is-playing'); });
  video.addEventListener('pause', () => { if (!video.error) playing = false; });
  video.addEventListener('ended', () => { last = 0; box.classList.remove('is-playing'); });
  // A jump that never came (the connection went just then) is the place to come back to.
  video.addEventListener('seeking', () => { if (!video.error && video.readyState) wanted = video.currentTime; });
  video.addEventListener('timeupdate', () => {
    if (video.error || video.seeking || (wanted && video.currentTime < wanted - 1)) return;
    if (video.currentTime > began + 20) failures = 0; // it goes on well
    wanted = 0;
    last = video.currentTime;
  });

  // The film stopped: a pass that is over (a page left open all day), a slice that did not come, the connection. First a
  // new pass, then the second way in, each time from where it was; then it says so, and the button tries again.
  async function resume() {
    failures++;
    const at = wanted || last, going = playing;
    const why = failures > 3 ? 'cut' : await entry.ask(entry.code);
    if (why === 'code') { close(); return; }
    if (why) {
      video.controls = false;
      box.classList.remove('is-playing');
      disc.setAttribute('aria-label', T.again);
      say(stopped, T[why === 'offline' ? 'cut' : why]);
      return;
    }
    if (failures > 1) way = 1;
    links();
    load(at, going);
  }
  const isOver = () => entry.pass && Date.now() - entry.pass.at > 11.9 * 3600000;
  video.addEventListener('error', () => { if (entry.pass) resume(); });
  video.addEventListener('waiting', () => { if (isOver()) resume(); });
  window.addEventListener('online', () => { if (entry.pass && video.error) { failures = 0; resume(); } });

  // Facebook's and Instagram's own browsers play the film but can't download it.
  $('inapp').hidden = !/FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent);

  state('locked');
  if (entry.take()) show(false);
  else if (entry.code) { $('form').elements.code.value = entry.code; lock.open(entry.code, false); }
}

document.querySelectorAll('[data-session-offer]').forEach(offer);
document.querySelectorAll('[data-session]').forEach(session);
