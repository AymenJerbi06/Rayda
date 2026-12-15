// ---- « notifyWatchdog »: run by a scheduled Base44 workflow every 15 minutes. It asks the agent's relay which
// messages went out on WhatsApp: a message with no word from the agent after 10 minutes goes to the backup e-mail
// (out of credits, for one), once. A message whose sending was cut short (the function stopped half-way) is sent
// again, three tries at most. However often it is called, no message goes out twice: each one is claimed first.
// Anyone can reach its address, so only Rayda (signed in) runs it at will; any other caller, at most once a minute
// (the run is claimed on the shop's settings), which leaves the workflow's runs every 15 minutes untouched.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  try {
    const now = Date.now(), ch = channels(base44);
    if (!(await isAdmin(base44))) {
      const settings = (await db.list('ShopSettings'))[0] || await db.create('ShopSettings', { watchdogAt: 0 });
      if (now - (Number(settings.watchdogAt) || 0) < 60000) return json({ ok: true, skipped: 'recent' });
      if (!(await takeTurn(db, 'ShopSettings', settings, 'watchdogAt', 0, now))) return json({ ok: true, skipped: 'recent' });
    }
    const checked = await notify.confirmRelayed(db, ch, now, { fallback: true });
    const done = await notify.retryStale(db, ch, now);
    return json({ ok: true, retried: done.length, checked: checked.length });
  } catch (error) {
    console.log('watchdog error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
