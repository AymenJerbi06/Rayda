// ---- « shop »: public. POST { action: 'quote' | 'order', items, promoCode, client, lang }
Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const input = await readBody(req);
  try {
    if (input.action === 'quote') {
      const q = await shop.quote(db, CATALOG, input);
      return json({ ok: !q.problems.length, problems: q.problems, subtotal: q.subtotal, discount: q.discount, delivery: q.delivery, total: q.total, promo: q.promo });
    }
    if (input.action === 'order') {
      const r = await shop.createOrder(db, CATALOG, input, Date.now());
      if (!r.ok) return json({ ok: false, problems: r.problems }, 409);
      const told = await tellRayda(base44, db, 'Nouvelle commande ' + r.order.number, shop.orderMessage(r.order));
      if (told) await db.update('Order', r.order.id, { notifiedAt: new Date().toISOString() });
      return json({ ok: true, number: r.order.number, total: r.order.total, totalMax: r.order.totalMax, priceToConfirm: r.order.priceToConfirm });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (error) {
    console.log('shop error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
