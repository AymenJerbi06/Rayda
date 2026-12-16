// The bar at the bottom of a phone's screen (15 December 2026, evening; Aymen: "a bar that has the shop, the cart and
// the others, on the phone"): Accueil, Boutique, Coaching, the basket with its count, and Menu. It is on every page but
// a product's (its own bar to buy sits at the bottom there), the coaching booking (its step's buttons sit there) and the
// two pages where one pays (the checkout and the coaching payment); those keep the header as it was. With the bar, a
// phone's header keeps only the wordmark and the language (tabbar.css). The basket opens the basket like the header's
// (commerce.js, [data-open-selection]); Menu opens the site's menu (src/tabbar.js). Tablets and computers don't show it.
// The icons are drawn with the same line as the header's: the four squares of « Boutique » and the bag of « Panier » are
// the header's own.
const icons = {
  home: '<path d="M4 10.6 12 4l8 6.6V19a1.6 1.6 0 0 1-1.6 1.6h-3.9v-5.4h-5v5.4H5.6A1.6 1.6 0 0 1 4 19Z"/>',
  shop: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  coaching: '<rect x="3.8" y="5.2" width="16.4" height="15" rx="2.8"/><path d="M3.8 10h16.4M8.3 3.3v3.8M15.7 3.3v3.8M8.4 14.2h2M13.6 14.2h2M8.4 17.2h2"/>',
  bag: '<path d="M5 7h14l1 14H4L5 7Zm3 0V6a4 4 0 0 1 8 0v1"/>',
  menu: '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'
};
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
const words = {
  fr: { label: 'Raccourcis', home: ['Accueil', '/'], shop: ['Boutique', '/collections/all/'], coaching: ['Coaching', '/coaching/'], bag: 'Panier', bagLabel: 'Ouvrir mon panier', menu: 'Menu', menuLabel: 'Ouvrir le menu' },
  ar: { label: 'اختصارات', home: ['الرئيسية', '/ar/'], shop: ['المتجر', '/ar/boutique/'], coaching: ['الكوتشينغ', '/ar/coaching/'], bag: 'سلتي', bagLabel: 'فتح سلتي', menu: 'القائمة', menuLabel: 'فتح القائمة' }
};

// The pages without the bar: a product (its bar to buy), the coaching booking (its step's buttons), the checkout and the
// coaching payment.
export const tabBarHidden = page => /^(products\/|checkout$|coaching$|coaching\/paiement$)/.test(page);

// `page` is the page's route as the two page shells know it ('' for the homepage, 'boutique', 'collections/bracelets'…).
export function tabBar(lang, page) {
  if (tabBarHidden(page)) return '';
  const w = words[lang];
  const here = {
    home: page === '',
    shop: page === 'boutique' || /^(collections|parcours)\//.test(page),
    coaching: page === 'coaching' || page.startsWith('coaching/')
  };
  const tab = key => `<a class="g-tab" href="${w[key][1]}"${here[key] ? ' aria-current="page"' : ''}>${svg(key)}<span>${w[key][0]}</span></a>`;
  return `<nav class="g-tabbar" aria-label="${w.label}" data-tabbar>${tab('home')}${tab('shop')}${tab('coaching')}<button class="g-tab" type="button" data-open-selection aria-label="${w.bagLabel}">${svg('bag')}<span>${w.bag}</span><b class="g-tab-count" data-selection-count hidden>0</b></button><button class="g-tab" type="button" data-tab-menu aria-controls="g-menu" aria-expanded="false" aria-label="${w.menuLabel}">${svg('menu')}<span>${w.menu}</span></button></nav>`;
}
