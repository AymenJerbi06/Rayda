// ---- « notifyWatchdog »: run by a scheduled Base44 workflow every 15 minutes. A message to Rayda whose sending was
// cut short (the function stopped half-way) is sent again: through the agent first, the backup e-mail only if the
// agent fails. Calling it more often changes nothing else.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = makeDb(base44);
  try {
    const done = await notify.retryStale(db, channels(base44), Date.now());
    return json({ ok: true, retried: done.length });
  } catch (error) {
    console.log('watchdog error', error?.message);
    return json({ error: 'server' }, 500);
  }
});
