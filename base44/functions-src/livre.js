// ---- « livre »: public, GET. The link in the e-mail a client gets with the PDF she bought (base44/server/admin.js,
// sendPdf): /functions/livre?k=<her order's key>[&i=<which of its books>] answers with a fresh signed address of the
// file, as a redirect (10 minutes: enough to start the download; the link itself makes a new one each time).
// &check=1 answers in JSON instead, for the admin's test of a link before Rayda sends it.
// A wrong or withdrawn key, or a cancelled order, gets a short page in French and Arabic with the contact page.
// A key can't be guessed (128 random bits); each visitor's address may still open 60 links a day at most.
const PDF_LINKS_PER_ADDRESS = 60;
const PDF_SIGNED_SECONDS = 600;
const htmlEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const noStore = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' };
function sorry(status, origin, fr, ar) {
  const contactFr = origin + '/contact/', contactAr = origin + '/ar/contact/';
  const body = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Issolatej</title></head>` +
    `<body style="margin:0;background:#ece6de;font-family:Montserrat,'Segoe UI',Arial,sans-serif;color:#23372f;">` +
    `<div style="max-width:520px;margin:40px auto;padding:0 16px;"><div style="background:#21362f;border-radius:30px 8px 0 0;padding:24px 26px;color:#ece6de;font:400 24px/1 'DM Serif Display',Georgia,serif;">Issolatej</div>` +
    `<div style="background:#fcf8f7;border-radius:0 0 30px 8px;padding:24px 26px;">` +
    `<p style="margin:0 0 10px;font-size:16px;line-height:1.55;font-weight:600;">${htmlEsc(fr)}</p>` +
    `<p style="margin:0 0 18px;font-size:14px;line-height:1.55;"><a href="${htmlEsc(contactFr)}" style="color:#21362f;font-weight:600;">Écrire à Rayda</a></p>` +
    `<p dir="rtl" lang="ar" style="margin:0 0 10px;font-size:16px;line-height:1.7;font-weight:600;text-align:right;">${htmlEsc(ar)}</p>` +
    `<p dir="rtl" lang="ar" style="margin:0;font-size:14px;line-height:1.7;text-align:right;"><a href="${htmlEsc(contactAr)}" style="color:#21362f;font-weight:600;">راسلوا رايدا</a></p>` +
    `</div></div></body></html>`;
  return new Response(body, { status, headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8' }, noStore) });
}

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'GET only' }, 405);
  const url = new URL(req.url);
  const key = String(url.searchParams.get('k') || '').trim().toLowerCase();
  const index = Math.min(19, Math.max(0, Number.parseInt(url.searchParams.get('i') || '0', 10) || 0));
  const check = url.searchParams.get('check') === '1';
  const origin = siteOrigin(req);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const gone = () => (check ? json({ ok: false, reason: 'key' }, 404)
    : sorry(404, origin, 'Ce lien n’ouvre plus de livre. Écrivez à Rayda : elle vous l’enverra de nouveau.', 'هذا الرابط لم يعد يفتح الكتاب. راسلوا رايدا وسترسله لكم من جديد.'));
  try {
    const day = __mods['src/coaching-core.js'].tunisNow(Date.now()).date;
    if (!(await withinLimit(db, 'pdf', await callerOf(req), day, PDF_LINKS_PER_ADDRESS))) {
      return check ? json({ ok: false, reason: 'limit' }, 429)
        : sorry(429, origin, 'Trop de téléchargements aujourd’hui depuis cette connexion. Réessayez demain.', 'عدد كبير من التحميلات اليوم من هذا الاتصال. أعيدوا المحاولة غدًا.');
    }
    if (!admin.PDF_KEY.test(key)) return gone();
    const order = (await db.list('Order', { pdfKey: key }))[0];
    if (!order || order.status === 'Annulée') return gone();
    const item = admin.digitalItems(order)[index];
    const file = item ? (((await db.list('ShopSettings'))[0] || {}).pdfFiles || {})[item.productId] : null;
    if (!file?.uri) {
      return check ? json({ ok: false, reason: 'file' }, 404)
        : sorry(404, origin, 'Ce livre n’est pas disponible pour le moment. Écrivez à Rayda : elle vous l’enverra.', 'هذا الكتاب غير متوفر حاليًا. راسلوا رايدا وسترسله لكم.');
    }
    const signed = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ file_uri: file.uri, expires_in: PDF_SIGNED_SECONDS });
    const address = String(signed?.signed_url || '');
    if (!/^https?:\/\//.test(address)) throw new Error('no signed address');
    if (check) return json({ ok: true, name: file.name || '', size: file.size || 0 });
    if (req.method === 'GET') await later(db.update('Order', order.id, { pdfDownloads: (Number(order.pdfDownloads) || 0) + 1, pdfDownloadedAt: Date.now() }));
    return new Response(null, { status: 302, headers: Object.assign({ Location: address }, noStore) });
  } catch (error) {
    console.log('livre error', error?.message);
    return check ? json({ ok: false, reason: 'server' }, 500)
      : sorry(500, origin, 'Le livre ne s’ouvre pas pour le moment. Réessayez dans quelques minutes, ou écrivez à Rayda.', 'تعذّر فتح الكتاب حاليًا. أعيدوا المحاولة بعد دقائق، أو راسلوا رايدا.');
  }
});
