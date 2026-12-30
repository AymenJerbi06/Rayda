// ---- « seance »: public. A session in video opened with the code Rayda gives (base44/server/seance.js).
// POST { action: 'open', id, code } → { ok, pass, until, size, seconds }, or the reason: 'code' (not this one), 'busy'
//   (too many wrong codes from here today), 'soon' (no video or no code in the admin yet).
// POST { action: 'film', pass, renew? } → for the site's worker: the film's slices and their addresses for an hour.
// GET ?k=<pass>[&dl=1&n=<file name>][&l=ar] → the film itself. The page uses the worker's address (/seance/…), which has
//   no time limit; this one is its second way in: Base44 stops a function after five minutes, and a player then asks for
//   the rest by itself.
// Wrong codes are counted per visitor's address (Throttle table). In Tunisia many phones share one: hence sixty a day.
const WRONG_CODES_PER_ADDRESS = 60;
const { openSession, sessionOf, filmOf } = __mods['base44/server/seance.js'];
const { serveFilm } = __mods['base44/server/stream.js'];

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const now = Date.now();
  const sign = async line => { const key = await formKey(db); if (!key) throw new Error('no key'); return signed(key, line); };
  const signUrl = async (uri, seconds) => {
    const answer = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: seconds });
    const address = String(answer?.signed_url || '');
    if (!/^https?:\/\//.test(address)) throw new Error('no signed address');
    return address;
  };
  try {
    if (req.method === 'GET' || req.method === 'HEAD') {
      const params = new URL(req.url).searchParams, pass = params.get('k') || '';
      const row = await sessionOf(db, pass, now, sign);
      if (!row) {
        // A saved link that is over: back to the session on the Formations page, where the code opens it again.
        return params.get('dl') ? new Response(null, { status: 302, headers: { Location: siteOrigin(req) + (params.get('l') === 'ar' ? '/ar' : '') + '/formations/#seance', 'Cache-Control': 'no-store' } })
          : json({ ok: false, reason: 'pass' }, 403);
      }
      let film = await filmOf(db, row, now, signUrl);
      const address = async (index, again) => {
        if (again || Date.now() > film.until - 60000) film = await filmOf(db, await sessionOf(db, pass, now, sign) || row, Date.now(), signUrl, again);
        return film.parts[index].url;
      };
      return await serveFilm(req, film, { address, fileName: params.get('dl') ? (params.get('n') || 'Rayda').slice(0, 80) : '', keep: later });
    }
    if (req.method !== 'POST') return json({ error: 'GET or POST' }, 405);
    const input = await readBody(req);
    if (input.action === 'open') {
      const day = __mods['src/coaching-core.js'].tunisNow(now).date, who = await callerOf(req);
      if (who && (Number((await db.list('Throttle', { key: 'seance:' + day + ':' + who }))[0]?.count) || 0) >= WRONG_CODES_PER_ADDRESS) return json({ ok: false, reason: 'busy' }, 429);
      const r = await openSession(db, input, now, sign);
      if (r.reason === 'code') await withinLimit(db, 'seance', who, day, WRONG_CODES_PER_ADDRESS);
      return json(r, r.ok ? 200 : r.reason === 'code' ? 403 : 409);
    }
    if (input.action === 'film') {
      const row = await sessionOf(db, input.pass, now, sign);
      return row ? json(await filmOf(db, row, now, signUrl, input.renew === true)) : json({ ok: false, reason: 'pass' }, 403);
    }
    return json({ error: 'unknown action' }, 400);
  } catch (error) {
    console.log('seance error', error?.message);
    return json({ ok: false, reason: 'server' }, 500);
  }
});
