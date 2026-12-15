// ---- « notifyWatchdog »: run by a scheduled Base44 workflow every 15 minutes. It asks the agent's relay which
// messages went out on WhatsApp: a message with no word from the agent after 10 minutes goes to the backup e-mail
// (out of credits, for one), once. A message whose sending was cut short (the function stopped half-way) is sent
// again, three tries at most. However often it runs, no message goes out twice: each one is claimed first.
// Admin only, as Base44 asks of every scheduled function: its workflows run it as the app's admin, and anyone else is
// refused.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await currentUser(base44);
  if (!user) return json({ error: 'signed_out' }, 401);
  if (user.role !== 'admin') return json({ error: 'forbidden' }, 403);
  const db = makeDb(base44);
  try {
    const now = Date.now(), ch = channels(base44);
    const checked = await notify.confirmRelayed(db, ch, now, { fallback: true });
    const done = await notify.retryStale(db, ch, now);
    return json({ ok: true, retried: done.length, checked: checked.length });
  } catch (error) {
    console.log('watchdog error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
