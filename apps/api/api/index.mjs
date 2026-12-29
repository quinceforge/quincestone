import { handle } from "../src/handler.mjs";

export default async function handler(req, res) {
  try {
    const incoming = req.url ?? "/";
    if (!incoming.startsWith("/") || incoming.startsWith("//") || incoming.includes("\\")) {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify({ error: "bad_request" }));
    }
    const url = new URL(incoming, "https://api.internal");
    // Vercel rewrites /v1/* to this function and preserves the original suffix.
    const route = url.searchParams.get("__route");
    if (route !== null) {
      url.searchParams.delete("__route");
      if (!/^(health|openapi\.json|catalog\/products)$/.test(route)) {
        res.statusCode = 404;
        res.setHeader("content-type", "application/json");
        return res.end(JSON.stringify({ error: "not_found" }));
      }
      url.pathname = "/v1/" + route;
    }
    const response = await handle(new Request(url, { method: req.method }));
    res.statusCode = response.status;
    for (const [key, value] of response.headers) res.setHeader(key, value);
    return res.end(req.method === "HEAD" ? undefined : await response.text());
  } catch {
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify({ error: "internal_error" }));
  }
}
