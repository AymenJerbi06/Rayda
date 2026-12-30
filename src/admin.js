// Rayda's admin: sign-in, then the dashboard, the products and their stock, the promo codes, the orders and the
// settings, all read and saved on Base44 through the « admin » function (src/admin-api.js). The coaching agenda and the
// courses have their own script (src/admin-coaching.js).
import { call, token, takeTokenFromAddress, signInWithGoogle, signInWithEmail, signOut, forgetToken, uploadPrivateFile } from './backend.js';
import { admin, reasonText, esc, money, flashSaved, twoStep, loadError, ACCESS } from './admin-api.js';

const page = document.body.dataset.adminPage;
const dateTime = value => (value ? new Intl.DateTimeFormat('fr-TN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Tunis' }).format(new Date(value)) : '—');
const dateOnly = value => (value ? new Intl.DateTimeFormat('fr-TN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Tunis' }).format(new Date(value)) : '—');
const catalogProducts = () => window.STORE_CATALOG?.products || [];
const catalogCollections = () => (window.STORE_CATALOG?.collections || []).filter(c => c.slug !== 'all');
const STATUSES = ['Nouvelle', 'Confirmée', 'Livrée', 'Annulée'];
function statusBadge(status) {
  const cls = status === 'Livrée' || status === 'Confirmée' ? 'ok' : status === 'Annulée' ? 'off' : 'warn';
  return '<span class="a-badge ' + cls + '">' + esc(status) + '</span>';
}
// Books sold as PDF (20 December 2026): the pieces with a PDF price, an order's PDF lines, a file's size in Mo.
const pdfProducts = () => catalogProducts().filter(p => p.formatPrices && Object.prototype.hasOwnProperty.call(p.formatPrices, 'PDF'));
const pdfLines = o => (o.items || []).filter(item => item && item.format !== 'Vidéo' && (item.digital || item.format === 'PDF'));
// Sessions in video (30 December 2026): an order's session, and the message that gives its password, ready in WhatsApp:
// Rayda reads it there and sends it herself.
const sessionOf = o => (o.items || []).map(item => item?.format === 'Vidéo' && (window.ISSOLATEJ_SESSIONS || []).find(s => 'seance-' + s.id === item.productId)).find(Boolean) || null;
function whatsappNumber(phone) {
  const typed = String(phone || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const digits = typed.replace(/\D/g, '').replace(/^00/, '');
  return digits.length === 8 ? '216' + digits : digits.length > 8 ? digits : '';
}
function passwordMessage(o, session, code) {
  const ar = o.lang === 'ar', page = location.origin + (ar ? '/ar' : '') + session.page;
  return ar ? 'السلام عليكم ' + o.name + '، «' + session.ar + '» جاهزة.\n\nافتحوا هذه الصفحة: ' + page + '\nكلمة السر: ' + code
    : 'Bonjour ' + o.name + ', votre séance « ' + session.fr + ' » est prête.\n\nOuvrez cette page : ' + page + '\nMot de passe : ' + code;
}
const megabytes = bytes => (Math.round((Number(bytes) || 0) / 104857.6) / 10).toLocaleString('fr-FR') + ' Mo';
// An amount still to confirm shows as a range.
const orderAmount = o => (o.totalMax != null && o.totalMax !== o.total ? money(o.total) + ' – ' + money(o.totalMax) : money(o.total)) + (o.priceToConfirm ? ' <small class="a-note">à confirmer</small>' : '');

/* ---------------------------------------------------------------- Sign-in ---------------------------------------------------------------- */
function goBack() {
  const params = new URLSearchParams(location.search);
  const back = params.get('retour') || '/admin/';
  location.replace(back.startsWith('/admin') ? back : '/admin/');
}
async function loginPage() {
  const params = new URLSearchParams(location.search);
  const error = document.querySelector('[data-login-error]');
  const say = text => { error.textContent = text; error.hidden = !text; };
  const refused = 'Ce compte n’a pas accès à l’espace admin. Connectez-vous avec le compte de Rayda, ou demandez à être ajouté·e comme admin de l’application.';
  // Back from Google, or already signed in: go on if this account is an admin.
  takeTokenFromAddress();
  if (params.get('acces') === 'refuse') { forgetToken(); say(refused); }
  else if (token()) {
    const me = await call('admin', { action: 'me' }, { auth: true });
    if (me.ok) { goBack(); return; }
    forgetToken();
    if (me.status === 403) say(refused);
  }
  const back = '/admin/login/' + (params.get('retour') ? '?retour=' + encodeURIComponent(params.get('retour')) : '');
  document.querySelector('[data-google]').addEventListener('click', () => signInWithGoogle(back));
  const form = document.querySelector('[data-login-form]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    say('');
    const r = await signInWithEmail(form.elements.email.value.trim(), form.elements.password.value);
    button.disabled = false;
    if (!r.ok) { say(r.status === 0 ? 'Le serveur ne répond pas. Vérifiez la connexion et réessayez.' : r.mfa ? 'Ce compte demande une vérification en deux étapes : utilisez « Continuer avec Google ».' : 'E-mail ou mot de passe incorrect.'); return; }
    const me = await call('admin', { action: 'me' }, { auth: true });
    if (me.ok) { goBack(); return; }
    forgetToken();
    say(me.status === 403 ? refused : 'La connexion n’a pas abouti. Réessayez.');
  });
}

/* ---------------------------------------------------------------- The pages' frame ---------------------------------------------------------------- */
async function guard() {
  takeTokenFromAddress();
  if (!token()) { location.replace('/admin/login/?retour=' + encodeURIComponent(location.pathname + location.search)); return false; }
  const me = await admin('me');
  if (!me.ok) { loadError(reasonText(me)); return false; }
  const user = document.querySelector('[data-admin-user]');
  if (user) { user.textContent = 'Connectée : ' + (me.data.user.name || me.data.user.email); user.hidden = false; }
  document.querySelector('[data-admin-logout]')?.addEventListener('click', () => signOut('/admin/login/'));
  return true;
}

/* ---------------------------------------------------------------- Dashboard ---------------------------------------------------------------- */
function stockOf(rows, id) { return rows.find(r => r.productId === id) || null; }
// At this many pieces or fewer, a piece counts as running low (as in the agent's messages).
const LOW_STOCK = 2;
// Pieces still orderable: the stock minus what orders waiting for Rayda's OK hold.
const leftOf = entry => (entry?.stock == null ? null : Math.max(0, entry.stock - (entry.reserved || 0)));
function stockBadge(entry, custom) {
  if (custom) return '<span class="a-badge ok">Sur mesure</span>';
  if (entry?.soldOut || leftOf(entry) === 0) return '<span class="a-badge off">Épuisé</span>';
  if (entry?.stock == null) return '<span class="a-badge ok">Non compté</span>';
  if (entry.stock <= LOW_STOCK) return '<span class="a-badge warn">' + entry.stock + ' restant' + (entry.stock > 1 ? 's' : '') + '</span>';
  return '<span class="a-badge ok">' + entry.stock + ' en stock</span>';
}
async function dashboard() {
  const [ordersR, catalogR] = await Promise.all([admin('orders'), admin('catalog')]);
  if (!ordersR.ok || !catalogR.ok) { loadError(reasonText(ordersR.ok ? catalogR : ordersR)); return; }
  const orders = ordersR.data.orders, stock = catalogR.data.stock;
  const names = Object.fromEntries(catalogProducts().map(p => [p.id, p.name]).concat(catalogR.data.custom.map(c => [c.slug, c.name])));
  const counted = orders.filter(o => o.status === 'Confirmée' || o.status === 'Livrée');
  const revenue = counted.reduce((sum, o) => sum + (o.total || 0), 0);
  const customIds = new Set(catalogProducts().filter(p => p.custom).map(p => p.id).concat(catalogR.data.custom.filter(c => c.custom).map(c => c.slug)));
  const counted_ = stock.filter(r => !customIds.has(r.productId));
  const low = counted_.filter(r => r.stock != null && r.stock > 0 && r.stock <= LOW_STOCK && !r.soldOut).length;
  const out = counted_.filter(r => r.soldOut || leftOf(r) === 0).length;
  document.querySelector('[data-stat-grid]').innerHTML = [
    ['Revenu (confirmé + livré)', money(revenue), counted.length + ' commande' + (counted.length === 1 ? '' : 's')],
    ['Commandes au total', String(orders.length), orders.filter(o => o.status === 'Nouvelle').length + ' nouvelle(s)'],
    ['Pièces en stock faible', String(low), LOW_STOCK + ' unités ou moins'],
    ['Pièces épuisées', String(out), 'à réapprovisionner']
  ].map(s => '<div class="a-stat-card"><span>' + s[0] + '</span><strong>' + s[1] + '</strong><em>' + s[2] + '</em></div>').join('');
  const sold = {};
  orders.filter(o => o.status !== 'Annulée').forEach(o => (o.items || []).forEach(item => { sold[item.productId] = (sold[item.productId] || 0) + (item.qty || 0); }));
  const top = Object.keys(sold).sort((a, b) => sold[b] - sold[a]).slice(0, 6);
  document.querySelector('[data-top-products]').innerHTML = top.map(id => {
    const entry = stockOf(stock, id);
    const custom = catalogProducts().find(p => p.id === id)?.custom;
    return '<tr><td>' + esc(names[id] || id) + '</td><td>' + sold[id] + '</td><td>' + (entry?.stock ?? '—') + '</td><td>' + stockBadge(entry, custom) + '</td></tr>';
  }).join('') || '<tr><td colspan="4" class="a-empty-note">Pas encore de ventes.</td></tr>';
  document.querySelector('[data-recent-orders]').innerHTML = orders.slice(0, 6)
    .map(o => '<tr><td><b>' + esc(o.number) + '</b></td><td>' + esc(o.name) + '</td><td>' + esc(o.phone) + '</td><td>' + orderAmount(o) + '</td><td>' + statusBadge(o.status) + '</td><td>' + dateOnly(o.created_date) + '</td></tr>')
    .join('') || '<tr><td colspan="6" class="a-empty-note">Aucune commande pour l’instant.</td></tr>';
}

/* ---------------------------------------------------------------- Products, stock and packs ---------------------------------------------------------------- */
async function products() {
  let state = { stock: [], custom: [], bundles: [] };
  const select = document.querySelector('[data-collection-options]');
  select.innerHTML = catalogCollections().map(c => '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>').join('');
  const rows = () => catalogProducts().map(p => ({ id: p.id, name: p.name, image: p.images?.[0]?.src || '', price: p.price, custom: !!p.custom }))
    .concat(state.custom.map(c => ({ id: c.slug, name: c.name, image: '', price: c.price, custom: !!c.custom, added: true })));
  const nameOf = id => rows().find(p => p.id === id)?.name || id;

  async function load() {
    const r = await admin('catalog');
    if (!r.ok) { loadError(reasonText(r)); return; }
    loadError('');
    state = r.data;
    draw();
  }
  async function save(productId, stock, soldOut) {
    const r = await admin('stock', { productId, stock, soldOut });
    if (!r.ok) loadError(reasonText(r));
    await load();
  }
  function draw() {
    document.querySelector('[data-products-table]').innerHTML = rows().map(p => {
      const entry = stockOf(state.stock, p.id);
      const held = entry?.reserved ? '<small class="a-stock-held">' + entry.reserved + ' réservée' + (entry.reserved > 1 ? 's' : '') + ' (en attente de votre OK)</small>' : '';
      const count = p.custom ? '<span class="a-badge ok">Sur mesure, sans stock</span>' : '<input class="a-stock-input" type="number" min="0" step="1" inputmode="numeric" value="' + (entry?.stock ?? '') + '" placeholder="—" aria-label="Stock de ' + esc(p.name) + '" data-stock-field="' + esc(p.id) + '" />' + held;
      return '<tr><td><div class="a-product-cell">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" />' : '') + '<div><b>' + esc(p.name) + '</b><small>' + (p.added ? 'Ajoutée depuis l’admin' : p.custom ? 'Création personnalisée' : 'Prête à offrir') + '</small></div></div></td><td>' + (p.price ? money(p.price.min) + (p.price.max && p.price.max !== p.price.min ? ' – ' + money(p.price.max) : '') : 'Sur devis') + '</td><td>' + count + '</td><td><label class="a-switch"><input type="checkbox" data-soldout-field="' + esc(p.id) + '" ' + (entry?.soldOut ? 'checked' : '') + ' aria-label="' + esc(p.name) + ' épuisé" /><span></span></label></td><td class="a-row-actions">' + (p.added ? '<button type="button" class="a-icon-btn danger" data-remove-product="' + esc(p.id) + '" title="Retirer la pièce">✕</button>' : '') + '</td></tr>';
    }).join('');
    document.querySelectorAll('[data-stock-field]').forEach(input => input.addEventListener('change', () => {
      const id = input.dataset.stockField;
      const value = input.value === '' ? '' : Math.max(0, Math.floor(Number(input.value) || 0));
      const entry = stockOf(state.stock, id);
      // A new count above zero puts the piece back on sale.
      save(id, value, value === '' ? !!entry?.soldOut : value > 0 ? false : !!entry?.soldOut);
    }));
    document.querySelectorAll('[data-soldout-field]').forEach(toggle => toggle.addEventListener('change', () => {
      const id = toggle.dataset.soldoutField;
      save(id, stockOf(state.stock, id)?.stock ?? '', toggle.checked);
    }));
    document.querySelectorAll('[data-remove-product]').forEach(button => twoStep(button, '?', async () => { await admin('removeProduct', { slug: button.dataset.removeProduct }); load(); }));
    document.querySelector('[data-bundle-product-options]').innerHTML = rows().map(p => '<label class="a-field a-checkbox" style="font-weight:500"><input type="checkbox" name="bundleProduct" value="' + esc(p.id) + '" />' + esc(p.name) + '</label>').join('');
    document.querySelector('[data-bundles-empty]').hidden = state.bundles.length > 0;
    document.querySelector('[data-bundles-table]').innerHTML = state.bundles.map(b => '<tr><td><b>' + esc(b.name) + '</b></td><td>' + (b.productIds || []).map(nameOf).map(esc).join(', ') + '</td><td>' + money(b.price) + '</td><td class="a-row-actions"><button type="button" class="a-icon-btn danger" data-remove-bundle="' + esc(b.id) + '" title="Supprimer">✕</button></td></tr>').join('');
    document.querySelectorAll('[data-remove-bundle]').forEach(button => twoStep(button, '?', async () => { await admin('removeBundle', { id: button.dataset.removeBundle }); load(); }));
  }

  const addForm = document.querySelector('[data-add-product-form]');
  addForm.addEventListener('submit', async event => {
    event.preventDefault();
    const f = addForm.elements;
    const r = await admin('addProduct', { name: f.name.value, nameAr: f.nameAr.value, collection: f.collection.value, price: f.price.value, stock: f.stock.value, custom: f.custom.checked });
    if (!r.ok) { loadError(reasonText(r)); return; }
    addForm.reset();
    flashSaved(addForm);
    load();
  });
  const bundleForm = document.querySelector('[data-add-bundle-form]');
  bundleForm.addEventListener('submit', async event => {
    event.preventDefault();
    const productIds = [...bundleForm.querySelectorAll('input[name="bundleProduct"]:checked')].map(input => input.value);
    const error = bundleForm.querySelector('[data-bundle-error]');
    const r = await admin('addBundle', { name: bundleForm.elements.name.value, price: bundleForm.elements.price.value, productIds });
    error.hidden = r.ok;
    if (!r.ok) return;
    bundleForm.reset();
    load();
  });
  await load();
}

/* ---------------------------------------------------------------- Promo codes ---------------------------------------------------------------- */
async function promoCodes() {
  const body = document.querySelector('[data-promo-table]');
  async function load() {
    const r = await admin('promos');
    if (!r.ok) { loadError(reasonText(r)); return; }
    const list = r.data.promos;
    document.querySelector('[data-promo-empty]').hidden = list.length > 0;
    body.innerHTML = list.map(p => '<tr><td><b>' + esc(p.code) + '</b></td><td>' + (p.type === 'delivery' ? 'Livraison offerte' : p.type === 'percent' ? p.value + ' %' : money(p.value)) + '</td><td>' + (p.used || 0) + ' / ' + p.limit + '</td><td><label class="a-switch"><input type="checkbox" data-promo-active="' + esc(p.id) + '" ' + (p.active !== false ? 'checked' : '') + ' aria-label="Code ' + esc(p.code) + ' actif" /><span></span></label></td><td class="a-row-actions"><button type="button" class="a-icon-btn danger" data-remove-promo="' + esc(p.id) + '" title="Supprimer">✕</button></td></tr>').join('');
    body.querySelectorAll('[data-promo-active]').forEach(toggle => toggle.addEventListener('change', async () => { await admin('promoActive', { id: toggle.dataset.promoActive, active: toggle.checked }); }));
    body.querySelectorAll('[data-remove-promo]').forEach(button => twoStep(button, '?', async () => { await admin('removePromo', { id: button.dataset.removePromo }); load(); }));
  }
  const form = document.querySelector('[data-add-promo-form]');
  const error = form.querySelector('[data-promo-error]');
  // « Livraison offerte » (17 December 2026) has no value to give: its field steps aside.
  const valueField = form.querySelector('[data-promo-value]');
  const syncType = () => { const free = form.elements.type.value === 'delivery'; valueField.hidden = free; form.elements.value.required = !free; form.elements.value.disabled = free; };
  form.elements.type.addEventListener('change', syncType);
  form.addEventListener('reset', () => setTimeout(syncType));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const f = form.elements;
    const r = await admin('addPromo', { code: f.code.value, type: f.type.value, value: f.type.value === 'delivery' ? 0 : f.value.value, limit: f.limit.value });
    error.textContent = r.ok ? '' : reasonText(r);
    error.hidden = r.ok;
    if (!r.ok) return;
    form.reset();
    flashSaved(form);
    load();
  });
  await load();
}

/* ---------------------------------------------------------------- Orders ---------------------------------------------------------------- */
async function orders() {
  const body = document.querySelector('[data-orders-table]');
  async function load() {
    const r = await admin('orders');
    if (!r.ok) { loadError(reasonText(r)); return; }
    loadError('');
    const list = r.data.orders;
    document.querySelector('[data-orders-empty]').hidden = list.length > 0;
    let sessions = {};
    if (list.some(o => sessionOf(o) && o.status !== 'Annulée')) {
      const known = await admin('videoSessions');
      if (known.ok) sessions = Object.fromEntries(known.data.sessions.map(s => [s.id, s]));
    }
    body.innerHTML = list.map(o => {
      // Each line says its choices and, for a book, whether it is the printed book or the PDF.
      const lines = (o.items || []).map(item => {
        const choice = [item.option, item.format].filter(Boolean).join(' · ');
        return esc(item.qty + '× ' + (item.name || item.productId) + (choice ? ' (' + choice + ')' : ''));
      }).join('<br />');
      let where = esc([o.address, o.city, o.postalCode].filter(Boolean).join(', ')) || '—';
      if (o.email) where += '<br />PDF par e-mail : ' + esc(o.email);
      // A book bought as PDF (20 December 2026): whether its e-mail went out, whether her link opened it, and the two
      // buttons: see the e-mail, then send it (asked twice). Not for a cancelled order.
      if (o.email && pdfLines(o).length && o.status !== 'Annulée') {
        const state = o.pdfSentAt ? '<span class="a-badge ok">PDF envoyé le ' + dateTime(o.pdfSentAt) + '</span>' : '<span class="a-badge warn">PDF pas encore envoyé</span>';
        const opened = o.pdfDownloads ? '<small class="a-note">Lien ouvert ' + esc(String(o.pdfDownloads)) + ' fois, la dernière le ' + dateTime(o.pdfDownloadedAt) + '</small>' : '';
        where += '<div class="a-pdf-send">' + state + opened + '<div class="a-pdf-actions"><button type="button" class="a-btn-ghost a-btn-small" data-pdf-preview="' + esc(o.id) + '">Voir l’e-mail</button><button type="button" class="a-btn-small a-btn-forest" data-pdf-send="' + esc(o.id) + '" data-pdf-to="' + esc(o.email) + '">' + (o.pdfSentAt ? 'Renvoyer le PDF' : 'Envoyer le PDF') + '</button></div><small class="a-note a-pdf-note" data-pdf-note="' + esc(o.id) + '" role="status" hidden></small></div>';
      }
      // A session in video: its password goes out once the order is confirmed, that is, once Rayda has her payment.
      const session = o.status !== 'Annulée' && sessionOf(o);
      if (session) {
        const to = whatsappNumber(o.phone), { code, ready } = sessions[session.id] || {};
        where = '<div class="a-pdf-send">' + (o.status === 'Nouvelle' ? '<span class="a-badge warn">Paiement attendu</span><small class="a-note">Une fois payée, passez-la en « Confirmée » : le mot de passe est alors prêt à envoyer.</small>'
          : !ready ? '<span class="a-badge warn">' + (code ? 'Vidéo à ajouter' : 'Vidéo et mot de passe à ajouter') + '</span><small class="a-note">Dans <a href="/admin/formations/">Séances vidéo</a>. Le message pour la cliente sera ensuite prêt ici.</small>'
            : '<span class="a-badge ok">Payée</span>' + (to ? '<div class="a-pdf-actions"><a class="a-btn-small a-btn-forest" href="https://wa.me/' + to + '?text=' + esc(encodeURIComponent(passwordMessage(o, session, code))) + '" target="_blank" rel="noopener noreferrer">Envoyer sur WhatsApp ↗</a></div>' : '')
              + '<small class="a-note">Mot de passe : <b>' + esc(code) + '</b></small>') + '</div>';
      }
      // For a piece made for the client: the birth date, and the goals (the wallet), which only Rayda reads.
      // For the book « Votre excellence est votre choix »: the student it is prepared for.
      const student = o.studentName ? 'Élève : ' + esc(o.studentName) + (o.studentBirthDate ? ', né(e) le ' + esc(o.studentBirthDate) : '') : '';
      const personal = [o.birthDate ? 'Naissance : ' + esc(o.birthDate) : '', o.goals ? 'Objectifs : ' + esc(o.goals) : '', student].filter(Boolean).join('<br />');
      // How the client pays (15 December 2026): on delivery, or by Wafa Cash, whose receipt Rayda asks for when she confirms.
      const pay = o.payment === 'wafacash' ? '<b>Wafa Cash</b> : demandez le reçu en confirmant' : o.payment === 'paid_online' ? 'Payé en ligne' : 'Paiement à la livraison';
      const extra = [o.promoCode ? 'Code ' + esc(o.promoCode) + ' : ' + (o.deliveryOffered ? 'livraison offerte (−' + money(o.deliveryOffered) + ')' : '−' + money(o.discount)) : '', o.deliveryFee ? 'Livraison ' + money(o.deliveryFee) : '', pay].filter(Boolean).join(' · ');
      const options = STATUSES.map(s => '<option value="' + s + '"' + (s === o.status ? ' selected' : '') + '>' + s + '</option>').join('');
      return '<tr' + (o.status === 'Annulée' ? ' class="is-muted"' : '') + '><td><b>' + esc(o.number) + '</b></td><td><b>' + esc(o.name) + '</b><br />' + esc(o.phone) + (personal ? '<small class="a-note">' + personal + '</small>' : '') + '</td><td>' + where + '</td><td>' + lines + '</td><td>' + orderAmount(o) + (extra ? '<small class="a-note">' + extra + '</small>' : '') + '</td><td><select class="a-field a-inline-select" data-order-status="' + esc(o.id) + '" data-was="' + esc(o.status) + '">' + options + '</select></td><td>' + dateTime(o.created_date) + '</td></tr>';
    }).join('');
    body.querySelectorAll('[data-order-status]').forEach(select => select.addEventListener('change', async () => {
      select.disabled = true;
      const r = await admin('orderStatus', { id: select.dataset.orderStatus, status: select.value });
      select.disabled = false;
      if (!r.ok) { select.value = select.dataset.was; loadError(reasonText(r)); return; }
      load();
    }));
    const noteOf = id => body.querySelector('[data-pdf-note="' + CSS.escape(id) + '"]');
    const say = (id, text) => { const note = noteOf(id); if (note) { note.textContent = text; note.hidden = !text; } };
    body.querySelectorAll('[data-pdf-preview]').forEach(button => button.addEventListener('click', async () => {
      button.disabled = true;
      const r = await admin('pdfMail', { id: button.dataset.pdfPreview });
      button.disabled = false;
      if (!r.ok) { say(button.dataset.pdfPreview, reasonText(r)); return; }
      say(button.dataset.pdfPreview, '');
      showMail(r.data);
    }));
    body.querySelectorAll('[data-pdf-send]').forEach(button => twoStep(button, 'Envoyer à ' + button.dataset.pdfTo + ' ? Touchez encore', async () => {
      button.disabled = true;
      button.textContent = 'Envoi…';
      const id = button.dataset.pdfSend;
      const r = await admin('sendPdf', { id });
      if (!r.ok) { button.disabled = false; button.textContent = 'Envoyer le PDF'; say(id, reasonText(r)); return; }
      await load();
      say(id, 'Envoyé à ' + (r.data.order?.pdfSentTo || button.dataset.pdfTo) + '.');
    }));
  }
  await load();
  setInterval(load, 60000);
}

// The client's e-mail as she will see it, before Rayda sends it, with a test of its link (the server answers whether
// the link opens the book, without downloading it). Closed with its button, Échap, or a tap outside.
function showMail(data) {
  document.querySelector('[data-mail-view]')?.remove();
  const box = document.createElement('div');
  box.className = 'a-mail-view';
  box.setAttribute('data-mail-view', '');
  box.innerHTML = '<div class="a-mail-box" role="dialog" aria-modal="true" aria-label="L’e-mail du PDF"><div class="a-mail-head"><div><b>À :</b> ' + esc(data.to) + '<br /><b>Objet :</b> ' + esc(data.subject) + '</div><button type="button" class="a-icon-btn" data-mail-close aria-label="Fermer">✕</button></div><iframe title="L’e-mail tel que la cliente le verra" sandbox=""></iframe><div class="a-mail-foot"><button type="button" class="a-btn-ghost a-btn-small" data-mail-test>Tester le lien du livre</button><small class="a-note" data-mail-test-result role="status"></small></div></div>';
  box.querySelector('iframe').srcdoc = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0">' + data.html + '</body></html>';
  const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = event => { if (event.key === 'Escape') close(); };
  box.addEventListener('click', event => { if (event.target === box) close(); });
  box.querySelector('[data-mail-close]').addEventListener('click', close);
  box.querySelector('[data-mail-test]').addEventListener('click', async event => {
    const button = event.currentTarget, result = box.querySelector('[data-mail-test-result]');
    button.disabled = true;
    result.textContent = 'Test…';
    let answer = null;
    try { answer = await (await fetch(data.link + '&check=1', { cache: 'no-store' })).json(); } catch { answer = null; }
    button.disabled = false;
    result.textContent = answer?.ok ? 'Le lien ouvre bien « ' + answer.name + ' » (' + megabytes(answer.size) + ').'
      : answer?.reason === 'file' ? 'Le lien ne trouve pas le fichier : ajoutez le PDF dans Paramètres.' : 'Le lien ne répond pas pour le moment.';
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(box);
  box.querySelector('[data-mail-close]').focus();
}

/* ---------------------------------------------------------------- Settings and the messages to Rayda ---------------------------------------------------------------- */
async function settings() {
  const delivery = document.querySelector('[data-delivery-form]');
  const notify = document.querySelector('[data-notify-form]');
  const error = notify.querySelector('[data-notify-error]');
  const kinds = { order: 'Commande', booking: 'Séance', coaching: 'Coaching', contact: 'Message du site', refund: 'Remboursement', agenda: 'Disponibilités', report: 'Chiffres de la semaine', stock: 'Stock', test: 'Test' };
  // A message « Chez l’agent » usually goes out within a minute: the list looks again every 10 seconds (two minutes
  // at most) until the agent has confirmed it, so nobody has to reload the page.
  let refreshTimer = 0, refreshes = 0;
  async function loadMessages() {
    clearTimeout(refreshTimer);
    const r = await admin('notifications');
    if (!r.ok) return;
    const list = r.data.notifications;
    if (list.some(n => n.status === 'relayed') && refreshes < 12) { refreshes++; refreshTimer = setTimeout(loadMessages, 10000); }
    else refreshes = 0;
    document.querySelector('[data-notifications-empty]').hidden = list.length > 0;
    document.querySelector('[data-notifications-table]').innerHTML = list.slice(0, 30).map(n => {
      const by = n.channel === 'agent' ? 'Agent (WhatsApp)' : n.channel === 'email' ? 'E-mail de secours' : '—';
      const badge = n.status === 'sent' ? '<span class="a-badge ok">Envoyé</span>' : n.status === 'failed' ? '<span class="a-badge off">Non envoyé</span>' : n.status === 'relayed' ? '<span class="a-badge warn">Chez l’agent</span>' : '<span class="a-badge warn">En cours</span>';
      const why = n.error && (n.status !== 'sent' || n.channel === 'email') ? '<small class="a-note">' + esc(n.error) + '</small>' : '';
      // What a visitor typed is marked ⟦ ⟧ for the agent: shown here without the marks. A message from the contact
      // page is read here in full (her agent only says who wrote).
      const plain = text => String(text ?? '').replace(/[⟦⟧]/g, '');
      const what = '<b>' + esc(kinds[n.kind] || n.kind) + '</b> · ' + esc(plain(n.subject));
      const message = n.kind === 'contact' && n.body ? '<details class="a-message"><summary>' + what + '</summary><p>' + esc(plain(n.body)).replace(/\n/g, '<br>') + '</p></details>' : what;
      return '<tr><td>' + dateTime(n.createdAt) + '</td><td>' + message + '</td><td>' + by + '</td><td>' + badge + why + '</td></tr>';
    }).join('');
  }
  const r = await admin('settings');
  if (!r.ok) { loadError(reasonText(r)); return; }
  const s = r.data.settings;
  drawPdfFiles(s.pdfFiles || {});
  delivery.elements.deliveryFee.value = s.deliveryFee;
  delivery.elements.wafaName.value = s.wafaName || '';
  delivery.elements.wafaCity.value = s.wafaCity || '';
  notify.elements.notifyAgent.checked = s.notifyAgent;
  notify.elements.backupEmail.value = s.backupEmail;
  const badge = document.querySelector('[data-agent-badge]');
  badge.textContent = r.data.agentReady ? 'Agent branché' : 'Agent pas encore branché : l’e-mail de secours reçoit tout';
  badge.className = 'a-badge ' + (r.data.agentReady ? 'ok' : 'warn');
  delivery.addEventListener('submit', async event => {
    event.preventDefault();
    const saved = await admin('saveSettings', { deliveryFee: delivery.elements.deliveryFee.value, wafaName: delivery.elements.wafaName.value, wafaCity: delivery.elements.wafaCity.value });
    if (!saved.ok) { loadError(reasonText(saved)); return; }
    loadError('');
    flashSaved(delivery);
  });
  notify.addEventListener('submit', async event => {
    event.preventDefault();
    const saved = await admin('saveSettings', { notifyAgent: notify.elements.notifyAgent.checked, backupEmail: notify.elements.backupEmail.value });
    error.textContent = saved.ok ? '' : reasonText(saved);
    error.hidden = saved.ok;
    if (saved.ok) flashSaved(notify);
  });
  notify.querySelector('[data-test-notify]').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = 'Envoi…';
    const sent = await admin('testNotify');
    button.disabled = false;
    button.textContent = 'Envoyer un message de test';
    error.textContent = sent.ok ? '' : reasonText(sent);
    error.hidden = sent.ok;
    refreshes = 0;
    loadMessages();
  });
  loadMessages();
}

// Livres en PDF (20 December 2026): each piece sold as PDF, its file (name, size, date), and a button to choose a new
// one. The file goes straight to Base44's private storage with Rayda's sign-in, then the shop notes it.
function drawPdfFiles(files) {
  const list = document.querySelector('[data-pdf-list]');
  if (!list) return;
  const error = document.querySelector('[data-pdf-error]'), saved = document.querySelector('[data-pdf-saved]');
  const books = pdfProducts();
  list.innerHTML = books.length ? books.map(p => {
    const file = files[p.id];
    const about = file ? esc(file.name) + ' · ' + megabytes(file.size) + ' · ajouté le ' + dateTime(file.at) : 'Aucun fichier pour l’instant : une commande de ce livre ne peut pas encore être envoyée.';
    return '<div class="a-pdf-row"><div><b>' + esc(p.name) + '</b><small class="a-note">' + about + '</small></div><label class="a-btn-ghost a-btn-small a-file-btn">' + (file ? 'Remplacer le PDF' : 'Choisir le PDF') + '<input type="file" accept="application/pdf,.pdf" data-pdf-input="' + esc(p.id) + '" /></label></div>';
  }).join('') : '<p class="a-empty-note">Aucune pièce ne se vend en PDF.</p>';
  list.querySelectorAll('[data-pdf-input]').forEach(input => input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const label = input.closest('label');
    const show = text => { error.textContent = text; error.hidden = !text; };
    saved.hidden = true;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { show('Choisissez un fichier PDF.'); input.value = ''; return; }
    show('');
    label.classList.add('is-busy');
    label.firstChild.textContent = 'Envoi du fichier (' + megabytes(file.size) + ')…';
    const up = await uploadPrivateFile(file);
    const r = up.ok ? await admin('savePdfFile', { productId: input.dataset.pdfInput, uri: up.uri, name: file.name, size: file.size }) : null;
    if (!up.ok || !r.ok) {
      label.classList.remove('is-busy');
      label.firstChild.textContent = 'Choisir le PDF';
      input.value = '';
      show(up.ok ? reasonText(r) : up.status === 413 ? 'Ce fichier est trop lourd pour Base44.' : 'Le fichier n’a pas pu être envoyé. Vérifiez la connexion et réessayez.');
      return;
    }
    drawPdfFiles(r.data.settings.pdfFiles || {});
    saved.hidden = false;
  }));
}

/* ---------------------------------------------------------------- Start ---------------------------------------------------------------- */
// Without the admin's own link, the page is already on its way to the homepage (src/admin-api.js).
if (!ACCESS) { /* leaving */ }
else if (!page) loginPage();
else guard().then(ok => {
  if (!ok) return;
  if (page === 'dashboard') dashboard();
  else if (page === 'products') products();
  else if (page === 'promo-codes') promoCodes();
  else if (page === 'orders') orders();
  else if (page === 'settings') settings();
});
