// The bar at the bottom of a phone's screen (15 December 2026, evening; Aymen: "a bar that has the shop, the cart and
// the others, on the phone"): Accueil, Boutique, Coaching and Menu. Since that night the basket is in the phone's header
// instead, with the language, the networks and the clients' words (« Avis »), and the bar is a floating pane of glass
// that takes the tone of what passes under it, with a soft pill that glides to the tab you press (tabbar.css,
// src/tabbar.js).
// It is on every page but a product's (its own bar to buy sits at the bottom there) and the two pages where one pays
// (the checkout and the coaching payment); those keep the Menu button in the header. Since 17 December 2026 it stays on
// the coaching page too (Aymen: « when I click on coaching page the bar disappears »): the booking's step buttons stop
// just above it (coaching.css, src/tabbar.js). Since that night (Aymen: « let's try the Glass bar just like the phone ») tablets and
// computers show it too, a little larger (tabbar.css).
// The icons are drawn with the same line as the header's: the four squares of « Boutique » are the header's own.
const icons = {
  home: '<path d="M4 10.6 12 4l8 6.6V19a1.6 1.6 0 0 1-1.6 1.6h-3.9v-5.4h-5v5.4H5.6A1.6 1.6 0 0 1 4 19Z"/>',
  shop: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  coaching: '<rect x="3.8" y="5.2" width="16.4" height="15" rx="2.8"/><path d="M3.8 10h16.4M8.3 3.3v3.8M15.7 3.3v3.8M8.4 14.2h2M13.6 14.2h2M8.4 17.2h2"/>',
  menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'
};
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
const words = {
  fr: { label: 'Raccourcis', home: ['Accueil', '/'], shop: ['Boutique', '/collections/all/'], coaching: ['Coaching', '/coaching/'], menu: 'Menu', menuLabel: 'Ouvrir le menu', avis: 'Avis', avisLabel: 'Avis des clientes', avisHref: '/vos-mots/' },
  ar: { label: 'اختصارات', home: ['الرئيسية', '/ar/'], shop: ['المتجر', '/ar/boutique/'], coaching: ['الكوتشينغ', '/ar/coaching/'], menu: 'القائمة', menuLabel: 'فتح القائمة', avis: 'الآراء', avisLabel: 'آراء الزبائن', avisHref: '/ar/vos-mots/' }
};

// The pages without the bar: a product (its bar to buy), the checkout and the coaching payment.
export const tabBarHidden = page => /^(products\/|checkout$|coaching\/paiement$)/.test(page);

// `page` is the page's route as the two page shells know it ('' for the homepage, 'boutique', 'collections/bracelets'…).
// The pill sits under the tab of the page you are on (--at, 0 to 2), and rests hidden elsewhere.
export function tabBar(lang, page) {
  if (tabBarHidden(page)) return '';
  const w = words[lang];
  const here = [page === '', page === 'boutique' || /^(collections|parcours)\//.test(page), page === 'coaching' || page.startsWith('coaching/')];
  const at = here.indexOf(true);
  const tab = (key, i) => `<a class="g-tab" href="${w[key][1]}"${here[i] ? ' aria-current="page"' : ''}>${svg(key)}<span>${w[key][0]}</span></a>`;
  return `<nav class="g-tabbar" aria-label="${w.label}" data-tabbar style="--at:${Math.max(at, 0)}"${at < 0 ? ' data-pill="off"' : ''}><span class="g-tab-pill" aria-hidden="true"></span>${tab('home', 0)}${tab('shop', 1)}${tab('coaching', 2)}<button class="g-tab" type="button" data-tab-menu aria-controls="g-menu" aria-expanded="false" aria-label="${w.menuLabel}">${svg('menu')}<span>${w.menu}</span></button></nav>`;
}

// The clients' words in the header (phones only, beside the language, the networks and the basket): a speech bubble
// with a heart, drawn with the header's line.
export function avisLink(lang) {
  const w = words[lang];
  return `<a class="g-avis-link" href="${w.avisHref}" aria-label="${w.avisLabel}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.4c0 4.1-3.6 7.3-8 7.3-1.1 0-2.1-.2-3.1-.5L4.6 19.6l1.2-3.5C4.7 14.8 4 13.2 4 11.4 4 7.3 7.6 4 12 4s8 3.3 8 7.4Z"/><path class="g-avis-heart" d="M12 14.6c-2-1.3-3.1-2.5-3.1-3.7 0-.9.7-1.7 1.6-1.7.7 0 1.2.4 1.5.9.3-.5.8-.9 1.5-.9.9 0 1.6.8 1.6 1.7 0 1.2-1.1 2.4-3.1 3.7Z"/></svg><span class="g-control-word">${w.avis}</span></a>`;
}
