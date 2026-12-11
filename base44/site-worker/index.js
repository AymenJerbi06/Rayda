// Base44 hosting answers every address with the home page unless a worker is present (it expects a one-page app).
// With this worker, each address is served from its own folder in dist/ (see wrangler.json: "auto-trailing-slash"),
// and an address with no page answers 404. Found by Base44's deploy through .wrangler/deploy/config.json.
export default {
  async fetch(request, env) {
    if (env && env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Page introuvable", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};
