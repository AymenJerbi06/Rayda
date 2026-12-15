// ---- « konnectWebhook »: Konnect calls it (GET) when a payment changes. Its address carries our key (?k=…, drawn from
// the Konnect API key and given to Konnect with each payment): a call without it is refused before anything else.
// Even then it asks Konnect again before believing anything, confirms the booking (twice is harmless), and tells
// Rayda once.
Deno.serve(async (req) => {
  const key = await konnectWebhookKey();
  if (!key || !sameKey(payments.webhookParam(req.url, 'k'), key)) return json({ error: 'forbidden' }, 403);
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const ref = payments.webhookRef(req.url);
  if (!ref) return json({ error: 'no payment reference' }, 400);
  try {
    const provider = paymentProvider(siteOrigin(req));
    const check = await provider.verify(ref);
    if (!check.paid || !check.orderId) return json({ ok: true, paid: false });
    const r = await coaching.confirm(db, check.orderId, { provider: provider.name, ref, amount: check.amount }, Date.now());
    if (r.ok && r.newlyConfirmed) {
      const b = r.booking;
      await later(notifyRayda(base44, db, { kind: 'booking', refId: b.id, subject: 'Coaching réservé : ' + b.date.slice(8) + '/' + b.date.slice(5, 7) + ' à ' + b.start,
        body: ['Séance de ' + (Number(b.minutes) === 60 ? '1 h' : b.minutes + ' min') + ' le ' + b.date.slice(8) + '/' + b.date.slice(5, 7) + ' à ' + b.start + ' (heure de Tunis)', 'Payé en ligne : ' + check.amount + ' TND',
          'Cliente / client : ' + (b.client?.name || '') + ' · ' + (b.client?.phone || '') + (b.client?.email ? ' · ' + b.client.email : '')].join('\n') }));
    }
    if (!r.ok && r.reason === 'conflict') {
      await later(notifyRayda(base44, db, { kind: 'refund', refId: check.orderId, subject: 'Paiement à rembourser (créneau déjà pris)', body: 'Le paiement ' + ref + ' est arrivé après que le créneau a été pris. À rembourser depuis Konnect.' }));
    }
    return json({ ok: true, paid: true });
  } catch (error) {
    console.log('webhook error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
