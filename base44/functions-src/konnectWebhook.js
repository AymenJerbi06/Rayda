// ---- « konnectWebhook »: Konnect calls it (GET) when a payment changes. It asks Konnect again before believing it,
// confirms the booking (twice is harmless), and tells Rayda once.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  const ref = payments.webhookRef(req.url);
  if (!ref) return json({ error: 'no payment reference' }, 400);
  try {
    const provider = paymentProvider(new URL(req.url).origin);
    const check = await provider.verify(ref);
    if (!check.paid || !check.orderId) return json({ ok: true, paid: false });
    const r = await coaching.confirm(db, check.orderId, { provider: provider.name, ref, amount: check.amount }, Date.now());
    if (r.ok && r.newlyConfirmed) {
      const b = r.booking;
      await tellRayda(base44, db, 'Coaching réservé : ' + b.date + ' à ' + b.start,
        ['Séance de ' + b.minutes + ' min le ' + b.date + ' à ' + b.start + ' (heure de Tunis)', 'Payé en ligne : ' + check.amount + ' TND',
          'Cliente : ' + (b.client?.name || '') + ' · ' + (b.client?.phone || '') + (b.client?.email ? ' · ' + b.client.email : '')].join('\n'));
    }
    if (!r.ok && r.reason === 'conflict') {
      await tellRayda(base44, db, 'Paiement à rembourser (créneau déjà pris)', 'Le paiement ' + ref + ' est arrivé après que le créneau a été pris. À rembourser depuis Konnect.');
    }
    return json({ ok: true, paid: true });
  } catch (error) {
    console.log('webhook error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
