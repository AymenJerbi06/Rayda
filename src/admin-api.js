// The admin's calls to Base44: each one carries Rayda's sign-in, and the server checks it (role admin). Signed out
// (or the sign-in expired), any page goes back to the sign-in page, then returns where it was.
import { call } from './backend.js';

// The admin opens from its own link only (17 December 2026; Aymen: « The admin portal should be accessed only using a
// … special link that's given to Raida and me »): https://issolatej.com/admin/login/#cle=… The key rides after « # »,
// which a browser never sends to a server or in a Referer, so it stays out of logs. It is kept in this browser and
// travels with every call; the admin function checks it against the secret ADMIN_LINK_KEY. Without a key, the admin's
// pages send the visitor to the homepage; with a wrong one, the server refuses and the key is forgotten. Rayda's
// sign-in (role admin) is still checked on every call: the key keeps the admin out of sight, it opens nothing alone.
// A key given after « ? » is taken too, and taken out of the address the same way.
const KEY = 'is-admin-cle';
let held = '';
function accessKey() {
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ''));
  const given = fragment.get('cle') || query.get('cle');
  if (given) {
    held = given;
    try { localStorage.setItem(KEY, given); } catch { /* kept for this page only */ }
    query.delete('cle'); fragment.delete('cle');
    history.replaceState(null, '', location.pathname + (query.toString() ? '?' + query : '') + (fragment.toString() ? '#' + fragment : ''));
  }
  try { return held || localStorage.getItem(KEY) || ''; } catch { return held; }
}
function leave() {
  try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
  location.replace('/');
}
export const ACCESS = accessKey();
if (ACCESS) document.documentElement.classList.add('a-open');
else location.replace('/');

export async function admin(action, payload) {
  const r = await call('admin', Object.assign({ action, cle: ACCESS }, payload || {}), { auth: true });
  if (r.status === 403 && r.data?.error === 'cle') { leave(); return new Promise(() => {}); }
  if (r.status === 401 || r.status === 403) {
    const back = location.pathname + location.search;
    location.replace('/admin/login/?' + (r.status === 403 ? 'acces=refuse&' : '') + 'retour=' + encodeURIComponent(back));
    return new Promise(() => {}); // the page is leaving
  }
  return r;
}

// The words for a refusal the server explains (a code that exists already, a value out of range…).
export const REASONS = {
  exists: 'Ce code existe déjà.', fields: 'Vérifiez les champs : un nom, une valeur et une limite sont nécessaires.',
  backupEmail: 'Cette adresse e-mail n’est pas valide.', deliveryFee: 'Indiquez un montant de livraison valide.',
  not_enough: 'Il ne reste plus assez de pièces en stock pour rétablir cette commande.', stock_changed: 'Le stock vient de changer : réessayez.',
  missing: 'Cet élément n’existe plus.', status: 'Statut inconnu.', unavailable: 'Indisponible pour le moment.',
  // A book's PDF (20 December 2026).
  no_file: 'Ajoutez d’abord le PDF du livre dans Paramètres (Livres en PDF).', no_pdf: 'Cette commande n’a pas de livre en PDF.',
  email: 'L’adresse e-mail de cette commande n’est pas valide : écrivez à la cliente pour l’avoir.', cancelled: 'Cette commande est annulée : rien n’est envoyé.',
  send: 'L’e-mail n’est pas parti. Réessayez dans un instant.', product: 'Cette pièce ne se vend pas en PDF.', file: 'Ce fichier n’a pas pu être enregistré.',
  // A session in video (30 December 2026).
  sessionPrice: 'Indiquez un prix valide, en dinars.', sessionCode: 'Choisissez un mot de passe d’au moins 4 lettres ou chiffres.', film: 'La vidéo n’a pas pu être enregistrée. Réessayez.', session: 'Cette séance n’existe pas sur le site.'
};
export const reasonText = r => REASONS[r?.data?.reason] || (r?.status === 0 ? 'Le serveur ne répond pas. Vérifiez la connexion et réessayez.' : 'L’enregistrement n’a pas abouti. Réessayez.');

export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = value => (value == null || value === '' ? 'À confirmer' : new Intl.NumberFormat('fr-TN', { maximumFractionDigits: 2 }).format(value) + ' TND');
// A short "Enregistré" under a form that was saved.
export function flashSaved(form) {
  const note = form?.querySelector('[data-saved]');
  if (!note) return;
  note.hidden = false;
  clearTimeout(note.timer);
  note.timer = setTimeout(() => { note.hidden = true; }, 2600);
}
// A button that asks once before an action that cannot be undone, without a browser pop-up.
export function twoStep(button, label, action) {
  button.addEventListener('click', () => {
    if (button.dataset.armed) { action(); return; }
    const original = button.innerHTML;
    button.dataset.armed = '1';
    button.classList.add('is-armed');
    button.textContent = label;
    setTimeout(() => { delete button.dataset.armed; button.classList.remove('is-armed'); button.innerHTML = original; }, 4000);
  });
}
// A page whose data could not be loaded says so at the top instead of staying blank.
export function loadError(text) {
  const box = document.querySelector('[data-load-error]');
  if (!box) return;
  box.textContent = text || '';
  box.hidden = !text;
}
