// A film kept in slices, read as one file (30 December 2026). Base44 takes videos of 100 MB at most and Rayda's session
// weighs 415 MB: the admin cuts it (src/admin-sessions.js) and each slice goes to Base44's private storage. Here a
// request for any bytes of the film — a player jumping to a minute, a download, a download that resumes — is answered
// from the slices that hold them, one after the other. Used by the site's worker (base44/functions-src/_worker.js) and,
// as a second way in, by the function « seance ».

// The bytes a request asks for: { start, end }, both included; null for the whole film (no Range, several ranges at
// once, or a header that means nothing); 'bad' when they lie past the end of the film.
export function rangeOf(header, size) {
  const asked = /^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(String(header || ''));
  if (!asked || (!asked[1] && !asked[2])) return null;
  if (!asked[1]) { // the last n bytes
    const last = Number(asked[2]);
    return last > 0 ? { start: Math.max(0, size - last), end: size - 1 } : 'bad';
  }
  const start = Number(asked[1]);
  if (asked[2] && Number(asked[2]) < start) return null;
  if (start >= size) return 'bad';
  return { start, end: asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1 };
}

// Where those bytes sit: for each slice concerned, the bytes to read in its stored file (`skip` bytes of the file come
// before the film's own: see src/admin-sessions.js).
export function piecesOf(parts, start, end) {
  const pieces = [];
  let at = 0;
  parts.forEach((part, index) => {
    const from = Math.max(start, at), to = Math.min(end, at + part.size - 1), skip = Number(part.skip) || 0;
    if (from <= to) pieces.push({ index, from: from - at + skip, to: to - at + skip });
    at += part.size;
  });
  return pieces;
}

// Only `take` bytes of a stream, after leaving out the first `skip`: for a storage that answers a Range with the whole
// file.
function cut(skip, take) {
  return new TransformStream({
    transform(chunk, controller) {
      const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
      const from = Math.min(skip, bytes.length), to = Math.min(bytes.length, from + take);
      skip -= from; take -= to - from;
      if (to > from) controller.enqueue(bytes.subarray(from, to));
      if (take <= 0) controller.terminate();
    }
  });
}
async function readSlice(url, from, to) {
  const answer = await fetch(url, { headers: { Range: 'bytes=' + from + '-' + to } });
  if (answer.status === 206 && answer.body) return answer.body;
  if (answer.status === 200 && answer.body) return answer.body.pipeThrough(cut(from, to - from + 1));
  if (answer.body) await answer.body.cancel().catch(() => {});
  throw new Error('slice ' + answer.status);
}

// The answer to a request for the film.
// - film: { size, rev, parts: [{ size, skip }] }; `rev` changes with the file, so a download never resumes on another one.
// - address(index, again): the slice's address in the storage, valid now (`again`: ask for a new one).
// - fileName: the name of the downloaded file; without it the film is played in the page.
// - keep(promise): keeps the worker at work while the slices go out (ctx.waitUntil).
export async function serveFilm(request, film, { address, fileName = '', keep } = {}) {
  const tag = '"' + film.rev + '"';
  const headers = new Headers({
    'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', ETag: tag,
    'Cache-Control': 'private, no-store, no-transform', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Disposition': fileName ? 'attachment; filename="' + fileName.replace(/[^\w .()-]+/g, '') + '"' : 'inline'
  });
  // « Resume, if it is still the same file »: another file starts from the beginning.
  const same = request.headers.get('if-range');
  const range = same && same.trim() !== tag ? null : rangeOf(request.headers.get('range'), film.size);
  if (range === 'bad') { headers.set('Content-Range', 'bytes */' + film.size); return new Response(null, { status: 416, headers }); }
  const { start, end } = range || { start: 0, end: film.size - 1 };
  const length = end - start + 1, status = range ? 206 : 200;
  headers.set('Content-Length', String(length));
  if (range) headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + film.size);
  if (request.method === 'HEAD') return new Response(null, { status, headers });

  // Each slice gets three tries: its address may have just expired, or the storage may have hiccuped.
  const read = async piece => {
    for (let tries = 1; ; tries++) {
      try { return await readSlice(await address(piece.index, tries > 1), piece.from, piece.to); }
      catch (error) { if (tries >= 3) throw error; }
    }
  };
  const pieces = piecesOf(film.parts, start, end);
  let body = await read(pieces[0]);
  if (pieces.length === 1) return new Response(body, { status, headers });
  // Several slices: they follow each other in one stream. On Cloudflare, FixedLengthStream moves the bytes without
  // passing them through this code, and gives the answer its length.
  const { readable, writable } = typeof FixedLengthStream === 'function' ? new FixedLengthStream(length) : new TransformStream();
  const sent = (async () => {
    try {
      for (let i = 0; i < pieces.length; i++) {
        if (i) body = await read(pieces[i]);
        await body.pipeTo(writable, { preventClose: true });
      }
      await writable.close();
    } catch (error) { await writable.abort(error).catch(() => {}); } // the visitor left, or a slice is gone
  })();
  if (keep) keep(sent);
  return new Response(readable, { status, headers });
}
