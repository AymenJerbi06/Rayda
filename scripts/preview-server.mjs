// The site and its Base44 backend on this computer, for a preview before anything is pushed:
//   node build.mjs && node scripts/build-functions.mjs && node scripts/preview-server.mjs [--port 4180]
// - The pages are served from dist/ the way Base44 serves them (each address from its own folder, /x → /x/, 404).
// - /functions/<name> runs the real generated functions (base44/functions/*/entry.ts) against an in-memory stand-in
//   for Base44: its entities, its e-mail (kept in a list at /__preview/mails), its secrets and its sign-in.
// - /seance/… goes through the site's own worker (base44/site-worker/index.js), as on Base44: a session's film, read
//   from the slices the admin uploaded here.
// - Sign-in: e-mail rayda@preview.test and the password printed when it starts, new each run (PREVIEW_PASSWORD sets
//   your own); « Continuer avec Google » signs in as her too. Its admin token is new each run as well: nothing here is
//   a fixed password, and none of it works anywhere but this preview.
// Nothing here reaches Base44 or anyone’s inbox.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import siteWorker from '../base44/site-worker/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 4180;
const ADMIN_TOKEN = 'preview-' + randomBytes(24).toString('base64url'), ADMIN = { role: 'admin', full_name: 'Rayda (aperçu)', email: 'rayda@preview.test' };
const ADMIN_PASSWORD = process.env.PREVIEW_PASSWORD || randomBytes(9).toString('base64url');

/* ---------------------------------------------------------------- the stand-in for Base44 */
const tables = {}; let n = 0; const mails = [];
// The app's private storage (20 December 2026: a book's PDF, uploaded from the admin's settings): kept in memory, and
// its signed addresses point back here (/__preview/files/…).
const storedFiles = new Map();
// Secrets for a preview, as JSON (PREVIEW_SECRETS='{"RELAIS_URL":"…","RELAIS_TOKEN":"…"}'), to try the agent's relay.
const secretValues = JSON.parse(process.env.PREVIEW_SECRETS || '{}');
const copy = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
const matches = (row, cond) => Object.entries(cond || {}).every(([k, v]) => row[k] === v);
const entity = name => {
  const t = (tables[name] ||= []);
  return {
    filter: async q => copy(t.filter(r => matches(r, q))),
    get: async id => { const r = t.find(x => x.id === id); if (!r) throw new Error('not found'); return copy(r); },
    create: async d => { const r = Object.assign(copy(d), { id: name.toLowerCase() + (++n).toString(36).padStart(6, '0'), created_date: new Date().toISOString() }); t.push(r); return copy(r); },
    update: async (id, d) => { const r = t.find(x => x.id === id); if (!r) throw new Error('not found'); Object.assign(r, copy(d)); return copy(r); },
    delete: async id => { const i = t.findIndex(x => x.id === id); if (i >= 0) t.splice(i, 1); return { success: true }; },
    updateMany: async (q, d) => { const rows = t.filter(r => matches(r, q)); rows.forEach(r => Object.assign(r, copy(d.$set || {}))); return { success: true, updated: rows.length, has_more: false }; }
  };
};
globalThis.__b44 = {
  createClientFromRequest: req => ({
    auth: { me: async () => { if ((req.headers.get('authorization') || '') === 'Bearer ' + ADMIN_TOKEN) return ADMIN; throw new Error('401'); } },
    asServiceRole: { entities: new Proxy({}, { get: (_, name) => entity(name) }), integrations: { Core: {
      SendEmail: async m => { mails.push(Object.assign({ at: new Date().toISOString() }, m)); console.log('[e-mail]', m.to, '·', m.subject); },
      CreateFileSignedUrl: async ({ file_uri, expires_in }) => {
        if (!storedFiles.has(file_uri)) throw new Error('no such file');
        if (expires_in != null && (expires_in < 60 || expires_in > 3600)) throw new Error('expires_in must be 60 to 3600');
        return { signed_url: 'http://127.0.0.1:' + port + '/__preview/files/' + encodeURIComponent(file_uri) };
      }
    } } }
  }),
  secrets: { get: k => secretValues[k] },
  waitUntil: p => { p.catch(e => console.log('[after the answer]', e.message)); }
};
globalThis.Deno = { serve: fn => fn };
const work = mkdtempSync(path.join(tmpdir(), 'issolatej-preview-'));
const handlers = {};
for (const name of ['shop', 'admin', 'assistant', 'coaching', 'weeklyReport', 'agendaReminder', 'notifyWatchdog', 'livre', 'seance']) {
  const src = readFileSync(path.join(root, 'base44/functions', name, 'entry.ts'), 'utf8')
    .replace('import { createClientFromRequest } from "npm:@base44/sdk";', 'const { createClientFromRequest } = globalThis.__b44;')
    .replace('import { secrets, waitUntil } from "base44:runtime";', 'const { secrets, waitUntil } = globalThis.__b44;')
    .replace('Deno.serve(', 'export default (');
  const file = path.join(work, name + '.mjs');
  writeFileSync(file, src);
  handlers[name] = (await import(pathToFileURL(file).href)).default;
}
// A shop to try things with: the backup e-mail set, one counted piece, a promo code, and Rayda's prices.
await entity('PromoCode').create({ code: 'RAIDA77', type: 'delivery', value: 0, limit: 51, used: 0, active: true }); // free delivery (17 Dec 2026)
await entity('ShopSettings').create({ deliveryFee: 7, backupEmail: 'secours@preview.test', notifyAgent: true });
await entity('StockItem').create({ productId: 'bracelet-amour', stock: 2, soldOut: false });
await entity('StockItem').create({ productId: 'fleur-de-vie', stock: 0, soldOut: true });
await entity('PromoCode').create({ code: 'BIENVENUE10', type: 'percent', value: 10, limit: 50, used: 0, active: true });
await entity('CoachingSettings').create({ sessions: [{ minutes: 90, price: 110, enabled: true }], example: false }); // Rayda's session: 110 TND since 17 Dec 2026

/* ---------------------------------------------------------------- the pages, the way Base44 serves them */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ics': 'text/calendar' };
async function file(p) { try { const s = await stat(p); return s.isFile() ? p : null; } catch { return null; } }
// An answer made by a function or by the worker, sent as it comes (a film is never held whole in memory).
function send(answer, res, headers = {}) {
  res.writeHead(answer.status, Object.assign(headers, Object.fromEntries(answer.headers.entries())));
  if (!answer.body) { res.end(); return; }
  const body = Readable.fromWeb(answer.body);
  body.on('error', () => res.destroy());
  res.on('close', () => body.destroy());
  body.pipe(res);
}
async function servePage(url, res) {
  const clean = decodeURIComponent(url.pathname).replace(/\.\.+/g, '');
  let target = await file(path.join(dist, clean));
  if (!target && clean.endsWith('/')) target = await file(path.join(dist, clean, 'index.html'));
  if (!target && !path.extname(clean) && await file(path.join(dist, clean, 'index.html'))) { res.writeHead(307, { Location: clean + '/' + url.search }); res.end(); return; }
  if (!target) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Page introuvable'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(await readFile(target));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || '127.0.0.1:' + port));
  res.setHeader('X-Frame-Options', 'DENY'); // as Base44 answers everything
  try {
    if (url.pathname.startsWith('/functions/')) {
      const name = url.pathname.split('/')[2];
      if (!handlers[name]) { res.writeHead(404); res.end(); return; }
      const chunks = []; for await (const c of req) chunks.push(c);
      const request = new Request(url.href, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
      const answer = await handlers[name](request);
      // The answer's own headers (a redirect's Location, a page's type), JSON when it names none.
      send(answer, res, answer.headers.has('content-type') ? {} : { 'Content-Type': 'application/json' });
      return;
    }
    if (url.pathname.startsWith('/seance/')) {
      const request = new Request(url.href, { method: req.method, headers: req.headers });
      send(await siteWorker.fetch(request, { SEANCE_API: 'http://127.0.0.1:' + port + '/functions/seance' }, { waitUntil: p => { p.catch(() => {}); } }), res);
      return;
    }
    // Base44's UploadPrivateFile, as the admin's settings page calls it with Rayda's sign-in.
    if (/^\/api\/apps\/[^/]+\/integration-endpoints\/Core\/UploadPrivateFile$/.test(url.pathname) && req.method === 'POST') {
      if ((req.headers.authorization || '') !== 'Bearer ' + ADMIN_TOKEN) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end('{"detail":"signed out"}'); return; }
      const chunks = []; for await (const c of req) chunks.push(c);
      const form = await new Request(url.href, { method: 'POST', headers: { 'content-type': req.headers['content-type'] || '' }, body: Buffer.concat(chunks) }).formData();
      const upload = form.get('file');
      if (!upload || typeof upload === 'string') { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end('{"detail":"file"}'); return; }
      const uri = 'private/preview/' + randomBytes(6).toString('hex') + '/' + String(upload.name || 'file').replace(/[^\w.\- ]+/g, '_');
      storedFiles.set(uri, { name: upload.name, type: upload.type || 'application/octet-stream', bytes: Buffer.from(await upload.arrayBuffer()) });
      console.log('[file]', uri, storedFiles.get(uri).bytes.length, 'bytes');
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ file_uri: uri })); return;
    }
    if (url.pathname.startsWith('/__preview/files/')) {
      const stored = storedFiles.get(decodeURIComponent(url.pathname.slice('/__preview/files/'.length)));
      if (!stored) { res.writeHead(404); res.end(); return; }
      const headers = { 'Content-Type': stored.type, 'Accept-Ranges': 'bytes', 'Content-Disposition': 'inline; filename="' + String(stored.name).replace(/"/g, '') + '"' };
      const part = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
      const bytes = part ? stored.bytes.subarray(Number(part[1]), Number(part[2]) + 1) : stored.bytes;
      if (part) headers['Content-Range'] = 'bytes ' + part[1] + '-' + (Number(part[1]) + bytes.length - 1) + '/' + stored.bytes.length;
      res.writeHead(part ? 206 : 200, Object.assign(headers, { 'Content-Length': bytes.length }));
      res.end(bytes); return;
    }
    // Base44's sign-in routes, as the admin uses them.
    if (/^\/api\/apps\/[^/]+\/auth\/login$/.test(url.pathname) && req.method === 'POST') {
      const chunks = []; for await (const c of req) chunks.push(c);
      const { email, password } = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      const ok = String(email).toLowerCase() === ADMIN.email && password === ADMIN_PASSWORD;
      res.writeHead(ok ? 200 : 401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(ok ? { access_token: ADMIN_TOKEN, user: ADMIN } : { detail: 'Invalid credentials' }));
      return;
    }
    if (url.pathname === '/api/apps/auth/login') {
      const back = new URL(url.searchParams.get('from_url') || '/admin/', url.origin);
      back.searchParams.set('access_token', ADMIN_TOKEN);
      res.writeHead(302, { Location: back.href }); res.end(); return;
    }
    if (url.pathname === '/api/apps/auth/logout') { res.writeHead(302, { Location: url.searchParams.get('from_url') || '/' }); res.end(); return; }
    if (url.pathname === '/__preview/mails') { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(mails, null, 2)); return; }
    if (url.pathname === '/__preview/tables') { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(tables, null, 2)); return; }
    await servePage(url, res);
  } catch (error) {
    console.log('[preview]', error);
    res.writeHead(500); res.end('preview error');
  }
});
// Only this computer can open it (127.0.0.1), not the rest of the network.
server.listen(port, '127.0.0.1', () => console.log('Issolatej preview: http://127.0.0.1:' + port + '/  ·  admin: rayda@preview.test / ' + ADMIN_PASSWORD));
