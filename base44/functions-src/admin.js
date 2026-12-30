// ---- « admin »: Rayda only. Her Base44 login (role admin) travels with each request from the admin pages.
// POST { action, ... }: me · orders · orderStatus · catalog · stock · addProduct · removeProduct · addBundle ·
// removeBundle · promos · addPromo · promoActive · removePromo · settings · saveSettings · savePdfFile · notifications ·
// testNotify · pdfMail · sendPdf · coaching · saveCoaching · confirmBooking · cancelBooking · confirmWeek · courses ·
// saveCourse · removeCourse · videoSessions · saveVideoSession (base44/server/admin.js, seance.js)
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const user = await currentUser(base44);
  if (!user) return json({ error: 'signed_out' }, 401);
  if (user.role !== 'admin') return json({ error: 'forbidden' }, 403);
  const db = makeDb(base44);
  const input = await readBody(req);
  // The admin's own link (17 December 2026): once ADMIN_LINK_KEY is set, every call carries its key (`cle`).
  const linkKey = secret('ADMIN_LINK_KEY');
  if (linkKey && !sameKey(input.cle, linkKey)) return json({ error: 'cle' }, 403);
  try {
    if (input.action === 'me') return json({ ok: true, user: { name: user.full_name || '', email: user.email || '' } });
    const result = await admin.handle(db, input, Date.now(), {
      agentReady: !!relayChannel(),
      notify: payload => notifyRayda(base44, db, payload),
      // Before listing the messages: which ones the agent says went out on WhatsApp (never e-mails from here).
      confirmRelayed: () => notify.confirmRelayed(db, channels(base44), Date.now()),
      products: shop.allProducts(CATALOG, await db.list('CustomProduct')),
      // Confirmed in the admin: her agent asks whether she has more of what runs low (after the answer).
      lowStock: low => later(notifyRayda(base44, db, Object.assign(lowStockMessage(low), NOTES.stock(siteOrigin(req))))),
      // A coaching payment she has checked: the session is confirmed and the e-mails go out (the client, and the others
      // who asked for that time).
      confirmSession: id => confirmSession(base44, db, id, siteOrigin(req), Date.now()),
      // A client's PDF (20 December 2026): the links in her e-mail start with the site's address, and the e-mail is sent
      // laid out (html) with its text version.
      origin: siteOrigin(req),
      sendMail: (to, subject, html, text) => channels(base44).email.send(to, subject, text, { html })
    });
    return json(result, result.ok === false ? 409 : 200);
  } catch (error) {
    console.log('admin error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
