import { createServer } from "node:http";
import { handle } from "./handler.mjs";
import sandboxCheckout from "../api/qde-sandbox-checkout.mjs";
import sandboxWebhook from "../api/qde-sandbox-webhook.mjs";

export function createApiServer() {
  return createServer({ requestTimeout: 10000, headersTimeout: 5000, maxHeaderSize: 8192 }, async (req, res) => {
    try {
      if (!req.url?.startsWith("/") || req.url.startsWith("//") || req.url.includes("\\")) {
        res.writeHead(400, {"content-type":"application/json","connection":"close"});
        return res.end('{"error":"bad_request"}');
      }
      const path = new URL("http://localhost"+req.url).pathname;
      if(path==="/v1/qde/sandbox/checkout")return await sandboxCheckout(req,res);
      if(path==="/v1/qde/sandbox/webhook")return await sandboxWebhook(req,res);
      const response = await handle(new Request("http://localhost" + req.url, { method: req.method }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(req.method === "HEAD" ? undefined : await response.text());
    } catch {
      if (!res.headersSent) res.writeHead(500, {"content-type":"application/json","connection":"close"});
      res.end('{"error":"internal_error"}');
    }
  });
}
