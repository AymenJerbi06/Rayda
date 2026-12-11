// ---- « assistant »: Rayda's agent at work on the site (base44/server/assistant.js). Her Superagent calls it when she
// answers it on WhatsApp: POST { action, ... } with action one of help · pending · orders · confirm · cancel ·
// delivered · stock · setStock · addStock · soldOut · promos · createPromo · promoActive · week · setWeek · report.
// Every answer has `say`, what to tell her. Only Rayda gets in: her Base44 login (role admin), which the Superagent
// uses when it runs a function of her app, or the secret ASSISTANT_KEY sent as `key` (only if that secret is set).
Deno.serve(async (req) => {
  if (req.method !== 'POST' && req.method !== 'GET') return json({ error: 'POST or GET' }, 405);
  const base44 = createClientFromRequest(req);
  // The agent may send the JSON as the body, wrapped in « payload », « data » or « body », or as the address's query.
  let input = req.method === 'GET' ? Object.fromEntries(new URL(req.url).searchParams) : await readBody(req);
  for (const wrap of ['payload', 'data', 'body', 'input']) if (!input.action && input[wrap] && typeof input[wrap] === 'object') input = input[wrap];
  if (typeof input.days === 'string') { try { input.days = JSON.parse(input.days); } catch { input.days = []; } }
  const key = secrets.get('ASSISTANT_KEY');
  const byKey = !!key && (input.key === key || req.headers.get('x-assistant-key') === key);
  if (!byKey) {
    const user = await currentUser(base44);
    if (!user) return json({ ok: false, error: 'signed_out', say: 'Je ne suis pas connecté au site en tant que Rayda.' }, 401);
    if (user.role !== 'admin') return json({ ok: false, error: 'forbidden', say: 'Seule Rayda peut faire cela.' }, 403);
  }
  const db = makeDb(base44);
  try {
    return json(await assistant.handle(db, CATALOG, input, Date.now()));
  } catch (error) {
    console.log('assistant error', error?.message);
    return json({ ok: false, error: 'server', say: 'Le site n’a pas pu le faire à l’instant. Réessayez dans une minute.' }, 500);
  }
});
