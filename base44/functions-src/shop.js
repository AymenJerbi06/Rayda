// ---- « shop »: public. POST { action: 'state' } · { action: 'quote' | 'order', items, promoCode, client, lang } ·
// { action: 'visit', first, referrer } (once per browser session, from every page)
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  try {
    // Which pieces are sold out, and the courses: what every page may know.
    if (input.action === 'state') return json(await shop.publicState(db));
    // A visit, for Rayda's weekly numbers: no name, no address, only the day and where it came from.
    if (input.action === 'visit') {
      await later(stats.recordVisit(db, { first: input.first === true, referrer: String(input.referrer || '').slice(0, 300), host: new URL(req.url).hostname }, Date.now()));
      return json({ ok: true });
    }
    if (input.action === 'quote') {
      const q = await shop.quote(db, CATALOG, input);
      return json({ ok: !q.problems.length, problems: q.problems, subtotal: q.subtotal, discount: q.discount, delivery: q.delivery, total: q.total, promo: q.promo ? { code: q.promo.code } : null });
    }
    if (input.action === 'order') {
      const r = await shop.createOrder(db, CATALOG, input, Date.now());
      if (!r.ok) return json({ ok: false, problems: r.problems }, 409);
      // Rayda is told after the answer: the client sees the confirmation at once.
      await later((async () => {
        const log = await notifyRayda(base44, db, Object.assign({ kind: 'order', refId: r.order.id, subject: 'Nouvelle commande ' + r.order.number, body: shop.orderMessage(r.order) }, NOTES.order(siteOrigin(req))));
        if (log?.status === 'sent') await db.update('Order', r.order.id, { notifiedAt: new Date().toISOString() });
      })());
      return json({ ok: true, number: r.order.number, total: r.order.total, totalMax: r.order.totalMax, discount: r.order.discount, priceToConfirm: r.order.priceToConfirm });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (error) {
    console.log('shop error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
