// The site's line to its Base44 backend. Every page calls a function by its name (/functions/<name>) on the same
// address as the page; the preview server (scripts/preview-server.mjs) answers the same calls on this computer.
// Rayda's admin also signs in here: Base44 gives her a token, kept in this browser like Base44's own apps keep it,
// and sent with each admin call.
// Read when needed: site-config.js may load after this module.
const base = () => String(window.STORE_CONFIG?.backendUrl || '').replace(/\/$/, '');
const appId = () => window.STORE_CONFIG?.base44AppId || '';
const TOKEN_KEYS = ['base44_access_token', 'token'];

export function token() { try { return localStorage.getItem(TOKEN_KEYS[0]) || ''; } catch { return ''; } }
function saveToken(value) { try { TOKEN_KEYS.forEach(key => localStorage.setItem(key, value)); } catch { /* the session lasts this page only */ } }
export function forgetToken() { try { TOKEN_KEYS.forEach(key => localStorage.removeItem(key)); } catch { /* nothing kept */ } }

// One call. Never throws: { ok, status, data }, with status 0 when the backend could not be reached at all.
export async function call(name, body, { auth = false, timeout = 25000 } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && token()) headers.Authorization = 'Bearer ' + token();
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
  try {
    const res = await fetch(base() + '/functions/' + name, { method: 'POST', headers, body: JSON.stringify(body || {}), signal: controller?.signal });
    let data = {};
    try { data = await res.json(); } catch { /* an empty or non-JSON answer */ }
    return { ok: res.ok, status: res.status, data: data || {} };
  } catch {
    return { ok: false, status: 0, data: {} };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// What every page may know from the shop's server: the pieces that are « épuisé », the delivery fee, who to send a Wafa
// Cash payment to, the courses and the sessions in video. One call per page, shared by its scripts; null when unreachable.
let stateAsked = null;
export function shopState() { return stateAsked ||= call('shop', { action: 'state' }).then(r => (r.ok ? r.data : null)); }

// A file into the app's private storage (Base44's UploadPrivateFile, the route its own SDK posts to), with Rayda's
// sign-in: a book's PDF, from the admin's settings (20 December 2026), a slice of a session's video (30 December 2026,
// with `progress(bytes sent)`). Never throws: { ok, uri } or { ok: false, status }.
export async function uploadPrivateFile(file, { timeout = 600000, progress } = {}) {
  const form = new FormData();
  form.append('file', file, file.name);
  if (progress) return new Promise(done => {
    const send = new XMLHttpRequest(); // fetch can't tell how far an upload has gone
    send.open('POST', base() + '/api/apps/' + encodeURIComponent(appId()) + '/integration-endpoints/Core/UploadPrivateFile');
    send.setRequestHeader('Authorization', 'Bearer ' + token());
    send.setRequestHeader('X-App-Id', appId());
    send.timeout = timeout;
    send.upload.onprogress = event => progress(event.loaded);
    send.onload = () => {
      let data = {};
      try { data = JSON.parse(send.responseText); } catch { /* not an answer of Base44's */ }
      done(send.status >= 200 && send.status < 300 && data?.file_uri ? { ok: true, uri: String(data.file_uri) } : { ok: false, status: send.status });
    };
    send.onerror = send.ontimeout = send.onabort = () => done({ ok: false, status: 0 });
    send.send(form);
  });
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
  try {
    const res = await fetch(base() + '/api/apps/' + encodeURIComponent(appId()) + '/integration-endpoints/Core/UploadPrivateFile', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'X-App-Id': appId() }, body: form, signal: controller?.signal
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data?.file_uri ? { ok: true, uri: String(data.file_uri) } : { ok: false, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---- Rayda's sign-in, through Base44 (the same routes Base44's own sign-in pages use).
// Back from Google, Base44 brings the token in the address: keep it and take it out of the address.
export function takeTokenFromAddress() {
  const params = new URLSearchParams(location.search);
  const value = params.get('access_token');
  if (!value) return false;
  saveToken(value);
  params.delete('access_token');
  params.delete('is_new_user');
  const rest = params.toString();
  history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  return true;
}
export function signInWithGoogle(returnTo) {
  const back = new URL(returnTo || '/admin/', location.origin).href;
  location.href = base() + '/api/apps/auth/login?app_id=' + encodeURIComponent(appId()) + '&from_url=' + encodeURIComponent(back);
}
// E-mail and password: { ok } or { ok: false, message }.
export async function signInWithEmail(email, password) {
  try {
    const res = await fetch(base() + '/api/apps/' + encodeURIComponent(appId()) + '/auth/login', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.access_token) { saveToken(data.access_token); return { ok: true }; }
    return { ok: false, status: res.status, mfa: !!data.mfa_session_token };
  } catch {
    return { ok: false, status: 0 };
  }
}
// Signing out forgets the token here, then lets Base44 close its own session.
export function signOut(returnTo) {
  forgetToken();
  const back = new URL(returnTo || '/admin/login/', location.origin).href;
  location.href = base() + '/api/apps/auth/logout?from_url=' + encodeURIComponent(back);
}
