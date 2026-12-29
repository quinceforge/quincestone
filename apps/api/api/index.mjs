import { handle } from "../src/handler.mjs";

export default async function handler(req, res) {
  try {
    const path = req.url ?? "/";
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify({ error: "bad_request" }));
    }
    const response = await handle(new Request("https://api.internal" + path, { method: req.method }));
    res.statusCode = response.status;
    for (const [key, value] of response.headers) res.setHeader(key, value);
    return res.end(req.method === "HEAD" ? undefined : await response.text());
  } catch {
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify({ error: "internal_error" }));
  }
}
