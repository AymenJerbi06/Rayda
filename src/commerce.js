import { escapeHtml as esc, priceLabel, priceLabelAr, priceBounds, selectionTotal, selectionTotalAr, selectionTotalWithDelivery, selectionTotalWithDeliveryAr, normalizeSelection, filterProducts, thumbSrc, needsDelivery, hasDigital, formatLabels } from './commerce-core.js';
import { call } from './backend.js';
const isAr = document.documentElement.lang === 'ar';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const priceLabelAuto = isAr ? priceLabelAr : priceLabel;
const selectionTotalAuto = isAr ? selectionTotalAr : selectionTotal;
const totalWithDeliveryAuto = isAr ? selectionTotalWithDeliveryAr : selectionTotalWithDelivery;

const products = window.STORE_CATALOG.products;
const key = 'atelier-cart'; // Keep selections made in the previous storefront.
let items = [];
// The checkout's promo code and its server quote (see refreshQuote below).
let appliedCode = '';
let quoteTimer = null;
let quoteRun = 0;
let stateRequest = null;
try { items = normalizeSelection(JSON.parse(localStorage.getItem(key) || '[]'), products); } catch { /* A malformed or blocked store starts empty. */ }
// One visit per browser session, for Rayda's weekly numbers: whether it is this browser's first visit, and the page
// that sent it (Instagram, Facebook…). No name and nothing else. With the browser's storage blocked, nothing is counted.
(function countVisit() {
  try {
    if (sessionStorage.getItem('is-visit')) return;
    sessionStorage.setItem('is-visit', '1');
    const first = !localStorage.getItem('is-seen');
    localStorage.setItem('is-seen', '1');
    const referrer = document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : '';
    call('shop', { action: 'visit', first, referrer }, { timeout: 5000 }).catch(() => {});
  } catch { /* Storage blocked: no count rather than a count on every page. */ }
})();
// Meta's Pixel (src/pixel.mjs), for Rayda's adverts: which pieces, how many, and an order's total and number. Never a
// field of the form: no name, phone number, address, birth date or goal goes through here.
// Meta's script has no Tunisian dinar in its list of currencies (« Parameter 'currency' is invalid », and the amount can't be
// used), so an order's total goes in euros, at about the day's rate: 1 TND was 0.30 EUR on 22 December 2026.
const EUR_PER_TND = 0.3;
function tellMeta(event, data, eventID) { if (window.fbq) window.fbq('track', event, data, eventID ? { eventID } : {}); }
const selection = document.getElementById('s-selection');
let dialogTrigger;

function openDialog(dialog, trigger) {
  dialogTrigger = trigger;
  dialog.showModal();
  document.body.classList.add('s-dialog-open');
}
document.querySelectorAll('.s-selection,.s-lightbox').forEach(dialog => {
  dialog.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => { document.body.classList.remove('s-dialog-open'); dialogTrigger?.focus({ preventScroll: true }); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
});
function lineMarkup(item, index) {
  const p = products.find(product => product.id === item.productId);
  const image = p.images[p.variantImageIndex?.[item.variant] ?? p.coverImageIndex ?? 0];
  const displayName = isAr ? (window.STORE_PRODUCT_NAMES_AR?.[p.id] || p.name) : p.name;
  const href = (isAr ? '/ar' : '') + '/products/' + p.slug + '/';
  // A book says which format it is: the printed book or the PDF sent by email.
  const format = item.format && p.options?.format ? formatLabels[isAr ? 'ar' : 'fr'][item.format] || item.format : '';
  const variant = isAr ? window.STORE_VARIANTS_AR?.[p.id]?.[item.variant] || item.variant : item.variant;
  return `<article class="s-line"><a href="${href}" tabindex="-1" aria-hidden="true"><img src="${thumbSrc(image.src)}" alt="" width="100" height="120" decoding="async" /></a><div><h3><a href="${href}">${esc(displayName)}</a></h3><p>${esc([variant,format,item.palette].filter(Boolean).join(' · '))}</p><strong>${priceLabelAuto(p, item.variant, item.format)}</strong><div class="s-line-quantity"><button type="button" data-line-step="-1" data-index="${index}" aria-label="${isAr ? 'إنقاص كمية ' : 'Diminuer la quantité de '}${esc(displayName)}" ${item.quantity === 1 ? 'disabled' : ''}>−</button><span aria-label="${isAr ? 'الكمية' : 'Quantité'}">${item.quantity}</span><button type="button" data-line-step="1" data-index="${index}" aria-label="${isAr ? 'زيادة كمية ' : 'Augmenter la quantité de '}${esc(displayName)}" ${item.quantity === 20 ? 'disabled' : ''}>+</button><button type="button" data-remove="${index}" aria-label="${isAr ? 'إزالة ' : 'Retirer '}${esc(displayName)}">${isAr ? 'إزالة' : 'Retirer'}</button></div></div></article>`;
}
let shownCount = null;
function renderSelection() {
  const count = items.reduce((sum,item) => sum + item.quantity, 0);
  document.querySelectorAll('[data-selection-count]').forEach(badge => { badge.textContent = count; });
  // A small pulse on the bag icon confirms that something was added, even when the drawer stays closed.
  if (shownCount !== null && count > shownCount) document.querySelectorAll('.s-selection-toggle').forEach(toggle => {
    toggle.classList.remove('is-bumped'); void toggle.offsetWidth; toggle.classList.add('is-bumped');
  });
  shownCount = count;
  const markup = items.length ? items.map(lineMarkup).join('') : (isAr
    ? '<div class="s-empty"><h3>تبدأ رغباتكم هنا.</h3><p>أعجبتكم قطعة؟ أضيفوها إلى سلتكم للحديث عنها مع رايدا.</p><a class="g-button" href="/ar/boutique/">اكتشفوا الإبداعات <span aria-hidden="true">↗</span></a></div>'
    : '<div class="s-empty"><h3>Vos envies commencent ici.</h3><p>Une pièce vous plaît ? Ajoutez-la à votre panier pour en parler avec Rayda.</p><a class="g-button" href="/collections/all/">Découvrir les créations <span aria-hidden="true">↗</span></a></div>');
  document.querySelectorAll('[data-selection-lines],[data-checkout-lines]').forEach(el => { el.innerHTML = markup; });
  document.querySelector('[data-selection-footer]').hidden = !items.length;
  document.querySelectorAll('[data-selection-total],[data-checkout-total]').forEach(el => { el.textContent = selectionTotalAuto(items,products); });
  document.querySelectorAll('[data-checkout-grand-total]').forEach(el => { el.textContent = totalWithDeliveryAuto(items,products); });
  // A PDF is sent by email after payment: the delivery fee, the address and the cash-on-delivery line are only there
  // when something is delivered, and the email field only when the selection holds a PDF. An empty selection shows the
  // delivery terms as before.
  const physical = !items.length || needsDelivery(items), digital = hasDigital(items);
  document.querySelectorAll('[data-if-delivery]').forEach(el => { el.hidden = !physical; });
  document.querySelectorAll('[data-if-digital]').forEach(el => { el.hidden = !digital; });
  document.querySelectorAll('[data-delivery-fields]').forEach(box => {
    box.hidden = !physical;
    box.querySelectorAll('input').forEach(input => { input.disabled = !physical; });
  });
  document.querySelectorAll('[data-email-field]').forEach(box => {
    box.hidden = !digital;
    box.querySelectorAll('input').forEach(input => { input.disabled = !digital; });
  });
  // How to pay (15 December 2026): on delivery or by Wafa Cash. A PDF alone has nothing to deliver: Wafa Cash.
  document.querySelectorAll('[data-payment-fields]').forEach(box => {
    const cod = box.querySelector('[data-pay-cod]');
    cod.hidden = !physical;
    cod.querySelector('input').disabled = !physical;
    if (!physical) box.querySelector('input[value="wafacash"]').checked = true;
    box.querySelector('[data-pdf-only-note]').hidden = physical;
    showWafa(box);
  });
  // Custom pieces (BaZi bracelets and necklaces, the Hafidha El Mel wallet) cannot be made without the birth date,
  // and the wallet also needs the client's goals: the checkout asks for them, and only then.
  const needsBirth = items.some(item => products.find(p => p.id === item.productId)?.custom);
  const hasWallet = items.some(item => item.productId === 'portefeuille-hafidha');
  const hasBazi = items.some(item => item.productId !== 'portefeuille-hafidha' && products.find(p => p.id === item.productId)?.custom);
  document.querySelectorAll('[data-personal-fields]').forEach(box => {
    box.hidden = !needsBirth;
    box.querySelector('[name="birthDate"]').disabled = !needsBirth;
    box.querySelector('[name="birthDate"]').max = new Date().toISOString().slice(0, 10);
    box.querySelector('[data-goals-field]').hidden = !hasWallet;
    box.querySelector('[name="goals"]').disabled = !hasWallet;
    box.querySelector('[data-personal-bazi]').hidden = !hasBazi;
    box.querySelector('[data-personal-wallet]').hidden = !hasWallet;
  });
  // « Votre excellence est votre choix » is prepared for one student: their first name and birth date.
  const needsStudent = items.some(item => products.find(p => p.id === item.productId)?.student);
  document.querySelectorAll('[data-student-fields]').forEach(box => {
    box.hidden = !needsStudent;
    box.querySelectorAll('input').forEach(input => { input.disabled = !needsStudent; });
    box.querySelector('[name="studentBirthDate"]').max = new Date().toISOString().slice(0, 10);
  });
  // The form's steps are numbered in the order they are shown (no « 2 » for a PDF that needs no address).
  document.querySelectorAll('[data-selection-form]').forEach(form => {
    [...form.querySelectorAll('.s-form-step b')].filter(b => !b.closest('[hidden]')).forEach((b, i) => { b.textContent = String(i + 1); });
  });
  scheduleQuote();
  const form = document.querySelector('[data-selection-form]');
  if (form) {
    form.hidden = !items.length;
    if (items.length) form.classList.remove('is-complete');
    form.querySelector('.g-form-result').hidden = true;
    form.querySelector('[type="submit"]').disabled = false;
  }
}
function persist() {
  try { localStorage.setItem(key,JSON.stringify(items)); } catch { document.querySelector('[data-storage-message]').hidden = false; }
  renderSelection();
}
renderSelection();
document.querySelectorAll('[data-open-selection]').forEach(button => button.addEventListener('click', () => openDialog(selection,button)));
document.addEventListener('click', event => {
  const step = event.target.closest('[data-line-step]');
  const remove = event.target.closest('[data-remove]');
  if (!step && !remove) return;
  const scope = event.target.closest('[data-selection-lines],[data-checkout-lines]');
  const index = Number(step ? step.dataset.index : remove.dataset.remove);
  if (!items[index]) return;
  if (step) items[index].quantity = Math.max(1, Math.min(20, items[index].quantity + Number(step.dataset.lineStep)));
  else items.splice(index,1);
  persist();
  // Replacing the line must not strand keyboard focus on the document body.
  const destination = remove ? scope.querySelector('[data-remove]') : scope.querySelector(`[data-index="${index}"][data-line-step="${step.dataset.lineStep}"]:not([disabled])`);
  (destination || scope.querySelector('a') || selection.querySelector('[data-close-dialog]')).focus();
});
window.addEventListener('storage', event => {
  if (event.key !== key) return;
  try { items = normalizeSelection(JSON.parse(event.newValue || '[]'), products); } catch { items = []; }
  renderSelection();
});

// Existing cards are kept in the document so all products are readable without JS.
const catalog = document.querySelector('[data-collection]');
if (catalog) {
  const container = catalog.querySelector('[data-products]');
  const cards = new Map([...container.children].map(card => [card.dataset.productCard,card]));
  const list = products.filter(p => cards.has(p.id));
  const search = catalog.querySelector('[data-search]'), mode = catalog.querySelector('[data-mode]'), sort = catalog.querySelector('[data-sort]');
  const params = new URLSearchParams(location.search);
  if (['custom','ready'].includes(params.get('mode'))) mode.value = params.get('mode');
  if (params.get('q')) search.value = params.get('q');
  function updateCatalog() {
    catalog.querySelectorAll('[data-shop-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.shopMode===mode.value)));
    const filtered = filterProducts(list,{search:search.value,mode:mode.value,sort:sort.value,extraText:p=>isAr?(window.STORE_PRODUCT_NAMES_AR?.[p.id]||''):''});
    cards.forEach(card => { card.hidden = true; });
    filtered.forEach(p => { const card=cards.get(p.id); card.hidden=false; container.append(card); });
    catalog.querySelector('[data-results]').textContent = isAr
      ? (filtered.length === 1 ? 'قطعة واحدة للاكتشاف' : filtered.length + ' قطعة للاكتشاف')
      : filtered.length + (filtered.length === 1 ? ' pièce à découvrir' : ' pièces à découvrir');
    catalog.querySelector('[data-empty]').hidden = !!filtered.length;
  }
  search.addEventListener('input', updateCatalog); mode.addEventListener('change',updateCatalog); sort.addEventListener('change',updateCatalog);
  catalog.querySelector('[data-reset]').addEventListener('click', () => { search.value='';mode.value='all';sort.value='featured';updateCatalog();search.focus(); });
  catalog.querySelectorAll('[data-shop-mode]').forEach(button=>button.addEventListener('click',()=>{mode.value=button.dataset.shopMode;updateCatalog();}));
  updateCatalog();
}

const productRoot = document.querySelector('[data-product]');
if (productRoot) {
  const p = products.find(product => product.id === productRoot.dataset.product);
  const form = productRoot.querySelector('[data-product-form]');
  const quantity = form.elements.quantity;
  let imageIndex = p.coverImageIndex || 0;
  const strip = productRoot.querySelector('.s-thumbnails');
  const isRtl = document.documentElement.dir === 'rtl';
  const preloaded = new Set();
  // Fetch the neighbouring photos once someone starts browsing, so the next one appears without a wait.
  function preload(index) {
    const src = p.images[(index + p.images.length) % p.images.length].src;
    if (preloaded.has(src)) return;
    preloaded.add(src);
    const next = new Image(); next.decoding = 'async'; next.src = src;
  }
  function showImage(index) {
    imageIndex = (index + p.images.length) % p.images.length;
    const image = p.images[imageIndex];
    document.querySelectorAll('[data-main-image],[data-zoom-image]').forEach(img => {
      if (img.getAttribute('src') !== image.src) { img.classList.remove('is-fresh'); void img.offsetWidth; img.classList.add('is-fresh'); }
      img.src=image.src;img.alt=image.alt;
    });
    document.querySelectorAll('[data-image-count]').forEach(el => { el.textContent = (imageIndex+1) + ' / ' + p.images.length; });
    productRoot.querySelectorAll('[data-image]').forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.image) === imageIndex)));
    // Keep the active thumbnail in view when the arrows or a swipe move past the visible strip.
    const thumb = strip?.querySelector(`[data-image="${imageIndex}"]`);
    if (thumb && strip.scrollWidth > strip.clientWidth) {
      const stripBox = strip.getBoundingClientRect(), thumbBox = thumb.getBoundingClientRect();
      strip.scrollBy({ left: (thumbBox.left + thumbBox.width / 2) - (stripBox.left + stripBox.width / 2), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
    preload(imageIndex + 1); preload(imageIndex - 1);
  }
  productRoot.querySelectorAll('[data-image]').forEach(button => button.addEventListener('click',()=>showImage(Number(button.dataset.image))));
  document.querySelectorAll('[data-gallery-step]').forEach(button => button.addEventListener('click',()=>showImage(imageIndex+Number(button.dataset.galleryStep))));
  const zoom = document.getElementById('s-lightbox');
  // Swipe between photos on touch screens, both on the page and in the zoom view. In Arabic the
  // gallery reads right to left, so the direction of a swipe is mirrored too.
  let swipedAt = 0;
  function enableSwipe(surface) {
    if (!surface) return;
    let start = null;
    surface.addEventListener('pointerdown', event => { start = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY }; });
    surface.addEventListener('pointercancel', () => { start = null; });
    surface.addEventListener('pointerup', event => {
      if (!start) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      swipedAt = Date.now();
      const forward = dx < 0 ? 1 : -1;
      showImage(imageIndex + (isRtl ? -forward : forward));
    });
  }
  const zoomButton = productRoot.querySelector('[data-zoom]');
  enableSwipe(zoomButton);
  enableSwipe(zoom?.querySelector('[data-zoom-image]'));
  zoomButton.addEventListener('click', event => { if (Date.now() - swipedAt > 400) openDialog(zoom,event.currentTarget); });
  // The pinned mobile buy bar only appears once the main buy buttons have scrolled out of view.
  const buybar = productRoot.querySelector('.s-mobile-buybar');
  const mainBuy = productRoot.querySelector('.s-buy-row') || productRoot.querySelector('.s-add');
  // Since 15 December 2026 (night) the bar follows on tablets and computers too (buy.css shows it there while it is
  // « following »), with the piece's photo and name and « Ajouter au panier ».
  if (buybar && mainBuy && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      buybar.classList.toggle('is-tucked', entry.isIntersecting);
      buybar.classList.toggle('is-following', !entry.isIntersecting);
    }).observe(mainBuy);
  }
  // On computers the card to buy follows the page (buy.css); when it is taller than the screen it stops with its
  // buttons in sight, which needs its height.
  const buybox = productRoot.querySelector('.s-buybox');
  if (buybox && 'ResizeObserver' in window) {
    new ResizeObserver(() => buybox.style.setProperty('--buybox-h', Math.round(buybox.offsetHeight) + 'px')).observe(buybox);
  }
  zoom.addEventListener('keydown', event => {
    if (event.key==='ArrowLeft'||event.key==='ArrowRight') { event.preventDefault();showImage(imageIndex+(event.key==='ArrowLeft'?-1:1)); }
  });
  form.querySelectorAll('[data-quantity]').forEach(button => button.addEventListener('click',()=>{ quantity.value=Math.max(1,Math.min(20,Number(quantity.value || 1)+Number(button.dataset.quantity))); }));
  // Models, sizes and colours are radio buttons now (a select or a hidden field also works): listen on the form.
  // Rayda wrote her own text for some choices (the baccalaureate edition of her book): show the text for the
  // picked choice and point the "read her description" link at it.
  function showVariantText(variant) {
    let shown = null;
    productRoot.querySelectorAll('[data-for-variants]').forEach(block => {
      block.hidden = !block.dataset.forVariants.split('|').includes(variant);
      if (!block.hidden) shown = block;
    });
    if (shown) productRoot.querySelectorAll('a[href^="#description"]').forEach(link => link.setAttribute('href', '#' + shown.id));
  }
  // Books: the printed book or the PDF. The price follows both choices (edition and format), and the lines about
  // delivery or email follow the format (data-for-formats).
  const picked = name => form.elements[name]?.value || '';
  function showPrice() {
    const variant = picked('variant'), format = picked('format');
    productRoot.querySelectorAll('[data-price]').forEach(el => { el.textContent = priceLabelAuto(p, variant, format); });
    productRoot.querySelectorAll('[data-price-unknown]').forEach(el => { el.hidden = !!priceBounds(p, variant, format); });
    productRoot.querySelectorAll('[data-for-formats]').forEach(el => { el.hidden = !el.dataset.forFormats.split('|').includes(format); });
  }
  form.addEventListener('change', event => {
    if (event.target.name === 'format') { showPrice(); return; }
    if (event.target.name !== 'variant') return;
    const variant = form.elements.variant.value;
    showPrice();
    showVariantText(variant);
    if (p.variantImageIndex?.[variant] !== undefined) showImage(p.variantImageIndex[variant]);
  });
  // A browser that restores the last choice on reload gets the matching price and text, not the first choice's.
  if ((picked('variant') && picked('variant') !== p.options?.variant?.[0]) || (picked('format') && picked('format') !== p.options?.format?.[0])) {
    showPrice();
    if (picked('variant')) showVariantText(picked('variant'));
  }
  // « Épuisé » comes from the catalog, or from Rayda's stock on the server (a counted piece that ran out).
  let soldOut = p.availability === 'sold-out';
  const markSoldOut = () => form.querySelectorAll('[type="submit"]').forEach(button => {
    button.disabled = true;
    if (button.dataset.intent === 'buy') button.innerHTML = (isAr ? 'غير متوفرة' : 'Indisponible') + ' <span aria-hidden="true">↗</span>';
    else button.hidden = true;
  });
  if (soldOut) markSoldOut();
  // The piece looked at, for Rayda's adverts: the one step between a visit and an order that Meta still counts. Since 23 December
  // 2026 it holds back « AddToCart » and « InitiateCheckout » for this Pixel (« restricted event », META_PIXEL_UPDATE.md).
  const lookedAt = () => tellMeta('ViewContent', { content_type: 'product', content_ids: [p.id] });
  if (window.fbq) lookedAt(); else document.addEventListener('issolatej:pixel', lookedAt, { once: true });
  shopState().then(state => {
    if (state?.soldOut?.includes(p.id)) { soldOut = true; markSoldOut(); }
    if (state?.deliveryFee != null) productRoot.querySelectorAll('[data-delivery-fee]').forEach(el => { el.textContent = moneyAuto(state.deliveryFee); });
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!form.reportValidity() || soldOut) return;
    const intent = event.submitter?.dataset.intent || 'cart';
    const item = normalizeSelection([{productId:p.id,quantity:quantity.value,variant:form.elements.variant?.value,palette:form.elements.palette?.value,format:form.elements.format?.value}],products)[0];
    const existing = items.find(line=>line.productId===item.productId && line.variant===item.variant && line.palette===item.palette && line.format===item.format);
    if (existing) existing.quantity=Math.min(20,existing.quantity+item.quantity); else items.push(item);
    persist();
    tellMeta('AddToCart', { content_type: 'product', content_ids: [item.productId] });
    // "Commander" goes straight to the checkout; the leaf curtain grows from the button on the way (src/leaf.js).
    if (intent === 'buy') { const checkout = (isAr ? '/ar' : '') + '/checkout/'; if (window.IssolatejLeaf) window.IssolatejLeaf.go(checkout, event.submitter); else window.location.href = checkout; return; }
    openDialog(selection,event.submitter);
  });
}

// What every page may know from the shop's server: the pieces that are « épuisé », the delivery fee and the courses.
// One call per page, shared.
// A Wafa Cash payment is due within 48 hours of the order (Aymen, 17 December 2026: « pay within 48 hours before
// Rayda calls you to confirm the order »). The last moment is shown in Tunis time (UTC+1 all year, no summer time),
// with the site's own day and month names.
const PAY_WITHIN_HOURS = 48;
const PAY_WORDS = isAr
  ? { days: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], months: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], at: ' على الساعة ' }
  : { days: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], at: ' à ' };
function payByLabel(ms) {
  const t = new Date(ms + 3600e3);
  const day = !isAr && t.getUTCDate() === 1 ? '1er' : String(t.getUTCDate());
  const time = String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0');
  return PAY_WORDS.days[t.getUTCDay()] + ' ' + day + ' ' + PAY_WORDS.months[t.getUTCMonth()] + PAY_WORDS.at + time;
}

// The Wafa Cash box shows who to send the money to, once Wafa Cash is chosen. The name and the city are Rayda's
// settings (the shop's state); the page starts with the same defaults.
function showWafa(box) { box.querySelector('[data-wafa-box]').hidden = !box.querySelector('input[value="wafacash"]:checked'); }
document.querySelectorAll('[data-payment-fields]').forEach(box => box.addEventListener('change', () => showWafa(box)));
if (document.querySelector('[data-wafa-name]')) shopState().then(state => {
  const w = state?.wafa;
  if (!w) return;
  document.querySelectorAll('[data-wafa-name]').forEach(el => { el.textContent = w.name; });
  document.querySelectorAll('[data-wafa-city]').forEach(el => { el.textContent = isAr && /^sfax$/i.test(w.city) ? 'صفاقس (Sfax)' : w.city; });
});
function shopState() {
  stateRequest ||= call('shop', { action: 'state' }).then(r => (r.ok ? r.data : null));
  return stateRequest;
}

// The checkout's totals come from the server, which prices every piece from the catalog, applies the promo code and
// knows Rayda's delivery fee: the browser's own sums show first and are replaced as soon as it answers.
const moneyFr = value => new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 0 }).format(value) + ' TND';
const moneyAr = value => new Intl.NumberFormat('ar-TN', { maximumFractionDigits: 0 }).format(value) + ' د.ت';
const moneyAuto = isAr ? moneyAr : moneyFr;
function totalLabel(total) {
  if (total.unknown && !total.min) return isAr ? 'الأسعار تُؤكَّد لاحقًا' : 'Tarifs à confirmer';
  const range = total.min === total.max ? moneyAuto(total.min) : moneyAuto(total.min) + ' – ' + moneyAuto(total.max);
  return range + (total.unknown ? (isAr ? ' + أسعار تُؤكَّد لاحقًا' : ' + tarifs à confirmer') : '');
}
const productName = id => { const p = products.find(product => product.id === id); return p ? (isAr ? window.STORE_PRODUCT_NAMES_AR?.[p.id] || p.name : p.name) : id; };
const PROMO_WORDS = isAr ? {
  promo_unknown: 'هذا الرمز غير موجود. تثبّتوا من كتابته.', promo_inactive: 'هذا الرمز لم يعد صالحًا.',
  promo_used_up: 'استُعمل هذا الرمز بالعدد الأقصى المسموح به.', applied: (code, off) => 'تمّ تطبيق الرمز ' + code + ' : −' + off + '.',
  promo_no_delivery: 'هذا الرمز يمنح التوصيل مجانًا، ولا ينطبق على طلب دون توصيل.',
  delivery: (code, off) => 'تمّ تطبيق الرمز ' + code + ' : التوصيل مجاني (−' + off + ').'
} : {
  promo_unknown: 'Ce code n’existe pas. Vérifiez son orthographe.', promo_inactive: 'Ce code n’est plus actif.',
  promo_used_up: 'Ce code a déjà été utilisé autant de fois que prévu.', applied: (code, off) => 'Code ' + code + ' appliqué : −' + off + '.',
  promo_no_delivery: 'Ce code offre la livraison : il ne s’applique pas à une commande sans livraison.',
  delivery: (code, off) => 'Code ' + code + ' appliqué : livraison offerte (−' + off + ').'
};
function problemText(problem) {
  const name = problem.productId ? productName(problem.productId) : '';
  if (PROMO_WORDS[problem.reason]) return PROMO_WORDS[problem.reason];
  const words = isAr ? {
    sold_out: 'نفدت «' + name + '» للتوّ: أزيلوها من سلتكم للمواصلة.',
    not_enough: 'لم يبقَ من «' + name + '» إلا ' + problem.left + ': عدّلوا الكمية للمواصلة.',
    stock_changed: 'طُلبت قطعة للتوّ من قِبل شخص آخر. تثبّتوا من سلتكم وأعيدوا المحاولة.',
    phone_mismatch: 'الرقمان غير متطابقين.', birth_date: 'أدخلوا تاريخ ميلادكم.',
    student_name: 'أدخلوا اسم التلميذ.', student_birth_date: 'أدخلوا تاريخ ولادة التلميذ.', email: 'أدخلوا بريدًا إلكترونيًا صحيحًا.',
    too_many: 'لديكم ثلاث طلبات تنتظر تأكيد رايدا. ستؤكّدها أولًا، ثم يمكنكم الطلب من جديد.', busy: 'أُرسلت طلبات كثيرة من هنا اليوم. أعيدوا المحاولة غدًا، أو راسلوا رايدا من صفحة «تواصل معنا».', address: 'أدخلوا عنوانكم الكامل ومدينتكم.'
  } : {
    sold_out: '« ' + name + ' » vient d’être épuisé : retirez-le de votre panier pour continuer.',
    not_enough: 'Il ne reste que ' + problem.left + ' « ' + name + ' » : ajustez la quantité pour continuer.',
    stock_changed: 'Une pièce vient d’être commandée par quelqu’un d’autre. Vérifiez votre panier et réessayez.',
    phone_mismatch: 'Les deux numéros ne correspondent pas.', birth_date: 'Indiquez votre date de naissance.',
    student_name: 'Indiquez le prénom de l’élève.', student_birth_date: 'Indiquez la date de naissance de l’élève.', email: 'Indiquez une adresse e-mail valide.',
    too_many: 'Vous avez déjà trois commandes qui attendent la confirmation de Rayda. Elle les confirme d’abord ; vous pourrez commander à nouveau ensuite.', busy: 'Beaucoup de commandes sont parties d’ici aujourd’hui. Réessayez demain, ou écrivez à Rayda depuis la page Contact.', address: 'Indiquez votre adresse complète et votre ville.'
  };
  return words[problem.reason] || words.stock_changed;
}
const unreachable = isAr ? 'تعذّر إرسال الطلب. تثبّتوا من الاتصال وأعيدوا المحاولة بعد لحظات.' : 'La commande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez dans un instant.';

const selectionForm = document.querySelector('[data-selection-form]');
const promoInput = selectionForm?.elements.promoCode;
const promoMessage = document.querySelector('[data-promo-message]');
const orderError = document.querySelector('[data-order-error]');
function scheduleQuote() {
  if (!document.querySelector('[data-checkout-grand-total]')) return;
  clearTimeout(quoteTimer);
  quoteTimer = setTimeout(refreshQuote, 150);
}
const selectionItems = () => items.map(item => ({ productId: item.productId, quantity: item.quantity, variant: item.variant, palette: item.palette, format: item.format }));
function showPromo(text, good) {
  if (!promoMessage) return;
  promoMessage.textContent = text || '';
  promoMessage.hidden = !text;
  promoMessage.classList.toggle('is-good', !!good);
}
async function refreshQuote() {
  if (!items.length) return;
  const run = ++quoteRun;
  const r = await call('shop', { action: 'quote', items: selectionItems(), promoCode: appliedCode });
  if (run !== quoteRun || !r.ok) return; // unreachable: the browser's own sums stay
  const q = r.data;
  if (!q.total) return;
  // A free-delivery code (17 December 2026): the fee shows struck out, then « Offerte », and the code's row says so.
  const offered = q.deliveryOffered || 0;
  document.querySelectorAll('[data-delivery-fee]').forEach(el => {
    el.textContent = '';
    el.closest('.s-total')?.classList.toggle('is-offered', !!offered);
    if (!offered) { el.textContent = moneyAuto(q.delivery); return; }
    const was = document.createElement('s');
    was.textContent = moneyAuto(offered);
    el.append(was, ' ' + (isAr ? 'مجاني' : 'Offerte'));
  });
  const discountRow = document.querySelector('[data-discount-row]');
  if (discountRow) {
    discountRow.hidden = !q.promo;
    if (q.promo) {
      discountRow.querySelector('[data-discount-code]').textContent = q.promo.code;
      discountRow.querySelector('[data-discount]').textContent = q.promo.type === 'delivery'
        ? (isAr ? 'توصيل مجاني (−' + moneyAuto(offered) + ')' : 'Livraison offerte (−' + moneyAuto(offered) + ')')
        : '−' + (q.discount.min === q.discount.max ? moneyAuto(q.discount.min) : moneyAuto(q.discount.min) + ' – ' + moneyAuto(q.discount.max));
    }
  }
  document.querySelectorAll('[data-checkout-grand-total]').forEach(el => { el.textContent = totalLabel(q.total); });
  const promoProblem = (q.problems || []).find(problem => String(problem.reason).startsWith('promo_'));
  if (appliedCode) showPromo(promoProblem ? PROMO_WORDS[promoProblem.reason] || PROMO_WORDS.promo_unknown : q.promo ? (q.promo.type === 'delivery' ? PROMO_WORDS.delivery(q.promo.code, moneyAuto(offered)) : PROMO_WORDS.applied(q.promo.code, moneyAuto(q.discount.min))) : '', !promoProblem);
  if (promoProblem) appliedCode = '';
  // A piece that ran out since it was chosen is said at once, not only when ordering.
  const stockProblem = (q.problems || []).find(problem => problem.reason === 'sold_out' || problem.reason === 'not_enough');
  if (orderError) { orderError.textContent = stockProblem ? problemText(stockProblem) : ''; orderError.hidden = !stockProblem; }
}
if (promoInput) {
  const apply = () => { appliedCode = promoInput.value.trim(); if (!appliedCode) { showPromo(''); } refreshQuote(); };
  selectionForm.querySelector('[data-promo-apply]').addEventListener('click', apply);
  // Enter in the code's field applies the code; it never sends the order.
  promoInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } });
  promoInput.addEventListener('input', () => { if (!promoInput.value.trim() && appliedCode) { appliedCode = ''; showPromo(''); refreshQuote(); } });
}
scheduleQuote();

if (selectionForm) {
  // The checkout opened with something in the basket: said once, or as soon as a visitor in Europe agrees.
  if (items.length) {
    const lines = selectionItems();
    const opened = () => tellMeta('InitiateCheckout', { content_type: 'product', content_ids: lines.map(i => i.productId), num_items: lines.reduce((n, i) => n + Number(i.quantity || 1), 0) });
    if (window.fbq) opened(); else document.addEventListener('issolatej:pixel', opened, { once: true });
  }
  const result = selectionForm.querySelector('.g-form-result');
  const submit = selectionForm.querySelector('[type="submit"]');
  const submitLabel = submit.innerHTML;
  selectionForm.addEventListener('input',event=>{ result.hidden=true;event.target.setCustomValidity?.(''); });
  // Rayda confirms every order by phone, so the number is typed twice and both must match.
  const digits = value => String(value).replace(/\D/g, '');
  const checkPhones = () => {
    const { phone, phoneConfirm } = selectionForm.elements;
    if (!phone || !phoneConfirm) return;
    phone.setCustomValidity(!phone.value || digits(phone.value).length >= 8 ? '' : isAr ? 'أدخلوا رقم هاتف كاملًا.' : 'Entrez un numéro de téléphone complet.');
    phoneConfirm.setCustomValidity(!phoneConfirm.value || digits(phoneConfirm.value).slice(-8) === digits(phone.value).slice(-8) ? '' : isAr ? 'الرقمان غير متطابقين.' : 'Les deux numéros ne correspondent pas.');
  };
  const showOrderError = text => { if (!orderError) return; orderError.textContent = text; orderError.hidden = !text; if (text) orderError.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' }); };
  selectionForm.addEventListener('submit', async event => {
    event.preventDefault();
    checkPhones();
    if (!items.length || !selectionForm.reportValidity() || submit.disabled) return;
    showOrderError('');
    // A disabled field (the address for PDFs only, the email without a PDF) is left out.
    const field = fieldName => { const el = selectionForm.elements[fieldName]; return !el || el.disabled ? '' : el.value.trim(); };
    const client = {
      name: field('name'), phone: field('phone'), phoneConfirm: field('phoneConfirm'), email: field('email'),
      address: field('address'), city: field('city'), postalCode: field('postalCode'),
      // Empty unless the selection holds a custom piece (the fields are disabled otherwise).
      birthDate: field('birthDate'), goals: field('goals'),
      // Empty unless the selection holds the book « Votre excellence est votre choix ».
      studentName: field('studentName'), studentBirthDate: field('studentBirthDate')
    };
    submit.disabled = true;
    submit.innerHTML = '';
    submit.append(window.IssolatejLeaf?.loader(isAr ? 'جارٍ إرسال طلبكم…' : 'Envoi de votre commande…', true) || (isAr ? 'جارٍ الإرسال…' : 'Envoi…'));
    const payment = selectionForm.querySelector('[name="payment"]:checked:not(:disabled)')?.value || 'cash_on_delivery';
    const r = await call('shop', { action: 'order', items: selectionItems(), promoCode: promoInput?.value.trim() || '', client, payment, lang: isAr ? 'ar' : 'fr' });
    submit.disabled = false;
    submit.innerHTML = submitLabel;
    if (!r.ok) {
      const problems = r.data?.problems || [];
      showOrderError(problems.length ? [...new Set(problems.map(problemText))].join(' ') : unreachable);
      if (problems.length) refreshQuote();
      return;
    }
    // Before the basket is emptied: the order, for Meta (its total comes from the server, however it is paid).
    const lines = selectionItems();
    tellMeta('Purchase', { value: Math.round((Number(r.data.total) || 0) * EUR_PER_TND * 100) / 100, currency: 'EUR', content_type: 'product', content_ids: lines.map(i => i.productId), num_items: lines.reduce((n, i) => n + Number(i.quantity || 1), 0) }, String(r.data.number || Date.now()));
    items = [];
    persist();
    // persist() just hid the form (empty selection) and the result panel — show the confirmation instead.
    // The filled-in fields are cleared and folded away so the confirmation is the one thing left to read,
    // and it is brought into view, since on a phone it would otherwise sit below the fold.
    selectionForm.reset();
    appliedCode = '';
    showPromo('');
    result.querySelectorAll('[data-order-number]').forEach(el => { el.textContent = r.data.number || ''; });
    // Paid by Wafa Cash: the amount to send, to whom and by when (48 hours: Rayda calls once it is paid), under the
    // order's number. « Rayda la confirme très vite » is for an order paid on delivery.
    const wafaLine = result.querySelector('[data-result-wafa]');
    result.querySelectorAll('[data-result-cod]').forEach(el => { el.hidden = r.data.payment === 'wafacash'; });
    if (wafaLine) {
      wafaLine.hidden = r.data.payment !== 'wafacash';
      wafaLine.querySelectorAll('[data-result-payby]').forEach(el => { el.textContent = payByLabel(Date.now() + PAY_WITHIN_HOURS * 3600e3); });
      const max = r.data.totalMax;
      wafaLine.querySelector('[data-result-total]').textContent = max != null && max !== r.data.total ? moneyAuto(r.data.total) + ' – ' + moneyAuto(max) : moneyAuto(r.data.total);
    }
    selectionForm.classList.add('is-complete');
    selectionForm.hidden = false;
    result.hidden = false;
    // The order is in: the site's leaf blooms above the message.
    window.IssolatejLeaf?.bloom(result);
    submit.disabled = true;
    result.tabIndex = -1;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
  });

  // ---- The form, one step at a time (16 December 2026) ----
  // Aymen: « make the buying experience … as smooth as possible, and learn from the section » that introduces Rayda,
  // the story one reads by pressing a button. The form's groups (you, the delivery, what the piece needs, the payment)
  // now show one at a time, the same way: a stem of leaves says where one is, « Continuer » keeps its place and the line
  // under it names what comes next, « Retour » goes back, and a leaf already passed can be pressed to change an answer.
  // « Continuer » checks the fields of its step only; Enter in a field continues too. A group the basket does not need
  // (no address for a PDF, no birth date for a ready piece) is not a step. Without this script, or with an older
  // browser, the whole form shows as before (commerce.css, .is-guided).
  if ('MutationObserver' in window && selectionForm.querySelector('h2') && submit) {
    const G = isAr
      ? { you: 'أنتم', delivery: 'التوصيل', piece: 'قطعتكم', book: 'الكتاب', pay: 'الدفع', next: 'متابعة', back: 'رجوع', then: 'بعدها:', total: 'المبلغ الإجمالي', steps: 'مراحل الطلب' }
      : { you: 'Vous', delivery: 'Livraison', piece: 'Votre pièce', book: 'Le livre', pay: 'Paiement', next: 'Continuer', back: 'Retour', then: 'Ensuite :', total: 'Total à régler', steps: 'Étapes de la commande' };
    const order = ['you', 'delivery', 'piece', 'pay'];
    const groupOf = el => el.matches('h2,.g-form-result') ? '' : el.matches('[data-delivery-fields]') ? 'delivery' : el.matches('[data-personal-fields],[data-student-fields]') ? 'piece' : el.matches('[data-payment-fields],.s-promo,[data-order-error]') ? 'pay' : 'you';
    const kids = [...selectionForm.children].filter(el => el !== submit);
    kids.forEach(el => { const group = groupOf(el); if (group) el.dataset.guide = group; });
    const boxes = group => kids.filter(el => el.dataset.guide === group);
    const applies = group => group === 'you' || group === 'pay' || boxes(group).some(el => !el.hidden);
    const steps = () => order.filter(applies);
    const nameOf = group => group === 'piece' && boxes('piece').every(el => el.hidden || el.matches('[data-student-fields]')) ? G.book : G[group];
    const fieldsOf = group => boxes(group).flatMap(el => el.matches('input,select,textarea') ? [el] : [...el.querySelectorAll('input,select,textarea')]).filter(el => !el.disabled && !el.closest('[hidden]'));

    const stem = document.createElement('ol');
    stem.className = 's-guide-stem';
    stem.setAttribute('aria-label', G.steps);
    selectionForm.querySelector('h2').after(stem);
    const nav = document.createElement('div');
    nav.className = 's-guide-nav';
    nav.innerHTML = '<button type="button" class="s-guide-back" data-guide-back>' + G.back + '</button><button type="button" class="g-button s-guide-next" data-guide-next>' + G.next + ' <span aria-hidden="true">↗</span></button><p class="s-guide-then" data-guide-then aria-hidden="true"></p><p class="s-guide-total" data-guide-total hidden>' + G.total + ' <b data-checkout-grand-total></b></p>';
    submit.before(nav);
    // « Confirmer ma commande » takes the place of « Continuer » on the last step.
    nav.querySelector('[data-guide-next]').after(submit);
    const back = nav.querySelector('[data-guide-back]'), next = nav.querySelector('[data-guide-next]'), then = nav.querySelector('[data-guide-then]'), total = nav.querySelector('[data-guide-total]');
    // The amount is in sight when one confirms (the basket's own total is further up the page).
    total.querySelector('b').textContent = document.querySelector('[data-checkout-grand-total]')?.textContent || '';

    let here = 'you';
    // The steps already reached: their leaves can be pressed to go back to them, or forward again.
    const reached = new Set(['you']);
    const paint = way => {
      const list = steps();
      if (!list.includes(here)) here = list.find(group => order.indexOf(group) > order.indexOf(here)) || list[list.length - 1];
      const at = list.indexOf(here), last = at === list.length - 1;
      kids.forEach(el => { if (el.dataset.guide) el.classList.toggle('is-here', el.dataset.guide === here); });
      stem.style.setProperty('--p', list.length > 1 ? String(at / (list.length - 1)) : '0');
      stem.innerHTML = list.map((group, i) => '<li><button type="button" class="s-guide-leaf' + (i < at ? ' is-done' : '') + '" data-guide-go="' + group + '"' + (i === at ? ' aria-current="step"' : '') + (i > at && !reached.has(group) ? ' disabled' : '') + '><span class="s-guide-mark" aria-hidden="true"></span><span class="s-guide-name">' + nameOf(group) + '</span></button></li>').join('');
      back.hidden = at === 0;
      next.hidden = last;
      submit.hidden = !last;
      then.innerHTML = last ? '' : G.then + ' <b>' + nameOf(list[at + 1]) + '</b>';
      then.hidden = last;
      total.hidden = !last;
      nav.classList.toggle('is-last', last);
      selectionForm.dataset.step = here;
      if (way && !reducedMotion.matches) {
        selectionForm.style.setProperty('--way', String(way));
        selectionForm.classList.remove('is-stepping');
        void selectionForm.offsetWidth; // so the step's arrival plays again
        selectionForm.classList.add('is-stepping');
      }
    };
    const go = (group, way, focus) => {
      here = group;
      reached.add(group);
      paint(way);
      // The form's top comes back into view if the last step was taller.
      const top = selectionForm.getBoundingClientRect().top;
      if (top < 0) window.scrollTo({ top: window.pageYOffset + top - 12, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      if (!focus) return;
      // Going forward, the first empty field takes the focus, so one can type at once (not the payment's optional code).
      const empty = way > 0 && here !== 'pay' && fieldsOf(here).find(el => el.matches('input:not([type="radio"]):not([type="checkbox"]):not([type="date"]),textarea') && !el.value);
      const title = boxes(here).map(el => el.matches('.s-form-step') ? el : el.querySelector('.s-form-step')).find(Boolean);
      const target = empty || title;
      if (!target) return;
      if (target === title) title.tabIndex = -1;
      target.focus({ preventScroll: true });
    };
    // A field that refuses: the browser says why, and the field shakes its head once.
    const refuse = el => {
      el.reportValidity();
      const holder = el.closest('label') || el;
      holder.classList.remove('is-refused');
      void holder.offsetWidth;
      holder.classList.add('is-refused');
    };
    const proceed = () => {
      checkPhones();
      const wrong = fieldsOf(here).find(el => !el.checkValidity());
      if (wrong) { refuse(wrong); return; }
      const list = steps();
      go(list[Math.min(list.indexOf(here) + 1, list.length - 1)], 1, true);
    };
    next.addEventListener('click', proceed);
    back.addEventListener('click', () => { const list = steps(); go(list[Math.max(list.indexOf(here) - 1, 0)], -1, true); });
    stem.addEventListener('click', event => {
      const leaf = event.target.closest('[data-guide-go]');
      if (!leaf || leaf.disabled || leaf.dataset.guideGo === here) return;
      go(leaf.dataset.guideGo, order.indexOf(leaf.dataset.guideGo) > order.indexOf(here) ? 1 : -1, true);
    });
    // Enter in a field continues (the keyboard's own key on a phone); on the last step it sends the order, as before.
    selectionForm.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || !selectionForm.classList.contains('is-guided')) return;
      if (!event.target.matches('input:not([type="radio"]):not([type="checkbox"])') || event.target.name === 'promoCode') return;
      const list = steps();
      if (here !== list[list.length - 1]) { event.preventDefault(); proceed(); }
    });
    // Sending checks the whole form: a field that refuses in a step that is not showing brings that step back.
    let recalled = false;
    selectionForm.addEventListener('invalid', event => {
      const group = event.target.closest('[data-guide]')?.dataset.guide;
      if (!group || group === here || recalled || !selectionForm.classList.contains('is-guided')) return;
      recalled = true;
      event.preventDefault();
      go(group, -1, false);
      setTimeout(() => { recalled = false; refuse(event.target); }, 60);
    }, true);
    // The basket can change on this page (a piece removed): the steps follow what it still needs.
    // (Only the groups the basket shows or hides are watched: the step's own buttons change too, and must not call back.)
    const watcher = new MutationObserver(() => paint(0));
    boxes('delivery').concat(boxes('piece')).forEach(el => watcher.observe(el, { attributes: true, attributeFilter: ['hidden'] }));
    selectionForm.classList.add('is-guided');
    paint(0);
  }
}

// The contact page (15 December 2026): Rayda's number is no longer on the site, so the message goes to her through the
// site, like an order (the shop function's « message »), with a phone number or an e-mail to answer on. A question from
// a product page or from the Formations page arrives with its first line already written.
const messageForm = document.querySelector('[data-message-form]');
if (messageForm) {
  const M = isAr ? {
    piece: name => 'السلام عليكم رايدا، أودّ أن أعرف المزيد عن «' + name + '».',
    formations: 'السلام عليكم رايدا، أرجو إعلامي عندما تصبح دوراتك بالفيديو متاحة.',
    required: 'يرجى تعبئة هذا الحقل.',
    reach: 'اترك رقم هاتف أو بريدًا إلكترونيًا حتى تتمكن رايدا من الرد عليك.',
    phone: 'يبدو هذا الرقم ناقصًا: 8 أرقام على الأقل.',
    sending: 'جارٍ الإرسال…',
    offline: 'لم تُرسل الرسالة. تحقّق من اتصالك ثم أعد المحاولة.',
    busy: 'أُرسلت رسائل كثيرة من هنا اليوم. أعد المحاولة غدًا، أو راسل رايدا على إنستغرام أو فيسبوك.',
    failed: 'لم تُرسل الرسالة. أعد المحاولة بعد قليل.'
  } : {
    piece: name => 'Bonjour Rayda, je souhaite en savoir plus sur : ' + name + '.',
    formations: 'Bonjour Rayda, merci de me prévenir quand vos formations seront disponibles.',
    required: 'Merci de renseigner ce champ.',
    reach: 'Laissez un téléphone ou un e-mail pour que Rayda puisse vous répondre.',
    phone: 'Ce numéro semble incomplet : 8 chiffres au moins.',
    sending: 'Envoi…',
    offline: 'Le message n’est pas parti. Vérifiez votre connexion, puis réessayez.',
    busy: 'Beaucoup de messages sont partis d’ici aujourd’hui. Réessayez demain, ou écrivez à Rayda sur Instagram ou Facebook.',
    failed: 'Le message n’est pas parti. Réessayez dans un instant.'
  };
  const params = new URLSearchParams(location.search);
  const names = isAr ? Object.values(window.STORE_PRODUCT_NAMES_AR || {}) : products.map(p => p.name);
  const piece = names.includes(params.get('piece')) ? params.get('piece') : '';
  const topic = params.get('formations') === '1' ? 'formations' : '';
  const field = name => messageForm.elements.namedItem(name);
  const value = name => String(field(name).value || '').trim();
  if (!value('message') && (topic || piece)) field('message').value = topic ? M.formations : M.piece(piece);
  const error = messageForm.querySelector('[data-message-error]');
  const send = messageForm.querySelector('[data-message-send]');
  const result = messageForm.querySelector('.g-form-result');
  const sendLabel = send.innerHTML;
  const showError = text => { error.textContent = text; error.hidden = !text; };
  const refuse = (name, text) => { field(name).setCustomValidity(text); field(name).reportValidity(); };
  messageForm.addEventListener('input', event => {
    showError('');
    if (typeof event.target.setCustomValidity === 'function') event.target.setCustomValidity('');
    if (event.target.name === 'email') field('phone').setCustomValidity('');
  });
  // The form's token, asked for when the page opens: the site takes a message only with one, at least 2 seconds old,
  // and once.
  const formToken = () => call('shop', { action: 'form', purpose: 'message' }).then(r => r.data?.token || '');
  let token = formToken();
  messageForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled || !messageForm.reportValidity()) return;
    for (const name of ['name', 'message']) if (!value(name)) return refuse(name, M.required);
    if (!value('phone') && !value('email')) return refuse('phone', M.reach);
    if (value('phone') && value('phone').replace(/\D/g, '').length < 8) return refuse('phone', M.phone);
    showError('');
    send.disabled = true;
    send.textContent = M.sending;
    const message = { action: 'message', name: value('name'), phone: value('phone'), email: value('email'), goal: value('subject'), message: value('message'), lang: isAr ? 'ar' : 'fr', piece, topic };
    let r = await call('shop', Object.assign({ form: await token }, message), { timeout: 20000 });
    // A token refused (too old, already used): a fresh one; sent within 2 seconds of opening: a short wait.
    if (!r.ok && (r.data?.reason === 'form' || r.data?.reason === 'early')) {
      if (r.data.reason === 'form') token = formToken();
      await new Promise(done => setTimeout(done, 2200));
      r = await call('shop', Object.assign({ form: await token }, message), { timeout: 20000 });
    }
    token = formToken();
    send.disabled = false;
    send.innerHTML = sendLabel;
    if (r.ok) {
      // Sent: the form gives way to the thank-you, and the site's leaf blooms above it.
      messageForm.classList.add('is-sent');
      result.hidden = false;
      window.IssolatejLeaf?.bloom(result);
      result.focus({ preventScroll: true });
      result.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    const reason = r.data?.reason;
    if (reason === 'reach' || reason === 'phone') return refuse('phone', M[reason]);
    if (reason === 'fields') return refuse(value('name') ? 'message' : 'name', M.required);
    showError(r.status === 0 ? M.offline : r.status === 429 ? M.busy : M.failed);
  });
}
