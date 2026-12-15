// The homepage after the hero, in five chapters (24 November 2026, night): the shop, coaching and courses, Rayda
// and her method, the clients' words, and how to order. Each chapter is about one thing and says so in its label.
// A bar of the five chapters sticks to the top once the hero is passed, and the chapter on screen lights up there
// with a small leaf (src/home.js, home.css). The hero above stays exactly as it was.
import { escapeHtml as esc, deliveryLabel, deliveryLabelAr } from './commerce-core.js';

const arrow = '<span aria-hidden="true">↗</span>';
// One leaf of the site's drawing, the same one the booking steps use.
const leafMark = '<svg viewBox="246 2 86 110" aria-hidden="true"><path fill="currentColor" d="M253 108C250 44 282 14 318 7C327 56 300 100 253 108Z"/></svg>';
const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

export const chapterIds = ['boutique', 'coaching', 'rayda', 'avis', 'commander'];

export const H = {
  fr: {
    guide: 'Sur cette page',
    chips: ['Boutique', 'Coaching', 'Rayda', 'Avis', 'Commander'],
    shop: {
      eyebrow: 'LA BOUTIQUE',
      title: 'Les créations <br />de Rayda.',
      intro: 'Huit familles de pièces. Ou trois chemins, selon ce que vous cherchez.',
      tabsLabel: 'Parcourir la boutique',
      tabs: ['Par famille', 'Par besoin'],
      pathsIntro: 'Choisissez ce qui vous ressemble : chaque chemin réunit les pièces pensées pour ce que vous cherchez.',
      caption: 'Les photos sont des mises en scène créées à partir des photos de Rayda.',
      all: 'Toute la boutique', allHref: '/collections/all/'
    },
    rayda: { eyebrow: 'RAYDA ET SA MÉTHODE' },
    reviews: {
      eyebrow: 'AVIS DES CLIENTES',
      title: 'Vos mots, <br />sa plus belle récompense.',
      intro: 'Quinze messages envoyés à Rayda, mot pour mot, chacun avec sa capture d’écran.',
      noticed: 'Ce que les clientes remarquent',
      changes: ['Plus de calme au quotidien', 'Davantage de confiance en soi', 'Une relation plus sereine à l’argent', 'Un sentiment de lien et de soutien'],
      label: 'Messages de clientes', prev: 'Message précédent', next: 'Message suivant', of: 'sur',
      note: 'Chaque message raconte l’expérience d’une cliente. Les pièces accompagnent une intention et des efforts : elles ne garantissent aucun résultat, financier ou autre.',
      all: 'Lire tous les témoignages', allHref: '/vos-mots/'
    },
    order: {
      eyebrow: 'COMMANDER',
      title: 'Commander, <br />simplement.',
      intro: 'Trois étapes, sans rien payer en ligne.',
      steps: [
        ['Vous commandez', 'Sans rien payer en ligne. Pour une pièce composée pour vous, vous indiquez aussi votre date de naissance.'],
        ['Rayda confirme votre commande', 'Votre adresse, vous l’indiquez vous-même en commandant.'],
        ['Vous recevez votre pièce', `Livraison en Tunisie pour ${deliveryLabel}, paiement à la livraison ou par Wafa Cash.`]
      ],
      shop: 'Voir la boutique', shopHref: '/collections/all/',
      question: 'Une question avant de commander ?', ask: 'Écrire à Rayda', askHref: '/contact/'
    }
  },
  ar: {
    guide: 'في هذه الصفحة',
    chips: ['المتجر', 'الكوتشينغ', 'رايدا', 'الآراء', 'الطلب'],
    shop: {
      eyebrow: 'المتجر',
      title: 'إبداعات <br />رايدا.',
      intro: 'ثمانية أصناف من القطع، أو ثلاثة طرق حسب ما تبحثون عنه.',
      tabsLabel: 'تصفّح المتجر',
      tabs: ['حسب الصنف', 'حسب الحاجة'],
      pathsIntro: 'اختاروا ما يشبهكم: كل طريق يجمع القطع المُفكَّر فيها لما تبحثون عنه.',
      caption: 'الصور مشاهد مُعَدّة انطلاقًا من صور رايدا.',
      all: 'كل المتجر', allHref: '/ar/boutique/'
    },
    rayda: { eyebrow: 'رايدا ومقاربتها' },
    reviews: {
      eyebrow: 'آراء الزبائن',
      title: 'كلماتكم، <br />أجمل مكافأة.',
      intro: 'خمس عشرة رسالة وصلت إلى رايدا، بصيغتها الأصلية، ومع كل رسالة صورتها.',
      noticed: 'ما يلاحظه الزبائن',
      changes: ['مزيد من الهدوء في الحياة اليومية', 'ثقة أكبر بالنفس', 'علاقة أكثر سكينة بالمال', 'إحساس بالرابط والدعم'],
      label: 'رسائل الزبائن', prev: 'الرسالة السابقة', next: 'الرسالة التالية', of: 'من',
      note: 'كل رسالة تحكي تجربة زبونة. القطع ترافق النيّة والسعي، ولا تضمن أي نتيجة، مالية أو غيرها.',
      all: 'اقرؤوا كل الشهادات', allHref: '/ar/vos-mots/'
    },
    order: {
      eyebrow: 'الطلب',
      title: 'الطلب، <br />ببساطة.',
      intro: 'ثلاث خطوات، دون أي دفع عبر الإنترنت.',
      steps: [
        ['تطلبون القطعة', 'دون أي دفع عبر الإنترنت. وللقطع المُركّبة خصيصًا لكم، تُدخلون أيضًا تاريخ ميلادكم.'],
        ['تؤكّد رايدا طلبكم', 'عنوانكم تكتبونه بأنفسكم عند الطلب.'],
        ['تستلمون قطعتكم', `التوصيل في تونس بـ${deliveryLabelAr}، والدفع عند الاستلام أو عبر وفا كاش.`]
      ],
      shop: 'تصفّحوا المتجر', shopHref: '/ar/boutique/',
      question: 'سؤال قبل الطلب؟', ask: 'راسلوا رايدا', askHref: '/ar/contact/'
    }
  }
};

// The first screen's set of four (15 December 2026, evening): the shop and the three other parts of the site, one set
// of the same kind, each a leaf drawing in a round, its name and one line saying what it is. The shop comes first and
// is the strongest of the four (home.css): it takes the place of the shop button, with its arrow. WhatsApp is no longer
// here, nor anywhere on the site since 15 December 2026. The drawings are the leaf ones made on 9 December (the bag
// with a sprout for the shop, the bag's leaves for coaching, the leaf with a play triangle for the courses, the leaf
// bubble for the clients' words). The bag with a sprout, the leaf speech bubble with a heart and the sprig on Rayda's
// photo were drawn on Higgsfield (GPT Image 2.6, as SVG).
// Parts that move: .lv-leaf turns around its base (--o), .lv-body tilts (home.css).
const LEAF = 'M501 384C486 324 505 260 548 216C607 155 707 160 775 118C781 114 787 118 786 126C785 220 754 304 683 349C632 381 568 389 501 384Z';
const turned = 'translate(292 600) rotate(-25) scale(.96) translate(-501 -384)';
const leafBody = 'M184 780C129 726 116 655 132 575C156 451 252 345 371 285C489 225 606 237 738 224C812 217 872 203 915 176C932 165 941 168 939 189C932 340 903 489 827 610C715 786 517 874 323 831C268 820 222 812 184 780Z';
const play = 'M434 448C434 426 438 420 456 426L618 526C630 534 630 546 618 554L456 654C438 660 434 654 434 632Z';
const leafArt = {
  shop: `<path d="M503 563C480 516 473 464 486 413C493 383 508 357 529 335C533 331 540 337 536 342C515 367 503 391 497 419C486 468 494 515 517 557C522 567 508 573 503 563Z"/><path class="lv-leaf" style="--o:501px 384px" d="M501 384C486 324 505 260 548 216C607 155 707 160 775 118C781 114 787 118 786 126C785 220 754 304 683 349C632 381 568 389 501 384Z"/><path class="lv-leaf lv-leaf-b" style="--o:490px 435px" d="M490 435C443 443 396 447 353 430C286 405 278 347 242 318C238 315 240 311 245 309C304 286 369 285 417 310C461 333 483 382 490 435Z"/><path fill-rule="evenodd" d="M383 514C447 503 567 503 630 516C667 524 686 533 693 565L757 851C768 897 741 921 699 921H308C265 921 240 898 251 851L316 566C323 534 342 522 383 514ZM383 651C386 726 435 788 505 788C575 788 624 727 627 651C634 646 637 638 635 630C632 619 620 613 610 618C598 622 594 638 605 650C602 715 561 768 505 768C449 768 408 715 405 650C416 639 414 625 403 619C391 611 376 619 375 632C373 640 377 647 383 651Z"/>`,
  coaching: `<path d="M292 606C300 700 420 772 512 814M732 606C724 700 604 772 512 814M512 814V926" fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round"/><g class="lv-leaf" style="--o:292px 600px"><path transform="${turned}" d="${LEAF}"/></g><g class="lv-leaf lv-leaf-b" style="--o:732px 600px"><path transform="translate(1024 0) scale(-1 1) ${turned}" d="${LEAF}"/></g>`,
  courses: `<g class="lv-body" style="--o:190px 780px"><path fill-rule="evenodd" d="${leafBody}${play}"/><path d="M190 776C160 812 132 852 112 904C108 914 122 919 126 909C145 860 172 822 201 787Z"/></g>`,
  words: `<g class="lv-body" style="--o:137px 920px"><path fill-rule="evenodd" d="M137 920C123 929 122 915 132 900C165 849 191 802 184 780C129 726 116 655 132 575C156 451 252 345 371 285C489 225 606 237 738 224C812 217 872 203 915 176C932 165 941 168 939 189C932 340 903 489 827 610C715 786 517 874 323 831C300 825 286 834 264 849C218 879 174 904 137 920ZM512 675C484 652 406 596 387 551C367 505 380 459 417 447C450 436 486 453 512 485C538 452 574 436 607 447C644 459 658 505 637 551C617 596 540 653 512 675Z"/></g>`,
  sprig: `<path d="M200 958C194 869 196 788 207 713C231 539 309 376 436 263C551 160 709 93 867 102C877 103 876 118 866 117C711 108 557 174 446 274C322 385 245 545 221 715C210 789 208 870 215 957C216 967 201 968 200 958Z"/><path class="lv-leaf" style="--o:207px 785px;--i:0" d="M207 785C195 751 170 745 138 732C67 704 66 644 35 588C80 604 126 586 174 624C209 652 220 704 207 785Z"/><path class="lv-leaf lv-leaf-b" style="--o:249px 551px;--i:1" d="M249 551C271 521 293 529 327 535C412 550 465 490 520 433C473 440 430 414 373 429C310 445 271 491 249 551Z"/><path class="lv-leaf" style="--o:349px 374px;--i:2" d="M349 374C330 350 302 357 275 347C219 326 218 286 175 263C218 240 268 240 305 264C338 284 347 318 349 374Z"/><path class="lv-leaf lv-leaf-b" style="--o:469px 251px;--i:3" d="M469 251C498 248 518 271 549 274C601 279 637 258 664 228C625 232 598 205 558 208C519 211 491 231 469 251Z"/><path class="lv-leaf" style="--o:637px 151px;--i:4" d="M637 151C613 136 590 142 568 135C523 123 511 87 474 75C514 56 557 56 588 71C622 87 634 116 637 151Z"/>`
};
const viewBoxes = { shop: '78 84 869 869', coaching: '148 225 728 728', courses: '78 95 894 894', words: '92 107 879 879' };
const shortcuts = {
  fr: { label: 'Explorer le site', items: [
    ['shop', 'Boutique', 'Toutes les créations de Rayda.', '/collections/all/'],
    ['coaching', 'Coaching', 'Séances de 30 min ou 1 h.', '/coaching/'],
    ['courses', 'Formations', 'Bientôt : des cours en vidéo.', '/formations/'],
    ['words', 'Avis', 'Les messages des clientes.', '/vos-mots/']
  ] },
  ar: { label: 'استكشاف الموقع', items: [
    ['shop', 'المتجر', 'كل إبداعات رايدا.', '/ar/boutique/'],
    ['coaching', 'الكوتشينغ', 'جلسات 30 دقيقة أو ساعة.', '/ar/coaching/'],
    ['courses', 'الدورات', 'قريبًا: دورات بالفيديو.', '/ar/formations/'],
    ['words', 'الآراء', 'رسائل الزبائن.', '/ar/vos-mots/']
  ] }
};
// A speech bubble drawn with the same line as the site's icons, for the question link in the ordering section.
const chatBubble = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M20.8 11.4a8.3 8.3 0 0 1-12.3 7.3L3.7 20.3l1.5-4.6A8.3 8.3 0 1 1 20.8 11.4Z"/><path d="M8.3 9.3h7.4M8.3 12.9h4.9"/></svg>';
export function heroShortcuts(lang) {
  const s = shortcuts[lang];
  return `<nav class="h-offers" aria-label="${s.label}" data-reveal style="--delay:250ms">${s.items.map(([type, name, line, href], i) => `<a class="h-offer h-offer-${type}" href="${href}" style="--i:${i}"><span class="h-offer-icon"><svg viewBox="${viewBoxes[type]}" fill="currentColor" aria-hidden="true">${leafArt[type]}</svg></span><span class="h-offer-text"><b class="h-offer-name">${name}</b><small class="h-offer-line">${line}</small></span>${type === 'shop' ? '<span class="h-offer-go" aria-hidden="true">↗</span>' : ''}</a>`).join('')}</nav>`;
}
// The sprig on Rayda's photo (9 December 2026): it follows the rounded corner of her photo's frame, a few leaves in
// front of the photo, so the leaf, her photo and the words are joined. Her photo itself is untouched. It sways with
// the living leaf's wind (src/home.js).
export const heroSprig = `<div class="h-sprig" aria-hidden="true"><svg viewBox="-34 24 977 977" fill="currentColor">${leafArt.sprig}</svg></div>`;

// Rayda's welcome in its three natural parts, every word kept (9 December 2026): the greeting (French: her first line),
// the middle, and her closing lines (French: the last two; Arabic: from "خُذ بالأسباب"). home.css sets them apart, and the
// middle waits behind "Lire tout le mot de Rayda". This small script sits right after the first screen in the page, so
// the welcome takes its shape while the page is read, before anything shows: the first screen never changes shape
// once it is on screen (src/home.js used to do this a moment after it showed). Without scripts the paragraph shows as
// it is.
function setWelcome() {
  var welcome = document.querySelector('.g-hero-text [data-welcome]');
  if (!welcome || welcome.querySelector('span')) return;
  var rtl = document.documentElement.dir === 'rtl';
  var lines = [], line = '';
  Array.prototype.forEach.call(welcome.childNodes, function (node) {
    if (node.nodeName === 'BR') { lines.push(line); line = ''; } else line += node.textContent;
  });
  lines.push(line);
  var greeting = '', middle = '', closing = [];
  if (lines.length >= 3) {
    greeting = lines[0];
    middle = lines[1];
    closing = lines.slice(2);
  } else {
    var text = lines.join(' '), cut = text.indexOf('خُذ');
    if (cut > 0) { middle = text.slice(0, cut).trim(); closing = [text.slice(cut).trim()]; }
  }
  if (!middle || !closing.length) return;
  var part = function (className, content) {
    var span = document.createElement('span');
    span.className = className;
    content.forEach(function (bit, i) {
      if (i) span.appendChild(document.createElement('br'));
      span.appendChild(document.createTextNode(bit));
    });
    return span;
  };
  welcome.textContent = '';
  if (greeting) welcome.appendChild(part('h-welcome-greeting', [greeting]));
  var rest = part('h-welcome-middle', [middle]);
  rest.id = 'h-welcome-middle';
  welcome.appendChild(rest);
  welcome.appendChild(part('h-welcome-closing', closing));
  welcome.classList.add('h-welcome');
  var more = document.createElement('button');
  more.type = 'button';
  more.className = 'h-more';
  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-controls', rest.id);
  more.textContent = rtl ? 'اقرؤوا كلمة رايدا كاملة' : 'Lire tout le mot de Rayda';
  welcome.insertAdjacentElement('afterend', more);
  more.addEventListener('click', function () {
    welcome.classList.add('is-open');
    more.setAttribute('aria-expanded', 'true');
    more.hidden = true;
    welcome.setAttribute('tabindex', '-1');
    welcome.focus({ preventScroll: true });
  });
}
export const heroWelcomeScript = `<script>(${setWelcome})();</script>`;

// The bar of chapters. It sits under the hero, then sticks to the top while the chapters scroll by.
export function homeGuide(lang) {
  const h = H[lang];
  return `<nav class="h-guide" aria-label="${h.guide}" data-home-guide><div class="h-guide-inner"><p class="h-guide-label">${h.guide}</p><ol class="h-guide-list">${chapterIds.map((id, i) => `<li><a class="h-chip" href="#${id}" data-chapter="${id}"><span class="h-chip-leaf">${leafMark}</span><span>${h.chips[i]}</span></a></li>`).join('')}</ol></div></nav>`;
}

// 1. The shop: one heading, then two ways in. Without JavaScript both show, one under the other.
export function shopChapter(lang, { groups, paths }) {
  const s = H[lang].shop;
  return `<section class="s-home-categories h-chapter h-shop" id="boutique" aria-labelledby="h-shop-title"><div class="s-category-layout"><div class="s-category-heading" data-reveal="up"><p class="g-eyebrow">${s.eyebrow}</p><h2 class="g-display" id="h-shop-title">${s.title}</h2><p class="s-category-intro">${s.intro}</p><a class="g-button h-shop-all" href="${s.allHref}">${s.all} ${arrow}</a></div>
<div class="h-shop-body"><div class="h-tabs" role="tablist" aria-label="${s.tabsLabel}" data-shop-tabs hidden><button type="button" role="tab" id="h-tab-creations" aria-controls="creations" aria-selected="true">${s.tabs[0]} <span class="h-tab-count">8</span></button><button type="button" role="tab" id="h-tab-chemins" aria-controls="chemins" aria-selected="false" tabindex="-1">${s.tabs[1]} <span class="h-tab-count">3</span></button><span class="h-tabs-pill" aria-hidden="true"></span></div>
<div class="h-panel" id="creations" role="tabpanel" aria-labelledby="h-tab-creations"><div class="s-category-grid">${groups}</div><p class="s-category-caption">${s.caption}</p></div>
<div class="h-panel h-panel-paths" id="chemins" role="tabpanel" aria-labelledby="h-tab-chemins"><p class="h-panel-intro">${s.pathsIntro}</p>${paths}</div></div></div></section>`;
}

// 4. The clients' words: what they notice, then their messages one at a time (swipe, or the arrows).
export function reviewsChapter(lang, cards) {
  const r = H[lang].reviews;
  return `<section class="h-chapter h-reviews-chapter" id="avis" aria-labelledby="h-reviews-title"><div class="h-reviews-head" data-reveal="up"><p class="g-eyebrow">${r.eyebrow}</p><h2 class="g-display" id="h-reviews-title">${r.title}</h2><p class="h-lede">${r.intro}</p></div>
<div class="h-noticed" data-reveal="up"><p class="h-noticed-title">${r.noticed}</p><ul>${r.changes.map(change => `<li><span class="h-noticed-leaf">${leafMark}</span>${change}</li>`).join('')}</ul></div>
<div class="h-reviews" data-reviews><div class="h-reviews-frame"><button class="h-reviews-nav is-prev" type="button" data-reviews-prev aria-label="${r.prev}" hidden>${chevron}</button><ul class="h-reviews-track" data-reviews-track aria-label="${r.label}" tabindex="0">${cards.map((card, i) => `<li class="h-review" data-review aria-label="${i + 1} ${r.of} ${cards.length}">${card}</li>`).join('')}</ul><button class="h-reviews-nav is-next" type="button" data-reviews-next aria-label="${r.next}" hidden>${chevron}</button><p class="h-reviews-count" aria-hidden="true"><bdi dir="ltr"><b data-reviews-count>1</b> / ${cards.length}</bdi></p></div></div>
<p class="g-reviews-note h-reviews-note">${r.note}</p><a class="g-button" href="${r.allHref}">${r.all} ${arrow}</a></section>`;
}

// 5. How ordering works: three real steps, then the shop or a question for Rayda (her contact page: her number left
// the site on 15 December 2026).
export function orderChapter(lang) {
  const o = H[lang].order;
  return `<section class="h-chapter h-order" id="commander" aria-labelledby="h-order-title"><div class="h-order-head" data-reveal="up"><p class="g-eyebrow">${o.eyebrow}</p><h2 class="g-display" id="h-order-title">${o.title}</h2><p class="h-lede">${o.intro}</p></div><ol class="h-order-steps">${o.steps.map(([title, text], i) => `<li data-reveal="up" style="--delay:${i * 120}ms"><span class="h-step-number" aria-hidden="true">${i + 1}</span><h3>${esc(title)}</h3><p>${esc(text)}</p></li>`).join('')}</ol><div class="h-order-actions" data-reveal="up"><a class="g-button" href="${o.shopHref}">${o.shop} ${arrow}</a><p>${o.question} <a class="h-ask" href="${o.askHref}">${chatBubble}<span>${o.ask}</span>${arrow}</a></p></div></section>`;
}