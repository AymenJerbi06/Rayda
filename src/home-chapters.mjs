// The homepage after the hero, in five chapters (24 November 2026, night): the shop, coaching and courses, Rayda
// and her method, the clients' words, and how to order. Each chapter is about one thing and says so in its label.
// A bar of the five chapters sticks to the top once the hero is passed, and the chapter on screen lights up there
// with a small leaf (src/home.js, home.css).
// Since 15 December 2026 (evening, Aymen: "the very first section should be less information, then while you scroll
// you find information about this page, then the shop with different products, then what Rayda wrote, then the rest"),
// the page reads in this order: a light first screen (her photo, the title, one line and two buttons, « Voir la
// boutique » and « Nouveautés »); « Bienvenue dans ma boutique » with the four parts of the site; the shop itself, its
// pieces in a row you swipe, with the families as filters and the new pieces marked; « Le mot de Rayda », every word
// kept, in its own calm section; then the chapters as they were (flow.css, src/home.js).
import { escapeHtml as esc, deliveryLabel, deliveryLabelAr, thumbSrc } from './commerce-core.js';
import { shopGroups, groupImage, pathIcon } from './shop-pages.mjs';
import { leafBox, photoLeaf, photoLeafMirrored, leafEdge, leafBranch, leafBase, smallLeaves } from './portrait-leaf.mjs';

const arrow = '<span aria-hidden="true">↗</span>';
// One leaf of the site's drawing, the same one the booking steps use.
const leafMark = '<svg viewBox="246 2 86 110" aria-hidden="true"><path fill="currentColor" d="M253 108C250 44 282 14 318 7C327 56 300 100 253 108Z"/></svg>';
const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

export const chapterIds = ['boutique', 'coaching', 'rayda', 'avis', 'commander'];

export const H = {
  fr: {
    guide: 'Sur cette page',
    chips: ['Boutique', 'Coaching', 'Rayda', 'Avis', 'Commander'],
    hero: { shop: 'Voir la boutique', shopHref: '/collections/all/', news: 'Nouveautés', newsLabel: n => 'Nouveautés : ' + (n === 1 ? 'une nouvelle pièce' : n + ' nouvelles pièces'), newsMore: n => n === 1 ? 'une nouvelle pièce' : n + ' nouvelles pièces' },
    hello: {
      title: 'Bienvenue <br />dans ma boutique.',
      lede: 'Ici, vous trouverez une boutique riche et variée, avec des produits énergétiques qui vous aident à obtenir la valeur que vous recherchez… Vous y trouverez aussi les séances de coaching… et bientôt, de nouveaux services et de nouveaux contenus.'
    },
    shop: {
      eyebrow: 'LA BOUTIQUE',
      title: 'Les créations <br />de Rayda.',
      intro: 'Glissez pour découvrir les pièces, ou choisissez une famille.',
      filtersLabel: 'Choisir une famille', everything: 'Tout', news: 'Nouveautés', fresh: 'Nouveau',
      railLabel: 'Les pièces de la boutique', prev: 'Pièces précédentes', next: 'Pièces suivantes',
      count: n => n + (n === 1 ? ' pièce à découvrir' : ' pièces à découvrir'),
      pathsLabel: 'Ou par besoin :',
      caption: 'Les photos sont des mises en scène créées à partir des photos de Rayda.',
      all: 'Toute la boutique', allHref: '/collections/all/'
    },
    word: { label: 'Le mot de Rayda', name: 'Rayda', role: brand => `Fondatrice d’${brand}` },
    rayda: { eyebrow: 'RAYDA ET SA MÉTHODE' },
    story: {
      label: 'Son histoire, en cinq temps', steps: ['Rayda', 'Sa mission', 'Sa méthode', 'Votre carte BaZi', 'Ses traditions'],
      prev: 'Retour', next: 'Suivant', of: 'sur', go: (i, n, name) => `Partie ${i} sur ${n} : ${name}`, upNext: 'Ensuite :', shop: 'Voir ses créations', shopHref: '/collections/all/'
    },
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
    hero: { shop: 'تصفّحوا المتجر', shopHref: '/ar/boutique/', news: 'جديد المتجر', newsLabel: n => 'جديد المتجر: ' + (n === 1 ? 'قطعة جديدة' : n === 2 ? 'قطعتان جديدتان' : n <= 10 ? n + ' قطع جديدة' : n + ' قطعة جديدة'), newsMore: n => n === 1 ? 'قطعة جديدة' : n === 2 ? 'قطعتان جديدتان' : n <= 10 ? n + ' قطع جديدة' : n + ' قطعة جديدة' },
    hello: {
      title: 'مرحبًا بكم <br />في متجري.',
      lede: 'هنا تجدون متجرا ثريا متنوعا يوفر لكم منتجات طاقية تساعدكم على الحصول على القيمة التي تبحثون عنها ..و تجدون أيضا حصص الكوتشينغ …و قريبا تتوفر خدمات و إفادات جديدة'
    },
    shop: {
      eyebrow: 'المتجر',
      title: 'إبداعات <br />رايدا.',
      intro: 'مرّروا لاكتشاف القطع، أو اختاروا صنفًا.',
      filtersLabel: 'اختيار صنف', everything: 'الكل', news: 'الجديد', fresh: 'جديد',
      railLabel: 'قطع المتجر', prev: 'القطع السابقة', next: 'القطع التالية',
      count: n => n === 1 ? 'قطعة واحدة للاكتشاف' : n + ' قطعة للاكتشاف',
      pathsLabel: 'أو حسب الحاجة:',
      caption: 'الصور مشاهد مُعَدّة انطلاقًا من صور رايدا.',
      all: 'كل المتجر', allHref: '/ar/boutique/'
    },
    word: { label: 'كلمة رايدا', name: 'رايدا', role: brand => `مؤسسة ${brand}` },
    rayda: { eyebrow: 'رايدا ومقاربتها' },
    story: {
      label: 'قصتها في خمس محطات', steps: ['رايدا', 'رسالتها', 'مقاربتها', 'خريطتكم BaZi', 'تقاليدها'],
      prev: 'السابق', next: 'التالي', of: 'من', go: (i, n, name) => `المحطة ${i} من ${n}: ${name}`, upNext: 'بعدها:', shop: 'اكتشفوا إبداعاتها', shopHref: '/ar/boutique/'
    },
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

// The set of four (15 December 2026, evening): the shop and the three other parts of the site, one set of the same
// kind, each a leaf drawing in a round, its name and one line saying what it is. The shop comes first and is the
// strongest of the four (flow.css), with its arrow. It sat in the first screen until the same night, when it moved to
// « Bienvenue dans ma boutique », the section under the first screen (welcomeChapter). WhatsApp is no longer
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
    ['coaching', 'Coaching', 'Séances de 1 h 30.', '/coaching/'],
    ['courses', 'Formations', 'Bientôt : un ensemble de formations.', '/formations/'],
    ['words', 'Avis', 'Les messages des clientes.', '/vos-mots/']
  ] },
  ar: { label: 'استكشاف الموقع', items: [
    ['shop', 'المتجر', 'كل إبداعات رايدا.', '/ar/boutique/'],
    ['coaching', 'الكوتشينغ', 'جلسات مدتها ساعة ونصف.', '/ar/coaching/'],
    ['courses', 'الدورات', 'قريبا: مجموعة من الدورات', '/ar/formations/'],
    ['words', 'الآراء', 'رسائل الزبائن.', '/ar/vos-mots/']
  ] }
};
// A speech bubble drawn with the same line as the site's icons, for the question link in the ordering section.
const chatBubble = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M20.8 11.4a8.3 8.3 0 0 1-12.3 7.3L3.7 20.3l1.5-4.6A8.3 8.3 0 1 1 20.8 11.4Z"/><path d="M8.3 9.3h7.4M8.3 12.9h4.9"/></svg>';
export function siteShortcuts(lang) {
  const s = shortcuts[lang];
  return `<nav class="h-offers" aria-label="${s.label}" data-reveal style="--delay:250ms">${s.items.map(([type, name, line, href], i) => `<a class="h-offer h-offer-${type}" href="${href}" style="--i:${i}"><span class="h-offer-icon"><svg viewBox="${viewBoxes[type]}" fill="currentColor" aria-hidden="true">${leafArt[type]}</svg></span><span class="h-offer-text"><b class="h-offer-name">${name}</b><small class="h-offer-line">${line}</small></span>${type === 'shop' ? '<span class="h-offer-go" aria-hidden="true">↗</span>' : ''}</a>`).join('')}</nav>`;
}
// The sprig on Rayda's photo (9 December 2026): it follows the rounded corner of her photo's frame, a few leaves in
// front of the photo, so the leaf, her photo and the words are joined. Her photo itself is untouched. It sways with
// the living leaf's wind (src/home.js).
export const heroSprig = `<div class="h-sprig" aria-hidden="true"><svg viewBox="-34 24 977 977" fill="currentColor">${leafArt.sprig}</svg></div>`;

// The light first screen's two buttons (15 December 2026, evening): the shop, and the new pieces. « Nouveautés » says
// how many there are and opens the shop's row on them (src/home.js); without scripts it jumps to the row, which starts
// with them anyway.
// The new pieces, newest first: Le Cash (14 December 2026) and the book Tajalliyati 2027 (3 December). The Bottle of
// Love left the list on 16 December: Rayda, « القارورة موش حاجة جديدة عندي » (the bottle is not something new of
// mine). When she adds a piece, put its id at the front; a piece leaves when she says it is no longer new.
export const newArrivals = ['billet-cash', 'livre-tajalliyati-2027'];
export function heroActions(lang) {
  const h = H[lang].hero;
  return `<div class="h-front-actions"><a class="g-button h-hero-shop" href="${h.shopHref}">${h.shop} ${arrow}</a></div>`;
}

// The new pieces, on her photo (15 December 2026, night): a pane of the bar's glass with the new pieces' photos
// fanned like cards (round the fan's middle: --n says how many there are), « Nouveautés » and their number. It opens
// the shop's row on them (src/home.js, [data-show-new]).
export function newCard(lang, products) {
  const h = H[lang].hero, n = newArrivals.length;
  const pieces = newArrivals.map(id => products.find(p => p.id === id)).filter(Boolean);
  return `<a class="h-new-card" href="#nouveautes" data-show-new aria-label="${h.newsLabel(n)}"><span class="h-new-thumbs" aria-hidden="true" style="--n:${pieces.length}">${pieces.map((p, i) => `<img src="${thumbSrc(p.images[p.coverImageIndex || 0].src)}" alt="" width="96" height="96" decoding="async" style="--i:${i}" />`).join('')}</span><span class="h-new-words"><b>${h.news}</b><small>${h.newsMore(n)}</small></span><span class="h-new-go" aria-hidden="true"></span></a>`;
}

// Her photo as a leaf, on its branch (15 December 2026, night). Aymen: « the photo in the very first section can be in
// the shape of a leaf … and surrounding it can be leaves »; then, of a first try with a pointed top: it looked like a
// mihrab, which her audience would notice, and it should feel like a whole leaf, part of the plant. The drawing
// (src/portrait-leaf.mjs, made by scripts/draw-portrait-leaf.py) is one box, 100 by 118, the shape of the photo's frame
// on every screen: her photo is masked to the large leaf (flow.css reads --leaf-photo), and two drawings lie over the
// same box, one behind the photo (the line along its edge, the branch it grows on, the small leaves and the plant's
// other leaves peeking out) and one in front (a light leaf over its edge). flow.css and src/home.js move them.
const maskOf = d => 'url(data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${leafBox.width} ${leafBox.height}" preserveAspectRatio="none"><path d="${d}"/></svg>`).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') + ')';
export function portraitStart() {
  const box = `viewBox="0 0 ${leafBox.width} ${leafBox.height}" aria-hidden="true" focusable="false"`;
  // Each small leaf turns in three layers around the point where it grows: the outer one answers the wind's gusts,
  // the middle one sways all the time, the inner one opens once. (With one layer for the gusts and the sway, each gust
  // started the sway again after its wait, so the leaves stood still most of the time.)
  const leaf = l => { const at = `transform-origin:${l.x}px ${l.y}px`; return `<g class="h-leaf g${l.green}" style="--i:${l.i};--fold:${l.fold};${at}"><g class="h-leaf-sway" style="${at}"><g class="h-leaf-open" style="${at}"><path d="${l.a}"/><path d="${l.b}"/></g></g></g>`; };
  const on = (layer, branch) => smallLeaves.filter(l => !!l.front === layer && l.branch === branch).map(leaf).join('');
  // The branch and its leaves sway together around the foot of her leaf.
  const branch = inner => `<g class="h-branch" style="transform-origin:${leafBase[0]}px ${leafBase[1]}px">${inner}</g>`;
  return `<div class="h-portrait" style="--leaf-photo:${maskOf(photoLeaf)};--leaf-photo-rtl:${maskOf(photoLeafMirrored)}"><div class="h-crown" aria-hidden="true"><svg class="h-crown-back" ${box}><path class="h-leaf-edge" d="${leafEdge}" pathLength="1"/>${branch(`<path class="h-leaf-branch" d="${leafBranch}" pathLength="1"/>${on(false, true)}`)}${on(false, false)}</svg><svg class="h-crown-front" ${box}>${branch(on(true, true))}${on(true, false)}</svg></div>`;
}

// « Bienvenue dans ma boutique » (15 December 2026, evening): the first thing met while scrolling, what the site
// holds, with the set of four.
export function welcomeChapter(lang) {
  const w = H[lang].hello;
  return `<section class="h-hello" id="bienvenue" aria-labelledby="h-hello-title"><div class="h-hello-head" data-reveal="up"><h2 class="g-display" id="h-hello-title">${w.title}</h2><p class="h-lede">${w.lede}</p></div>${siteShortcuts(lang)}</section>`;
}

// « Le mot de Rayda » (15 December 2026, evening): her welcome in a calm section of its own, every word she sent on
// 15 November kept, in its three natural parts: the greeting (French: her first line), the middle, and her closing
// lines (French: the last two; Arabic: from « خُذ بالأسباب »). It used to share the first screen, folded behind « Lire
// tout le mot de Rayda ». `words` is her text exactly as she sent it, lines joined with <br />.
export function wordChapter(lang, words, brand) {
  const w = H[lang].word;
  const lines = words.split('<br />');
  let greeting = '', middle = lines.join(' '), closing = [];
  if (lines.length >= 3) { greeting = lines[0]; middle = lines[1]; closing = lines.slice(2); }
  else {
    const cut = middle.indexOf('خُذ');
    if (cut > 0) { closing = [middle.slice(cut).trim()]; middle = middle.slice(0, cut).trim(); }
  }
  return `<section class="h-word" id="mot" aria-labelledby="h-word-title"><div class="h-word-inner" data-reveal="up"><h2 class="h-word-label" id="h-word-title"><span class="h-word-leaf">${leafMark}</span>${w.label}</h2><blockquote class="h-word-text">${greeting ? `<p class="h-word-greeting">${greeting}</p>` : ''}<p class="h-word-middle">${middle}</p>${closing.length ? `<p class="h-word-closing">${closing.join('<br />')}</p>` : ''}</blockquote><div class="h-word-by"><img src="/assets/brand/rayda.jpg" alt="" width="1080" height="1080" loading="lazy" decoding="async" /><p><b>${w.name}</b><small>${w.role(brand)}</small></p></div></div></section>`;
}

// « Qui est Rayda ? » as a story you move through (15 December 2026, night). Aymen: « not questions; a section where
// you keep pressing a button to keep reading, so the reader is never bored, always given something new ». Her words,
// every one kept, in five short parts: who she is (her own sentence), her mission (her own words, with the year she
// founded the brand drawn large), her method, the BaZi reading and the traditions she draws on. Five leaves on a stem
// show where you are and take you to any part; « Suivant » brings the next one, sliding in from its side, its lines
// one after another (src/home.js, flow.css). The last part ends on her story's page and on the shop. Without scripts,
// or for screen readers that read on, the five parts simply follow one another.
// `s` carries her texts from the page shells, word for word: eyebrow, title, quote, mission, methodTitle, methodText,
// pillars ([title, text, icon]), aboutHref, aboutLabel, picture, alt.
export function raydaStory(lang, s) {
  const w = H[lang].story, n = 5;
  const parts = [
    `<blockquote>${s.quote}</blockquote>`,
    `<p class="h-story-year" aria-hidden="true">2017</p><p class="h-story-text">${s.mission}</p>`,
    `<h3>${s.methodTitle}</h3><p class="h-story-text">${s.methodText}</p>`,
    `<span class="h-story-icon">${s.pillars[0][2]}</span><h3>${s.pillars[0][0]}</h3><p class="h-story-text">${s.pillars[0][1]}</p>`,
    `<span class="h-story-icon">${s.pillars[1][2]}</span><h3>${s.pillars[1][0]}</h3><p class="h-story-text">${s.pillars[1][1]}</p>`
  ];
  return `<section class="h-chapter h-rayda h-story" id="rayda" aria-labelledby="h-rayda-title"><div class="h-story-inner"><div class="h-story-side"><p class="g-eyebrow">${s.eyebrow}</p><h2 id="h-rayda-title">${s.title}</h2><div class="h-story-portrait"><img src="${s.picture}" width="1080" height="1080" alt="${s.alt}" loading="lazy" decoding="async" /></div></div><div class="h-story-card" data-story><div class="h-story-stem" data-story-stem hidden><span class="h-story-grown" aria-hidden="true"></span>${parts.map((_, i) => `<button type="button" class="h-story-leaf" data-story-go="${i}" aria-label="${w.go(i + 1, n, w.steps[i])}"${i === 0 ? ' aria-current="step"' : ''}>${leafMark}</button>`).join('')}</div><ol class="h-story-steps" aria-label="${w.label}" aria-live="polite">${parts.map((body, i) => `<li class="h-story-step" data-story-step id="h-story-${lang}-${i}"><p class="h-story-kicker"><b>${i + 1}</b> ${w.steps[i]}</p>${body}</li>`).join('')}</ol><p class="h-story-upnext" data-story-upnext hidden>${w.upNext} <b>${w.steps[1]}</b></p><div class="h-story-nav" data-story-nav hidden><button type="button" class="h-story-prev" data-story-prev>${w.prev}</button><p class="h-story-count" aria-hidden="true"><bdi dir="ltr"><b data-story-count>1</b> / ${n}</bdi></p><button type="button" class="g-button h-story-next" data-story-next>${w.next} ${arrow}</button></div><div class="h-story-end" data-story-end><a class="g-button" href="${s.aboutHref}">${s.aboutLabel} ${arrow}</a><a class="h-story-shop" href="${w.shopHref}">${w.shop}</a></div></div></div></section>`;
}

// The bar of chapters. It sits under the hero, then sticks to the top while the chapters scroll by.
export function homeGuide(lang) {
  const h = H[lang];
  return `<nav class="h-guide" aria-label="${h.guide}" data-home-guide><div class="h-guide-inner"><p class="h-guide-label">${h.guide}</p><ol class="h-guide-list">${chapterIds.map((id, i) => `<li><a class="h-chip" href="#${id}" data-chapter="${id}"><span class="h-chip-leaf">${leafMark}</span><span>${h.chips[i]}</span></a></li>`).join('')}</ol></div></nav>`;
}

// The pieces of the whole shop, in the Boutique's order (its « all » collection).
export const shopProducts = catalog => {
  const all = (catalog.collections || []).find(c => c.slug === 'all');
  return all ? catalog.products.filter(p => all.productIds.includes(p.id)) : catalog.products;
};

// 1. The shop (15 December 2026, evening): the pieces themselves, in a row you swipe (with arrows on computers), the
// new pieces first and marked « Nouveau ». Above the row, the families as filters, each with its family photo and how
// many pieces it holds, and « Nouveautés » for the new pieces only (src/home.js); a thin line keeps « Tout » and
// « Nouveautés » apart from the families (Miller: two small groups rather than ten pills in a row). Under it, the
// whole shop, the three needs (the paths, /#chemins) and the line on the photos. Without scripts the filters stay
// hidden and the row shows every piece. `card` draws one piece as on the Boutique page (productCard, productCardAr).
export function shopChapter(lang, { products, card, paths }) {
  const s = H[lang].shop, ar = lang === 'ar';
  const fresh = new Set(newArrivals);
  const ordered = newArrivals.map(id => products.find(p => p.id === id)).filter(Boolean).concat(products.filter(p => !fresh.has(p.id)));
  const families = shopGroups.map(g => ({ g, count: products.filter(p => p.collections.includes(g.slug)).length })).filter(f => f.count);
  const pill = (filter, label, count, art) => `<button type="button" data-filter="${filter}" aria-pressed="${filter === 'all'}">${art}<span>${label}</span><span class="h-filter-count">${count}</span></button>`;
  const filters = `<div class="h-filters" role="group" aria-label="${s.filtersLabel}" data-rail-filters hidden>${pill('all', s.everything, products.length, '')}${pill('new', s.news, ordered.filter(p => fresh.has(p.id)).length, `<span class="h-filter-leaf">${leafMark}</span>`)}<span class="h-filter-sep" aria-hidden="true"></span>${families.map(({ g, count }) => pill(g.slug, ar ? g.nameAr : g.name, count, `<img src="${groupImage(g, true)}" alt="" width="240" height="240" loading="lazy" decoding="async" />`)).join('')}</div>`;
  const groupsOf = p => p.collections.filter(slug => shopGroups.some(g => g.slug === slug)).join(' ');
  const pieces = ordered.map(p => `<li class="h-piece" data-piece data-groups="${groupsOf(p)}"${fresh.has(p.id) ? ' data-new' : ''}>${card(p)}${fresh.has(p.id) ? `<span class="h-piece-new"><span class="h-piece-new-leaf">${leafMark}</span>${s.fresh}</span>` : ''}</li>`).join('');
  const needs = paths.length ? `<div class="h-needs" id="chemins"><p>${s.pathsLabel}</p><ul>${paths.map(path => `<li><a href="${path.href}">${pathIcon(path.icon)}<span>${esc(path.name)}</span></a></li>`).join('')}</ul></div>` : '';
  return `<section class="s-home-categories h-chapter h-shop" id="boutique" aria-labelledby="h-shop-title"><div class="s-category-layout"><div class="s-category-heading" data-reveal="up"><p class="g-eyebrow">${s.eyebrow}</p><h2 class="g-display" id="h-shop-title">${s.title}</h2><p class="s-category-intro">${s.intro}</p></div>
<div class="h-shop-body" id="creations">${filters}<div class="h-rail" data-rail><div class="h-rail-head"><p class="h-rail-count" data-rail-count aria-live="polite">${s.count(products.length)}</p><div class="h-rail-arrows"><button class="h-rail-nav is-prev" type="button" data-rail-prev aria-label="${s.prev}" hidden>${chevron}</button><button class="h-rail-nav is-next" type="button" data-rail-next aria-label="${s.next}" hidden>${chevron}</button></div></div><ul class="h-rail-track" id="nouveautes" data-rail-track aria-label="${s.railLabel}">${pieces}</ul></div>
<div class="h-shop-after"><a class="g-button h-shop-all" href="${s.allHref}">${s.all} ${arrow}</a>${needs}</div><p class="s-category-caption">${s.caption}</p></div></div></section>`;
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