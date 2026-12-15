// Where the coaching agenda lives: on the Base44 server (base44/server/coaching.js), through its « coaching »
// function. The page draws the agenda in the browser from Rayda's settings and the times already taken (never who
// took them), with the same rules as the server (coaching-core.js). Holding a time asks the server, which checks it
// again: of two people pressing at the same moment, only the first keeps it. The payment provider then confirms the
// booking itself (Konnect's webhook); until Konnect is connected, the site's demo step stands in for it.
//
// Every method returns a promise and never throws.
import { DEFAULT_COACHING } from './coaching-core.js';
import { call } from './backend.js';

let last = null; // the last agenda the server sent: { settings, busy, payment }

export const coachingStore = {
  // Rayda's settings, the times taken, and which payment is on ('demo' until Konnect, then 'konnect').
  async load() {
    const r = await call('coaching', { action: 'agenda' });
    if (r.ok && r.data.ok) last = { settings: Object.assign({}, DEFAULT_COACHING, r.data.settings), busy: r.data.busy || [], payment: r.data.payment || 'demo' };
    return last || { settings: Object.assign({}, DEFAULT_COACHING, { example: true }), busy: [], payment: 'demo', offline: true };
  },
  // One booking, as its payment and confirmation pages may see it (null if unknown or unreachable).
  async booking(id) {
    const r = await call('coaching', { action: 'status', id });
    return r.ok && r.data.ok ? r.data.booking : null;
  },
  // Hold a time for the payment. Fails with { reason: 'taken' } if someone else holds or paid it a moment ago. The
  // hold comes with its key: only this browser has it, and letting the time go or the demo step need it.
  async hold(request) {
    const r = await call('coaching', Object.assign({ action: 'hold' }, request));
    if (r.ok && r.data.ok) return { ok: true, booking: r.data.booking, payUrl: r.data.payUrl, provider: r.data.provider, key: r.data.key || '' };
    return { ok: false, reason: r.data?.reason || (r.status === 0 ? 'offline' : 'closed') };
  },
  // The demo step's "payment" (refused by the server once Konnect is connected).
  async confirm(id, key) {
    const r = await call('coaching', { action: 'confirmDemo', id, key });
    return r.data?.ok ? { ok: true } : { ok: false, reason: r.data?.reason || 'expired' };
  },
  // The client lets the time go (only while it is still being paid).
  async cancel(id, key) {
    const r = await call('coaching', { action: 'cancel', id, key });
    return { ok: !!r.data?.ok };
  },
  // Other people's bookings reach the page by its own refresh, every 30 seconds.
  subscribe() {}
};

// Where the visitor pays: the address the server gave with the hold (the site's demo step, or Konnect's page).
export const paymentUrl = (booking, lang) => booking.payUrl || (lang === 'ar' ? '/ar' : '') + '/coaching/paiement/?r=' + encodeURIComponent(booking.id);
export const confirmationUrl = (booking, lang) => (lang === 'ar' ? '/ar' : '') + '/coaching/confirmation/?r=' + encodeURIComponent(booking.id);
