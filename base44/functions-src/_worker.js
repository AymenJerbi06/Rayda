// ---- The site's worker on Base44. Written into base44/site-worker/index.js by scripts/build-functions.mjs, after
// base44/server/stream.js; Base44's deploy finds it through .wrangler/deploy/config.json.
// 1. Base44 hosting answers every address with the home page unless a worker is present (it expects a one-page app).
//    With this worker, each address is served from its own folder in dist/ (see wrangler.json: "auto-trailing-slash"),
//    and an address with no page answers 404.
// 2. /seance/<session>?k=<pass> is a session's film (30 December 2026): the function « seance » says whether the pass is
//    good and where the slices are, and the worker sends them as one file, however long it takes. &dl=1&n=<name>
//    downloads it. No « .mp4 » in the address: the network in front of the site treats such files as ones to keep, and
//    asks for them whole (seen on its pictures, 30 December 2026), while a player asks for a passage.
//    A download is a page change for the browser: without the flag in wrangler.json, the 404 page would answer it.
//    /seance/ok?k=<pass> answers « ok » when the film can be read: the page asks once. Without a pass it is only a word,
//    « seance », given whole or by passages: after publishing, it shows that this worker and passages get through.
const APP = '6b1b8545d7543f19a4401c64';
const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const films = new Map(); // pass → the film and its addresses, in this copy's memory
const ASKED_AGAIN_MS = 600000; // and asked for again after ten minutes: a changed code closes the passes it had opened

let lastPlace = 0; // the address of the function that answered last
// The function's answer for a pass: { ok: true, parts… }, { ok: false }, or null when it can't be reached.
async function askFilm(pass, renew, origin, env) {
  const places = env.SEANCE_API ? [env.SEANCE_API] : ['https://base44.app/api/apps/' + APP + '/functions/seance', origin + '/functions/seance'];
  for (let i = 0; i < places.length; i++) {
    const n = (lastPlace + i) % places.length, place = places[n];
    try {
      const answer = await fetch(place, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-App-Id': APP }, body: JSON.stringify({ action: 'film', pass, renew }), signal: AbortSignal.timeout(25000) });
      const data = await answer.json();
      if (data && (data.ok === true || data.reason === 'pass')) { lastPlace = n; return data; }
    } catch { /* the next place */ }
  }
  return null;
}
async function filmFor(pass, origin, env, renew = false) {
  const known = films.get(pass);
  if (known && !renew && Date.now() < known.at + ASKED_AGAIN_MS && Date.now() < known.until - 300000) return known;
  const film = await askFilm(pass, renew, origin, env);
  if (film?.ok) {
    if (films.size > 300) films.clear();
    films.set(pass, Object.assign(film, { at: Date.now() }));
  } else films.delete(pass);
  return film;
}

async function session(request, url, env, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: NO_STORE });
  const params = url.searchParams, pass = params.get('k') || '', download = params.get('dl') === '1';
  let film = pass ? await filmFor(pass, url.origin, env) : { ok: false };
  if (!film) return new Response(null, { status: 503, headers: Object.assign({ 'Retry-After': '5' }, NO_STORE) });
  if (!film.ok) {
    // A saved link that is over: back to the session on the Formations page, where the code opens it again.
    return download ? new Response(null, { status: 302, headers: Object.assign({ Location: url.origin + (params.get('l') === 'ar' ? '/ar' : '') + '/formations/#seance' }, NO_STORE) })
      : new Response(null, { status: 403, headers: NO_STORE });
  }
  // A download can outlast the addresses (an hour): each slice asks for one that is still good.
  const address = async (index, again) => {
    if (again || Date.now() > film.until - 60000) { const fresh = await filmFor(pass, url.origin, env, again); if (fresh?.ok && fresh.rev === film.rev) film = fresh; }
    return film.parts[index].url;
  };
  try {
    return await serveFilm(request, film, { address, fileName: download ? (params.get('n') || 'Rayda').slice(0, 80) : '', keep: promise => ctx?.waitUntil?.(promise) });
  } catch (error) {
    console.log('seance', error?.message);
    return new Response(null, { status: 502, headers: NO_STORE });
  }
}
// The word of /seance/ok without a pass, or the passage of it that was asked for.
function word(request) {
  const text = 'seance', range = rangeOf(request.headers.get('range'), text.length);
  const headers = Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Accept-Ranges': 'bytes' }, NO_STORE);
  if (!range || range === 'bad') return new Response(text, { headers });
  headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + text.length;
  return new Response(text.slice(range.start, range.end + 1), { status: 206, headers });
}
// The first and the last bytes of the film, through everything above.
async function works(url, env, ctx) {
  for (const range of ['bytes=0-1', 'bytes=-2']) {
    const answer = await session(new Request(url, { headers: { Range: range } }), url, env, ctx);
    if (answer.status !== 206 || (await answer.arrayBuffer()).byteLength !== 2) return false;
  }
  return true;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/seance/ok' && !url.searchParams.get('k')) return word(request);
    if (url.pathname === '/seance/ok') return new Response(await works(url, env || {}, ctx) ? 'ok' : 'non', { headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, NO_STORE) });
    if (/^\/seance\/[a-z0-9-]+$/.test(url.pathname)) return session(request, url, env || {}, ctx);
    if (env && env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Page introuvable", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};
