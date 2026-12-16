// Where the coaching agenda lives: on the Base44 server (base44/server/coaching.js), through its « coaching »
// function. The page draws the agenda in the browser from Rayda's settings and the sessions already confirmed (never
// who has them), with the same rules as the server (coaching-core.js).
// Since 15 December 2026 sessions are paid by Wafa Cash: choosing a time sends a request, the visitor pays and sends
// the transfer's reference, and Rayda confirms. The first payment she confirms takes the time.
//
// Every method returns a promise and never throws.
import { DEFAULT_COACHING, currentSessions } from './coaching-core.js';
import { call } from './backend.js';

let last = null; // the last agenda the server sent: { settings, busy }

export const coachingStore = {
  // Rayda's settings and the times already confirmed.
  async load() {
    const r = await call('coaching', { action: 'agenda' });
    if (r.ok && r.data.ok) {
      const settings = Object.assign({}, DEFAULT_COACHING, r.data.settings);
      settings.sessions = currentSessions(settings.sessions);
      last = { settings, busy: r.data.busy || [] };
    }
    return last || { settings: Object.assign({}, DEFAULT_COACHING, { example: true }), busy: [], offline: true };
  },
  // One request or session, as its page may see it with its key, or the token of the link sent to the client's
  // e-mail (null if unknown, not theirs or unreachable).
  async booking(id, { key, token } = {}) {
    const r = await call('coaching', { action: 'status', id, key, token });
    return r.ok && r.data.ok ? Object.assign({ state: r.data.state }, r.data.booking) : null;
  },
  // The booking form's token, asked for when the page opens (the server takes a request only with one, at least
  // 2 seconds old, once).
  async formToken() {
    const r = await call('shop', { action: 'form', purpose: 'coaching' });
    return r.data?.token || '';
  },
  // Ask for a time. It answers the request and its key (only this browser and the client's e-mail have it).
  async request(request) {
    const r = await call('coaching', Object.assign({ action: 'request' }, request));
    if (r.ok && r.data.ok) return { ok: true, booking: r.data.booking, key: r.data.key || '' };
    return { ok: false, reason: r.data?.reason || (r.status === 0 ? 'offline' : 'closed') };
  },
  // The link sent to the client's e-mail address: opening it confirms the address (`v` in the page's address).
  async verify(id, token) {
    const r = await call('coaching', { action: 'verify', id, token });
    return { ok: !!r.data?.ok };
  },
  // The Wafa Cash transfer's reference and the sender's name, for Rayda to check.
  async reference(id, key, code, sender) {
    const r = await call('coaching', { action: 'reference', id, key, code, sender });
    return r.data?.ok ? { ok: true } : { ok: false, reason: r.data?.reason || (r.status === 0 ? 'offline' : 'closed') };
  },
  // The client lets a request go.
  async cancel(id, key) {
    const r = await call('coaching', { action: 'cancel', id, key });
    return { ok: !!r.data?.ok };
  },
  // The shop's Wafa Cash details (the name and the city the payment goes to).
  async wafa() {
    const r = await call('shop', { action: 'state' });
    return r.ok && r.data.wafa ? r.data.wafa : null;
  },
  // Other people's confirmed sessions reach the page by its own refresh, every 30 seconds.
  subscribe() {}
};

// The page of a request: its state, how to pay, the reference to send, and, once confirmed, the session.
export const requestUrl = (booking, lang, key) => (lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(booking.id) + (key ? '#' + encodeURIComponent(key) : '');
