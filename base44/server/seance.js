// Rayda's sessions in video, opened with a code (30 December 2026; Aymen: « these people will be sent kind of like codes
// or like password … You can either watch it there on the website, or download the video »). One code per session, the
// same for everyone who bought it: Rayda chooses it in the admin (Formations) and gives it herself. The site's own code
// never holds it, since this repository is public.
// The right code gives a pass: a signed line that opens the film for twelve hours (src/session.js asks for a new one by
// itself). Changing the code, or the video, closes every pass given before.
// It is bought on the same page, by Wafa Cash (base44/server/shop.js); Rayda then gives the code herself.
// Records: VideoSession { sessionId, price, code, rev, film: { parts: [{ uri, size, skip }], size, seconds, name, at }, signed }.
const text = (value, max) => String(value ?? '').trim().slice(0, max);
const whole = value => { const n = Number(value); return Number.isInteger(n) && n >= 0 ? n : -1; };
const fail = reason => ({ ok: false, reason });

export const SESSION_ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
export const PASS_MS = 12 * 3600000;
const SLICES_MAX = 200, SLICE_MAX = 100 * 1000 * 1000;
const ADDRESS_SECONDS = 3600, ADDRESS_REUSED_MS = 40 * 60000;

// A code as it is compared: capitals, spaces, dashes and accents don't count, Arabic digits are digits, and « y » is
// « i » (people write one for the other). What is copied from WhatsApp often carries invisible signs: they go too.
export function plainCode(value) {
  return String(value ?? '').normalize('NFKD').toLowerCase()
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\p{L}\p{N}]/gu, '').replace(/y/g, 'i').slice(0, 60);
}
// The same time whatever the guess.
function same(given, expected) {
  let diff = given.length ^ expected.length;
  for (let i = 0; i < expected.length; i++) diff |= (given.charCodeAt(i) || 0) ^ expected.charCodeAt(i);
  return diff === 0;
}
const newRev = () => [...globalThis.crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');
export const isReady = row => !!(row?.code && row.film?.parts?.length);
// The session's price in dinars; null while Rayda has not set it (Base44 can't empty a number: 0 stands for that).
export const priceOf = row => (Number(row?.price) > 0 ? Number(row.price) : null);
async function rowOf(db, id) { return SESSION_ID.test(id) ? (await db.list('VideoSession', { sessionId: id }))[0] || null : null; }

// A visitor's code. `sign(text)` signs a pass with the functions' own key.
export async function openSession(db, input, nowMs, sign) {
  const id = text(input.id, 40), row = await rowOf(db, id);
  if (!isReady(row)) return fail('soon');
  const given = plainCode(input.code);
  if (!given || !same(given, plainCode(row.code))) return fail('code');
  const until = nowMs + PASS_MS, head = ['seance', id, row.rev, until].join('.');
  return { ok: true, id, pass: head + '.' + await sign(head), until, size: row.film.size, seconds: row.film.seconds || 0 };
}
// The session a pass opens, or null: forged, over, or given before the code or the video changed.
export async function sessionOf(db, pass, nowMs, sign) {
  const parts = String(pass || '').split('.');
  if (parts.length !== 5 || parts[0] !== 'seance' || !(Number(parts[3]) > nowMs)) return null;
  if (!same(parts[4], await sign(parts.slice(0, 4).join('.')))) return null;
  const row = await rowOf(db, parts[1]);
  return isReady(row) && row.rev === parts[2] ? row : null;
}
// The film, with an address for each slice (Base44 signs them for an hour). They are kept with the session and given
// again for forty minutes: a hundred people listening the same evening ask for them once. `renew`: the ones given
// don't answer any more.
export async function filmOf(db, row, nowMs, signUrl, renew) {
  const { parts, size } = row.film;
  let signed = row.signed;
  const age = nowMs - (signed?.at || 0);
  if (!signed || signed.rev !== row.rev || signed.urls?.length !== parts.length || age > (renew ? 60000 : ADDRESS_REUSED_MS)) {
    const urls = new Array(parts.length);
    let next = 0;
    const signer = async () => { while (next < parts.length) { const i = next++; urls[i] = await signUrl(parts[i].uri, ADDRESS_SECONDS); } };
    await Promise.all(Array.from({ length: Math.min(6, parts.length) }, signer));
    signed = { rev: row.rev, at: nowMs, urls };
    await db.update('VideoSession', row.id, { signed });
  }
  return { ok: true, id: row.sessionId, rev: row.rev, size, until: signed.at + ADDRESS_SECONDS * 1000, parts: parts.map((p, i) => ({ size: p.size, skip: p.skip || 0, url: signed.urls[i] })) };
}

/* ---------------- the admin (base44/server/admin.js checks who asks) */
// What the admin sees: the code, the file's name, size, length and date, never where the slices are kept.
const view = row => ({
  id: row.sessionId, code: row.code || '', price: priceOf(row), ready: isReady(row),
  film: row.film?.parts?.length ? { name: row.film.name || '', size: row.film.size, seconds: row.film.seconds || 0, at: row.film.at || 0 } : null
});
export async function listSessions(db) { return { ok: true, sessions: (await db.list('VideoSession')).map(view) }; }
// The price, the code, the video, or some of them. A code too short to protect anything is refused.
export async function saveSession(db, input, nowMs) {
  const id = text(input.id, 40);
  if (!SESSION_ID.test(id)) return fail('session');
  const row = await rowOf(db, id), change = {};
  if (input.code !== undefined) {
    const code = text(input.code, 40);
    if (plainCode(code).length < 4) return fail('sessionCode');
    if (code !== row?.code) change.code = code;
  }
  if (input.price !== undefined) {
    const price = input.price === '' || input.price === null ? 0 : Number(input.price);
    if (!Number.isFinite(price) || price < 0 || price > 100000) return fail('sessionPrice');
    if (Math.round(price) !== (row?.price || 0)) change.price = Math.round(price);
  }
  if (input.film) {
    const parts = (Array.isArray(input.film.parts) ? input.film.parts : []).map(p => ({ uri: text(p?.uri, 500), size: whole(p?.size), skip: Math.max(0, whole(p?.skip)) }));
    const size = whole(input.film.size);
    const sound = p => p.uri && !/^https?:/i.test(p.uri) && !/[\r\n<>"]/.test(p.uri) && p.size > 0 && p.size <= SLICE_MAX && p.skip <= 64;
    if (!parts.length || parts.length > SLICES_MAX || !parts.every(sound) || parts.reduce((sum, p) => sum + p.size, 0) !== size) return fail('film');
    change.film = { parts, size, seconds: Math.max(0, whole(Math.round(Number(input.film.seconds) || 0))), name: text(input.film.name, 160) || 'video.mp4', at: nowMs };
  }
  // A new video, or a code that no longer reads the same, closes the passes given before.
  if (change.film || (change.code && plainCode(change.code) !== plainCode(row?.code))) change.rev = newRev();
  if (!Object.keys(change).length) return { ok: true, session: view(row || { sessionId: id }) };
  const saved = row ? await db.update('VideoSession', row.id, change) : await db.create('VideoSession', Object.assign({ sessionId: id }, change));
  return { ok: true, session: view(Object.assign({}, row, { sessionId: id }, change, saved)) };
}
