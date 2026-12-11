// ---- « adminOrders »: Rayda only. POST { orderId, status }: changes the status, moving counted stock both ways.
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  if (!(await isAdmin(base44))) return json({ error: 'forbidden' }, 403);
  const { orderId, status } = await readBody(req);
  const r = await shop.setOrderStatus(makeDb(base44), orderId, status);
  return json(r, r.ok ? 200 : 409);
});
