// The admin's sessions in video (Formations, 30 December 2026): the price, the password Rayda gives, and the video.
// Base44 takes videos of 100 MB at most and a session can weigh several hundred: the browser cuts the file into slices,
// sends them one by one to the app's private storage, then the server keeps the list (base44/server/seance.js). The
// site puts them back together (base44/server/stream.js), and this page reads a few passages of the film through the
// site and compares them with the file, so Rayda knows it plays before she gives the password.
import { admin, reasonText, flashSaved, loadError, ACCESS } from './admin-api.js';
import { call, uploadPrivateFile } from './backend.js';

const SLICE = 24e6, HEAD = 32;
const megabytes = bytes => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(bytes / 1e6) + ' Mo';
const minutes = seconds => (seconds ? ' · ' + Math.round(seconds / 60) + ' min' : '');
const day = ms => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const wait = ms => new Promise(done => setTimeout(done, ms));

// Thirty-two bytes before each slice, so that every stored file reads as an MP4 (an « ftyp » box, then an « mdat » one
// that holds the slice); the site leaves them out.
function head(size) {
  const view = new DataView(new ArrayBuffer(HEAD));
  const word = (at, letters) => [...letters].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  view.setUint32(0, 24); word(4, 'ftypisom'); view.setUint32(12, 512); word(16, 'isommp42');
  view.setUint32(24, size + 8); word(28, 'mdat');
  return view.buffer;
}
// How long the film lasts, as the browser reads it; 0 when it can't.
function lengthOf(file) {
  return new Promise(done => {
    const video = document.createElement('video'), address = URL.createObjectURL(file);
    const end = seconds => { URL.revokeObjectURL(address); done(Number.isFinite(seconds) ? seconds : 0); };
    video.preload = 'metadata';
    video.onloadedmetadata = () => end(video.duration);
    video.onerror = () => end(0);
    setTimeout(() => end(0), 15000);
    video.src = address;
  });
}
// The slices already sent for this very file, in this browser: a page closed halfway goes on where it stopped.
const started = {
  key: (id, file) => 'is-envoi-' + id + ':' + [file.name, file.size, file.lastModified].join('|'),
  read(id, file) { try { return JSON.parse(localStorage.getItem(this.key(id, file)) || '[]'); } catch { return []; } },
  keep(id, file, parts) { try { if (parts) localStorage.setItem(this.key(id, file), JSON.stringify(parts)); else localStorage.removeItem(this.key(id, file)); } catch { /* this page only */ } }
};

async function sendFilm(id, file, progress) {
  const parts = started.read(id, file);
  let sent = parts.reduce((sum, p) => sum + p.size, 0);
  while (sent < file.size) {
    const size = Math.min(SLICE, file.size - sent);
    const slice = new File([head(size), file.slice(sent, sent + size)], id + '-' + String(parts.length + 1).padStart(2, '0') + '.mp4', { type: 'video/mp4' });
    let up;
    for (let tries = 1; ; tries++) {
      up = await uploadPrivateFile(slice, { timeout: 900000, progress: loaded => progress(sent + Math.min(size, loaded)) });
      if (up.ok || up.status === 401 || up.status === 403 || up.status === 413 || tries === 4) break;
      progress(sent);
      await wait(tries * 3000);
    }
    if (!up.ok) return up;
    parts.push({ uri: up.uri, size, skip: HEAD });
    sent += size;
    started.keep(id, file, parts);
    progress(sent);
  }
  return { ok: true, parts };
}

// The film read through the site with the code, against the file: its first bytes, the join between two slices, its last.
// { way: 'worker' | 'function' | '', why }: the way that works (src/session.js uses the same two), and what the others
// answered, for a screenshot sent to Aymen.
async function readBack(id, code, file) {
  const r = await call('seance', { action: 'open', id, code });
  if (!r.ok || !r.data.ok) return { way: '', why: 'code ' + r.status + ' ' + (r.data.reason || '') };
  const why = [];
  const spots = [[0, 65535], [file.size - 65536, file.size - 1]];
  if (file.size > SLICE + 40000) spots.push([SLICE - 40000, SLICE + 40000 - 1]);
  for (const [name, address] of [['worker', '/seance/' + id], ['function', '/functions/seance']]) {
    try {
      for (const [from, to] of spots) {
        const answer = await fetch(address + '?k=' + encodeURIComponent(r.data.pass), { headers: { Range: 'bytes=' + from + '-' + to } });
        if (answer.status !== 206) throw new Error(String(answer.status));
        const got = new Uint8Array(await answer.arrayBuffer()), real = new Uint8Array(await file.slice(from, to + 1).arrayBuffer());
        if (got.length !== real.length || got.some((byte, i) => byte !== real[i])) throw new Error('octets');
      }
      return { way: name, why: why.join(', ') };
    } catch (error) { why.push(name + ' ' + error.message); }
  }
  return { way: '', why: why.join(', ') };
}

function panel(box) {
  const id = box.dataset.sessionPanel;
  const $ = name => box.querySelector('[data-session-' + name + ']');
  const form = box.querySelector('form'), code = form.elements.code, input = form.elements.film, save = form.querySelector('[type="submit"]');
  const error = $('error'), good = $('good'), bar = $('progress');
  let known = null, asked = false, file = null, busy = false;

  const say = (node, text) => { node.textContent = text; node.hidden = !text; };
  function draw() {
    const film = known?.film;
    $('badge').className = 'a-badge ' + (known?.ready ? 'ok' : 'warn');
    $('badge').textContent = known?.ready ? 'En ligne' : film ? 'Mot de passe à choisir' : 'Vidéo à ajouter';
    $('file').textContent = file ? file.name + ' · ' + megabytes(file.size) + ', à enregistrer' : film ? film.name + ' · ' + megabytes(film.size) + minutes(film.seconds) + ' · ajoutée le ' + day(film.at) : 'Aucune vidéo pour l’instant.';
    $('choose').textContent = file || film ? 'Changer de vidéo' : 'Choisir la vidéo';
    $('wait').hidden = !asked || !!known?.ready;
    save.disabled = input.disabled = code.readOnly = busy;
  }
  function progress(bytes) {
    const share = Math.floor(bytes / file.size * 100);
    bar.querySelector('i').style.width = share + '%';
    bar.querySelector('p').textContent = 'Envoi de la vidéo : ' + share + ' % (' + megabytes(bytes) + ' sur ' + megabytes(file.size) + '). Gardez cette page ouverte.';
  }
  const stay = event => { event.preventDefault(); event.returnValue = ''; };

  input.addEventListener('change', () => {
    const chosen = input.files?.[0];
    input.value = '';
    if (!chosen) return;
    say(good, '');
    if (!/\.(mp4|m4v)$/i.test(chosen.name)) { say(error, 'Choisissez un fichier MP4.'); return; }
    say(error, '');
    file = chosen;
    draw();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    say(error, ''); say(good, '');
    busy = true;
    draw();
    let film;
    if (file) {
      bar.hidden = false;
      progress(0);
      window.addEventListener('beforeunload', stay);
      let awake = null;
      try { awake = await navigator.wakeLock?.request('screen'); } catch { /* the computer may sleep */ }
      const seconds = await lengthOf(file);
      const sent = await sendFilm(id, file, progress);
      try { await awake?.release(); } catch { /* already released */ }
      window.removeEventListener('beforeunload', stay);
      if (!sent.ok) {
        busy = false;
        bar.hidden = true;
        draw();
        say(error, sent.status === 401 || sent.status === 403 ? 'Votre session admin est terminée. Reconnectez-vous, choisissez la même vidéo : l’envoi reprendra où il s’est arrêté.'
          : sent.status === 413 ? 'Base44 a refusé ce fichier (trop lourd). Dites-le à Aymen.'
            : 'L’envoi s’est arrêté' + (sent.status ? ' (erreur ' + sent.status + ')' : '') + '. Vérifiez la connexion, puis enregistrez de nouveau : il reprendra où il s’est arrêté.');
        return;
      }
      film = { parts: sent.parts, size: file.size, seconds, name: file.name };
    }
    const r = await admin('saveVideoSession', Object.assign({ id, price: form.elements.price.value.trim(), code: code.value.trim() }, film ? { film } : {}));
    if (!r.ok) { busy = false; bar.hidden = true; draw(); say(error, reasonText(r)); return; }
    known = r.data.session;
    if (film) {
      started.keep(id, file, null);
      bar.querySelector('p').textContent = 'Vidéo envoyée. Vérification sur le site…';
      const { way, why } = await readBack(id, known.code, file);
      bar.hidden = true;
      if (way) say(good, 'C’est en ligne. Vérifié : avec ce mot de passe, la vidéo s’ouvre et se lit sur le site.' + (way === 'function' ? ' Par la voie de secours : signalez-le à Aymen (' + why + ').' : ''));
      else say(error, 'La vidéo est enregistrée, mais le site n’arrive pas encore à la lire. Envoyez une capture de ce message à Aymen (' + why + ').');
      file = null;
    } else flashSaved(form);
    busy = false;
    draw();
  });
  // What the server holds, when the page opens.
  return row => {
    known = row || null;
    asked = true;
    if (known) { code.value = known.code; form.elements.price.value = known.price ?? ''; }
    draw();
  };
}

if (ACCESS) {
  const panels = new Map([...document.querySelectorAll('[data-session-panel]')].map(box => [box.dataset.sessionPanel, panel(box)]));
  admin('videoSessions').then(r => {
    if (!r.ok) { loadError(reasonText(r)); return; }
    panels.forEach((set, id) => set(r.data.sessions.find(s => s.id === id)));
  });
}
