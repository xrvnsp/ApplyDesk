export default {
  async fetch(req, env) {
    const fail = (status) =>
      new Response("Background removal unavailable", { status });
    const url = new URL(req.url);
    if (url.pathname != "/api/remove" || req.method != "POST") return fail(404);
    if (req.headers.get("Origin") && req.headers.get("Origin") !== url.origin)
      return fail(403);
    if (req.headers.get("Content-Type") !== "image/jpeg") return fail(415);
    const size = Number(req.headers.get("Content-Length"));
    if (!size || size > 4000000) return fail(413);
    try {
      const output = await env.IMAGES.input(req.body)
        .transform({ segment: "foreground" })
        .output({ format: "image/png" });
      return new Response(output.response().body, {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
      });
    } catch {
      return fail(503);
    }
  },
};
