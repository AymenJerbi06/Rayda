// A session in video (30 December 2026), in French and Arabic. Aymen: « the course will have like the overview … and
// then an option to either buy or you have the access with the password … and redirect to another page and see the
// course, download it or view it ».
// - On the Formations page (sessionOffer): what the session is, then two ways, to buy it by Wafa Cash or to enter the
//   password Rayda gives once it is paid.
// - Its own page (sessionPage): the player and the download, behind the same password. Not listed by search engines, and
//   without Meta's Pixel (src/pixel.mjs).
// The overview says what Rayda says at the start of the session, no more. src/session.js runs both.
import { escapeHtml as esc } from './commerce-core.js';

const arrow = '<span aria-hidden="true">↗</span>';
export const sessionRoute = session => 'formations/' + session.slug;

const W = {
  fr: {
    root: '',
    eyebrow: 'SÉANCE EN VIDÉO', facts: minutes => minutes + ' minutes avec Rayda, en arabe tunisien.', length: minutes => minutes + ' min',
    price: 'Prix', priceLater: 'Tarif à confirmer', soon: 'Disponible très bientôt.',
    buy: 'Acheter la séance', have: 'J’ai le mot de passe', mine: 'Ouvrir ma séance',
    name: 'Votre prénom', namePh: 'Prénom', phone: 'Numéro de téléphone', phoneConfirm: 'Confirmez votre numéro', phoneConfirmPh: 'Le même numéro',
    accept: 'Je paie par Wafa Cash', acceptText: 'Un transfert à Rayda depuis une agence Wafa Cash, dans les 48 heures.',
    order: 'Commander', orderNote: 'Dès qu’elle a votre paiement, Rayda vous donne le mot de passe.',
    bought: 'Votre commande <b data-session-number></b> est bien reçue.',
    boughtSteps: [
      '<span data-session-known>Envoyez <b data-session-total></b> par Wafa Cash</span><span data-session-unknown hidden>Rayda vous confirme le montant, à envoyer par Wafa Cash</span> à <b data-wafa-name>Raida Ghrab</b>, ville de destination : <b data-wafa-city>Sfax</b> (Tunisie), avant le <b data-session-payby></b>.',
      'Gardez le reçu : Rayda vous le demande, puis vous donne le mot de passe.',
      'Revenez ici et entrez-le : votre séance s’ouvre.'
    ],
    password: 'Mot de passe', passwordText: 'Entrez le mot de passe que Rayda vous a donné.', open: 'Ouvrir la séance', enter: 'Entrer le mot de passe',
    pageEyebrow: 'VOTRE SÉANCE', lockedTitle: 'Entrez votre mot de passe.', lockedText: 'Rayda vous le donne une fois la séance payée.',
    ask: 'Pas encore achetée ?', askLink: 'Voir la séance',
    openedTitle: 'Votre séance est ouverte.', openedText: 'Regardez-la ici, ou téléchargez-la pour la garder et la revoir sans connexion.',
    download: 'Télécharger', note: 'Le fichier est lourd : préférez le Wi-Fi.',
    inapp: 'Vous êtes dans l’application Facebook ou Instagram. Pour télécharger, ouvrez cette page dans Safari ou Chrome.',
    beforeTitle: 'Avant de commencer', back: 'Toutes les formations', end: '.'
  },
  ar: {
    root: '/ar',
    eyebrow: 'جلسة بالفيديو', facts: minutes => minutes + ' دقيقة مع رايدا، بالدارجة التونسية.', length: minutes => minutes + ' دقيقة',
    price: 'السعر', priceLater: 'السعر يُؤكَّد لاحقًا', soon: 'متاحة قريبًا جدًا.',
    buy: 'شراء الجلسة', have: 'لديّ كلمة السر', mine: 'افتحوا جلستي',
    name: 'اسمكم', namePh: 'الاسم', phone: 'رقم الهاتف', phoneConfirm: 'أكّدوا رقمكم', phoneConfirmPh: 'الرقم نفسه',
    accept: 'أدفع عبر وفا كاش', acceptText: 'تحويل إلى رايدا من إحدى وكالات وفا كاش، في أجل 48 ساعة.',
    order: 'اطلبوا الجلسة', orderNote: 'عندما يصل الدفع إلى رايدا، تعطيكم كلمة السر.',
    bought: 'وصلنا طلبكم <b data-session-number dir="ltr"></b>.',
    boughtSteps: [
      '<span data-session-known>أرسلوا <b data-session-total></b> عبر وفا كاش</span><span data-session-unknown hidden>تؤكّد لكم رايدا المبلغ، وترسلونه عبر وفا كاش</span> إلى <b data-wafa-name dir="ltr">Raida Ghrab</b>، مدينة الوصول: <b data-wafa-city>صفاقس (Sfax)</b>، تونس، قبل <b data-session-payby></b>.',
      'احتفظوا بالوصل: تطلبه منكم رايدا، ثم تعطيكم كلمة السر.',
      'عودوا إلى هنا واكتبوها: تنفتح جلستكم.'
    ],
    password: 'كلمة السر', passwordText: 'اكتبوا كلمة السر التي أعطتكم إياها رايدا.', open: 'افتحوا الجلسة', enter: 'اكتبوا كلمة السر',
    pageEyebrow: 'جلستكم', lockedTitle: 'اكتبوا كلمة السر.', lockedText: 'تعطيكم إياها رايدا بعد دفع ثمن الجلسة.',
    ask: 'لم تشتروها بعد؟', askLink: 'شاهدوا الجلسة',
    openedTitle: 'جلستكم مفتوحة.', openedText: 'شاهدوها هنا، أو حمّلوها لتحتفظوا بها وتعيدوا مشاهدتها دون إنترنت.',
    download: 'تحميل الفيديو', note: 'حجم الملف كبير: يُفضَّل استعمال الواي فاي.',
    inapp: 'أنتم داخل تطبيق فيسبوك أو إنستغرام. للتحميل، افتحوا هذه الصفحة في Safari أو Chrome.',
    beforeTitle: 'قبل أن تبدؤوا', back: 'كل الدورات', end: ''
  }
};

const cover = (session, lang, sizes) => `<img class="c-player-cover" data-session-cover src="${session.cover}-1280.webp" srcset="${session.cover}-720.webp 720w, ${session.cover}-1280.webp 1280w" sizes="${sizes}" width="1280" height="720" alt="${esc(session[lang].alt)}" />`;
// Without its script the form would send the password in the address: it stays switched off until src/session.js runs.
const passwordForm = w => `<form class="g-contact-form c-session-form" data-session-form novalidate><label>${w.password}<input name="code" type="text" maxlength="40" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" dir="auto" disabled /></label><p class="c-error" data-session-error role="alert" hidden></p><button class="g-button" type="submit" disabled><span data-session-submit>${w.open}</span> ${arrow}</button></form>`;

// The session on the Formations page. Its price and whether it is ready come from the shop's server.
export function sessionOffer(session, lang, first) {
  const w = W[lang], s = session[lang], id = first ? 'seance' : 'seance-' + session.id, page = w.root + '/' + sessionRoute(session) + '/';
  const buyForm = `<form class="g-contact-form c-buy-form" data-session-buy novalidate><label>${w.name}<input name="name" autocomplete="given-name" maxlength="80" required placeholder="${w.namePh}" /></label><div class="g-form-row"><label>${w.phone}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" required placeholder="+216 •• ••• •••" /></label><label>${w.phoneConfirm}<input name="phoneConfirm" type="tel" inputmode="tel" autocomplete="off" maxlength="30" required placeholder="${w.phoneConfirmPh}" /></label></div><label class="c-accept"><input name="wafa" type="checkbox" required /><span><b>${w.accept}<i data-session-price-of></i></b><small>${w.acceptText}</small></span></label><p class="c-error" data-session-buy-error role="alert" hidden></p><button class="g-button" type="submit" disabled><span data-session-order>${w.order}</span> ${arrow}</button><p class="c-session-note">${w.orderNote}</p></form><div class="c-bought" data-session-bought tabindex="-1" hidden><p class="c-bought-title">${w.bought}</p><ol>${w.boughtSteps.map(step => `<li>${step}</li>`).join('')}</ol></div>`;
  return `<section class="c-player-section" id="${id}" data-session-offer="${session.id}" data-page="${page}"><div class="c-player-head" data-reveal><p class="g-eyebrow">${w.eyebrow}</p><h2 class="g-display">${esc(s.title)}${w.end}</h2><p>${w.facts(session.minutes)}</p></div><div class="c-player" data-reveal="up"><div class="c-session-picture"><div class="c-player-screen">${cover(session, lang, '(max-width: 700px) calc(100vw - 44px), (max-width: 1024px) 92vw, 860px')}</div><p class="c-session-know">${s.know}</p></div><div class="c-player-side"><p class="c-session-about">${s.about}</p><ul class="c-session-points">${s.points.map(point => `<li>${point}</li>`).join('')}</ul><div class="c-session-buy"><p class="c-session-price" data-session-price hidden><span>${w.price}</span><b></b></p><p class="c-session-soon" data-session-soon hidden>${w.soon}</p><div class="c-session-ways" data-session-ways><button class="g-button" type="button" data-session-way="buy" aria-expanded="false" aria-controls="${id}-acheter">${w.buy} ${arrow}</button><button class="c-way" type="button" data-session-way="code" data-mine="${w.mine}" aria-expanded="false" aria-controls="${id}-mot-de-passe">${w.have}</button></div><div class="c-session-panel" id="${id}-acheter" data-session-panel="buy" hidden>${buyForm}</div><div class="c-session-panel" id="${id}-mot-de-passe" data-session-panel="code" hidden><p>${w.passwordText}</p>${passwordForm(w)}</div></div></div></div></section>`;
}

// The session's own page: closed, the password; open, the film and its download. The lock drawn on the cover opens, then
// becomes the button that plays.
export function sessionPage(session, lang) {
  const w = W[lang], s = session[lang];
  const mark = '<svg class="c-lock" viewBox="0 0 72 72" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path class="c-lock-shackle" d="M25 33v-8a11 11 0 0 1 22 0v8"/><rect x="17" y="33" width="38" height="26" rx="6" fill="currentColor"/></svg><svg class="c-play-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
  return `<section class="c-player-section c-session-page" data-session="${session.id}" data-file="${esc(session.file)}" data-state="locked"><div class="c-player-head"><p class="g-eyebrow">${w.pageEyebrow}</p><h1 class="g-display">${esc(s.title)}${w.end}</h1></div><div class="c-player"><div class="c-player-screen" data-session-screen>${cover(session, lang, '(max-width: 700px) calc(100vw - 44px), (max-width: 1024px) 92vw, 860px')}<video data-session-video playsinline preload="metadata" hidden></video><button class="c-player-play" type="button" data-session-play aria-label="${w.enter}">${mark}</button></div><div class="c-player-side"><div data-session-locked><h2>${w.lockedTitle}</h2><p>${w.lockedText}</p>${passwordForm(w)}<p class="c-session-ask">${w.ask} <a href="${w.root}/formations/#seance">${w.askLink}</a></p></div><div data-session-opened hidden><h2>${w.openedTitle}</h2><p>${w.openedText}</p><p class="c-error" data-session-stopped role="alert" hidden></p><a class="g-button c-session-download" data-session-download download href="#">${w.download} <small data-session-size></small> ${arrow}</a><p class="c-session-note">${w.note}</p><p class="c-session-note" data-session-inapp hidden>${w.inapp}</p></div></div></div></section>
<section class="c-how c-before"><h2>${w.beforeTitle}</h2><ul class="s-steps-row c-how-steps">${s.before.map(line => `<li><span>${line}</span></li>`).join('')}</ul><p><a class="g-text-link" href="${w.root}/formations/">${w.back} ${arrow}</a></p></section><script type="module" src="/src/session.js"></script>`;
}
export const sessionTitle = (session, lang) => session[lang].title;
